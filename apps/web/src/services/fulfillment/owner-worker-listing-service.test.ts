import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listOwnerWorkers } from "./owner-workbench-read-model";
import {
  submitOwnerWorkerListing,
  validateOwnerWorkerListingInput
} from "./owner-worker-listing-service";

async function main(): Promise<void> {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousStorePath = process.env.OWNER_WORKER_STORE_PATH;
  const dataDir = await mkdtemp(join(tmpdir(), "owner-worker-listing-"));
  delete process.env.DATABASE_URL;
  process.env.OWNER_WORKER_STORE_PATH = join(dataDir, "workers.json");

  try {
    const missing = validateOwnerWorkerListingInput({
      name: "",
      serviceCategory: "social_seed_content",
      taskScopes: ["种草笔记"],
      deliveryFormat: "image_text",
      sampleDescription: "示例交付需要包含标题、正文和标签。",
      workingDays: [1, 3, 5],
      startTime: "10:00",
      endTime: "18:00",
      capacityTier: "low",
      adapterType: "platform_http"
    });
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.reason.includes("名称"), true);

    const invalidCapacity = validateOwnerWorkerListingInput({
      name: "测试数字员工",
      serviceCategory: "social_seed_content",
      taskScopes: ["种草笔记"],
      deliveryFormat: "image_text",
      sampleDescription: "示例交付需要包含标题、正文和标签。",
      workingDays: [1, 2, 3, 4, 5],
      startTime: "10:00",
      endTime: "18:00",
      capacityTier: "standard",
      dispatchUrl: "https://example.com/dispatch",
      adapterType: "platform_http"
    });
    assert.equal(invalidCapacity.ok, true);
    if (invalidCapacity.ok) {
      assert.equal(invalidCapacity.value.maxConcurrentTasks, 2);
      assert.equal(invalidCapacity.value.dailyTaskLimit, 10);
    }

    const missingN8nWebhook = validateOwnerWorkerListingInput(validPayload({
      adapterType: "webhook_n8n",
      dispatchUrl: "",
      productionWebhookUrl: ""
    }));
    assert.equal(missingN8nWebhook.ok, false);
    if (!missingN8nWebhook.ok) assert.equal(missingN8nWebhook.reason, "n8n Webhook 需要填写生产 Webhook URL。");

    const freeformDelivery = validateOwnerWorkerListingInput(validPayload({
      deliveryFormat: "随便写一个交付格式"
    }));
    assert.equal(freeformDelivery.ok, false);
    if (!freeformDelivery.ok) assert.equal(freeformDelivery.reason, "请选择平台支持的交付格式。");

    const freeformHours = validateOwnerWorkerListingInput({
      ...validPayload(),
      workingDays: [],
      startTime: "",
      endTime: ""
    });
    assert.equal(freeformHours.ok, false);
    if (!freeformHours.ok) assert.equal(freeformHours.reason, "请至少选择一个可接单日期。");

    const invalidTimeRange = validateOwnerWorkerListingInput(validPayload({
      startTime: "18:00",
      endTime: "10:00"
    }));
    assert.equal(invalidTimeRange.ok, false);
    if (!invalidTimeRange.ok) assert.equal(invalidTimeRange.reason, "服务开始时间必须早于结束时间。");

    const invalidCapacityTier = validateOwnerWorkerListingInput(validPayload({
      capacityTier: "unlimited",
      maxConcurrentTasks: 99,
      dailyTaskLimit: 999
    }));
    assert.equal(invalidCapacityTier.ok, false);
    if (!invalidCapacityTier.ok) assert.equal(invalidCapacityTier.reason, "请选择平台支持的容量档位。");

    const submitted = await submitOwnerWorkerListing({
      ownerId: "invited-owner-001",
      actorUserId: "user-owner-invited-001",
      payload: validPayload()
    });
    assert.equal(submitted.ok, true);
    if (submitted.ok) {
      assert.equal(submitted.simulated, true);
      assert.equal(submitted.digitalWorker.listingStatus, "unlisted");
      assert.equal(submitted.digitalWorker.verificationStatus, "pending");
      assert.equal(submitted.digitalWorker.name, "私域客服数字员工");
    }

    const workers = await listOwnerWorkers("invited-owner-001");
    const created = workers.find((worker) => worker.digitalWorkerId === (submitted.ok ? submitted.digitalWorker.digitalWorkerId : ""));
    assert.equal(created?.name, "私域客服数字员工");
    assert.equal(created?.listingStatus, "unlisted");
    assert.equal(created?.verificationStatus, "pending");
    assert.deepEqual(created?.taskScopes, ["私域咨询", "售后跟进"]);

    const insertCalls: any[] = [];
    const dbResult = await submitOwnerWorkerListing({
      ownerId: "official-owner",
      actorUserId: "user-owner-official",
      payload: validPayload({ name: "数据库审核数字员工" })
    }, {
      async transaction(callback: (tx: any) => Promise<void>) {
        await callback({
          insert(table: unknown) {
            return {
              values(value: any) {
                insertCalls.push({ table, value });
                return Promise.resolve();
              }
            };
          }
        });
      }
    });
    assert.equal(dbResult.ok, true);
    assert.equal(insertCalls.length, 2);
    const insertedWorker = insertCalls[0]?.value;
    const auditEntry = insertCalls[1]?.value;
    assert.equal(insertedWorker.listingStatus, "unlisted");
    assert.equal(insertedWorker.verificationStatus, "pending");
    assert.equal(insertedWorker.adapterConfig.status, "pending_platform_review");
    assert.equal(insertedWorker.adapterConfig.adapterType, "platform_http");
    assert.equal(insertedWorker.adapterConfig.deliveryFormat, "structured_text");
    assert.equal(insertedWorker.workingHours.label, "周一至周五 10:00-18:00");
    assert.deepEqual(insertedWorker.workingHours.weeklyWindows, [
      { weekday: 1, startTime: "10:00", endTime: "18:00" },
      { weekday: 2, startTime: "10:00", endTime: "18:00" },
      { weekday: 3, startTime: "10:00", endTime: "18:00" },
      { weekday: 4, startTime: "10:00", endTime: "18:00" },
      { weekday: 5, startTime: "10:00", endTime: "18:00" }
    ]);
    assert.equal(insertedWorker.capacity.tier, "standard");
    assert.equal(insertedWorker.capacity.maxConcurrentTasks, 2);
    assert.equal(insertedWorker.capacity.dailyTaskLimit, 10);
    assert.equal(JSON.stringify(insertedWorker.adapterConfig).includes("secret"), false);
    assert.equal(auditEntry.action, "submit_worker_listing");

    const n8nInsertCalls: any[] = [];
    const n8nResult = await submitOwnerWorkerListing({
      ownerId: "official-owner",
      actorUserId: "user-owner-official",
      payload: validPayload({
        name: "n8n 数字员工",
        adapterType: "webhook_n8n",
        dispatchUrl: "",
        productionWebhookUrl: "https://n8n.example/webhook/task"
      })
    }, {
      async transaction(callback: (tx: any) => Promise<void>) {
        await callback({
          insert(table: unknown) {
            return {
              values(value: any) {
                n8nInsertCalls.push({ table, value });
                return Promise.resolve();
              }
            };
          }
        });
      }
    });
    assert.equal(n8nResult.ok, true);
    assert.equal(n8nInsertCalls[0]?.value.adapterConfig.provider, "webhook_n8n");
    assert.equal(n8nInsertCalls[0]?.value.adapterConfig.productionWebhookUrl, "https://n8n.example/webhook/task");

    const cozeInsertCalls: any[] = [];
    const cozeResult = await submitOwnerWorkerListing({
      ownerId: "official-owner",
      actorUserId: "user-owner-official",
      payload: validPayload({
        name: "Coze 数字员工",
        integrationMode: "bridge",
        bridgePlatform: "coze",
        adapterType: "generic_http",
        dispatchUrl: "https://bridge.example.com/dispatch",
        externalAppId: "app-coze-001",
        externalWorkflowId: "wf-coze-001",
        externalBaseUrl: "https://api.coze.cn"
      })
    }, {
      async transaction(callback: (tx: any) => Promise<void>) {
        await callback({
          insert(table: unknown) {
            return {
              values(value: any) {
                cozeInsertCalls.push({ table, value });
                return Promise.resolve();
              }
            };
          }
        });
      }
    });
    assert.equal(cozeResult.ok, true);
    assert.equal(cozeInsertCalls[0]?.value.adapterConfig.provider, "generic_http");
    assert.equal(cozeInsertCalls[0]?.value.adapterConfig.integrationMode, "bridge");
    assert.equal(cozeInsertCalls[0]?.value.adapterConfig.bridgePlatform, "coze");
    assert.equal(cozeInsertCalls[0]?.value.adapterConfig.dispatchUrl, "https://bridge.example.com/dispatch");
    assert.equal(cozeInsertCalls[0]?.value.adapterConfig.externalWorkflowId, "wf-coze-001");
    assert.equal(cozeInsertCalls[0]?.value.adapterConfig.testStatus, "untested");

    const bridgeInsertCalls: any[] = [];
    const bridgeResult = await submitOwnerWorkerListing({
      ownerId: "official-owner",
      actorUserId: "user-owner-official",
      payload: validPayload({
        name: "桥接服务数字员工",
        integrationMode: "bridge",
        bridgePlatform: "coze",
        adapterType: "",
        dispatchUrl: "https://bridge.example.com/dispatch",
        externalAppId: "app-bridge-001",
        externalWorkflowId: "wf-bridge-001",
        externalBaseUrl: "https://api.coze.cn"
      })
    }, {
      async transaction(callback: (tx: any) => Promise<void>) {
        await callback({
          insert(table: unknown) {
            return {
              values(value: any) {
                bridgeInsertCalls.push({ table, value });
                return Promise.resolve();
              }
            };
          }
        });
      }
    });
    assert.equal(bridgeResult.ok, true);
    assert.equal(bridgeInsertCalls[0]?.value.adapterConfig.integrationMode, "bridge");
    assert.equal(bridgeInsertCalls[0]?.value.adapterConfig.provider, "generic_http");
    assert.equal(bridgeInsertCalls[0]?.value.adapterConfig.dispatchUrl, "https://bridge.example.com/dispatch");
    assert.equal(bridgeInsertCalls[0]?.value.adapterConfig.bridgePlatform, "coze");
    assert.equal(bridgeInsertCalls[0]?.value.adapterConfig.externalWorkflowId, "wf-bridge-001");

    const missingBridgeUrl = validateOwnerWorkerListingInput(validPayload({
      integrationMode: "bridge",
      bridgePlatform: "dify",
      adapterType: "",
      dispatchUrl: ""
    }));
    assert.equal(missingBridgeUrl.ok, false);
    if (!missingBridgeUrl.ok) assert.equal(missingBridgeUrl.reason, "桥接服务需要填写 HTTPS 接收地址。");

    const gatewayInsertCalls: any[] = [];
    const gatewayResult = await submitOwnerWorkerListing({
      ownerId: "official-owner",
      actorUserId: "user-owner-official",
      payload: validPayload({
        name: "网关数字员工",
        integrationMode: "gateway",
        adapterType: "",
        dispatchUrl: "",
        gatewayEndpoint: "https://gateway.example.com/dispatch",
        gatewayScope: "只允许访问客户授权的店铺后台"
      })
    }, {
      async transaction(callback: (tx: any) => Promise<void>) {
        await callback({
          insert(table: unknown) {
            return {
              values(value: any) {
                gatewayInsertCalls.push({ table, value });
                return Promise.resolve();
              }
            };
          }
        });
      }
    });
    assert.equal(gatewayResult.ok, true);
    assert.equal(gatewayInsertCalls[0]?.value.adapterConfig.integrationMode, "gateway");
    assert.equal(gatewayInsertCalls[0]?.value.adapterConfig.provider, "local_agent_gateway");
    assert.equal(gatewayInsertCalls[0]?.value.adapterConfig.gatewayEndpoint, "https://gateway.example.com/dispatch");
    assert.equal(gatewayInsertCalls[0]?.value.adapterConfig.gatewayScope, "只允许访问客户授权的店铺后台");
  } finally {
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousStorePath === undefined) delete process.env.OWNER_WORKER_STORE_PATH;
    else process.env.OWNER_WORKER_STORE_PATH = previousStorePath;
    await rm(dataDir, { recursive: true, force: true });
  }
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "私域客服数字员工",
    serviceCategory: "customer_service",
    taskScopes: ["私域咨询", "售后跟进"],
    deliveryFormat: "structured_text",
    sampleDescription: "根据用户问题输出回复建议和跟进标签。",
    workingDays: [1, 2, 3, 4, 5],
    startTime: "10:00",
    endTime: "18:00",
    capacityTier: "standard",
    adapterType: "platform_http",
    dispatchUrl: "https://example.com/dispatch",
    ...overrides
  };
}

void main();
