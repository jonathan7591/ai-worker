"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import type { AdminOrderListItem } from "../../services/fulfillment/admin-order-read-model";
import type { CursorPageResult } from "../../services/fulfillment/cursor-pagination";

interface AdminOrderQueueProps {
  initialPage: CursorPageResult<AdminOrderListItem>;
}

const orderStatusOptions = [
  { label: "全部订单", value: "" },
  { label: "处理中", value: "in_progress" },
  { label: "待质检", value: "delivered_to_platform" },
  { label: "退款中", value: "refund_requested" }
];

const workStatusOptions = [
  { label: "全部工单", value: "" },
  { label: "执行中", value: "in_progress" },
  { label: "已回传", value: "delivered" },
  { label: "执行失败", value: "failed" }
];

export function AdminOrderQueue({ initialPage }: AdminOrderQueueProps) {
  const [orderStatus, setOrderStatus] = useState("");
  const [workOrderStatus, setWorkOrderStatus] = useState("");
  const [page, setPage] = useState(initialPage);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const activeFilterCount = useMemo(
    () => [orderStatus, workOrderStatus].filter(Boolean).length,
    [orderStatus, workOrderStatus]
  );

  function loadOrders(next: { cursor?: string; orderStatus?: string; workOrderStatus?: string }) {
    startTransition(async () => {
      setError("");
      const params = new URLSearchParams({ pageSize: "3" });
      if (next.cursor) params.set("cursor", next.cursor);
      if (next.orderStatus) params.set("orderStatus", next.orderStatus);
      if (next.workOrderStatus) params.set("workOrderStatus", next.workOrderStatus);

      const response = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store"
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        setError(data.reason ?? "订单队列加载失败");
        return;
      }

      setPage({
        items: data.items,
        hasNextPage: data.hasNextPage,
        nextCursor: data.nextCursor
      });
    });
  }

  function applyOrderStatus(value: string) {
    setOrderStatus(value);
    loadOrders({ orderStatus: value, workOrderStatus });
  }

  function applyWorkStatus(value: string) {
    setWorkOrderStatus(value);
    loadOrders({ orderStatus, workOrderStatus: value });
  }

  function resetFilters() {
    setOrderStatus("");
    setWorkOrderStatus("");
    loadOrders({});
  }

  return (
    <section className="admin-ops-panel admin-ops-panel--wide">
      <div className="section-head section-head--compact admin-order-queue-head">
        <div>
          <h2>待处理订单</h2>
          <p>优先处理会影响雇主验收和拥有者结算的订单。</p>
        </div>
        <a className="guild-secondary" href="/admin/orders/ORD-260526-1024">进入订单详情</a>
      </div>

      <div className="admin-order-filters" aria-label="订单筛选">
        <SegmentedControl
          label="订单状态"
          onChange={applyOrderStatus}
          options={orderStatusOptions}
          value={orderStatus}
        />
        <SegmentedControl
          label="工单状态"
          onChange={applyWorkStatus}
          options={workStatusOptions}
          value={workOrderStatus}
        />
        {activeFilterCount > 0 ? (
          <button className="admin-order-filter-reset" onClick={resetFilters} type="button">清除筛选</button>
        ) : null}
      </div>

      {error ? <p className="admin-order-queue-error">{error}</p> : null}

      <div className="admin-ops-order-list" aria-busy={isPending}>
        {page.items.length > 0 ? page.items.map((order) => (
          <article className={`admin-ops-order-item admin-ops-order-item--${order.riskLevel}`} key={order.orderId}>
            <div className="admin-ops-order-main">
              <span>{order.orderNo}</span>
              <strong>{order.taskTitle ?? order.taskProductId}</strong>
              <p>{order.employerName ?? order.employerId} · {order.workerName ?? "待匹配数字员工"}</p>
            </div>
            <em>{order.priorityReason} · {order.waitTimeLabel}</em>
            <strong className="admin-ops-order-money">{formatCny(order.amountInCents)}</strong>
            <a href={`/admin/orders/${order.orderNo}`}>{order.nextAction}</a>
          </article>
        )) : (
          <div className="admin-order-empty">
            <strong>{activeFilterCount > 0 ? "当前筛选无结果" : "暂无待处理订单"}</strong>
            <p>{activeFilterCount > 0 ? "清除筛选后可查看全部订单。" : "新的退款、质检和异常订单会出现在这里。"}</p>
          </div>
        )}
      </div>

      <div className="admin-order-pagination">
        <span>{isPending ? <Loader2 size={14} /> : null}当前显示 {page.items.length} 单</span>
        <button
          disabled={!page.hasNextPage || isPending}
          onClick={() => loadOrders({ cursor: page.nextCursor, orderStatus, workOrderStatus })}
          type="button"
        >
          下一页
        </button>
      </div>
    </section>
  );
}

function SegmentedControl({
  label,
  onChange,
  options,
  value
}: {
  label: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
  value: string;
}) {
  return (
    <div className="admin-order-segment">
      <span>{label}</span>
      <div>
        {options.map((option) => (
          <button
            aria-pressed={value === option.value}
            key={option.label}
            onClick={() => onChange(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function formatCny(amountInCents: number): string {
  return `¥${Math.round(amountInCents / 100).toLocaleString("zh-CN")}`;
}
