"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  GitBranch,
  Info,
  Loader2,
  MessageSquareWarning,
  ShieldAlert,
  type LucideIcon
} from "lucide-react";
import type {
  AdminOrderAction,
  AdminOrderActionOption
} from "../../../../services/fulfillment/admin-order-action-service";

interface AdminOrderActionsProps {
  actionOptions: AdminOrderActionOption[];
  amountInCents: number;
  canDispatchOrder: boolean;
  orderNo: string;
  nextAction: string;
}

type LocalAdminOrderAction = AdminOrderAction | "dispatch";

const platformActions: Array<{
  action: LocalAdminOrderAction;
  label: string;
  description: string;
  icon: LucideIcon;
  tone: "primary" | "secondary";
  requiresDefaultPartialRefund?: boolean;
}> = [
  { action: "dispatch", label: "后台派单", description: "由后台为待派单订单安排数字员工。", icon: GitBranch, tone: "primary" },
  { action: "request_reassignment", label: "改派数字员工", description: "将订单退回待派单池，由后台重新安排数字员工。", icon: GitBranch, tone: "primary" },
  { action: "quality_failed", label: "质检驳回", description: "记录结果不通过原因，阻止进入雇主验收。", icon: MessageSquareWarning, tone: "secondary" },
  { action: "quality_passed", label: "质检通过", description: "放行结果，订单进入雇主验收。", icon: BadgeCheck, tone: "secondary" },
  { action: "start_arbitration", label: "平台介入", description: "把退款或争议转入平台仲裁。", icon: ShieldAlert, tone: "secondary" },
  { action: "freeze_settlement", label: "冻结结算", description: "暂停拥有者结算，等待风险复核。", icon: Ban, tone: "secondary" },
  { action: "approve_full_refund", label: "全额退款", description: "同意退还本期内测模拟托管金额。", icon: CheckCircle2, tone: "secondary" },
  { action: "approve_partial_refund", label: "部分退款", description: "同意退还部分内测模拟托管金额。", icon: CheckCircle2, tone: "secondary", requiresDefaultPartialRefund: true },
  { action: "reject_refund", label: "驳回退款", description: "驳回雇主退款申请并保留记录。", icon: ShieldAlert, tone: "secondary" },
  { action: "mark_settled", label: "标记结算", description: "确认模拟托管款进入结算完成状态。", icon: BadgeCheck, tone: "secondary" }
];

export function AdminOrderActions({ actionOptions, amountInCents, canDispatchOrder, nextAction, orderNo }: AdminOrderActionsProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [activeAction, setActiveAction] = useState<LocalAdminOrderAction | null>(null);
  const [selectedAction, setSelectedAction] = useState<LocalAdminOrderAction | null>(null);
  const [reason, setReason] = useState("");
  const [partialRefundYuan, setPartialRefundYuan] = useState(String(Math.floor(getDefaultPartialRefundAmount(amountInCents) / 100)));
  const [isPending, startTransition] = useTransition();
  const availableActionMap = new Map(actionOptions.map((item) => [item.action, item]));
  const visibleActions = platformActions
    .map((item) => ({
      ...item,
      option: item.action === "dispatch"
        ? {
          action: "dispatch",
          enabled: canDispatchOrder,
          label: "后台派单",
          reasonPlaceholder: "可选：记录本次派单依据",
          recommended: canDispatchOrder,
          requiresReason: false,
          riskTone: "normal" as const
        }
        : availableActionMap.get(item.action)
    }))
    .filter((item) => item.option?.enabled);
  const recommendedAction = visibleActions.find((item) => item.option?.recommended) ?? visibleActions[0];
  const selected = visibleActions.find((item) => item.action === (selectedAction ?? recommendedAction?.action));
  const RecommendedIcon = recommendedAction?.icon;
  const secondaryActions = visibleActions.filter((item) => item.action !== recommendedAction?.action);
  const disabledReasons = actionOptions.filter((item) => !item.enabled).slice(0, 2);
  const partialRefundAmount = Math.round(Number(partialRefundYuan || 0) * 100);

  function chooseAction(action: LocalAdminOrderAction) {
    setSelectedAction(action);
    setMessage("");
  }

  function runAction() {
    if (!selected) return;
    startTransition(async () => {
      setActiveAction(selected.action);
      setMessage("");
      const body: Record<string, unknown> = {
        action: selected.action,
        reason: reason.trim()
      };
      if (selected.requiresDefaultPartialRefund) {
        body.refundAmountInCents = partialRefundAmount;
      }
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderNo)}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setMessage(payload.reason ?? "操作未完成");
        setActiveAction(null);
        return;
      }

      setMessage(payload.message ?? "操作已提交");
      setActiveAction(null);
      setReason("");
      router.refresh();
    });
  }

  return (
    <section className="admin-order-detail-card admin-order-detail-actions">
      <span className="guild-kicker">平台操作</span>
      <h2>处理当前订单</h2>
      <p>{nextAction}。第一期内测为模拟托管支付，操作结果会写入审计记录并影响模拟结算状态。</p>
      {recommendedAction ? (
        <div className="admin-order-detail-recommended-action">
          <span>当前建议</span>
          <button
            className="guild-primary"
            disabled={isPending}
            onClick={() => chooseAction(recommendedAction.action)}
            type="button"
          >
            {isPending && activeAction === recommendedAction.action
              ? <Loader2 size={17} />
              : RecommendedIcon ? <RecommendedIcon size={17} /> : null}
            {recommendedAction.requiresDefaultPartialRefund
              ? `${recommendedAction.label} ${formatCny(partialRefundAmount)}`
              : recommendedAction.label}
          </button>
          <small>{recommendedAction.description}</small>
        </div>
      ) : (
        <div className="admin-order-detail-no-actions">
          <strong>当前无需平台动作</strong>
          <span>订单处于只读或等待对方处理阶段。</span>
        </div>
      )}
      {secondaryActions.length > 0 ? (
        <div className="admin-order-detail-action-list">
          {secondaryActions.map((item) => {
          const Icon = item.icon;
          const isLoading = isPending && activeAction === item.action;
          return (
            <button
              className={item.tone === "primary" ? "guild-secondary" : "guild-secondary"}
              disabled={isPending}
              key={item.action}
              onClick={() => chooseAction(item.action)}
              type="button"
            >
              {isLoading ? <Loader2 size={17} /> : <Icon size={17} />}
              {item.requiresDefaultPartialRefund ? `${item.label} ${formatCny(partialRefundAmount)}` : item.label}
              <small>{item.description}</small>
            </button>
          );
          })}
        </div>
      ) : null}
      {selected ? (
        <div className={`admin-order-action-form admin-order-action-form--${selected.option?.riskTone ?? "normal"}`}>
          <div>
            <strong>{selected.label}</strong>
            <span>{selected.description}</span>
            <span>{selected.option?.requiresReason ? "必须填写处理原因" : "可补充处理说明"}</span>
          </div>
          {selected.requiresDefaultPartialRefund ? (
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
              placeholder={selected.option?.reasonPlaceholder}
              rows={4}
              value={reason}
            />
          </label>
          <button
            className="guild-primary"
            disabled={isPending || (selected.option?.requiresReason && !reason.trim())}
            onClick={runAction}
            type="button"
          >
            {isPending && activeAction === selected.action ? <Loader2 size={17} /> : <CheckCircle2 size={17} />}
            提交处理
          </button>
        </div>
      ) : null}
      {disabledReasons.length > 0 ? (
        <div className="admin-order-detail-disabled-actions">
          {disabledReasons.map((item) => (
            <span key={item.action}><Info size={14} />{item.label}：{item.disabledReason}</span>
          ))}
        </div>
      ) : null}
      {message ? <p className="admin-order-action-result">{message}</p> : null}
    </section>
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

function getDefaultPartialRefundAmount(amountInCents: number): number {
  return Math.max(1, Math.floor(amountInCents / 2));
}
