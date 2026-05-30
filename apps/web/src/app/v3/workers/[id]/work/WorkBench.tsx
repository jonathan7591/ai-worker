"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "../../../_components/Avatar";
import { MoneyText } from "../../../_components/MoneyText";
import type { Worker } from "../../../_data/types";
import { ChatPanel } from "./ChatPanel";
import { FormPanel } from "./FormPanel";
import styles from "./work.module.css";

export function WorkBench({ worker }: { worker: Worker }) {
  const [trialLeft, setTrialLeft] = useState(worker.pricing.trial);
  const [walletBalance] = useState(0);

  const consumeOneRun = () => {
    setTrialLeft((n) => Math.max(0, n - 1));
  };

  const noTrial = trialLeft === 0;

  return (
    <main className={styles.main}>
      <div className={styles.workArea}>
        <div className={styles.topBar}>
          <Link href={`/v3/workers/${worker.id}`} className={styles.back}>
            ← 返回 {worker.name} 的档案
          </Link>
          <div className={styles.topRight}>
            {worker.pricing.trial > 0 ? (
              <span className={styles.trialChip}>
                剩余试岗 <strong>{trialLeft}</strong> 次
              </span>
            ) : null}
            <Link href="/v3/me" className={styles.walletChip}>
              工资账户 <MoneyText amount={walletBalance} size="sm" />
              <span className={styles.recharge}>充值</span>
            </Link>
          </div>
        </div>

        <div className={styles.workerHeader}>
          <Avatar text={worker.name[0]} bg={worker.bg} size="md" />
          <div className={styles.workerHeaderInfo}>
            <div className={styles.workerLabel}>你正在请</div>
            <div className={styles.workerNameRow}>
              <span className={styles.workerName}>{worker.name}</span>
              <span className={styles.workerNo}>{worker.workerNo}</span>
              <span className={styles.workerJob}>{worker.jobTitle}</span>
            </div>
            <div className={styles.workerLabel}>帮你做事</div>
          </div>
        </div>

        {worker.form === "form" ? (
          <FormPanel worker={worker} trialLeft={trialLeft} onRun={consumeOneRun} />
        ) : (
          <ChatPanel worker={worker} trialLeft={trialLeft} onRun={consumeOneRun} />
        )}

        {noTrial && worker.pricing.trial > 0 ? (
          <div className={styles.upgradeCard}>
            <div className={styles.upgradeText}>
              <strong>试岗已结束</strong>
              <p>觉得 {worker.name} 干得不错？继续雇佣吧</p>
            </div>
            <div className={styles.upgradeOptions}>
              <button className={styles.upgradeBtn} type="button">
                <span>按次工作</span>
                <MoneyText amount={worker.pricing.perRun} unit="/次" size="md" tone="brand" />
              </button>
              {worker.pricing.monthly ? (
                <button className={`${styles.upgradeBtn} ${styles.upgradeBtnPrimary}`} type="button">
                  <span>月薪雇佣</span>
                  <MoneyText
                    amount={worker.pricing.monthly.price}
                    unit={`/月 含 ${worker.pricing.monthly.quota} 次`}
                    size="md"
                  />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
