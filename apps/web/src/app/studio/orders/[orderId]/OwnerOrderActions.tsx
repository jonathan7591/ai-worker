"use client";

import { Loader2, MessageSquareText, SendHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface OwnerOrderActionsProps {
  orderKey: string;
  latestMaterialRequest?: {
    message: string;
    status: string;
    answer?: string;
  };
  hasDeliveries: boolean;
}

export function OwnerOrderActions({
  orderKey,
  latestMaterialRequest,
  hasDeliveries
}: OwnerOrderActionsProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [deliveryText, setDeliveryText] = useState("");
  const [pendingAction, setPendingAction] = useState<"material" | "delivery" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submitMaterialRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) {
      setError("请填写需要补充的资料。");
      return;
    }

    setPendingAction("material");
    setNotice(null);
    setError(null);
    try {
      const response = await fetch(`/api/studio/orders/${encodeURIComponent(orderKey)}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request_more_material",
          message
        })
      });
      const payload = await response.json().catch(() => null) as { ok?: boolean; message?: string; reason?: string } | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.reason ?? "操作没有成功，请稍后重试。");
        return;
      }
      setMessage("");
      setNotice(payload.message ?? "补充资料请求已发送。");
      router.refresh();
    } catch {
      setError("操作没有成功，请稍后重试。");
    } finally {
      setPendingAction(null);
    }
  }

  async function submitDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deliveryText.trim()) {
      setError("请填写交付结果。");
      return;
    }

    setPendingAction("delivery");
    setNotice(null);
    setError(null);
    try {
      const response = await fetch(`/api/studio/orders/${encodeURIComponent(orderKey)}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit_delivery",
          message: deliveryText
        })
      });
      const payload = await response.json().catch(() => null) as { ok?: boolean; message?: string; reason?: string } | null;
      if (!response.ok || !payload?.ok) {
        setError(payload?.reason ?? "交付没有成功，请稍后重试。");
        return;
      }
      setDeliveryText("");
      setNotice(payload.message ?? "交付结果已提交，等待平台质检。");
      router.refresh();
    } catch {
      setError("交付没有成功，请稍后重试。");
    } finally {
      setPendingAction(null);
    }
  }

  const materialPending = pendingAction === "material";
  const deliveryPending = pendingAction === "delivery";

  return (
    <section className="owner-panel owner-order-actions">
      <h2>运行处理</h2>
      {latestMaterialRequest ? (
        <div className="owner-material-request-status">
          <strong>{latestMaterialRequest.status === "answered" ? "雇主已补充" : "等待雇主补充"}</strong>
          <p>{latestMaterialRequest.message}</p>
          {latestMaterialRequest.answer ? <span>{latestMaterialRequest.answer}</span> : null}
        </div>
      ) : null}
      <form className="owner-material-request-form" onSubmit={submitMaterialRequest}>
        <label htmlFor="owner-material-message">请求补充资料</label>
        <textarea
          disabled={Boolean(pendingAction) || latestMaterialRequest?.status === "requested"}
          id="owner-material-message"
          onChange={(event) => setMessage(event.target.value)}
          placeholder="例如：请补充商品规格、目标人群或参考链接。"
          rows={4}
          value={message}
        />
        <button
          className="guild-primary"
          disabled={Boolean(pendingAction) || latestMaterialRequest?.status === "requested"}
          type="submit"
        >
          {materialPending ? <Loader2 size={17} /> : <MessageSquareText size={17} />}
          发送请求
        </button>
      </form>
      {!hasDeliveries ? (
        <form className="owner-delivery-editor" onSubmit={submitDelivery}>
          <label htmlFor="owner-delivery-result">
            <span>提交交付结果</span>
            <textarea
              disabled={Boolean(pendingAction)}
              id="owner-delivery-result"
              onChange={(event) => setDeliveryText(event.target.value)}
              placeholder="第一行填写交付摘要，后续粘贴完整结果、链接或说明。"
              rows={6}
              value={deliveryText}
            />
          </label>
          <button className="guild-primary" disabled={Boolean(pendingAction)} type="submit">
            {deliveryPending ? <Loader2 size={17} /> : <SendHorizontal size={17} />}
            提交交付
          </button>
        </form>
      ) : null}
      {hasDeliveries ? <a className="guild-secondary" href="#owner-delivery-results">查看结果</a> : null}
      {notice ? <p className="order-detail-action-message">{notice}</p> : null}
      {error ? <p className="order-detail-action-error">{error}</p> : null}
    </section>
  );
}
