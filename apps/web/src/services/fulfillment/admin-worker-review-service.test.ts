import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  applyAdminWorkerReviewAction,
  listAdminWorkerReviewQueue,
  type AdminWorkerReviewDb
} from "./admin-worker-review-service";
import { submitOwnerWorkerListing } from "./owner-worker-listing-service";

async function main(): Promise<void> {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousStorePath = process.env.OWNER_WORKER_STORE_PATH;
  const dataDir = await mkdtemp(join(tmpdir(), "admin-worker-review-"));
  delete process.env.DATABASE_URL;
  process.env.OWNER_WORKER_STORE_PATH = join(dataDir, "workers.json");

  try {
    const submitted = await submitOwnerWorkerListing({
      ownerId: "invited-owner-001",
      actorUserId: "user-owner-invited-001",
      payload: validListingPayload()
    });
    assert.equal(submitted.ok, true);
    if (!submitted.ok) throw new Error("expected submitted worker");

    const approveBeforeTest = await applyAdminWorkerReviewAction({
      digitalWorkerId: submitted.digitalWorker.digitalWorkerId,
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "approve_listing",
      reason: "资料完整"
    });
    assert.equal(approveBeforeTest.ok, false);
    if (!approveBeforeTest.ok) {
      assert.equal(approveBeforeTest.status, 409);
      assert.equal(approveBeforeTest.reason, "测试派单未通过，不能上线。");
    }

    const testPass = await applyAdminWorkerReviewAction({
      digitalWorkerId: submitted.digitalWorker.digitalWorkerId,
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "run_test_dispatch",
      reason: "人工验证测试派单已返回标准结果",
      manualPass: true
    });
    assert.equal(testPass.ok, true);
    if (testPass.ok) {
      assert.equal(testPass.digitalWorker.adapterConfig.testStatus, "passed");
      assert.ok(testPass.digitalWorker.adapterConfig.testRunId);
    }

    const approve = await applyAdminWorkerReviewAction({
      digitalWorkerId: submitted.digitalWorker.digitalWorkerId,
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "approve_listing",
      reason: "资料完整"
    });
    assert.equal(approve.ok, true);
    if (approve.ok) {
      assert.equal(approve.simulated, true);
      assert.equal(approve.digitalWorker.listingStatus, "listed");
      assert.equal(approve.digitalWorker.verificationStatus, "passed");
      assert.ok(approve.taskProduct);
      assert.equal(approve.taskProduct.taskProductId, `product-${submitted.digitalWorker.digitalWorkerId}`);
      assert.equal(approve.taskProduct.basePriceCents, 9999);
    }

    const duplicateApprove = await applyAdminWorkerReviewAction({
      digitalWorkerId: submitted.digitalWorker.digitalWorkerId,
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "approve_listing"
    });
    assert.equal(duplicateApprove.ok, false);
    if (!duplicateApprove.ok) assert.equal(duplicateApprove.status, 409);

    const secondSubmitted = await submitOwnerWorkerListing({
      ownerId: "invited-owner-001",
      actorUserId: "user-owner-invited-001",
      payload: validListingPayload({ name: "待驳回数字员工" })
    });
    assert.equal(secondSubmitted.ok, true);
    if (!secondSubmitted.ok) throw new Error("expected second submitted worker");

    const reject = await applyAdminWorkerReviewAction({
      digitalWorkerId: secondSubmitted.digitalWorker.digitalWorkerId,
      actorUserId: "user-admin-001",
      actorRole: "admin",
      action: "reject",
      reason: "缺少交付样例"
    });
    assert.equal(reject.ok, true);
    if (reject.ok) {
      assert.equal(reject.digitalWorker.listingStatus, "unlisted");
      assert.equal(reject.digitalWorker.verificationStatus, "rejected");
      assert.equal(reject.taskProduct, undefined);
    }

    const db = createReviewDb();
    const dbApproveBeforeTest = await applyAdminWorkerReviewAction({
      digitalWorkerId: "dw-pending-001",
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "approve_listing"
    }, db);
    assert.equal(dbApproveBeforeTest.ok, false);
    if (!dbApproveBeforeTest.ok) assert.equal(dbApproveBeforeTest.status, 409);

    const dbTestPass = await applyAdminWorkerReviewAction({
      digitalWorkerId: "dw-pending-001",
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "run_test_dispatch",
      reason: "人工验证测试派单已返回标准结果",
      manualPass: true
    }, db);
    assert.equal(dbTestPass.ok, true);

    const failedDb = createReviewDb({
      digitalWorkerId: "dw-failed-001",
      adapterConfig: {
        provider: "generic_http",
        dispatchUrl: "https://agent.example/dispatch",
        callbackMode: "platform_callback",
        testStatus: "untested"
      }
    });
    const failedTest = await applyAdminWorkerReviewAction({
      digitalWorkerId: "dw-failed-001",
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "run_test_dispatch"
    }, failedDb);
    assert.equal(failedTest.ok, true);
    if (failedTest.ok) {
      assert.equal(failedTest.digitalWorker.adapterConfig.testStatus, "failed");
      assert.equal(failedTest.message, "测试派单未通过，请检查接入配置后重试。");
      assert.ok(String(failedTest.digitalWorker.adapterConfig.lastTestError).length > 0);
    }
    assert.equal(failedDb.auditInserts.at(-1)?.action, "test_worker_dispatch_failed");
    const failedQueue = await listAdminWorkerReviewQueue(failedDb);
    assert.equal(failedQueue.items[0]?.adapterTestStatus, "failed");
    assert.equal(failedQueue.items[0]?.adapter, "HTTP 接口接入");
    assert.equal(failedQueue.items[0]?.adapterStatus, "可自动测试 · 测试未通过");
    assert.ok(failedQueue.items[0]?.adapterLastTestAt);
    assert.ok(String(failedQueue.items[0]?.adapterLastTestSummary).length > 0);
    assert.equal(String(JSON.stringify(failedQueue.items)).includes("dispatchUrl"), false);
    assert.equal(String(JSON.stringify(failedQueue.items)).includes("adapterConfig"), false);

    const leakySummaryDb = createReviewDb({
      digitalWorkerId: "dw-leaky-summary-001",
      adapterConfig: {
        provider: "generic_http",
        dispatchUrl: "https://agent.example/dispatch",
        callbackMode: "platform_callback",
        testStatus: "failed",
        lastTestAt: "2026-05-31T10:00:00.000Z",
        lastTestError: "请求 https://agent.example/dispatch?token=secret-001 失败，secretRef=agent-secret callbackUrl=https://platform.example/callback"
      }
    });
    const leakySummaryQueue = await listAdminWorkerReviewQueue(leakySummaryDb);
    const leakySummary = String(leakySummaryQueue.items[0]?.adapterLastTestSummary);
    assert.equal(leakySummary.includes("https://agent.example/dispatch"), false);
    assert.equal(leakySummary.includes("token"), false);
    assert.equal(leakySummary.includes("secretRef"), false);
    assert.equal(leakySummary.includes("callbackUrl"), false);

    const approveAfterFailedTest = await applyAdminWorkerReviewAction({
      digitalWorkerId: "dw-failed-001",
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "approve_listing"
    }, failedDb);
    assert.equal(approveAfterFailedTest.ok, false);
    if (!approveAfterFailedTest.ok) assert.equal(approveAfterFailedTest.status, 409);

    const autoPassDb = createReviewDb({
      digitalWorkerId: "dw-auto-pass-001",
      adapterConfig: {
        provider: "generic_http",
        dispatchUrl: "https://agent.example/dispatch",
        callbackMode: "platform_callback",
        testStatus: "untested"
      }
    });
    const autoPass = await applyAdminWorkerReviewAction({
      digitalWorkerId: "dw-auto-pass-001",
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "run_test_dispatch",
      testExecutor: async () => ({
        ok: true,
        status: "accepted",
        externalRunId: "run-test-001"
      })
    }, autoPassDb);
    assert.equal(autoPass.ok, true);
    if (autoPass.ok) {
      assert.equal(autoPass.digitalWorker.adapterConfig.testStatus, "passed");
      assert.equal(autoPass.digitalWorker.adapterConfig.lastTestExternalRunId, "run-test-001");
    }

    const cozeQueueDb = createReviewDb({
      digitalWorkerId: "dw-coze-001",
      adapterConfig: {
        provider: "coze_workflow",
        externalWorkflowId: "wf-coze-001",
        callbackMode: "platform_callback",
        testStatus: "untested"
      }
    });
    const cozeQueue = await listAdminWorkerReviewQueue(cozeQueueDb);
    assert.equal(cozeQueue.items[0]?.adapter, "桥接服务接入");
    assert.equal(cozeQueue.items[0]?.adapterStatus, "可测试桥接 URL · 待测试派单");
    assert.equal(cozeQueue.items[0]?.next, "测试桥接 URL");

    const gatewayQueueDb = createReviewDb({
      digitalWorkerId: "dw-gateway-001",
      adapterConfig: {
        provider: "local_agent_gateway",
        gatewayEndpoint: "https://gateway.example/dispatch",
        callbackMode: "platform_callback",
        testStatus: "untested"
      }
    });
    const gatewayQueue = await listAdminWorkerReviewQueue(gatewayQueueDb);
    assert.equal(gatewayQueue.items[0]?.adapter, "Agent Gateway 接入");
    assert.equal(gatewayQueue.items[0]?.adapterStatus, "需要专项联调/人工复核 · 待测试派单");
    assert.equal(gatewayQueue.items[0]?.next, "专项联调复核");

    const dbApprove = await applyAdminWorkerReviewAction({
      digitalWorkerId: "dw-pending-001",
      actorUserId: "user-admin-001",
      actorRole: "operator",
      action: "approve_listing"
    }, db);
    assert.equal(dbApprove.ok, true);
    assert.equal(db.updates.at(-1)?.listingStatus, "listed");
    assert.equal(db.updates.at(-1)?.verificationStatus, "passed");
    assert.equal(db.taskProductInserts.length, 1);
    assert.equal(db.taskProductInserts[0]?.taskProductId, "product-dw-pending-001");
    assert.equal(db.taskProductInserts[0]?.basePriceCents, 12800);
    assert.equal(db.auditInserts.at(-1)?.action, "approve_worker_listing");
  } finally {
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousStorePath === undefined) delete process.env.OWNER_WORKER_STORE_PATH;
    else process.env.OWNER_WORKER_STORE_PATH = previousStorePath;
    await rm(dataDir, { recursive: true, force: true });
  }
}

function validListingPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "审核闭环数字员工",
    serviceCategory: "customer_service",
    taskScopes: ["私域咨询"],
    deliveryFormat: "structured_text",
    sampleDescription: "输出回复建议、风险提示和后续跟进标签。",
    workingDays: [1, 2, 3, 4, 5],
    startTime: "10:00",
    endTime: "18:00",
    capacityTier: "standard",
    adapterType: "platform_http",
    dispatchUrl: "https://agent.example/dispatch",
    ...overrides
  };
}

function createReviewDb(overrides: Partial<{
  digitalWorkerId: string;
  adapterConfig: Record<string, unknown>;
}> = {}): AdminWorkerReviewDb & {
  updates: any[];
  taskProductInserts: any[];
  auditInserts: any[];
} {
  const updates: any[] = [];
  const taskProductInserts: any[] = [];
  const auditInserts: any[] = [];
  const pendingWorker = {
    digitalWorkerId: overrides.digitalWorkerId ?? "dw-pending-001",
    ownerId: "owner-test",
    name: "待审核服务",
    serviceCategory: "customer_service",
    listingStatus: "unlisted",
    verificationStatus: "pending",
    workingHours: { timezone: "Asia/Shanghai", weeklyWindows: [] },
    capacity: { maxConcurrentTasks: 2, dailyTaskLimit: 10 },
    adapterConfig: overrides.adapterConfig ?? {
      provider: "platform_http",
      adapterType: "platform_http",
      dispatchUrl: "https://agent.example/dispatch",
      callbackMode: "platform_callback",
      testStatus: "untested",
      basePriceCents: 12800
    }
  };
  let currentWorker = pendingWorker;

  let selectCount = 0;
  return {
    updates,
    taskProductInserts,
    auditInserts,
    select(selection?: Record<string, unknown>) {
      const isTaskProductLookup = Object.keys(selection ?? {}).length === 1 && Object.prototype.hasOwnProperty.call(selection ?? {}, "taskProductId");
      return {
        from() {
          return {
            where() {
              return {
                limit() {
                  if (isTaskProductLookup) return Promise.resolve([]);
                  selectCount += 1;
                  return Promise.resolve([currentWorker]);
                },
                orderBy() {
                  return {
                    limit() {
                      selectCount += 1;
                      return Promise.resolve([currentWorker]);
                    }
                  };
                }
              };
            }
          };
        }
      };
    },
    update() {
      return {
        set(values: any) {
          updates.push(values);
          currentWorker = { ...currentWorker, ...values };
          return { where: () => Promise.resolve() };
        }
      };
    },
    insert() {
      return {
        values(value: any) {
          if (value.action) auditInserts.push(value);
          else taskProductInserts.push(value);
          return Promise.resolve();
        }
      };
    },
    async transaction(callback) {
      return callback(this);
    }
  };
}

void main();
