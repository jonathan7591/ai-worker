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
  const [maxConcurrentTasks, setMaxConcurrentTasks] = useState(String(worker.maxConcurrentTasks));
  const [dailyTaskLimit, setDailyTaskLimit] = useState(String(worker.dailyTaskLimit));
  const [isPending, startTransition] = useTransition();
  const paused = worker.listingStatusLabel === "暂停接单";
  const pauseActionLabel = paused ? "恢复接单" : "暂停接单";

  function submit(action: OwnerWorkerAction) {
    startTransition(async () => {
      setMessage("");
      const body: Record<string, unknown> = { action };
      if (action === "update_capacity") {
        body.capacity = {
          maxConcurrentTasks: Number(maxConcurrentTasks),
          dailyTaskLimit: Number(dailyTaskLimit)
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
      <button type="button" onClick={() => setMode(paused ? "resume" : "pause")}>
        {paused ? <PlayCircle size={15} /> : <PauseCircle size={15} />}
        {pauseActionLabel}
      </button>
      <button type="button" onClick={() => setMode("capacity")}><SlidersHorizontal size={15} />调整容量</button>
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
          <label>
            <span>并发数</span>
            <input
              inputMode="numeric"
              min="1"
              max="50"
              type="number"
              value={maxConcurrentTasks}
              onChange={(event) => setMaxConcurrentTasks(event.target.value)}
            />
          </label>
          <label>
            <span>每日上限</span>
            <input
              inputMode="numeric"
              min="1"
              max="500"
              type="number"
              value={dailyTaskLimit}
              onChange={(event) => setDailyTaskLimit(event.target.value)}
            />
          </label>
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
