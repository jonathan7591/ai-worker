import {
  createCursorPage,
  decodeCursor,
  encodeCursor,
  getCursorPageLimit
} from "./cursor-pagination";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

const cursor = encodeCursor({
  sortAt: "2026-05-26T06:00:00.000Z",
  id: "order-001"
});

equal(decodeCursor(cursor)?.id, "order-001");
equal(getCursorPageLimit(undefined), 20);
equal(getCursorPageLimit(0), 1);
equal(getCursorPageLimit(500), 100);

const page = createCursorPage([
  { orderId: "order-003", createdAt: "2026-05-26T06:02:00.000Z" },
  { orderId: "order-002", createdAt: "2026-05-26T06:01:00.000Z" },
  { orderId: "order-001", createdAt: "2026-05-26T06:01:00.000Z" }
], { pageSize: 2 }, (item) => ({
  sortAt: item.createdAt,
  id: item.orderId
}));

equal(page.items.length, 2);
equal(page.hasNextPage, true);
equal(decodeCursor(page.nextCursor)?.id, "order-002");
