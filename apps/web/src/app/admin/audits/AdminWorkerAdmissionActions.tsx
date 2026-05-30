"use client";

import { CheckCircle2, Loader2, PlugZap, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type WorkerAdmissionAction = "run_test_dispatch" | "approve_listing";

interface AdminWorkerAdmissionActionsProps {
  workerId: string;
  nextLabel: string;
}

export function AdminWorkerAdmissionActions({ nextLabel, workerId }: AdminWorkerAdmissionActionsProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [activeAction, setActiveAction] = useState<WorkerAdmissionAction | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(action: WorkerAdmissionAction) {
    startTransition(async () => {
      setActiveAction(action);
      setMessage("");
      const response = await fetch(`/api/admin/agents/${encodeURIComponent(workerId)}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action })
      });
      const payload = await response.json().catch(() => null) as {
        ok?: boolean;
        reason?: string;
        message?: string;
      } | null;
      if (response.ok && payload?.ok) {
        setMessage(payload.message ?? "操作已提交。");
        router.refresh();
      } else {
        setMessage(payload?.reason ?? "接口待后端接入。");
      }
      setActiveAction(null);
    });
  }

  return (
    <div className="admission-actions admission-actions--worker">
      <button disabled={isPending} onClick={() => submit("run_test_dispatch")} type="button">
        {isPending && activeAction === "run_test_dispatch" ? <Loader2 size={15} /> : <PlugZap size={15} />}
        {nextLabel}
      </button>
      <button disabled={isPending} onClick={() => submit("approve_listing")} type="button">
        {isPending && activeAction === "approve_listing" ? <Loader2 size={15} /> : <CheckCircle2 size={15} />}
        通过上线
      </button>
      <a href={`/studio/agents?workerId=${encodeURIComponent(workerId)}`}>
        <Settings size={15} />
        查看配置
      </a>
      {message ? <p>{message}</p> : null}
    </div>
  );
}
