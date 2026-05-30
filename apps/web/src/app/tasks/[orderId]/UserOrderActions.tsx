"use client";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquareText
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type {
  UserOrderAction,
  UserOrderActionOptions
} from "../../../services/fulfillment/user-order-action-service";

interface UserOrderActionsProps {
  orderKey: string;
  nextStep: string;
  hasDeliveries: boolean;
  canInspectDeliveries: boolean;
  actions: UserOrderActionOptions;
  latestMaterialRequest?: {
    message: string;
    status: string;
    answer?: string;
  };
}

type ReasonAction = Extract<UserOrderAction, "request_revision" | "request_refund">;

const reasonActionCopy: Record<ReasonAction, {
  title: string;
  placeholder: string;
  submitLabel: string;
}> = {
  request_revision: {
    title: "申请修改",
    placeholder: "请说明需要调整的地方，例如标题语气、缺少的信息或结果不符合的点。",
    submitLabel: "提交修改申请"
  },
  request_refund: {
    title: "申请退款",
    placeholder: "请说明退款原因，平台会根据订单记录处理。",
    submitLabel: "提交退款申请"
  }
};

export function UserOrderActions({
  orderKey,
  nextStep,
  hasDeliveries,
  canInspectDeliveries,
  actions,
  latestMaterialRequest
}: UserOrderActionsProps) {
  const router = useRouter();
  const [pendingAction, setPendingAction] = useState<UserOrderAction | null>(null);
  const [reasonAction, setReasonAction] = useState<ReasonAction | null>(null);
  const [reason, setReason] = useState("");
  const [supplement, setSupplement] = useState("");
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasAcceptanceActions = actions.canConfirmComplete || actions.canRequestRevision || actions.canRequestRefund;
  const canShowReview = actions.canSubmitReview;
  const canSubmitSupplement = latestMaterialRequest?.status === "requested";
  const helperText = actions.helperText || (hasDeliveries ? "当前订单暂不能进行此操作。" : "结果生成后，验收操作会在这里开放。");

  async function runAction(action: UserOrderAction, actionReason?: string) {
    setPendingAction(action);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(orderKey)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          action,
          reason: action === "submit_supplement_material" ? supplement : actionReason,
          rating: action === "submit_review" ? rating : undefined,
          comment: action === "submit_review" ? reviewComment : undefined
        })
      });
      const payload = await response.json().catch(() => null) as { ok?: boolean; message?: string; reason?: string } | null;

      if (!response.ok || !payload?.ok) {
        setError(toUserError(payload?.reason));
        return;
      }

      setReason("");
      setSupplement("");
      setReasonAction(null);
      setReviewComment("");
      setMessage(payload.message ?? "操作已提交。");
      router.refresh();
    } catch {
      setError("操作没有成功，请稍后重试。");
    } finally {
      setPendingAction(null);
    }
  }

  function submitReasonAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reasonAction) return;
    if (!reason.trim()) {
      setError("请先填写申请原因。");
      return;
    }

    void runAction(reasonAction, reason);
  }

  function openReasonAction(action: ReasonAction) {
    setReasonAction((current) => current === action ? null : action);
    setReason("");
    setMessage(null);
    setError(null);
  }

  const copy = reasonAction ? reasonActionCopy[reasonAction] : null;

  return (
    <section className="task-card order-detail-card order-detail-actions">
      <span className="guild-kicker">下一步</span>
      <h2>{actions.primaryActionLabel || nextStep}</h2>
      <p>{helperText}</p>
      {latestMaterialRequest ? (
        <div className="order-detail-reason-box">
          <label htmlFor="order-supplement-material">
            {canSubmitSupplement ? "需要补充资料" : "补充资料记录"}
          </label>
          <p>{latestMaterialRequest.message}</p>
          {canSubmitSupplement ? (
            <>
              <textarea
                id="order-supplement-material"
                onChange={(event) => setSupplement(event.target.value)}
                placeholder="请补充数字员工需要的信息，例如规格、参考链接或目标人群。"
                rows={4}
                value={supplement}
              />
              <button
                className="guild-primary"
                disabled={pendingAction !== null}
                onClick={() => {
                  if (!supplement.trim()) {
                    setError("请先填写补充资料。");
                    return;
                  }
                  void runAction("submit_supplement_material");
                }}
                type="button"
              >
                {pendingAction === "submit_supplement_material" ? <Loader2 size={16} /> : null}
                提交补充资料
              </button>
            </>
          ) : latestMaterialRequest.answer ? <span>{latestMaterialRequest.answer}</span> : null}
        </div>
      ) : null}
      {hasAcceptanceActions ? (
        <div className="order-detail-action-list">
          {actions.canConfirmComplete ? (
            <button
              className="guild-primary"
              disabled={pendingAction !== null}
              onClick={() => void runAction("confirm_complete")}
              type="button"
            >
              {pendingAction === "confirm_complete" ? <Loader2 size={17} /> : <CheckCircle2 size={17} />}
              确认完成
            </button>
          ) : null}
          {actions.canRequestRevision ? (
            <button
              className="guild-secondary"
              disabled={pendingAction !== null}
              onClick={() => openReasonAction("request_revision")}
              type="button"
            >
              <MessageSquareText size={17} />
              申请修改
            </button>
          ) : null}
          {actions.canRequestRefund ? (
            <button
              className="guild-secondary order-detail-refund-button"
              disabled={pendingAction !== null}
              onClick={() => openReasonAction("request_refund")}
              type="button"
            >
              <AlertCircle size={17} />
              申请退款
            </button>
          ) : null}
        </div>
      ) : (
        <div className="order-detail-action-empty">
          {canInspectDeliveries ? <a className="guild-secondary" href="#order-delivery-preview">查看完整结果</a> : null}
          <span>{actions.disabledReason}</span>
        </div>
      )}

      {copy ? (
        <form className="order-detail-reason-box" onSubmit={submitReasonAction}>
          <label htmlFor="order-action-reason">{copy.title}原因</label>
          <textarea
            id="order-action-reason"
            onChange={(event) => setReason(event.target.value)}
            placeholder={copy.placeholder}
            rows={4}
            value={reason}
          />
          <div>
            <button className="guild-secondary" disabled={pendingAction !== null} onClick={() => setReasonAction(null)} type="button">
              取消
            </button>
            <button className="guild-primary" disabled={pendingAction !== null} type="submit">
              {pendingAction === reasonAction ? <Loader2 size={16} /> : null}
              {copy.submitLabel}
            </button>
          </div>
        </form>
      ) : null}

      {canShowReview ? (
        <form className="order-detail-review-box" onSubmit={(event) => {
          event.preventDefault();
          void runAction("submit_review");
        }}>
          <label>评价交付</label>
          <div className="order-detail-rating-control" aria-label="选择评分">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                aria-pressed={rating >= value}
                className={rating >= value ? "active" : ""}
                disabled={pendingAction !== null}
                key={value}
                onClick={() => setRating(value)}
                type="button"
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            onChange={(event) => setReviewComment(event.target.value)}
            placeholder="可以简单说说结果是否符合预期。"
            rows={3}
            value={reviewComment}
          />
          <button className="guild-primary" disabled={pendingAction !== null} type="submit">
            {pendingAction === "submit_review" ? <Loader2 size={16} /> : null}
            提交评价
          </button>
        </form>
      ) : null}

      {message ? <p className="order-detail-action-message">{message}</p> : null}
      {error ? <p className="order-detail-action-error">{error}</p> : null}
    </section>
  );
}

function toUserError(reason?: string): string {
  if (reason === "请先填写申请原因。") return reason;
  if (reason === "结果正在质检，通过后可验收。") return reason;
  if (reason === "任务结果生成后可操作。") return reason;
  if (reason === "订单已完成。") return reason;
  if (reason === "退款申请处理中，暂不能重复提交。") return reason;
  if (reason === "修改申请已提交，请等待处理。") return reason;
  if (reason === "预览订单暂不能操作，请先发布一个任务。") return reason;
  if (reason === "订单不存在或你无权查看。") return reason;
  if (reason === "当前订单已提交评价。") return reason;
  if (reason === "订单完成后才能评价。") return reason;
  if (reason === "请选择 1 到 5 星评价。") return reason;
  if (reason === "请先填写补充资料。") return reason;
  if (reason === "当前没有待补充资料。") return reason;
  return "操作没有成功，请稍后重试。";
}
