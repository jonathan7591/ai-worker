import {
  createDispatchOrchestrator,
  createDispatchOrder,
  createUserDispatchView,
  getDispatchOrder,
  getDispatchOrderByKey,
  handleAgentCallback,
  listEmployerDispatchOrders,
  mapUserOrderDetail,
  mapUserOrderListItem,
  resetDispatchStore
} from "./dispatch-orchestrator";
import { createInMemoryFulfillmentRepositories } from "./fulfillment-repositories";
import { reduceUserOrderAction } from "./user-order-action-service";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  await resetDispatchStore();

  const checkoutRuntime = createDispatchOrchestrator({
    repositories: createInMemoryFulfillmentRepositories()
  });

  const checkoutOrder = await checkoutRuntime.createCheckoutOrder({
    taskProductId: "product-proposal",
    employerId: "employer-checkout",
    now: new Date("2026-05-26T02:00:00.000Z")
  });

  equal(checkoutOrder.order.orderStatus, "pending_payment");
  equal(checkoutOrder.order.paymentStatus, "unpaid");
  equal(checkoutOrder.order.workOrderStatus, "not_created");
  equal(checkoutOrder.order.amountInCents, 19900);

  const paidCheckout = await checkoutRuntime.markEscrowPaymentSucceeded({
    orderId: checkoutOrder.order.orderId
  });

  equal(paidCheckout.ok, true);
  if (paidCheckout.ok) {
    equal(paidCheckout.order.orderStatus, "awaiting_requirement");
    equal(paidCheckout.order.paymentStatus, "paid");
  }

  const repeatedPaidCheckout = await checkoutRuntime.markEscrowPaymentSucceeded({
    orderId: checkoutOrder.order.orderId,
    paymentId: checkoutOrder.payment.paymentId
  });
  equal(repeatedPaidCheckout.ok, true);
  if (repeatedPaidCheckout.ok) {
    equal(repeatedPaidCheckout.order.orderStatus, "awaiting_requirement");
    equal(repeatedPaidCheckout.order.paymentStatus, "paid");
    equal(repeatedPaidCheckout.payment?.status, "paid");
  }

  const failedAfterPaid = await checkoutRuntime.markEscrowPaymentFailed({
    orderId: checkoutOrder.order.orderId,
    paymentId: checkoutOrder.payment.paymentId
  });
  equal(failedAfterPaid.ok, true);
  if (failedAfterPaid.ok) {
    equal(failedAfterPaid.order.paymentStatus, "paid");
    equal(failedAfterPaid.payment?.status, "paid");
  }

  const submittedCheckout = await checkoutRuntime.submitRequirementAndDispatch({
    orderId: checkoutOrder.order.orderId,
    taskProductType: "项目报价方案",
    requirementFields: {
      clientNeed: "AI 客服落地方案",
      budget: "10 万以内",
      deadline: "本周五"
    },
    now: new Date("2026-05-26T02:05:00.000Z")
  });

  equal(submittedCheckout.ok, true);
  if (submittedCheckout.ok) {
    equal(submittedCheckout.order.orderStatus, "in_progress");
    equal(submittedCheckout.order.workOrderStatus, "in_progress");
    equal(submittedCheckout.order.requirement?.fields.clientNeed, "AI 客服落地方案");
    equal(submittedCheckout.worker.digitalWorkerId, "dw-official-copy-001");
    equal(submittedCheckout.dispatchPayload.platformWorkOrderId, submittedCheckout.workOrderId);
  }

  const repeatedRequirement = await checkoutRuntime.submitRequirementAndDispatch({
    orderId: checkoutOrder.order.orderId,
    taskProductType: "项目报价方案",
    requirementFields: {
      clientNeed: "重复点击不应重复处理"
    },
    now: new Date("2026-05-26T02:06:00.000Z")
  });
  equal(repeatedRequirement.ok, true);
  if (repeatedRequirement.ok && submittedCheckout.ok) {
    equal(repeatedRequirement.workOrderId, submittedCheckout.workOrderId);
    equal(repeatedRequirement.order.requirement?.fields.clientNeed, "AI 客服落地方案");
  }

  const listedWorkerRuntime = createDispatchOrchestrator({
    repositories: createInMemoryFulfillmentRepositories(),
    workerResolver: async (taskProductId) => {
      equal(taskProductId, "product-dw-listed-worker-001");
      return createRuntimeWorker({
        digitalWorkerId: "dw-listed-worker-001",
        ownerId: "owner-listed-001",
        dispatchUrl: "https://listed.example/agent/dispatch"
      });
    }
  });
  const listedWorkerOrder = await listedWorkerRuntime.createCheckoutOrder({
    taskProductId: "product-dw-listed-worker-001",
    employerId: "employer-checkout",
    now: new Date("2026-05-26T02:20:00.000Z")
  });
  const listedWorkerPaid = await listedWorkerRuntime.markEscrowPaymentSucceeded({
    orderId: listedWorkerOrder.order.orderId,
    paymentId: listedWorkerOrder.payment.paymentId
  });
  equal(listedWorkerPaid.ok, true);
  const listedWorkerDispatch = await listedWorkerRuntime.submitRequirementAndDispatch({
    orderId: listedWorkerOrder.order.orderId,
    taskProductType: "已上架数字员工服务",
    requirementFields: {
      taskGoal: "处理售后咨询",
      resultRequirement: "输出客服回复"
    },
    now: new Date("2026-05-26T02:25:00.000Z")
  });
  equal(listedWorkerDispatch.ok, true);
  if (listedWorkerDispatch.ok) {
    equal(listedWorkerDispatch.worker.digitalWorkerId, "dw-listed-worker-001");
    equal(listedWorkerDispatch.order.digitalWorkerId, "dw-listed-worker-001");
    equal(listedWorkerDispatch.order.ownerId, "owner-listed-001");
    equal(listedWorkerDispatch.adapterRequest.url, "https://listed.example/agent/dispatch");
    equal(listedWorkerDispatch.dispatchPayload.taskProductId, "product-dw-listed-worker-001");
  }

  const failedPaymentRepositories = createInMemoryFulfillmentRepositories();
  const failedPaymentRuntime = createDispatchOrchestrator({
    repositories: failedPaymentRepositories
  });
  const failedPaymentOrder = await failedPaymentRuntime.createCheckoutOrder({
    taskProductId: "product-title",
    employerId: "employer-checkout",
    now: new Date("2026-05-26T02:10:00.000Z")
  });
  const failedPayment = await failedPaymentRuntime.markEscrowPaymentFailed({
    orderId: failedPaymentOrder.order.orderId,
    paymentId: failedPaymentOrder.payment.paymentId
  });
  equal(failedPayment.ok, true);
  if (failedPayment.ok) {
    equal(failedPayment.order.orderStatus, "pending_payment");
    equal(failedPayment.order.paymentStatus, "failed");
    equal(failedPayment.payment?.status, "failed");
  }
  const blockedSubmit = await failedPaymentRuntime.submitRequirementAndDispatch({
    orderId: failedPaymentOrder.order.orderId,
    taskProductType: "商品标题优化",
    requirementFields: { product: "冻干猫粮" }
  });
  equal(blockedSubmit.ok, false);
  if (!blockedSubmit.ok) {
    equal(blockedSubmit.reason, "订单未完成托管支付，不能派单");
  }
  const blockedDispatch = await failedPaymentRepositories.dispatches.getByOrderId(failedPaymentOrder.order.orderId);
  equal(blockedDispatch, null);

  const created = await createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: {
      product: "冻干猫粮",
      tone: "真实、清楚"
    },
    employerId: "employer-001",
    now: new Date("2026-05-26T03:00:00.000Z")
  });

  equal(created.order.orderStatus, "in_progress");
  equal(created.order.workOrderStatus, "in_progress");
  equal(created.worker.digitalWorkerId, "dw-official-copy-001");
  equal(created.adapterRequest.url, "https://official.example/agents/copywriter/dispatch");
  equal(created.dispatchPayload.platformWorkOrderId, created.workOrderId);

  const userView = createUserDispatchView(created);
  equal(userView.orderNo, created.order.orderNo);
  equal(userView.statusLabel, "数字员工已开始执行");
  equal(userView.nextStep, "等待数字员工完成后进入平台质检");
  equal("adapterRequest" in userView, false);
  equal("dispatchPayload" in userView, false);
  equal("taskToken" in userView, false);
  equal(JSON.stringify(userView).includes("callbackUrl"), false);
  equal(JSON.stringify(userView).includes("dispatchUrl"), false);

  const listView = mapUserOrderListItem(created.order);
  equal(listView.orderNo, created.order.orderNo);
  equal(listView.statusLabel, "处理中");
  equal(listView.amountLabel, "¥39");

  const detailView = mapUserOrderDetail(created.order);
  equal(detailView.orderNo, created.order.orderNo);
  equal(detailView.requirementFields.some((field) => field.label === "product" && field.value === "冻干猫粮"), true);
  equal(detailView.actions.canConfirmComplete, false);
  equal(JSON.stringify(detailView).includes("task-token"), false);
  equal(JSON.stringify(detailView).includes("dispatchUrl"), false);
  equal(JSON.stringify(detailView).includes("adapterRequest"), false);

  const sensitiveDetailView = mapUserOrderDetail({
    ...created.order,
    requirement: {
      id: "req-sensitive",
      submittedAt: "2026-05-26T03:00:00.000Z",
      fields: {
        product: "冻干猫粮",
        taskToken: "task-token-secret",
        callbackUrl: "https://platform.example/api/agent-callbacks",
        workOrderId: created.workOrderId,
        adapter: "n8n"
      }
    },
    deliveries: [{
      id: "delivery-sensitive",
      submittedAt: "2026-05-26T06:00:00.000Z",
      summary: "已生成任务结果",
      text: "完整内容包含 callback token workflow interface",
      structuredResult: {
        title: "冻干猫粮高蛋白优选",
        secretRef: "secret:n8n",
        signature: "sig",
        externalRunId: created.externalRunId,
        workOrderId: created.workOrderId
      },
      links: [
        "https://result.example/public",
        "https://internal.example/callback?token=secret"
      ],
      attachments: [{
        id: "att-sensitive",
        name: "result.txt",
        url: "https://internal.example/signed?token=secret",
        mimeType: "text/plain"
      }]
    }]
  });
  const sensitiveJson = JSON.stringify(sensitiveDetailView);
  for (const forbidden of ["task-token", "callback", "workOrderId", "externalRunId", "secretRef", "signature", "adapter", "n8n", "token=secret", "workflow", "interface"]) {
    equal(sensitiveJson.includes(forbidden), false);
  }
  equal(sensitiveDetailView.deliveries[0]?.text, "平台已隐藏内部信息");

  const snapshot = await getDispatchOrder(created.order.orderId);
  equal(snapshot?.orderStatus, "in_progress");

  const snapshotByOrderNo = await getDispatchOrderByKey(created.order.orderNo);
  equal(snapshotByOrderNo?.orderId, created.order.orderId);

  const employerOrders = await listEmployerDispatchOrders("employer-001");
  equal(employerOrders.some((order) => order.orderId === created.order.orderId), true);

  const firstCallbackPayload = {
    platformWorkOrderId: created.workOrderId,
    externalRunId: created.externalRunId,
    status: "completed",
    delivery: {
      summary: "已生成 3 组商品标题",
      structuredResult: { titles: ["冻干猫粮高蛋白优选"] }
    },
    completedAt: "2026-05-26T06:00:00.000Z"
  } as const;
  const callback = await handleAgentCallback({
    orderId: created.order.orderId,
    callbackId: "cb-001",
    taskToken: created.taskToken,
    payload: firstCallbackPayload
  });

  equal(callback.ok, true);
  if (callback.ok) {
    equal(callback.order.orderStatus, "delivered_to_platform");
    equal(callback.order.qualityCheckStatus, "pending");
    equal(callback.order.deliveries.length, 1);
    const titles = callback.order.deliveries[0]?.structuredResult?.titles;
    equal(Array.isArray(titles), true);
    if (Array.isArray(titles)) {
      equal(titles[0], "冻干猫粮高蛋白优选");
    }
  }

  const repeatedCallback = await handleAgentCallback({
    orderId: created.order.orderId,
    callbackId: "cb-001",
    taskToken: created.taskToken,
    payload: firstCallbackPayload
  });
  equal(repeatedCallback.ok, true);
  if (repeatedCallback.ok) {
    equal(repeatedCallback.order.deliveries.length, 1);
  }

  const conflict = await handleAgentCallback({
    orderId: created.order.orderId,
    callbackId: "cb-001",
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      externalRunId: created.externalRunId,
      status: "completed",
      delivery: {
        summary: "同一 callbackId 的不同结果"
      },
      completedAt: "2026-05-26T06:00:01.000Z"
    }
  });

  equal(conflict.ok, false);
  if (!conflict.ok) {
    equal(conflict.category, "idempotency_conflict");
    equal(conflict.code, "CALLBACK_PAYLOAD_CONFLICT");
    const conflictJson = JSON.stringify(conflict);
    for (const forbidden of [
      created.taskToken,
      created.workOrderId,
      created.externalRunId,
      "同一 callbackId 的不同结果",
      "SELECT",
      "adapter-secret"
    ]) {
      equal(conflictJson.includes(forbidden), false);
    }
  }

  const repositories = createInMemoryFulfillmentRepositories();
  const firstRuntime = createDispatchOrchestrator({ repositories });
  const restartedRuntime = createDispatchOrchestrator({ repositories });

  const repositoryCreated = await firstRuntime.createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: {
      product: "猫砂盆",
      tone: "清楚"
    },
    employerId: "employer-002",
    now: new Date("2026-05-26T04:00:00.000Z")
  });

  const persistedDispatch = await repositories.dispatches.getByOrderId(repositoryCreated.order.orderId);
  equal(persistedDispatch?.workOrderId, repositoryCreated.workOrderId);
  equal(persistedDispatch?.taskToken, repositoryCreated.taskToken);
  equal(persistedDispatch?.externalRunId, repositoryCreated.externalRunId);

  const persistedOrder = await restartedRuntime.getDispatchOrder(repositoryCreated.order.orderId);
  equal(persistedOrder?.orderStatus, "in_progress");

  const appliedAfterRestart = await restartedRuntime.handleAgentCallback({
    orderId: repositoryCreated.order.orderId,
    callbackId: "cb-restart-001",
    taskToken: repositoryCreated.taskToken,
    payload: {
      platformWorkOrderId: repositoryCreated.workOrderId,
      externalRunId: repositoryCreated.externalRunId,
      status: "completed",
      delivery: {
        summary: "已完成标题优化"
      },
      completedAt: "2026-05-26T06:30:00.000Z"
    }
  });

  equal(appliedAfterRestart.ok, true);

  const duplicateAfterRestart = await firstRuntime.handleAgentCallback({
    orderId: repositoryCreated.order.orderId,
    callbackId: "cb-restart-001",
    taskToken: repositoryCreated.taskToken,
    payload: {
      platformWorkOrderId: repositoryCreated.workOrderId,
      externalRunId: repositoryCreated.externalRunId,
      status: "completed",
      delivery: {
        summary: "已完成标题优化"
      },
      completedAt: "2026-05-26T06:30:00.000Z"
    }
  });

  equal(duplicateAfterRestart.ok, true);

  const callbackReceipts = await repositories.callbacks.listByOrderId(repositoryCreated.order.orderId);
  equal(callbackReceipts.length, 1);
  equal(callbackReceipts[0]?.status, "applied");

  const invalidToken = await firstRuntime.handleAgentCallback({
    orderId: repositoryCreated.order.orderId,
    callbackId: "cb-invalid-token",
    taskToken: "wrong-token",
    payload: {
      platformWorkOrderId: repositoryCreated.workOrderId,
      externalRunId: repositoryCreated.externalRunId,
      status: "completed",
      completedAt: "2026-05-26T07:00:00.000Z"
    }
  });

  equal(invalidToken.ok, false);
  if (!invalidToken.ok) {
    equal(invalidToken.reason, "Invalid callback token");
  }

  const rejectedReceipts = await repositories.callbacks.listByOrderId(repositoryCreated.order.orderId);
  equal(rejectedReceipts.some((receipt) => receipt.callbackId === "cb-invalid-token" && receipt.status === "rejected"), true);

  const associationRuntime = createDispatchOrchestrator({ repositories: createInMemoryFulfillmentRepositories() });
  const associationCreated = await associationRuntime.createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: {
      product: "猫抓板"
    },
    employerId: "employer-association",
    now: new Date("2026-05-26T04:30:00.000Z")
  });

  const invalidWorkOrder = await associationRuntime.handleAgentCallback({
    orderId: associationCreated.order.orderId,
    callbackId: "cb-invalid-work-order",
    taskToken: associationCreated.taskToken,
    payload: {
      platformWorkOrderId: "wo-other",
      externalRunId: associationCreated.externalRunId,
      status: "completed",
      completedAt: "2026-05-26T07:05:00.000Z"
    }
  });
  equal(invalidWorkOrder.ok, false);
  if (!invalidWorkOrder.ok) {
    equal(invalidWorkOrder.reason, "Callback work order mismatch");
  }

  const invalidExternalRun = await associationRuntime.handleAgentCallback({
    orderId: associationCreated.order.orderId,
    callbackId: "cb-invalid-external-run",
    taskToken: associationCreated.taskToken,
    payload: {
      platformWorkOrderId: associationCreated.workOrderId,
      externalRunId: "run-other",
      status: "completed",
      completedAt: "2026-05-26T07:10:00.000Z"
    }
  });
  equal(invalidExternalRun.ok, false);
  if (!invalidExternalRun.ok) {
    equal(invalidExternalRun.reason, "Callback external run id mismatch");
  }

  const missingExternalRun = await associationRuntime.handleAgentCallback({
    orderId: associationCreated.order.orderId,
    callbackId: "cb-missing-external-run",
    taskToken: associationCreated.taskToken,
    payload: {
      platformWorkOrderId: associationCreated.workOrderId,
      status: "completed",
      completedAt: "2026-05-26T07:15:00.000Z"
    }
  });
  equal(missingExternalRun.ok, false);
  if (!missingExternalRun.ok) {
    equal(missingExternalRun.reason, "Callback external run id mismatch");
  }

  const permissionRepositories = createInMemoryFulfillmentRepositories();
  const permissionRuntime = createDispatchOrchestrator({ repositories: permissionRepositories });
  await permissionRepositories.orders.create({
    ...created.order,
    employerId: "employer-owner",
    orderStatus: "awaiting_acceptance",
    paymentStatus: "paid",
    qualityCheckStatus: "passed",
    deliveries: [{
      id: "delivery-permission-001",
      submittedAt: "2026-05-26T08:00:00.000Z",
      summary: "已生成任务结果"
    }]
  });
  const forbiddenUserAction = await permissionRuntime.applyUserOrderAction({
    orderKey: created.order.orderId,
    action: "confirm_complete",
    actorUserId: "employer-other"
  });
  equal(forbiddenUserAction.ok, false);
  if (!forbiddenUserAction.ok) {
    equal(forbiddenUserAction.reason, "订单不存在或你无权查看。");
  }

  const acceptanceSnapshot = {
    ...created.order,
    orderStatus: "awaiting_acceptance" as const,
    paymentStatus: "paid" as const,
    qualityCheckStatus: "passed" as const,
    deliveries: [{
      id: "delivery-test-001",
      submittedAt: "2026-05-26T08:00:00.000Z",
      summary: "已生成任务结果",
      text: "这里是完整任务结果。",
      structuredResult: {
        titles: ["冻干猫粮高蛋白优选"],
        risk: "无明显风险"
      }
    }]
  };
  const acceptanceView = mapUserOrderDetail(acceptanceSnapshot);
  equal(acceptanceView.actions.canConfirmComplete, true);
  equal(acceptanceView.actions.canRequestRevision, true);
  equal(acceptanceView.actions.canRequestRefund, true);
  equal(acceptanceView.canInspectDeliveries, true);
  equal(acceptanceView.deliveries[0]?.status, "质检通过");
  equal(acceptanceView.deliveries[0]?.structuredFields.some((field) => field.label === "titles"), true);

  const revisionView = mapUserOrderDetail({
    ...acceptanceSnapshot,
    orderStatus: "revision_requested",
    workOrderStatus: "revision_in_progress",
    revisionRequests: [{
      id: "revision-view-001",
      requestedAt: "2026-05-26T08:10:00.000Z",
      reason: "标题语气需要更稳重",
      status: "pending"
    }]
  });
  equal(revisionView.statusLabel, "修改中");
  equal(revisionView.actions.canConfirmComplete, false);
  equal(revisionView.canInspectDeliveries, true);

  const completedView = mapUserOrderDetail({
    ...acceptanceSnapshot,
    orderStatus: "completed",
    aftersalesStatus: "active",
    settlementStatus: "after_sale"
  });
  equal(completedView.statusLabel, "已完成");
  equal(completedView.nextStep, "评价交付");
  equal(completedView.canInspectDeliveries, true);
  equal(completedView.actions.canSubmitReview, true);

  const completed = reduceUserOrderAction(acceptanceSnapshot, {
    action: "confirm_complete",
    actorUserId: acceptanceSnapshot.employerId,
    now: new Date("2026-05-26T08:05:00.000Z")
  });
  equal(completed.ok, true);
  if (completed.ok) {
    equal(completed.order.orderStatus, "completed");
    equal(completed.order.aftersalesStatus, "active");
    equal(completed.order.settlementStatus, "after_sale");
    equal(completed.order.auditLogs[0]?.action, "confirm_complete");
  }

  const revision = reduceUserOrderAction(acceptanceSnapshot, {
    action: "request_revision",
    actorUserId: acceptanceSnapshot.employerId,
    reason: "标题语气需要更稳重",
    now: new Date("2026-05-26T08:10:00.000Z")
  });
  equal(revision.ok, true);
  if (revision.ok) {
    equal(revision.order.orderStatus, "revision_requested");
    equal(revision.order.workOrderStatus, "revision_in_progress");
    equal(revision.order.revisionRequests.length, 1);
    equal(revision.order.revisionRequests[0]?.reason, "标题语气需要更稳重");
  }

  const refund = reduceUserOrderAction(acceptanceSnapshot, {
    action: "request_refund",
    actorUserId: acceptanceSnapshot.employerId,
    reason: "结果与需求不一致",
    now: new Date("2026-05-26T08:15:00.000Z")
  });
  equal(refund.ok, true);
  if (refund.ok) {
    equal(refund.order.orderStatus, "refund_requested");
    equal(refund.order.refundStatus, "requested");
    equal(refund.order.settlementStatus, "blocked");
    equal(refund.order.refundCases[0]?.requestedAmountInCents, acceptanceSnapshot.amountInCents);
  }

  const missingReason = reduceUserOrderAction(acceptanceSnapshot, {
    action: "request_refund",
    actorUserId: acceptanceSnapshot.employerId
  });
  equal(missingReason.ok, false);
  if (!missingReason.ok) {
    equal(missingReason.reason, "请先填写申请原因。");
  }

  const qualityCheckingSnapshot = {
    ...acceptanceSnapshot,
    orderStatus: "delivered_to_platform" as const,
    qualityCheckStatus: "pending" as const
  };
  const qualityCheckingView = mapUserOrderDetail(qualityCheckingSnapshot);
  equal(qualityCheckingView.deliveries[0]?.status, "平台质检中");
  equal(qualityCheckingView.canInspectDeliveries, false);

  const illegalConfirm = reduceUserOrderAction(qualityCheckingSnapshot, {
    action: "confirm_complete",
    actorUserId: acceptanceSnapshot.employerId
  });
  equal(illegalConfirm.ok, false);
  if (!illegalConfirm.ok) {
    equal(illegalConfirm.reason, "结果正在质检，通过后可验收。");
  }

  if (completed.ok) {
    const review = reduceUserOrderAction(completed.order, {
      action: "submit_review",
      actorUserId: acceptanceSnapshot.employerId,
      rating: 5,
      comment: "结果符合预期",
      now: new Date("2026-05-26T08:20:00.000Z")
    });
    equal(review.ok, true);
    if (review.ok) {
      equal(review.order.deliveryReviews?.[0]?.rating, 5);
      equal(review.order.deliveryReviews?.[0]?.comment, "结果符合预期");
      equal(review.order.auditLogs.at(-1)?.action, "submit_review");
    }

    const repeatedReview = review.ok ? reduceUserOrderAction(review.order, {
      action: "submit_review",
      actorUserId: acceptanceSnapshot.employerId,
      rating: 4
    }) : undefined;
    equal(repeatedReview?.ok, false);
  }
}

function createRuntimeWorker(input: {
  digitalWorkerId: string;
  ownerId: string;
  dispatchUrl: string;
}) {
  return {
    digitalWorkerId: input.digitalWorkerId,
    ownerId: input.ownerId,
    ownerAccess: {
      source: "invited_owner" as const,
      status: "approved" as const
    },
    listingStatus: "listed" as const,
    workingHours: {
      timezone: "Asia/Shanghai",
      weeklyWindows: [{ weekday: 1 as const, startTime: "00:00", endTime: "23:59" }]
    },
    capacity: {
      maxConcurrentTasks: 3,
      dailyTaskLimit: 20
    },
    endpoint: {
      dispatchUrl: input.dispatchUrl,
      callbackAuth: { type: "platform_signature" as const, keyId: "listed-key" },
      timeoutSeconds: 30,
      retryLimit: 2
    },
    adapter: {
      provider: "generic_http" as const,
      version: "2026-05-31",
      verificationStatus: "passed" as const,
      config: {
        provider: "generic_http" as const,
        dispatchUrl: input.dispatchUrl,
        callbackMode: "platform_callback" as const,
        auth: { type: "platform_signature" as const, keyId: "listed-key" }
      }
    },
    healthStatus: "healthy" as const,
    availabilityStatus: "available" as const,
    currentConcurrentTasks: 0,
    acceptedTasksToday: 0
  };
}

void main();
