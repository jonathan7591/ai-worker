"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, PauseCircle, PlayCircle, SlidersHorizontal } from "lucide-react";
import type { OwnerWorkerListItem } from "../../../services/fulfillment/owner-workbench-read-model";
import type { OwnerWorkerAction } from "../../../services/fulfillment/owner-worker-action-service";

interface OwnerWorkerActionsProps {
  worker: OwnerWorkerListItem;
}

export function OwnerWorkerActions({ worker }: OwnerWorkerActionsProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"capacity" | "pause" | "resume" | null>(null);
  const [message, setMessage] = useState("");
  const [capacityTier, setCapacityTier] = useState(getCapacityTier(worker.maxConcurrentTasks, worker.dailyTaskLimit));
  const [isPending, startTransition] = useTransition();
  const paused = worker.listingStatusLabel === "暂停接单";
  const canChangeAccepting = worker.verificationStatus === "passed" && ["listed", "paused"].includes(worker.listingStatus);
  const canChangeCapacity = worker.verificationStatus === "passed";
  const pauseActionLabel = paused ? "恢复接单" : "暂停接单";

  function submit(action: OwnerWorkerAction) {
    startTransition(async () => {
      setMessage("");
      const body: Record<string, unknown> = { action };
      if (action === "update_capacity") {
        body.capacity = {
          tier: capacityTier
        };
      }
      const response = await fetch(`/api/studio/agents/${encodeURIComponent(worker.digitalWorkerId)}/actions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      const payload = await response.json();
      setMessage(response.ok && payload.ok ? payload.message : payload.reason ?? "操作未完成");
      if (response.ok && payload.ok) {
        setMode(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="owner-agent-table__actions owner-worker-actions">
      {canChangeAccepting ? (
        <button type="button" onClick={() => setMode(paused ? "resume" : "pause")}>
          {paused ? <PlayCircle size={15} /> : <PauseCircle size={15} />}
          {pauseActionLabel}
        </button>
      ) : (
        <p className="owner-worker-action-disabled">审核通过并上架后可调整接单状态</p>
      )}
      <button type="button" disabled={!canChangeCapacity} onClick={() => setMode("capacity")}><SlidersHorizontal size={15} />调整容量</button>
      {!canChangeCapacity ? <p className="owner-worker-action-disabled">待审核期间暂不可调整容量</p> : null}
      {mode === "pause" ? (
        <div className="owner-worker-action-form">
          <p>暂停后不会再接收新任务，已派发任务仍需继续处理。</p>
          <button disabled={isPending} onClick={() => submit("pause_accepting")} type="button">
            {isPending ? <Loader2 size={15} /> : <PauseCircle size={15} />}
            确认暂停
          </button>
        </div>
      ) : null}
      {mode === "resume" ? (
        <div className="owner-worker-action-form">
          <p>恢复后将按工作时间和容量继续参与匹配。</p>
          <button disabled={isPending} onClick={() => submit("resume_accepting")} type="button">
            {isPending ? <Loader2 size={15} /> : <PlayCircle size={15} />}
            确认恢复
          </button>
        </div>
      ) : null}
      {mode === "capacity" ? (
        <div className="owner-worker-action-form">
          <div className="owner-action-tier-grid" role="radiogroup" aria-label="容量档位">
            {capacityTierOptions.map((option) => (
              <button
                key={option.value}
                className={capacityTier === option.value ? "owner-action-tier owner-action-tier--active" : "owner-action-tier"}
                type="button"
                onClick={() => setCapacityTier(option.value)}
                aria-pressed={capacityTier === option.value}
              >
                <strong>{option.label}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </div>
          <button disabled={isPending} onClick={() => submit("update_capacity")} type="button">
            {isPending ? <Loader2 size={15} /> : <CheckCircle2 size={15} />}
            保存容量
          </button>
        </div>
      ) : null}
      {message ? <p className="owner-worker-action-result">{message}</p> : null}
    </div>
  );
}

const capacityTierOptions = [
  { value: "low", label: "低容量", detail: "1 并发 / 日限 5" },
  { value: "standard", label: "标准", detail: "2 并发 / 日限 10" },
  { value: "high", label: "高容量", detail: "5 并发 / 日限 30" },
  { value: "enterprise", label: "企业", detail: "10 并发 / 日限 100" }
];

function getCapacityTier(maxConcurrentTasks: number, dailyTaskLimit: number): string {
  return capacityTierOptions.find((option) => {
    if (option.value === "low") return maxConcurrentTasks <= 1 && dailyTaskLimit <= 5;
    if (option.value === "standard") return maxConcurrentTasks <= 2 && dailyTaskLimit <= 10;
    if (option.value === "high") return maxConcurrentTasks <= 5 && dailyTaskLimit <= 30;
    return maxConcurrentTasks <= 10 && dailyTaskLimit <= 100;
  })?.value ?? "standard";
}
