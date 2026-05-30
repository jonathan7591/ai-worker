"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { BetaApplicationAction } from "../../../services/beta-applications/beta-application-service";

interface AdminBetaApplicationActionsProps {
  applicationId: string;
  status: string;
}

export function AdminBetaApplicationActions({ applicationId, status }: AdminBetaApplicationActionsProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [activeAction, setActiveAction] = useState<BetaApplicationAction | null>(null);
  const [isPending, startTransition] = useTransition();
  const isClosed = status !== "pending_review";

  function submit(action: BetaApplicationAction) {
    startTransition(async () => {
      setActiveAction(action);
      setMessage("");
      const response = await fetch(`/api/admin/beta-applications/${encodeURIComponent(applicationId)}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, note: note.trim() })
      });
      const payload = await response.json().catch(() => null) as {
        ok?: boolean;
        reason?: string;
        application?: { status?: string };
      } | null;

      if (!response.ok || !payload?.ok) {
        setMessage(payload?.reason ?? "审核操作失败。");
        setActiveAction(null);
        return;
      }

      setMessage(payload.application?.status === "approved" ? "已通过内测申请。" : "已驳回内测申请。");
      setNote("");
      setActiveAction(null);
      router.refresh();
    });
  }

  return (
    <div className="admission-actions admission-actions--review">
      <textarea
        disabled={isClosed || isPending}
        onChange={(event) => setNote(event.target.value)}
        placeholder="审核备注，可记录开通批次、驳回原因或后续跟进人。"
        rows={3}
        value={note}
      />
      <div>
        <button disabled={isClosed || isPending} onClick={() => submit("approve")} type="button">
          {isPending && activeAction === "approve" ? <Loader2 size={15} /> : <CheckCircle2 size={15} />}
          通过内测
        </button>
        <button disabled={isClosed || isPending} onClick={() => submit("reject")} type="button">
          {isPending && activeAction === "reject" ? <Loader2 size={15} /> : <XCircle size={15} />}
          驳回
        </button>
      </div>
      {isClosed ? <span>已完成审核</span> : null}
      {message ? <p>{message}</p> : null}
    </div>
  );
}
