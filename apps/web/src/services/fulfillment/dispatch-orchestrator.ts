import { eq } from "drizzle-orm";
import {
  applyAgentCallback,
  createAdapterRequest,
  createAgentDispatchPayload,
  explainWorkerDispatchEligibility,
  selectDispatchCandidate,
  transitionOrderSnapshot
} from "@ai-worker-market/shared";
import type {
  AgentAdapterAuth,
  AgentAdapterConfig,
  AgentIntegrationProvider,
  AdapterRequest,
  AgentCallbackPayload,
  AgentDispatchPayload,
  DigitalWorkerRuntimeConfig,
  OrderLifecycleEvent,
  OrderLifecycleSnapshot
} from "@ai-worker-market/shared";
import {
  createInMemoryFulfillmentRepositories,
  type DispatchExecutionRecord,
  type FulfillmentRepositories,
  type PaymentRecord
} from "./fulfillment-repositories";
import { createDrizzleFulfillmentRepositories } from "./drizzle-fulfillment-repositories";
import { createFileFulfillmentRepositories } from "./file-fulfillment-repositories";
import { resolveFulfillmentRepositoryConfig } from "./repository-config";
import {
  applyUserOrderAction as applyUserOrderActionWithRepositories,
  getUserOrderActionOptions,
  type ApplyUserOrderActionInput,
  type ApplyUserOrderActionOutcome,
  type UserOrderActionOptions
} from "./user-order-action-service";
import {
  reduceAdminAction,
  type AdminOrderAction
} from "./admin-order-action-service";
import { getBuiltInTaskProductAmount } from "./checkout-product-gate";
import {
  getStoredOwnerWorker,
  type SubmittedOwnerWorker
} from "./owner-worker-listing-service";
import { digitalWorkers } from "../../db/schema";
import { getSharedDrizzleDb } from "../../db/mysql";
import { hashRequestBody } from "../api/idempotency";

export interface CreateDispatchOrderInput {
  taskProductId: string;
  taskProductType: string;
  requirementFields: Record<string, string>;
  employerId?: string;
  now?: Date;
}

export interface CreateCheckoutOrderInput {
  taskProductId: string;
  employerId?: string;
  now?: Date;
}

export interface CreateCheckoutOrderResult {
  order: OrderLifecycleSnapshot;
  payment: PaymentRecord;
}

export interface MarkEscrowPaymentSucceededInput {
  orderId: string;
  paymentId?: string;
  providerTradeNo?: string;
}

export type MarkEscrowPaymentSucceededResult =
  | { ok: true; order: OrderLifecycleSnapshot; payment?: PaymentRecord }
  | { ok: false; reason: string };

export interface MarkEscrowPaymentFailedInput {
  orderId: string;
  paymentId?: string;
}

export type MarkEscrowPaymentFailedResult =
  | { ok: true; order: OrderLifecycleSnapshot; payment?: PaymentRecord }
  | { ok: false; reason: string };

export interface SubmitRequirementAndDispatchInput {
  orderId: string;
  taskProductType: string;
  requirementFields: Record<string, string>;
  now?: Date;
}

export type SubmitRequirementAndDispatchResult =
  | ({ ok: true } & CreateDispatchOrderResult)
  | { ok: false; reason: string };

export interface CreateDispatchOrderResult {
  order: OrderLifecycleSnapshot;
  worker: DigitalWorkerRuntimeConfig;
  workOrderId: string;
  taskToken: string;
  externalRunId: string;
  dispatchPayload: AgentDispatchPayload;
  adapterRequest: AdapterRequest;
}

export interface UserDispatchView {
  orderId: string;
  orderNo: string;
  status: OrderLifecycleSnapshot["orderStatus"];
  statusLabel: string;
  nextStep: string;
  worker: {
    label: string;
    ownerLabel: string;
  };
  timeline: Array<{
    label: string;
    state: "done" | "current" | "pending";
  }>;
  guarantee: string[];
}

export interface UserOrderListItem {
  orderId: string;
  orderNo: string;
  title: string;
  workerLabel: string;
  statusLabel: string;
  nextStep: string;
  etaLabel: string;
  amountLabel: string;
}

export interface UserOrderDetailView extends UserOrderListItem {
  statusHint: string;
  paymentLabel: string;
  canInspectDeliveries: boolean;
  actions: UserOrderActionOptions;
  requirementFields: Array<{ label: string; value: string }>;
  timeline: Array<{ label: string; detail: string; done: boolean }>;
  deliveries: Array<{
    name: string;
    type: string;
    size: string;
    status: string;
    text?: string;
    structuredFields: Array<{ label: string; value: string }>;
    attachments: Array<{ name: string; detail: string }>;
    links: string[];
  }>;
  reviews: Array<{ rating: number; comment?: string; submittedAt: string }>;
  materialRequests: Array<{
    id: string;
    message: string;
    status: string;
    requestedAt: string;
    answer?: string;
  }>;
  serviceRecords: Array<{ type: string; status: string; detail: string }>;
}

export interface HandleAgentCallbackInput {
  orderId: string;
  callbackId: string;
  taskToken: string;
  payload: AgentCallbackPayload;
}

export type HandleAgentCallbackResult =
  | { ok: true; order: OrderLifecycleSnapshot }
  | {
      ok: false;
      reason: string;
      category?: "idempotency_conflict";
      code?: "CALLBACK_PAYLOAD_CONFLICT";
    };

export interface ApplyRuntimeAdminOrderActionInput {
  orderKey: string;
  action: AdminOrderAction;
  actorUserId?: string;
  reason?: string;
  refundAmountInCents?: number;
}

export type ApplyRuntimeAdminOrderActionOutcome =
  | { ok: true; order: OrderLifecycleSnapshot; message: string; action: AdminOrderAction }
  | { ok: false; reason: string };

export interface DispatchOrchestrator {
  createCheckoutOrder(input: CreateCheckoutOrderInput): Promise<CreateCheckoutOrderResult>;
  markEscrowPaymentSucceeded(input: MarkEscrowPaymentSucceededInput): Promise<MarkEscrowPaymentSucceededResult>;
  markEscrowPaymentFailed(input: MarkEscrowPaymentFailedInput): Promise<MarkEscrowPaymentFailedResult>;
  submitRequirementAndDispatch(input: SubmitRequirementAndDispatchInput): Promise<SubmitRequirementAndDispatchResult>;
  createDispatchOrder(input: CreateDispatchOrderInput): Promise<CreateDispatchOrderResult>;
  handleAgentCallback(input: HandleAgentCallbackInput): Promise<HandleAgentCallbackResult>;
  applyAdminOrderAction(input: ApplyRuntimeAdminOrderActionInput): Promise<ApplyRuntimeAdminOrderActionOutcome>;
  applyUserOrderAction(input: ApplyUserOrderActionInput): Promise<ApplyUserOrderActionOutcome>;
  getDispatchOrder(orderId: string): Promise<OrderLifecycleSnapshot | undefined>;
  getDispatchOrderByKey(orderKey: string): Promise<OrderLifecycleSnapshot | undefined>;
  listEmployerOrders(employerId: string, limit?: number): Promise<OrderLifecycleSnapshot[]>;
  reset(): Promise<void>;
}

export interface CreateDispatchOrchestratorOptions {
  repositories?: FulfillmentRepositories;
  workerResolver?: DispatchWorkerResolver;
}

export type DispatchWorkerResolver = (
  taskProductId: string,
  now: Date
) => Promise<DigitalWorkerRuntimeConfig | undefined>;

interface DispatchWorkerDb {
  select(selection?: Record<string, unknown>): {
    from(table: unknown): {
      where(condition: unknown): {
        limit(count: number): Promise<Array<Record<string, unknown>>>;
      };
    };
  };
}

let dispatchWorkerDb: DispatchWorkerDb | undefined;

let defaultOrchestrator: DispatchOrchestrator | undefined;

export function createDispatchOrchestrator(
  options: CreateDispatchOrchestratorOptions = {}
): DispatchOrchestrator {
  const repositories = options.repositories ?? createInMemoryFulfillmentRepositories();
  const workerResolver = options.workerResolver ?? resolveDispatchWorkerForProduct;

  return {
    async createCheckoutOrder(input) {
      const now = input.now ?? new Date();
      const order = createInitialOrder({
        orderId: `order-${Date.now()}`,
        orderNo: `ORD-${Date.now()}`,
        employerId: input.employerId ?? "employer-demo",
        taskProductId: input.taskProductId,
        amountInCents: getTaskProductAmountInCents(input.taskProductId)
      });

      const payment = createPendingPaymentRecord(order, now);
      await repositories.runInTransaction(async (transactionRepositories) => {
        await transactionRepositories.orders.create(order);
        await transactionRepositories.payments.create(payment);
      });
      return { order, payment };
    },
    async markEscrowPaymentSucceeded(input) {
      const order = await repositories.orders.getById(input.orderId);
      if (!order) {
        return { ok: false, reason: "Order not found" };
      }

      const previousPayment = await getPaymentForOrder(input.orderId, input.paymentId, repositories);
      if (order.paymentStatus === "paid") {
        return {
          ok: true,
          order,
          payment: previousPayment ? markPaymentPaid(previousPayment, input.providerTradeNo) : undefined
        };
      }

      const paid = transitionOrderSnapshot(order, "pay_succeeded", "employer");
      if (!paid.ok) {
        return { ok: false, reason: paid.reason };
      }

      const payment = previousPayment ? markPaymentPaid(previousPayment, input.providerTradeNo) : undefined;
      await repositories.runInTransaction(async (transactionRepositories) => {
        if (payment) await transactionRepositories.payments.save(payment);
        await transactionRepositories.orders.save(paid.snapshot);
      });
      return { ok: true, order: paid.snapshot, payment };
    },
    async markEscrowPaymentFailed(input) {
      const order = await repositories.orders.getById(input.orderId);
      if (!order) {
        return { ok: false, reason: "Order not found" };
      }

      const previousPayment = await getPaymentForOrder(input.orderId, input.paymentId, repositories);
      if (order.paymentStatus === "paid" || previousPayment?.status === "paid") {
        return { ok: true, order, payment: previousPayment ?? undefined };
      }
      if (order.paymentStatus === "failed" || previousPayment?.status === "failed") {
        return { ok: true, order, payment: previousPayment ?? undefined };
      }

      const failed = transitionOrderSnapshot(order, "pay_failed", "employer");
      if (!failed.ok) {
        return { ok: false, reason: failed.reason };
      }

      const payment = previousPayment ? markPaymentFailed(previousPayment) : undefined;
      await repositories.runInTransaction(async (transactionRepositories) => {
        if (payment) await transactionRepositories.payments.save(payment);
        await transactionRepositories.orders.save(failed.snapshot);
      });
      return { ok: true, order: failed.snapshot, payment };
    },
    async submitRequirementAndDispatch(input) {
      const now = input.now ?? new Date();
      const nowIso = now.toISOString();
      const existingOrder = await repositories.orders.getById(input.orderId);
      if (!existingOrder) {
        return { ok: false, reason: "Order not found" };
      }

      const existingDispatch = await repositories.dispatches.getByOrderId(input.orderId);
      if (existingDispatch && existingOrder.requirement) {
        return {
          ok: true,
          order: existingOrder,
          worker: getRuntimeWorkerForDispatch(existingDispatch),
          workOrderId: existingDispatch.workOrderId,
          taskToken: existingDispatch.taskToken,
          externalRunId: existingDispatch.externalRunId,
          dispatchPayload: existingDispatch.dispatchPayload,
          adapterRequest: existingDispatch.adapterRequest
        };
      }

      if (existingOrder.paymentStatus !== "paid") {
        return { ok: false, reason: "订单未完成托管支付，不能派单" };
      }

      if (Object.keys(input.requirementFields).length === 0) {
        return { ok: false, reason: "请先填写任务需求" };
      }

      const submitted = transitionOrderSnapshot(existingOrder, "submit_requirement", "employer");
      if (!submitted.ok) {
        return { ok: false, reason: submitted.reason };
      }

      const orderWithRequirement: OrderLifecycleSnapshot = {
        ...submitted.snapshot,
        requirement: {
          id: `req-${Date.now()}`,
          submittedAt: nowIso,
          fields: input.requirementFields
        }
      };

      const dispatched = await repositories.runInTransaction((transactionRepositories) => dispatchSubmittedOrder({
        order: orderWithRequirement,
        taskProductType: input.taskProductType,
        requirementFields: input.requirementFields,
        now,
        repositories: transactionRepositories,
        workerResolver
      }));
      return { ok: true, ...dispatched };
    },
    async createDispatchOrder(input) {
      const now = input.now ?? new Date();
      const nowIso = now.toISOString();
      const orderNo = `ORD-${Date.now()}`;
      const orderId = `order-${Date.now()}`;
      let order = createInitialOrder({
        orderId,
        orderNo,
        employerId: input.employerId ?? "employer-demo",
        taskProductId: input.taskProductId,
        amountInCents: getTaskProductAmountInCents(input.taskProductId)
      });

      const paid = transitionOrderSnapshot(order, "pay_succeeded", "employer");
      if (!paid.ok) throw new Error(paid.reason);
      order = paid.snapshot;

      const submitted = transitionOrderSnapshot(order, "submit_requirement", "employer");
      if (!submitted.ok) throw new Error(submitted.reason);
      order = {
        ...submitted.snapshot,
        requirement: {
          id: `req-${Date.now()}`,
          submittedAt: nowIso,
          fields: input.requirementFields
        }
      };

      return dispatchSubmittedOrder({
        order,
        taskProductType: input.taskProductType,
        requirementFields: input.requirementFields,
        now,
        repositories,
        workerResolver
      });
    },
    async handleAgentCallback(input) {
      const order = await repositories.orders.getById(input.orderId);

      if (!order) {
        return { ok: false, reason: "Order not found" };
      }

      const dispatch = await repositories.dispatches.getByOrderId(input.orderId);
      if (!dispatch) {
        return { ok: false, reason: "Dispatch not found" };
      }

      const payloadHash = hashRequestBody(input.payload);
      const existingReceipt = await repositories.callbacks.getReceipt(input.orderId, input.callbackId);
      if (existingReceipt) {
        const existingPayloadHash = existingReceipt.payloadHash ?? hashRequestBody(existingReceipt.payload);
        if (existingPayloadHash !== payloadHash) {
          return {
            ok: false,
            reason: "Callback payload conflict",
            category: "idempotency_conflict",
            code: "CALLBACK_PAYLOAD_CONFLICT"
          };
        }
        return { ok: true, order };
      }

      const inserted = await repositories.callbacks.recordReceived({
        orderId: input.orderId,
        callbackId: input.callbackId,
        payload: input.payload,
        payloadHash,
        receivedAt: new Date().toISOString(),
        status: "received"
      });
      if (!inserted) {
        const duplicateReceipt = await repositories.callbacks.getReceipt(input.orderId, input.callbackId);
        const duplicatePayloadHash = duplicateReceipt?.payloadHash
          ?? (duplicateReceipt ? hashRequestBody(duplicateReceipt.payload) : payloadHash);
        if (duplicatePayloadHash !== payloadHash) {
          return {
            ok: false,
            reason: "Callback payload conflict",
            category: "idempotency_conflict",
            code: "CALLBACK_PAYLOAD_CONFLICT"
          };
        }
        return { ok: true, order };
      }

      const applied = applyAgentCallback(order, input.payload, {
        callbackId: input.callbackId,
        expectedTaskToken: dispatch.taskToken,
        taskToken: input.taskToken,
        processedCallbackIds: [],
        expectedPlatformWorkOrderId: dispatch.workOrderId,
        expectedExternalRunId: dispatch.providerRunId ?? dispatch.externalRunId ?? order.externalRunId
      });

      if (!applied.ok) {
        await repositories.callbacks.markRejected(input.orderId, input.callbackId, applied.reason);
        return applied;
      }

      await repositories.runInTransaction(async (transactionRepositories) => {
        await transactionRepositories.orders.save(applied.snapshot);
        await transactionRepositories.callbacks.markApplied(input.orderId, input.callbackId, new Date().toISOString());
      });

      return {
        ok: true,
        order: applied.snapshot
      };
    },
    async applyAdminOrderAction(input) {
      const snapshot = (await repositories.orders.getById(input.orderKey))
        ?? (await repositories.orders.getByOrderNo(input.orderKey));

      if (!snapshot) {
        return { ok: false, reason: "Order not found" };
      }

      const result = reduceAdminAction(snapshot, input.action, {
        refundAmountInCents: input.refundAmountInCents
      });
      if (!result.ok) return result;

      const nowIso = new Date().toISOString();
      const auditAction = getRuntimeAdminAuditEvent(input.action);
      await repositories.orders.save({
        ...result.snapshot,
        auditLogs: [
          ...result.snapshot.auditLogs,
          {
            id: `audit-${Date.now()}`,
            actorRole: input.action === "mark_settled" ? "admin" : "operator",
            actorId: input.actorUserId ?? "user-admin-001",
            action: auditAction,
            fromStatus: snapshot.orderStatus,
            toStatus: result.snapshot.orderStatus,
            reason: input.reason?.trim() || `${input.action}: ${result.message}`,
            createdAt: nowIso
          }
        ]
      }, {
        previousSnapshot: snapshot,
        actorUserId: input.actorUserId,
        action: auditAction
      });

      return {
        ok: true,
        order: result.snapshot,
        message: result.message,
        action: input.action
      };
    },
    async applyUserOrderAction(input) {
      return applyUserOrderActionWithRepositories(input, repositories);
    },
    async getDispatchOrder(orderId) {
      return (await repositories.orders.getById(orderId)) ?? undefined;
    },
    async getDispatchOrderByKey(orderKey) {
      return (await repositories.orders.getById(orderKey))
        ?? (await repositories.orders.getByOrderNo(orderKey))
        ?? undefined;
    },
    async listEmployerOrders(employerId, limit) {
      return repositories.orders.listByEmployerId(employerId, limit);
    },
    async reset() {
      await repositories.clearAll();
    }
  };
}

async function dispatchSubmittedOrder(input: {
  order: OrderLifecycleSnapshot;
  taskProductType: string;
  requirementFields: Record<string, string>;
  now: Date;
  repositories: FulfillmentRepositories;
  workerResolver: DispatchWorkerResolver;
}): Promise<CreateDispatchOrderResult> {
  const nowIso = input.now.toISOString();
  const workOrderId = `wo-${Date.now()}`;
  const taskToken = `task-token-${Date.now()}`;
  const externalRunId = `run-${Date.now()}`;
  const worker = await input.workerResolver(input.order.taskProductId, input.now);
  if (!worker || !worker.adapter) {
    throw new Error("No available digital worker");
  }

  const dispatched = transitionOrderSnapshot({
    ...input.order,
    ownerId: worker.ownerId,
    digitalWorkerId: worker.digitalWorkerId
  }, "dispatch", "operator");
  if (!dispatched.ok) throw new Error(dispatched.reason);

  const accepted = transitionOrderSnapshot({
    ...dispatched.snapshot,
    externalRunId
  }, "accept_work", "owner");
  if (!accepted.ok) throw new Error(accepted.reason);
  const order = accepted.snapshot;

  const deadlineAt = new Date(input.now.getTime() + 30 * 60 * 1000).toISOString();
  const dispatchPayload = createAgentDispatchPayload({
    workOrderId,
    orderNo: order.orderNo,
    taskProductId: order.taskProductId,
    taskProductType: input.taskProductType,
    requirementFields: input.requirementFields,
    deliverySchema: {
      format: "structured",
      requiredFields: ["summary"],
      instructions: "按任务商品要求生成可质检的结构化结果。"
    },
    deadlineAt,
    callbackUrl: "/api/agent-callbacks",
    taskToken
  });
  const adapterRequest = createAdapterRequest(worker.adapter.config, dispatchPayload);

  const storedOrder = await input.repositories.orders.getById(order.orderId);
  if (storedOrder) {
    await input.repositories.orders.save(order);
  } else {
    await input.repositories.orders.create(order);
  }
  await input.repositories.dispatches.create({
    orderId: order.orderId,
    workOrderId,
    taskToken,
    externalRunId,
    dispatchPayload,
    adapterRequest,
    digitalWorkerId: worker.digitalWorkerId,
    ownerId: worker.ownerId,
    deadlineAt,
    createdAt: nowIso,
    acceptedAt: nowIso,
    dispatchStatus: "pending",
    attemptCount: 0
  });

  return {
    order,
    worker,
    workOrderId,
    taskToken,
    externalRunId,
    dispatchPayload,
    adapterRequest
  };
}

export function createDispatchOrder(input: CreateDispatchOrderInput): Promise<CreateDispatchOrderResult> {
  return getDefaultOrchestrator().createDispatchOrder(input);
}

export function createCheckoutOrder(input: CreateCheckoutOrderInput): Promise<CreateCheckoutOrderResult> {
  return getDefaultOrchestrator().createCheckoutOrder(input);
}

export function markEscrowPaymentSucceeded(input: MarkEscrowPaymentSucceededInput): Promise<MarkEscrowPaymentSucceededResult> {
  return getDefaultOrchestrator().markEscrowPaymentSucceeded(input);
}

export function markEscrowPaymentFailed(input: MarkEscrowPaymentFailedInput): Promise<MarkEscrowPaymentFailedResult> {
  return getDefaultOrchestrator().markEscrowPaymentFailed(input);
}

export function submitRequirementAndDispatch(input: SubmitRequirementAndDispatchInput): Promise<SubmitRequirementAndDispatchResult> {
  return getDefaultOrchestrator().submitRequirementAndDispatch(input);
}

export function createUserDispatchView(result: CreateDispatchOrderResult): UserDispatchView {
  return {
    orderId: result.order.orderId,
    orderNo: result.order.orderNo,
    status: result.order.orderStatus,
    statusLabel: "数字员工已开始执行",
    nextStep: "等待数字员工完成后进入平台质检",
    worker: {
      label: getWorkerDisplayName(result.worker.digitalWorkerId),
      ownerLabel: result.worker.ownerAccess?.source === "official" ? "官方数字员工" : "邀约数字员工"
    },
    timeline: [
      { label: "已提交需求", state: "done" },
      { label: "平台已派发", state: "done" },
      { label: "数字员工执行中", state: "current" },
      { label: "等待任务完成", state: "pending" },
      { label: "平台质检中", state: "pending" },
      { label: "可验收", state: "pending" }
    ],
    guarantee: [
      "款项由平台托管，验收通过后再结算",
      "结果生成后先进入平台质检",
      "结果不符合约定时可申请修改或平台介入"
    ]
  };
}

export function handleAgentCallback(input: HandleAgentCallbackInput): Promise<HandleAgentCallbackResult> {
  return getDefaultOrchestrator().handleAgentCallback(input);
}

export function applyRuntimeAdminOrderAction(input: ApplyRuntimeAdminOrderActionInput): Promise<ApplyRuntimeAdminOrderActionOutcome> {
  return getDefaultOrchestrator().applyAdminOrderAction(input);
}

export function applyUserOrderAction(input: ApplyUserOrderActionInput): Promise<ApplyUserOrderActionOutcome> {
  return getDefaultOrchestrator().applyUserOrderAction(input);
}

function getWorkerDisplayName(digitalWorkerId: string): string {
  const names: Record<string, string> = {
    "dw-official-copy-001": "电商运营数字员工"
  };

  return names[digitalWorkerId] ?? "数字员工";
}

function getRuntimeAdminAuditEvent(action: AdminOrderAction): OrderLifecycleEvent {
  if (action === "dispatch") return "dispatch";
  if (action === "quality_passed") return "quality_passed";
  if (action === "quality_failed") return "quality_failed";
  if (action === "start_arbitration") return "start_arbitration";
  if (action === "approve_full_refund") return "approve_full_refund";
  if (action === "approve_partial_refund") return "approve_partial_refund";
  if (action === "reject_refund") return "reject_refund";
  if (action === "mark_settled") return "mark_settled";
  return "close_order";
}

function getRuntimeWorkerForDispatch(dispatch: DispatchExecutionRecord): DigitalWorkerRuntimeConfig {
  return invitedWorkerPool.find((worker) => worker.digitalWorkerId === dispatch.digitalWorkerId) ?? {
    digitalWorkerId: dispatch.digitalWorkerId,
    ownerId: dispatch.ownerId,
    ownerAccess: {
      source: "invited_owner",
      status: "approved"
    },
    listingStatus: "listed",
    workingHours: {
      timezone: "Asia/Shanghai",
      weeklyWindows: [{ weekday: 1, startTime: "00:00", endTime: "23:59" }]
    },
    capacity: {
      maxConcurrentTasks: 1,
      dailyTaskLimit: 1
    },
    endpoint: {
      dispatchUrl: dispatch.adapterRequest.url,
      callbackAuth: { type: "platform_signature" },
      timeoutSeconds: 30,
      retryLimit: 2
    },
    adapter: {
      provider: dispatch.adapterRequest.provider,
      version: "2026-05-31",
      verificationStatus: "passed",
      config: dispatch.adapterRequest.provider === "webhook_n8n" || dispatch.adapterRequest.provider === "n8n_webhook"
        ? {
            provider: dispatch.adapterRequest.provider,
            productionWebhookUrl: dispatch.adapterRequest.url,
            auth: dispatch.adapterRequest.auth,
            respondMode: "when_finished",
            parameterMappings: []
          }
        : {
            provider: dispatch.adapterRequest.provider === "generic_http" ? "generic_http" : "platform_http",
            dispatchUrl: dispatch.adapterRequest.url,
            callbackMode: "platform_callback",
            auth: dispatch.adapterRequest.auth
          }
    },
    healthStatus: "healthy",
    availabilityStatus: "available",
    currentConcurrentTasks: 0,
    acceptedTasksToday: 0
  };
}

export function getDispatchOrder(orderId: string): Promise<OrderLifecycleSnapshot | undefined> {
  return getDefaultOrchestrator().getDispatchOrder(orderId);
}

export function getDispatchOrderByKey(orderKey: string): Promise<OrderLifecycleSnapshot | undefined> {
  return getDefaultOrchestrator().getDispatchOrderByKey(orderKey);
}

export function listEmployerDispatchOrders(
  employerId = "employer-demo",
  limit = 20
): Promise<OrderLifecycleSnapshot[]> {
  return getDefaultOrchestrator().listEmployerOrders(employerId, limit);
}

export function mapUserOrderListItem(order: OrderLifecycleSnapshot): UserOrderListItem {
  return {
    orderId: order.orderId,
    orderNo: order.orderNo,
    title: getTaskProductTitle(order.taskProductId),
    workerLabel: order.digitalWorkerId ? getWorkerDisplayName(order.digitalWorkerId) : "平台自动匹配",
    statusLabel: getUserOrderStatusLabel(order),
    nextStep: getUserOrderNextStep(order),
    etaLabel: getUserOrderEtaLabel(order),
    amountLabel: formatCny(order.amountInCents)
  };
}

export function mapUserOrderDetail(order: OrderLifecycleSnapshot): UserOrderDetailView {
  const item = mapUserOrderListItem(order);
  return {
    ...item,
    statusHint: getUserOrderStatusHint(order),
    paymentLabel: order.paymentStatus === "paid" ? "平台托管中" : "待托管支付",
    canInspectDeliveries: canInspectUserDeliveries(order),
    actions: getUserOrderActionOptions(order),
    requirementFields: Object.entries(order.requirement?.fields ?? {})
      .filter(([label, value]) => !isSensitiveDisplayPair(label, value))
      .map(([label, value]) => ({ label, value: String(value) })),
    timeline: buildUserOrderTimeline(order),
    deliveries: order.deliveries.map((delivery, index) => ({
      name: `任务结果 ${index + 1}`,
      type: sanitizeDisplayText(delivery.summary),
      size: `${delivery.attachments?.length ?? 0} 个附件`,
      status: getUserDeliveryStatusLabel(order),
      text: delivery.text ? sanitizeDisplayText(delivery.text) : undefined,
      structuredFields: flattenStructuredResult(delivery.structuredResult),
      attachments: (delivery.attachments ?? [])
        .filter((attachment) => !isSensitiveDisplayPair(attachment.name, attachment.url))
        .map((attachment) => ({
          name: sanitizeDisplayText(attachment.name),
          detail: formatFileSize(attachment.sizeInBytes)
        })),
      links: (delivery.links ?? []).filter((link) => !containsSensitiveDisplayText(link))
    })),
    reviews: (order.deliveryReviews ?? []).map((review) => ({
      rating: review.rating,
      comment: review.comment ? sanitizeDisplayText(review.comment) : undefined,
      submittedAt: review.submittedAt
    })),
    materialRequests: (order.materialRequests ?? []).map((request) => ({
      id: request.id,
      message: sanitizeDisplayText(request.message),
      status: request.status,
      requestedAt: request.requestedAt,
      answer: request.answer ? sanitizeDisplayText(request.answer) : undefined
    })),
    serviceRecords: [
      {
        type: "补充资料",
        status: (order.materialRequests ?? []).some((request) => request.status === "requested") ? "待补充" : "暂无待办",
        detail: order.materialRequests?.[0]?.message ? sanitizeDisplayText(order.materialRequests[0].message) : "当前订单没有待补充资料。"
      },
      {
        type: "修改记录",
        status: order.revisionRequests.length > 0 ? "有记录" : "暂无",
        detail: order.revisionRequests[0]?.reason ? sanitizeDisplayText(order.revisionRequests[0].reason) : "当前订单尚未提交修改申请。"
      },
      {
        type: "退款记录",
        status: order.refundCases.length > 0 ? "有记录" : "暂无",
        detail: order.refundCases[0]?.reason ? sanitizeDisplayText(order.refundCases[0].reason) : "当前订单尚未提交退款申请。"
      }
    ]
  };
}

export function resetDispatchStore(): Promise<void> {
  return getDefaultOrchestrator().reset();
}

function getTaskProductTitle(taskProductId: string): string {
  const names: Record<string, string> = {
    "product-title": "商品标题优化",
    "product-detail-copy": "商品详情页文案生成",
    "product-redbook-note": "小红书新品种草文",
    "product-proposal": "项目报价方案"
  };

  return names[taskProductId] ?? "数字员工任务";
}

function getUserOrderStatusLabel(order: OrderLifecycleSnapshot): string {
  if (order.orderStatus === "pending_payment") return "待托管支付";
  if (order.orderStatus === "awaiting_requirement") return "待提交需求";
  if (order.orderStatus === "awaiting_dispatch") return "平台安排中";
  if (order.orderStatus === "assigned") return "已安排处理";
  if (order.orderStatus === "in_progress") return "处理中";
  if (order.orderStatus === "delivered_to_platform" || order.orderStatus === "quality_checking") return "平台质检中";
  if (order.orderStatus === "awaiting_acceptance") return "待验收";
  if (order.orderStatus === "revision_requested") return "修改中";
  if (order.orderStatus === "completed") return "已完成";
  if (order.orderStatus === "refund_requested") return "退款处理中";
  if (order.orderStatus === "arbitration") return "平台处理中";
  if (order.orderStatus === "closed") return "已关闭";
  if (order.orderStatus === "cancelled") return "已取消";
  return "处理中";
}

function getUserOrderNextStep(order: OrderLifecycleSnapshot): string {
  if (order.orderStatus === "pending_payment") return "继续支付";
  if (order.orderStatus === "awaiting_requirement") return "提交需求";
  if (order.orderStatus === "awaiting_dispatch") return "平台正在安排处理";
  if (order.orderStatus === "assigned") return "等待数字员工开始处理";
  if (order.orderStatus === "in_progress") return "等待任务结果生成";
  if (order.orderStatus === "delivered_to_platform" || order.orderStatus === "quality_checking") return "结果正在质检";
  if (order.orderStatus === "awaiting_acceptance") return "查看结果";
  if (order.orderStatus === "revision_requested") return "查看处理";
  if (order.orderStatus === "completed") return (order.deliveryReviews ?? []).length > 0 ? "查看记录" : "评价交付";
  if (order.orderStatus === "refund_requested") return "查看处理";
  if (order.orderStatus === "arbitration") return "平台处理中";
  if (order.orderStatus === "closed" || order.orderStatus === "cancelled") return "查看记录";
  return "查看状态";
}

function getUserOrderEtaLabel(order: OrderLifecycleSnapshot): string {
  if (order.orderStatus === "delivered_to_platform" || order.orderStatus === "awaiting_acceptance") return "已生成";
  if (order.orderStatus === "completed") return "已完成";
  return "约 30 分钟";
}

function getUserDeliveryStatusLabel(order: OrderLifecycleSnapshot): string {
  if (order.qualityCheckStatus === "passed" || order.orderStatus === "awaiting_acceptance" || order.orderStatus === "completed") {
    return "质检通过";
  }
  if (order.qualityCheckStatus === "pending" || order.orderStatus === "delivered_to_platform" || order.orderStatus === "quality_checking") {
    return "平台质检中";
  }
  if (order.qualityCheckStatus === "failed") return "需要处理";
  return "可查看";
}

function getUserOrderStatusHint(order: OrderLifecycleSnapshot): string {
  if (order.orderStatus === "pending_payment") return "订单已创建，请先完成托管支付。";
  if (order.orderStatus === "awaiting_requirement") return "托管支付已完成，请提交任务需求。";
  if (order.orderStatus === "awaiting_dispatch") return "平台正在安排合适的数字员工。";
  if (order.orderStatus === "assigned") return "数字员工已匹配，等待开始处理。";
  if (order.orderStatus === "in_progress") return "数字员工已开始执行你的任务。";
  if (order.orderStatus === "delivered_to_platform" || order.orderStatus === "quality_checking") return "结果已生成，平台正在质检。";
  if (order.orderStatus === "awaiting_acceptance") return "结果已通过质检，请在验收期内确认或提交处理申请。";
  if (order.orderStatus === "revision_requested") return "修改申请已提交，平台会继续跟进处理。";
  if (order.orderStatus === "completed") return "订单已完成，你可以查看结果记录并提交评价。";
  if (order.orderStatus === "refund_requested") return "退款申请处理中，平台会结合订单记录处理。";
  if (order.orderStatus === "arbitration") return "平台正在处理退款争议。";
  if (order.orderStatus === "closed") return "订单已关闭。";
  if (order.orderStatus === "cancelled") return "订单已取消。";
  return "平台已记录订单状态，你可以在这里查看进度和后续处理入口。";
}

function buildUserOrderTimeline(order: OrderLifecycleSnapshot): Array<{ label: string; detail: string; done: boolean }> {
  return [
    { label: "订单提交", detail: "订单已生成", done: true },
    { label: "支付托管", detail: order.paymentStatus === "paid" ? `平台已托管订单金额 ${formatCny(order.amountInCents)}` : "等待托管支付", done: order.paymentStatus === "paid" },
    { label: "需求确认", detail: order.requirement ? "需求和素材已记录" : "等待提交需求", done: Boolean(order.requirement) },
    { label: "数字员工执行", detail: order.workOrderStatus === "in_progress" || order.workOrderStatus === "delivered" ? "数字员工执行中" : "等待平台安排处理", done: ["in_progress", "delivered"].includes(order.workOrderStatus) },
    { label: "等待验收", detail: order.deliveries.length > 0 ? "结果已生成" : "结果生成后可验收", done: order.deliveries.length > 0 }
  ];
}

function canInspectUserDeliveries(order: OrderLifecycleSnapshot): boolean {
  if (order.deliveries.length === 0) return false;
  if (order.qualityCheckStatus !== "passed") return false;
  return ["awaiting_acceptance", "completed", "revision_requested", "refund_requested", "arbitration"].includes(order.orderStatus);
}

function formatCny(amountInCents: number): string {
  return `¥${Math.round(amountInCents / 100).toLocaleString("zh-CN")}`;
}

function flattenStructuredResult(result: Record<string, unknown> | undefined): Array<{ label: string; value: string }> {
  if (!result) return [];

  return Object.entries(result)
    .filter(([label, value]) => !isSensitiveDisplayPair(label, value))
    .slice(0, 8)
    .map(([label, value]) => ({
      label,
      value: sanitizeDisplayText(formatStructuredValue(value))
    }));
}

function formatStructuredValue(value: unknown): string {
  if (Array.isArray(value)) return value.map((item) => formatStructuredValue(item)).join("、");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value ?? "");
}

function formatFileSize(sizeInBytes: number | undefined): string {
  if (!sizeInBytes) return "结果文件";
  if (sizeInBytes < 1024) return `${sizeInBytes} B`;
  if (sizeInBytes < 1024 * 1024) return `${Math.round(sizeInBytes / 1024)} KB`;
  return `${(sizeInBytes / 1024 / 1024).toFixed(1)} MB`;
}

const forbiddenUserDisplayTerms = [
  "agent",
  "api",
  "interface",
  "接口",
  "回调",
  "callback",
  "token",
  "workflow",
  "adapter",
  "dispatch",
  "coze",
  "n8n",
  "dify",
  "webhook",
  "externalrunid",
  "workorderid",
  "platformworkorderid",
  "secretref",
  "signature",
  "providerrunid",
  "dispatchurl",
  "callbackurl",
  "tasktoken",
  "providertradeno"
];

function isSensitiveDisplayPair(label: string, value: unknown): boolean {
  return containsSensitiveDisplayText(label) || containsSensitiveDisplayText(formatStructuredValue(value));
}

function containsSensitiveDisplayText(value: string): boolean {
  const normalized = value.toLowerCase();
  return forbiddenUserDisplayTerms.some((term) => normalized.includes(term));
}

function sanitizeDisplayText(value: string): string {
  return containsSensitiveDisplayText(value) ? "平台已隐藏内部信息" : value;
}

function getDefaultOrchestrator(): DispatchOrchestrator {
  defaultOrchestrator ??= createDispatchOrchestrator({
    repositories: createDefaultFulfillmentRepositories()
  });
  return defaultOrchestrator;
}

export { getDefaultOrchestrator };

function createPendingPaymentRecord(order: OrderLifecycleSnapshot, now: Date): PaymentRecord {
  const nowIso = now.toISOString();
  return {
    paymentId: `pay-${Date.now()}`,
    orderId: order.orderId,
    provider: "mock",
    providerTradeNo: `mock-trade-${order.orderNo}`,
    amountInCents: order.amountInCents,
    status: "pending",
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

async function getPaymentForOrder(
  orderId: string,
  paymentId: string | undefined,
  repositories: FulfillmentRepositories
): Promise<PaymentRecord | null> {
  if (paymentId) return repositories.payments.getByPaymentId(paymentId);
  return repositories.payments.getByOrderId(orderId);
}

function markPaymentPaid(payment: PaymentRecord, providerTradeNo: string | undefined): PaymentRecord {
  const nowIso = new Date().toISOString();
  return {
    ...payment,
    providerTradeNo: providerTradeNo ?? payment.providerTradeNo,
    status: "paid",
    paidAt: payment.paidAt ?? nowIso,
    updatedAt: nowIso
  };
}

function markPaymentFailed(payment: PaymentRecord): PaymentRecord {
  return {
    ...payment,
    status: "failed",
    updatedAt: new Date().toISOString()
  };
}

export function createDefaultFulfillmentRepositories(): FulfillmentRepositories {
  const config = resolveFulfillmentRepositoryConfig({
    FULFILLMENT_REPOSITORY: process.env.FULFILLMENT_REPOSITORY,
    FULFILLMENT_STORE_DIR: process.env.FULFILLMENT_STORE_DIR,
    DATABASE_URL: process.env.DATABASE_URL
  });

  if (config.type === "file") {
    return createFileFulfillmentRepositories({ dataDir: config.dataDir });
  }

  if (config.type === "mysql") {
    return createDrizzleFulfillmentRepositories();
  }

  return createInMemoryFulfillmentRepositories();
}

function createInitialOrder(input: {
  orderId: string;
  orderNo: string;
  employerId: string;
  taskProductId: string;
  amountInCents?: number;
}): OrderLifecycleSnapshot {
  return {
    orderId: input.orderId,
    orderNo: input.orderNo,
    employerId: input.employerId,
    taskProductId: input.taskProductId,
    amountInCents: input.amountInCents ?? 3900,
    orderStatus: "pending_payment",
    paymentStatus: "unpaid",
    workOrderStatus: "not_created",
    qualityCheckStatus: "not_required",
    refundStatus: "none",
    aftersalesStatus: "not_started",
    settlementStatus: "not_settleable",
    deliveries: [],
    revisionRequests: [],
    refundCases: [],
    auditLogs: []
  };
}

function getTaskProductAmountInCents(taskProductId: string): number {
  return getBuiltInTaskProductAmount(taskProductId) ?? 3900;
}

async function resolveDispatchWorkerForProduct(
  taskProductId: string,
  now: Date
): Promise<DigitalWorkerRuntimeConfig | undefined> {
  const builtInWorker = resolveBuiltInWorkerForProduct(taskProductId, now);
  if (builtInWorker) return builtInWorker;

  if (!taskProductId.startsWith("product-dw-")) return undefined;

  const digitalWorkerId = taskProductId.slice("product-".length);
  const storedWorker = process.env.DATABASE_URL
    ? await getDatabaseOwnerWorker(digitalWorkerId)
    : await getStoredOwnerWorker(digitalWorkerId);
  if (!storedWorker) return undefined;
  return mapSubmittedWorkerToRuntime(storedWorker, now);
}

async function getDatabaseOwnerWorker(digitalWorkerId: string): Promise<SubmittedOwnerWorker | null> {
  const rows = await getDispatchWorkerDb().select({
    digitalWorkerId: digitalWorkers.digitalWorkerId,
    ownerId: digitalWorkers.ownerId,
    name: digitalWorkers.name,
    serviceCategory: digitalWorkers.serviceCategory,
    listingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    workingHours: digitalWorkers.workingHours,
    capacity: digitalWorkers.capacity,
    adapterConfig: digitalWorkers.adapterConfig,
    createdAt: digitalWorkers.createdAt,
    updatedAt: digitalWorkers.updatedAt
  })
    .from(digitalWorkers)
    .where(eq(digitalWorkers.digitalWorkerId, digitalWorkerId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  return {
    digitalWorkerId: String(row.digitalWorkerId),
    ownerId: String(row.ownerId),
    name: String(row.name),
    serviceCategory: String(row.serviceCategory),
    listingStatus: String(row.listingStatus),
    verificationStatus: String(row.verificationStatus),
    workingHours: normalizeRuntimeWorkingHours(row.workingHours),
    capacity: normalizeRuntimeCapacity(row.capacity),
    adapterConfig: isRuntimeRecord(row.adapterConfig) ? row.adapterConfig : {},
    createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(String(row.createdAt ?? Date.now())),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt : new Date(String(row.updatedAt ?? Date.now()))
  };
}

function resolveBuiltInWorkerForProduct(
  taskProductId: string,
  now: Date
): DigitalWorkerRuntimeConfig | undefined {
  const matchingWorker = invitedWorkerPool.find((worker) => getWorkerTaskProductId(worker) === taskProductId);
  if (matchingWorker) {
    return explainWorkerDispatchEligibility(matchingWorker, now).eligible ? matchingWorker : undefined;
  }

  if (!getBuiltInTaskProductAmount(taskProductId)) return undefined;
  return selectDispatchCandidate(invitedWorkerPool, now);
}

function getWorkerTaskProductId(worker: DigitalWorkerRuntimeConfig): string | undefined {
  const adapterConfig = worker.adapter?.config as Record<string, unknown> | undefined;
  const taskProductId = adapterConfig?.taskProductId;
  return typeof taskProductId === "string" ? taskProductId : undefined;
}

function mapSubmittedWorkerToRuntime(
  worker: SubmittedOwnerWorker,
  now: Date
): DigitalWorkerRuntimeConfig | undefined {
  if (worker.listingStatus !== "listed" || worker.verificationStatus !== "passed") return undefined;

  const adapterConfig = normalizeRuntimeAdapterConfig(worker.adapterConfig);
  if (!adapterConfig) return undefined;
  if (worker.adapterConfig.testStatus !== "passed") return undefined;

  const runtimeWorker: DigitalWorkerRuntimeConfig = {
    digitalWorkerId: worker.digitalWorkerId,
    ownerId: worker.ownerId,
    ownerAccess: {
      source: "invited_owner",
      status: "approved"
    },
    listingStatus: "listed",
    workingHours: {
      timezone: worker.workingHours.timezone,
      weeklyWindows: worker.workingHours.weeklyWindows.map((window) => ({
        weekday: normalizeWeekday(window.weekday),
        startTime: window.startTime,
        endTime: window.endTime
      }))
    },
    capacity: worker.capacity,
    endpoint: {
      dispatchUrl: getRuntimeDispatchUrl(adapterConfig),
      callbackAuth: normalizeRuntimeCallbackAuth(adapterConfig.auth),
      timeoutSeconds: getNumberValue(worker.adapterConfig.timeoutSeconds, 30),
      retryLimit: getNumberValue(worker.adapterConfig.retryLimit, 2)
    },
    adapter: {
      provider: adapterConfig.provider,
      version: String(worker.adapterConfig.protocolVersion ?? "2026-05-31"),
      verificationStatus: "passed",
      config: adapterConfig
    },
    healthStatus: "healthy",
    availabilityStatus: "available",
    currentConcurrentTasks: 0,
    acceptedTasksToday: 0
  };

  return explainWorkerDispatchEligibility(runtimeWorker, now).eligible ? runtimeWorker : undefined;
}

function normalizeRuntimeWorkingHours(value: unknown): SubmittedOwnerWorker["workingHours"] {
  const workingHours = isRuntimeRecord(value) ? value : {};
  const weeklyWindows = Array.isArray(workingHours.weeklyWindows)
    ? workingHours.weeklyWindows
      .filter(isRuntimeRecord)
      .map((window) => ({
        weekday: Number(window.weekday ?? 1),
        startTime: String(window.startTime ?? "00:00"),
        endTime: String(window.endTime ?? "23:59")
      }))
    : [];

  return {
    timezone: typeof workingHours.timezone === "string" ? workingHours.timezone : "Asia/Shanghai",
    weeklyWindows: weeklyWindows.length > 0 ? weeklyWindows : [{ weekday: 1, startTime: "00:00", endTime: "23:59" }],
    label: typeof workingHours.label === "string" ? workingHours.label : ""
  };
}

function normalizeRuntimeCapacity(value: unknown): SubmittedOwnerWorker["capacity"] {
  const capacity = isRuntimeRecord(value) ? value : {};
  return {
    maxConcurrentTasks: getNumberValue(capacity.maxConcurrentTasks, 1),
    dailyTaskLimit: getNumberValue(capacity.dailyTaskLimit, 1)
  };
}

function normalizeRuntimeAdapterConfig(input: Record<string, unknown>): AgentAdapterConfig | undefined {
  const provider = normalizeRuntimeProvider(input.provider ?? input.adapterType);
  const auth = normalizeRuntimeAdapterAuth(input.auth);

  if (provider === "generic_http" || provider === "platform_http") {
    const dispatchUrl = stringValue(input.dispatchUrl);
    if (!dispatchUrl) return undefined;
    return {
      ...input,
      provider,
      dispatchUrl,
      callbackMode: "platform_callback",
      auth
    };
  }

  if (provider === "webhook_n8n" || provider === "n8n_webhook") {
    const productionWebhookUrl = stringValue(input.productionWebhookUrl);
    if (!productionWebhookUrl) return undefined;
    return {
      ...input,
      provider,
      productionWebhookUrl,
      testWebhookUrl: stringValue(input.testWebhookUrl) || undefined,
      auth,
      respondMode: input.respondMode === "immediate" ? "immediate" : "when_finished",
      parameterMappings: normalizeRuntimeParameterMappings(input.parameterMappings)
    };
  }

  return undefined;
}

function normalizeRuntimeProvider(value: unknown): AgentIntegrationProvider {
  if (value === "platform_http" || value === "generic_http" || value === "webhook_n8n" || value === "n8n_webhook") {
    return value;
  }
  return "generic_http";
}

function normalizeRuntimeAdapterAuth(value: unknown): AgentAdapterAuth {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { type: "platform_signature" };
  const auth = value as Record<string, unknown>;
  if (auth.type === "bearer_token" && typeof auth.secretRef === "string") return { type: "bearer_token", secretRef: auth.secretRef };
  if (auth.type === "api_key" && typeof auth.headerName === "string" && typeof auth.secretRef === "string") {
    return { type: "api_key", headerName: auth.headerName, secretRef: auth.secretRef };
  }
  if (auth.type === "basic" && typeof auth.secretRef === "string") return { type: "basic", secretRef: auth.secretRef };
  if (auth.type === "none") return { type: "none" };
  return {
    type: "platform_signature",
    ...(typeof auth.keyId === "string" ? { keyId: auth.keyId } : {})
  };
}

function normalizeRuntimeCallbackAuth(value: AgentAdapterAuth): { type: "platform_signature" | "bearer_token"; keyId?: string } {
  if (value.type === "bearer_token") return { type: "bearer_token" };
  if (value.type === "platform_signature") {
    return {
      type: "platform_signature",
      ...(value.keyId ? { keyId: value.keyId } : {})
    };
  }
  return { type: "platform_signature" };
}

function normalizeRuntimeParameterMappings(value: unknown): Array<{ platformField: string; externalField: string; required?: boolean }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
    .map((item) => ({
      platformField: String(item.platformField ?? ""),
      externalField: String(item.externalField ?? ""),
      ...(item.required ? { required: true } : {})
    }))
    .filter((item) => item.platformField && item.externalField);
}

function getRuntimeDispatchUrl(config: AgentAdapterConfig): string {
  if (config.provider === "webhook_n8n" || config.provider === "n8n_webhook") return config.productionWebhookUrl;
  if (config.provider === "generic_http" || config.provider === "platform_http") return config.dispatchUrl;
  return "";
}

function normalizeWeekday(value: number): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  return value === 2 || value === 3 || value === 4 || value === 5 || value === 6 || value === 7 ? value : 1;
}

function getNumberValue(value: unknown, fallback: number): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) && numberValue > 0 ? numberValue : fallback;
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRuntimeRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function getDispatchWorkerDb(): DispatchWorkerDb {
  if (!dispatchWorkerDb) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required for dispatch worker lookup.");
    }
    dispatchWorkerDb = getSharedDrizzleDb<DispatchWorkerDb>();
  }
  return dispatchWorkerDb;
}

const invitedWorkerPool: DigitalWorkerRuntimeConfig[] = [
  {
    digitalWorkerId: "dw-official-copy-001",
    ownerId: "official-owner",
    ownerAccess: {
      source: "official",
      status: "approved"
    },
    listingStatus: "listed",
    workingHours: {
      timezone: "Asia/Shanghai",
      weeklyWindows: [
        { weekday: 1, startTime: "00:00", endTime: "23:59" },
        { weekday: 2, startTime: "00:00", endTime: "23:59" },
        { weekday: 3, startTime: "00:00", endTime: "23:59" },
        { weekday: 4, startTime: "00:00", endTime: "23:59" },
        { weekday: 5, startTime: "00:00", endTime: "23:59" },
        { weekday: 6, startTime: "00:00", endTime: "23:59" },
        { weekday: 7, startTime: "00:00", endTime: "23:59" }
      ]
    },
    capacity: {
      maxConcurrentTasks: 4,
      dailyTaskLimit: 30
    },
    endpoint: {
      dispatchUrl: "https://official.example/agents/copywriter/dispatch",
      callbackAuth: { type: "platform_signature", keyId: "official-key" },
      timeoutSeconds: 30,
      retryLimit: 2
    },
    adapter: {
      provider: "platform_http",
      version: "2026-05-26",
      verificationStatus: "passed",
      config: {
        provider: "platform_http",
        dispatchUrl: "https://official.example/agents/copywriter/dispatch",
        callbackMode: "platform_callback",
        auth: { type: "platform_signature", keyId: "official-key" }
      }
    },
    healthStatus: "healthy",
    availabilityStatus: "available",
    currentConcurrentTasks: 0,
    acceptedTasksToday: 0
  }
];
