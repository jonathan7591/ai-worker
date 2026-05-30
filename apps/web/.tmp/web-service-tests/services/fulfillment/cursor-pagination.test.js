"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const cursor_pagination_1 = require("./cursor-pagination");
function equal(actual, expected) {
    if (actual !== expected) {
        throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
    }
}
const cursor = (0, cursor_pagination_1.encodeCursor)({
    sortAt: "2026-05-26T06:00:00.000Z",
    id: "order-001"
});
equal((0, cursor_pagination_1.decodeCursor)(cursor)?.id, "order-001");
equal((0, cursor_pagination_1.getCursorPageLimit)(undefined), 20);
equal((0, cursor_pagination_1.getCursorPageLimit)(0), 1);
equal((0, cursor_pagination_1.getCursorPageLimit)(500), 100);
const page = (0, cursor_pagination_1.createCursorPage)([
    { orderId: "order-003", createdAt: "2026-05-26T06:02:00.000Z" },
    { orderId: "order-002", createdAt: "2026-05-26T06:01:00.000Z" },
    { orderId: "order-001", createdAt: "2026-05-26T06:01:00.000Z" }
], { pageSize: 2 }, (item) => ({
    sortAt: item.createdAt,
    id: item.orderId
}));
equal(page.items.length, 2);
equal(page.hasNextPage, true);
equal((0, cursor_pagination_1.decodeCursor)(page.nextCursor)?.id, "order-002");
