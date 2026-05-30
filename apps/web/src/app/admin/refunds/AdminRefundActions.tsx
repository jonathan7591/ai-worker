"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  XCircle,
  type LucideIcon
} from "lucide-react";
import type { AdminOrderAction } from "../../../services/fulfillment/admin-order-action-service";

interface AdminRefundActionsProps {
  orderNo: string;
  amountInCents: number;
}

const actions: Array<{
  action: AdminOrderAction;
  label: string;
  placeholder: string;
  icon: LucideIcon;
  primary?: boolean;
}> = [
  { action: "start_arbitration", label: "平台介入", placeholder: "说明平台介入原因和需要核对的证据", icon: ShieldAlert, primary: true },
  { action: "freeze_settlement", label: "冻结结算", placeholder: "说明冻结结算原因和解除条件", icon: Ban },
  { action: "approve_full_refund", label: "全额退款", placeholder: "说明全额退款依据、责任归属和结算处理", icon: CheckCircle2 },
  { action: "reject_refund", label: "驳回退款", placeholder: "说明驳回退款依据和已核对证据", icon: XCircle }
];

export function AdminRefundActions({ amountInCents, orderNo }: AdminRefundActionsProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [activeAction, setActiveAction] = useState<AdminOrderAction | null>(null);
  const [selectedAction, setSelectedAction] = useState<AdminOrderAction>("start_arbitration");
  const [reason, setReason] = useState("");
  const [partialRefundYuan, setPartialRefundYuan] = useState(String(Math.floor(amountInCents / 200)));
  const [isPending, startTransition] = useTransition();
  const partialRefundAmount = Math.round(Number(partialRefundYuan || 0) * 100);
  const selected = selectedAction === "approve_partial_refund"
    ? {
        action: "approve_partial_refund" as AdminOrderAction,
        label: "部分退款",
        placeholder: "说明部分退款金额依据、责任归属和结算处理",
        icon: CheckCircle2
      }
    : actions.find((item) => item.action === selectedAction) ?? actions[0];

  function runAction() {
    startTransition(async () => {
      setMessage("");
      setActiveAction(selected.action);
      const body: Record<string, unknown> = { action: selected.action, reason: reason.trim() };
      if (selected.action === "approve_partial_refund") {
        body.refundAmountInCents = partialRefundAmount;
      }
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderNo)}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      const payload = await response.json();
      setActiveAction(null);
      setMessage(response.ok && payload.ok ? payload.message : payload.reason ?? "操作未完成");
      if (response.ok && payload.ok) {
        setReason("");
        router.refresh();
      }
    });
  }

  return (
    <div className="admin-queue-actions refund-actions" aria-label={`${orderNo} 处理动作`}>
      {actions.map((item) => {
        const Icon = item.icon;
        const loading = isPending && activeAction === item.action;
        return (
          <button
            className={item.primary ? "primary" : undefined}
            disabled={isPending}
            key={item.action}
            onClick={() => setSelectedAction(item.action)}
            type="button"
          >
            {loading ? <Loader2 size={15} /> : <Icon size={15} />}
            {item.label}
          </button>
        );
      })}
      <button
        disabled={isPending}
        onClick={() => setSelectedAction("approve_partial_refund")}
        type="button"
        title={`当前部分退款金额 ${formatCny(partialRefundAmount)}`}
      >
        {isPending && activeAction === "approve_partial_refund" ? <Loader2 size={15} /> : <CheckCircle2 size={15} />}
        部分退款 {formatCny(partialRefundAmount)}
      </button>
      <div className="refund-action-form">
        <div>
          <strong>{selected.label}</strong>
          <span>填写处理原因后提交</span>
        </div>
        {selected.action === "approve_partial_refund" ? (
          <label>
            <span>退款金额</span>
            <input
              inputMode="decimal"
              min="1"
              step="1"
              type="number"
              value={partialRefundYuan}
              onChange={(event) => setPartialRefundYuan(event.target.value)}
            />
          </label>
        ) : null}
        <label>
          <span>处理原因</span>
          <textarea
            onChange={(event) => setReason(event.target.value)}
            placeholder={selected.placeholder}
            rows={3}
            value={reason}
          />
        </label>
        <button className="primary" disabled={isPending || !reason.trim()} onClick={runAction} type="button">
          {isPending && activeAction === selected.action ? <Loader2 size={15} /> : <CheckCircle2 size={15} />}
          提交结论
        </button>
      </div>
      {message ? <p className="refund-action-result">{message}</p> : null}
    </div>
  );
}

function formatCny(amountInCents: number): string {
  if (amountInCents % 100 === 0) {
    return `¥${(amountInCents / 100).toLocaleString("zh-CN")}`;
  }

  return `¥${(amountInCents / 100).toLocaleString("zh-CN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2
  })}`;
}
