"use client";

import { useState, useEffect } from "react";
import { 
  Download, 
  RotateCcw, 
  ThumbsDown, 
  FileText, 
  ChevronRight, 
  Image as ImageIcon,
  CheckCircle2,
  Clock,
  Play,
  Check,
  Zap
} from "lucide-react";
import type { Worker, WorkerField } from "../../../_data/types";
import styles from "./work.module.css";

type Phase = "filling" | "running" | "done";

type Result = {
  id: string;
  ts: string;
  summary: string;
  cards: { kind: "image" | "text"; title: string; content: string }[];
};

const tsNow = () => {
  const d = new Date();
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
};

// 一键抄作业模板数据
const WORKER_TEMPLATES: Record<string, { label: string; values: Record<string, string> }[]> = {
  "ec-001": [
    { label: "女款春装海报图", values: { category: "服装", style: "海报感" } },
    { label: "美妆新年主图", values: { category: "美妆", style: "节日主图" } },
    { label: "蓝牙耳机白底图", values: { category: "数码", style: "简约白底" } }
  ],
  "ec-003": [
    { label: "红油面皮爆款种草", values: { name: "红油面皮", platform: "小红书", audience: "年轻吃货" } },
    { label: "防晒霜电商标题", values: { name: "逆龄防晒霜", platform: "淘宝", audience: "爱美上班族" } }
  ],
  "ct-012": [
    { label: "机械键盘 60s 评测", values: { topic: "机械键盘", duration: "60 秒", platform: "抖音", position: "办公解压", tone: "严谨" } },
    { label: "哑光口红新品口播", values: { topic: "哑光口红", duration: "15 秒", platform: "快手", position: "日常约会", tone: "活泼" } }
  ],
  "of-002": [
    { label: "季度销售业绩汇报", values: { topic: "华东季度销售汇报", scene: "工作汇报", pages: "8", audience: "公司管理层" } },
    { label: "新风系统产品推介", values: { topic: "智能新风系统介绍", scene: "产品发布", pages: "12", audience: "代理商客户" } }
  ],
  "sv-001": [
    { label: "售后包裹破损退款", values: { scene: "售后破损", context: "老板，我的包裹收到漏了，瓶子碎了，能不能退款？" } },
    { label: "职业差评合理解释", values: { scene: "解释差评", context: "买回来味道好奇怪，怀疑是假货，客服态度还极差！" } }
  ]
};

function buildMockResult(worker: Worker, values: Record<string, string>): Result {
  const id = `r${Date.now()}`;
  if (worker.id === "ec-001") {
    return {
      id,
      ts: tsNow(),
      summary: `商品图×3 · ${values.category ?? "-"} · ${values.style ?? "-"}`,
      cards: [
        { kind: "image", title: "成品 1", content: worker.bg },
        { kind: "image", title: "成品 2", content: worker.bg },
        { kind: "image", title: "成品 3", content: worker.bg }
      ]
    };
  }
  if (worker.id === "ec-003") {
    return {
      id,
      ts: tsNow(),
      summary: `5 个标题方案 · ${values.platform ?? "-"}`,
      cards: [
        {
          kind: "text",
          title: "方案 A (痛点拦截)",
          content: `${values.name || "商品"}｜给${values.audience || "大家"}的真实建议：吃第一口就惊艳到了`
        },
        {
          kind: "text",
          title: "方案 B (背书宣发)",
          content: `真不是广告！${values.name || "商品"} 终于被我找到了，${values.audience || "打工人"}闭眼入`
        },
        {
          kind: "text",
          title: "方案 C (情绪激发)",
          content: `谁懂啊！${values.name || "商品"}简直是本月最爱，后悔没早点发现`
        },
        { kind: "text", title: "方案 D (限时稀缺)", content: `工厂直供！${values.name || "商品"} 一件包邮，晚了今天就没车了` },
        {
          kind: "text",
          title: "方案 E (实用科普)",
          content: `教你一招：怎么挑优质${values.name || "商品"}？看准这两点，不花冤枉钱`
        }
      ]
    };
  }
  if (worker.id === "ct-012") {
    return {
      id,
      ts: tsNow(),
      summary: `${values.duration || "60 秒"} 口播脚本 · ${values.platform || "-"}`,
      cards: [
        {
          kind: "text",
          title: "【黄金开场】（0-5 秒）",
          content: `如果你最近也想${values.topic || "试试这个"}，先别急着掏钱，这条视频听我说句大实话。`
        },
        {
          kind: "text",
          title: "【痛点解析】（5-30 秒）",
          content: `平时大家最烦的就是不实用。但这个${values.topic || "好物"}，核心就在于把【${values.position || "场景"}】拿捏住了，上手就是【${values.tone || "舒适"}】。`
        },
        {
          kind: "text",
          title: "【价值加持】（30-50 秒）",
          content: `而且不仅如此，在同档次产品里，它的性价比是极高的，省去的全是智商税。`
        },
        {
          kind: "text",
          title: "【行动引导】（50-60 秒）",
          content: `主页左下角可以直接看详情，觉得今天这期靠谱的老板，别忘了关注一波。`
        }
      ]
    };
  }
  if (worker.id === "of-002") {
    const pages = parseInt(values.pages ?? "8", 10);
    return {
      id,
      ts: tsNow(),
      summary: `PPT 汇报大纲 · ${values.scene || "-"}`,
      cards: Array.from({ length: Math.min(pages, 4) }).map((_, i) => ({
        kind: "text" as const,
        title: `第 ${i + 1} 页 (SLIDE ${i + 1})`,
        content:
          i === 0
            ? `标题：${values.topic || "主题概要"}\n副标题：汇报人：项目组\n排版：左侧重点概念，右侧大留白配主视觉`
            : i === 1
              ? `核心痛点与背景分析\n针对：${values.audience || "干系人/客户"}\n要点：1. 现状不尽如人意；2. 当前面临的两大瓶颈；3. 急需解决方案`
              : i === 2
                ? `业务解决方案及实施蓝图\n场景：${values.scene || "日常汇报"}\n要点：1. 分布策略；2. 预期达成指标；3. 所需资源支持`
                : `总结与下一步规划\n要点：1. 本季度收尾工作；2. 关键节点里程碑；3. 预留答辩Q&A时间`
      }))
    };
  }
  if (worker.id === "sv-001") {
    return {
      id,
      ts: tsNow(),
      summary: `${values.scene || "客服回复"} · 话术方案`,
      cards: [
        {
          kind: "text",
          title: "方案 A (极速共情回复)",
          content: `亲，关于您反馈的这个情况，给您鞠躬道歉了！我们比您更心急，已经帮您建立【${values.scene || "极速退款"}】通道，1分钟内立即解决，保证不让您吃亏。`
        },
        {
          kind: "text",
          title: "方案 B (责任担当回复)",
          content: `您好，我们已经核实了包裹的发出状态。确实是由于物流在途挤压导致了损坏。这不是您的责任，完全由我们承担，现已免费重新补发一个，并加赠专享无门槛代金券。`
        },
        {
          kind: "text",
          title: "方案 C (专业合理解释)",
          content: `感谢您的中肯指正。您提到味道和感受，这属于新批次材料的天然气味，绝无虚假和假货问题。请您放心使用，若仍然觉得不合心意，支持七天无理由退换。`
        }
      ]
    };
  }
  return {
    id,
    ts: tsNow(),
    summary: "结果",
    cards: [{ kind: "text", title: "交付结果", content: "（这里会显示数字员工的产出，无任何 AI 幻觉和套路文风）" }]
  };
}

// 模拟工作进度日志具象化
function getProgressLog(workerName: string, progress: number, values: Record<string, string>): string {
  if (progress < 25) {
    return `[${workerName}] 正在审阅指派任务单，理解您的具体输入需求...`;
  }
  if (progress < 55) {
    return `[${workerName}] 正在建立骨架大纲，排除冗余套路，提取【${Object.values(values)[0] || "关键词"}】...`;
  }
  if (progress < 85) {
    return `[${workerName}] 正在针对应用场景进行精雕细琢，润色文笔并打磨核心逻辑...`;
  }
  return `[${workerName}] 正在进行格式规范化排版，输出符合交付标准的成品...`;
}

function FieldInput({
  field,
  value,
  onChange
}: {
  field: WorkerField;
  value: string;
  onChange: (v: string) => void;
}) {
  switch (field.type) {
    case "text":
      return (
        <input
          className={styles.fieldInput}
          placeholder={field.placeholder || `请输入${field.label}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "textarea":
      return (
        <textarea
          className={styles.fieldTextarea}
          placeholder={field.placeholder || `详细说明，比如输入原始材料...`}
          rows={4}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "select":
      return (
        <select
          className={styles.fieldSelect}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">请选择 (SELECT)...</option>
          {(field.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case "radio":
      return (
        <div className={styles.radioGroup}>
          {(field.options ?? []).map((o) => (
            <label
              key={o}
              className={`${styles.radioChip} ${value === o ? styles.radioChipActive : ""}`}
            >
              <input
                type="radio"
                name={field.key}
                value={o}
                checked={value === o}
                onChange={() => onChange(o)}
              />
              <span>{o}</span>
            </label>
          ))}
        </div>
      );
    case "image":
      return (
        <div className={styles.uploadGroup}>
          {Array.from({ length: field.maxImages ?? 3 }).map((_, i) => (
            <div key={i} className={styles.uploadSlot}>
              <span className={styles.uploadIcon}><ImageIcon size={14} /></span>
              <span className={styles.uploadText}>{i === 0 ? "上传主图" : "可选附图"}</span>
            </div>
          ))}
        </div>
      );
    default:
      return null;
  }
}

export function FormPanel({
  worker,
  trialLeft,
  onRun
}: {
  worker: Worker;
  trialLeft: number;
  onRun: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>("filling");
  const [progress, setProgress] = useState(0);
  const [progressLogs, setProgressLogs] = useState<string[]>([]);
  const [history, setHistory] = useState<Result[]>([]);

  const templates = WORKER_TEMPLATES[worker.id] || [];

  const setVal = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }));

  // 一键抄作业点击事件
  const handleLoadTemplate = (tplValues: Record<string, string>) => {
    setValues(tplValues);
  };

  const requiredOk = (worker.fields ?? [])
    .filter((f) => f.required)
    .every((f) => (values[f.key] ?? "").trim().length > 0 || f.type === "image");

  const run = () => {
    if (!requiredOk) return;
    if (trialLeft <= 0 && worker.pricing.trial > 0) return;
    setPhase("running");
    setProgress(0);
    setProgressLogs([]);
    
    let p = 0;
    const tick = setInterval(() => {
      p += 6 + Math.random() * 8;
      if (p >= 100) {
        clearInterval(tick);
        const r = buildMockResult(worker, values);
        setHistory((h) => [r, ...h]);
        setPhase("done");
        setProgress(100);
        onRun();
      } else {
        setProgress(p);
      }
    }, 180);
  };

  // 工作过程具象化日志推送
  useEffect(() => {
    if (phase !== "running") return;
    const currentLog = getProgressLog(worker.name, progress, values);
    setProgressLogs((logs) => {
      if (logs.length === 0 || logs[logs.length - 1] !== currentLog) {
        return [...logs, currentLog];
      }
      return logs;
    });
  }, [progress, phase, worker.name, values]);

  const reset = () => {
    setPhase("filling");
    setProgress(0);
    setProgressLogs([]);
  };

  const latest = history[0];
  const trialBlocked = trialLeft <= 0 && worker.pricing.trial > 0;

  return (
    <div className={styles.panel}>
      
      {/* —— 一键抄作业 (Templates / Avoid Blank Form) —— */}
      {phase === "filling" && templates.length > 0 ? (
        <div className={styles.templateSection}>
          <span className={styles.templateLabel}>一键加载任务模板 (抄作业)</span>
          <div className={styles.templateGrid}>
            {templates.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                className={styles.templateBtn}
                onClick={() => handleLoadTemplate(tpl.values)}
              >
                <Zap size={12} className={styles.templateIcon} />
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>指派工作任务表单</h2>
        <span className={styles.panelHint}>按照表单逐项描述您的排活需求即可</span>
      </div>

      <div className={styles.fields}>
        {(worker.fields ?? []).map((f) => (
          <div key={f.key} className={styles.fieldRow}>
            <label className={styles.fieldLabel}>
              {f.label}
              {f.required ? <span className={styles.required}>*</span> : null}
            </label>
            <FieldInput field={f} value={values[f.key] ?? ""} onChange={(v) => setVal(f.key, v)} />
          </div>
        ))}
      </div>

      <div className={styles.runBar}>
        <button
          type="button"
          className={styles.runBtn}
          onClick={run}
          disabled={!requiredOk || phase === "running" || trialBlocked}
        >
          <Play size={14} className={styles.btnIcon} />
          {phase === "running"
            ? `${worker.name} 正在出活…`
            : trialBlocked
              ? "试岗已结束"
              : `指派该任务给 ${worker.name}`}
        </button>
        <span className={styles.runHint}>
          {phase === "running" ? "大概需要 10 秒左右" : "按任务协议执行，输出结构化结果，避免模板化结果"}
        </span>
      </div>

      {/* —— 工作过程具象化 (Step-by-step Interactive Progress Logs) —— */}
      {phase === "running" ? (
        <div className={styles.progressContainer}>
          <div className={styles.progressBlock}>
            <div className={styles.progressBar}>
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
            <span className={styles.progressText}>{Math.floor(progress)}%</span>
          </div>

          <div className={styles.logConsole}>
            <div className={styles.logHeader}>
              <Clock size={12} />
              <span>员工实时办公状态日志 (OFFICE LOG)</span>
            </div>
            <div className={styles.logLines}>
              {progressLogs.map((log, index) => (
                <div key={index} className={styles.logLine}>
                  {index === progressLogs.length - 1 ? (
                    <span className={styles.blinkingCursor}>&gt;</span>
                  ) : (
                    <span className={styles.completedPrefix}><Check size={10} /></span>
                  )}
                  <span>{log}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* —— 结果呈现 —— */}
      {phase === "done" && latest ? (
        <div className={styles.resultBlock}>
          <div className={styles.resultHeader}>
            <div className={styles.resultTitle}>
              <CheckCircle2 size={16} style={{ color: "var(--v3-on-duty)" }} />
              <strong>{worker.name} 已完成</strong>
            </div>
            <span className={styles.resultSummary}>{latest.summary}</span>
            <div className={styles.resultActions}>
              <button type="button" className={styles.resultBtn}>
                <Download size={12} />
                <span>查看结果</span>
              </button>
              <button type="button" className={styles.resultBtn} onClick={reset}>
                <RotateCcw size={12} />
                <span>重新派活</span>
              </button>
              <button type="button" className={styles.resultBtnGhost}>
                <ThumbsDown size={12} />
                <span>反馈不满意</span>
              </button>
            </div>
          </div>

          <div
            className={
              latest.cards[0]?.kind === "image"
                ? `${styles.resultGrid} ${styles.resultGridImage}`
                : styles.resultGrid
            }
          >
            {latest.cards.map((c, i) => (
              <div key={i} className={styles.resultCard}>
                <div className={styles.resultCardLabel}>{c.title}</div>
                {c.kind === "image" ? (
                  <div className={styles.resultImage} style={{ background: c.content }}>
                    <span className={styles.imgTag}>FINISHED DESIGN</span>
                  </div>
                ) : (
                  <p className={styles.resultText}>{c.content}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {history.length > 0 ? (
        <div className={styles.historyBlock}>
          <h3 className={styles.historyTitle}>{worker.name} 本次工位历史产出 ({history.length} 个)</h3>
          <ul className={styles.historyList}>
            {history.map((h) => (
              <li key={h.id} className={styles.historyItem}>
                <span className={styles.historyDot} />
                <span className={styles.historySummary}>{h.summary}</span>
                <span className={styles.historyTime}>{h.ts} 已交付</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
