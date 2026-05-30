"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCursorPageLimit = getCursorPageLimit;
exports.encodeCursor = encodeCursor;
exports.decodeCursor = decodeCursor;
exports.createCursorPage = createCursorPage;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
function getCursorPageLimit(pageSize) {
    const normalized = pageSize ?? DEFAULT_PAGE_SIZE;
    return Math.min(Math.max(normalized, 1), MAX_PAGE_SIZE);
}
function encodeCursor(cursor) {
    return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}
function decodeCursor(cursor) {
    if (!cursor)
        return undefined;
    const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (!decoded.sortAt || !decoded.id) {
        throw new Error("Invalid cursor");
    }
    return decoded;
}
function createCursorPage(rows, input, getCursor) {
    const limit = getCursorPageLimit(input.pageSize);
    const items = rows.slice(0, limit);
    const hasNextPage = rows.length > limit;
    const nextItem = hasNextPage ? items[items.length - 1] : undefined;
    return {
        items,
        hasNextPage,
        nextCursor: nextItem ? encodeCursor(getCursor(nextItem)) : undefined
    };
}
