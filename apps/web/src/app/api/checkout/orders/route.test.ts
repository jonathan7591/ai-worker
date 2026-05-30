import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../services/auth/session-service";
import { getDispatchOrder, resetDispatchStore } from "../../../../services/fulfillment/dispatch-orchestrator";
import { POST as createCheckoutOrderPost } from "./route";
import { POST as confirmPaymentPost } from "../payments/[paymentId]/confirm/route";
import { POST as submitRequirementPost } from "../../orders/[orderId]/requirements/route";

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

async function main() {
  await resetDispatchStore();

  const createResponse = await createCheckoutOrderPost(new Request("http://localhost/api/checkout/orders", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${authCookieName}=${createSessionToken("user-employer-001")}`
    },
    body: JSON.stringify({ taskProductId: "product-detail-copy", employerId: "attacker" })
  }));
  assert.equal(createResponse.status, 200);
  const created = await createResponse.json() as any;
  assert.equal(created.ok, true);
  assert.equal(created.order.orderStatus, "pending_payment");
  assert.equal(created.order.paymentStatus, "unpaid");

  const orderAfterCreate = await getDispatchOrder(created.order.orderId);
  assert.equal(orderAfterCreate?.employerId, "user-employer-001");
  assert.equal(orderAfterCreate?.workOrderStatus, "not_created");

  const confirmResponse = await confirmPaymentPost(new Request(`http://localhost${created.payment.confirmUrl}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${authCookieName}=${createSessionToken("user-employer-001")}`
    },
    body: JSON.stringify({ orderId: created.order.orderId, outcome: "success" })
  }), {
    params: Promise.resolve({ paymentId: created.payment.paymentId })
  });
  assert.equal(confirmResponse.status, 200);
  const confirmed = await confirmResponse.json() as any;
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.order.orderStatus, "awaiting_requirement");
  assert.equal(confirmed.order.paymentStatus, "paid");

  const orderAfterPayment = await getDispatchOrder(created.order.orderId);
  assert.equal(orderAfterPayment?.workOrderStatus, "not_created");

  const requirementResponse = await submitRequirementPost(new Request(`http://localhost/api/orders/${created.order.orderId}/requirements`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `${authCookieName}=${createSessionToken("user-employer-001")}`
    },
    body: JSON.stringify({
      taskProductType: "商品详情页文案生成",
      requirementFields: {
        taskGoal: "生成详情页文案",
        resultRequirement: "输出标题和卖点"
      }
    })
  }), {
    params: Promise.resolve({ orderId: created.order.orderId })
  });
  assert.equal(requirementResponse.status, 200);
  const submitted = await requirementResponse.json() as any;
  assert.equal(submitted.ok, true);
  assert.equal(submitted.order.orderStatus, "in_progress");

  const orderAfterRequirement = await getDispatchOrder(created.order.orderId);
  assert.equal(orderAfterRequirement?.requirement?.fields.taskGoal, "生成详情页文案");
  assert.equal(orderAfterRequirement?.workOrderStatus, "in_progress");
}
