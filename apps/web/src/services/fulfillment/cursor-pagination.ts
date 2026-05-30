export interface CursorPageInput {
  pageSize?: number;
  cursor?: string;
}

export interface StableCursor {
  sortAt: string;
  id: string;
}

export interface CursorPageResult<TItem> {
  items: TItem[];
  nextCursor?: string;
  hasNextPage: boolean;
}

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_CURSOR_ID_LENGTH = 128;

export function getCursorPageLimit(pageSize: number | undefined): number {
  const normalized = Number.isFinite(pageSize) ? Math.trunc(pageSize as number) : DEFAULT_PAGE_SIZE;
  return Math.min(Math.max(normalized, 1), MAX_PAGE_SIZE);
}

export function encodeCursor(cursor: StableCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeCursor(cursor: string | undefined): StableCursor | undefined {
  if (!cursor) return undefined;
  let decoded: StableCursor;
  try {
    decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as StableCursor;
  } catch {
    throw new Error("Invalid cursor");
  }
  if (
    typeof decoded.sortAt !== "string" ||
    typeof decoded.id !== "string" ||
    !decoded.sortAt ||
    !decoded.id ||
    decoded.id.length > MAX_CURSOR_ID_LENGTH ||
    Number.isNaN(Date.parse(decoded.sortAt))
  ) {
    throw new Error("Invalid cursor");
  }
  return decoded;
}

export function createCursorPage<TItem>(
  rows: TItem[],
  input: CursorPageInput,
  getCursor: (item: TItem) => StableCursor
): CursorPageResult<TItem> {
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
