"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Zap, Sparkles } from "lucide-react";
import { Avatar } from "../../../_components/Avatar";
import type { Worker } from "../../../_data/types";
import styles from "./work.module.css";

type Message = {
  id: string;
  role: "worker" | "user";
  content: string;
  ts: string;
};

const tsNow = () => {
  const d = new Date();
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
};

// 一键抄作业对话模板数据
const CHAT_TEMPLATES: Record<string, { label: string; text: string }[]> = {
  "ct-007": [
    { label: "写防晒霜种草文", text: "我想写一篇关于【逆龄防晒霜】的种草文，主要卖点是不油腻、成膜快、适合上班族带妆。希望字数在 300 字左右，网感强一点。" },
    { label: "写直筒西装裤测评", text: "帮我测评一条【高腰直筒西装裤】。这裤子我已经穿了三周，洗过几次完全不鼓包，通勤挤地铁超耐穿，帮我包装成小红书风格。" }
  ],
  "of-005": [
    { label: "整理产品经理周报", text: "阿强帮我整理下周报：周一周二写了新版本 X 的 PRD，周三和前端后端对了需求，周五上线了 Z 模块。我是产品经理。" },
    { label: "整理招商销售周报", text: "阿强帮我做这周销售总结：周一电话跟进了 20 个老客户，周三拜访了 2 个意向代理商，周五签了一笔 5 万元的合同。" }
  ],
  "bz-001": [
    { label: "咖啡店联名方案", text: "强总，我想跟一家【知名连锁咖啡店】做一个夏季联名活动，对方大概有 50 家门店。我想做一个初步的合作方案框架。" },
    { label: "智能设备报价方案", text: "我们需要给一家【50人规模的写字楼客户】提供智能门禁硬件及系统的报价方案，帮我策划一下报价的条款和商务大纲。" }
  ]
};

function craftReply(worker: Worker, userText: string, turn: number): string {
  if (worker.id === "ct-007") {
    if (turn === 0) {
      return `收到，我已经记下来了！\n\n关于「${userText.slice(0, 30)}...」这个选题，我们可以主打「高能真实感」的闺蜜式推荐，避开那种干巴巴的推销感。\n\n为了写得更有针对性，你可以直接发发牢骚，比如：\n1. 目标受众平时最痛点的是什么？（闷痘？还是泛白？）\n2. 希望我用什么风格切入？是干货避雷，还是日常开箱？`;
    }
    if (turn === 1) {
      return `没问题，稿件已经为您撰写完成：\n\n**【标题】把这条西装裤穿了三周，我决定写篇真实测评**\n\n**【正文】**\n以前买西装裤最怕两件事：一是面料硬，坐下像穿厚纸板；二是坐久了膝盖顶出一个大包，超级显廉价。 \n\n这条是我穿了三周的真实感受，版型是高腰直筒，拉长比例一绝。最神奇的是，垂感和抗皱性出奇的好，挤地铁、久坐办公、下班甚至去约了个饭，回家一抖还是笔挺。面料轻薄透气，夏天穿也完全不闷。\n\n如果要打分的话，我给 9.5 分，可以说是通勤打工人闭眼入的品质好物。\n\n**【热门标签】**\n#通勤穿搭 #西装裤推荐 #真实测评 #平价好物 #上班穿什么`;
    }
    return `好的，需要我把文风再调得活泼口语化一些，还是直接给您输出另一套不同切入点的方案？`;
  }
  if (worker.id === "of-005") {
    if (turn === 0) {
      return `好嘞！我已经对齐了。你平时零碎的工作记录我都理解了。\n\n根据你的输入，我已经自动去掉了流水账，把这些零碎的工作翻译成了大厂标准的业绩汇报体：\n\n**【本周工作成果】**\n1. **项目管理与交付**：完成 X 核心项目 PRD (需求文档) 编写，通过需求预审，确保下个迭代周期顺利开工。\n2. **业务对接协同**：组织并推进与前后端技术关键干系人的需求对齐会议，扫清技术实现盲区 3 处。\n3. **产品上线复盘**：推动 Z 业务模块成功按时上线，跟进上线首日数据，未见高危异常指标。\n\n**【下周工作计划】**\n1. 推进 X 项目正式进入敏捷开发迭代并日常答疑。\n2. 开展 Z 功能上线后首周用户活跃与转化数据复盘。\n\n需要我将文笔调得更具“汇报感”，还是精简到一行流？`;
    }
    return `没问题。下周需要汇报前，直接把周报草稿贴到我这里，一秒钟帮您梳理干净。`;
  }
  if (worker.id === "bz-001") {
    if (turn === 0) {
      return `方案构思已经接入。关于「${userText.slice(0, 35)}」的商务大纲和条款框架：\n\n建议我们先分 3 步走，展示出我们的商务专业度。我已经为您起草了框架：\n\n**一、联名/报价基本定位 (POSITIONING)**\n- 痛点匹配：如何利用我们自有的流量/设备，跟客户的 50 家门店产生空间互补。\n- 核心价值：为什么选择我们，我们能省下对方哪些隐形成本。\n\n**二、合作内容与具体责权 (RESPONSIBILITIES)**\n- 我方支持：提供全套系统和运维，零门槛落地。\n- 对方配合：提供写字楼/咖啡门店的最佳点位并给予官方联名授权。\n\n**三、商务大纲与结算方案 (COMMERCIAL TERMS)**\n- 结算模式：单次部署 + 按期维保收费，或分成模式。\n- 履约保证：提供 3 个月的无条件退款承诺，打消客户疑虑。\n\n您看这套大纲的侧重点符合预期吗？需要我把细则内容也填补上吗？`;
    }
    return `OK，那我把商务大纲写完直接交工，稍后会为您打包成格式规范的内容供您直接复制。`;
  }
  return `收到。我已经开始思考关于"${userText.slice(0, 25)}..."的排活安排，稍等我为您撰写一份专业的交付物。`;
}

export function ChatPanel({
  worker,
  trialLeft,
  onRun
}: {
  worker: Worker;
  trialLeft: number;
  onRun: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>(
    worker.greeting
      ? [{ id: "greet", role: "worker", content: worker.greeting, ts: tsNow() }]
      : []
  );
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [turn, setTurn] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const templates = CHAT_TEMPLATES[worker.id] || [];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  const trialBlocked = trialLeft <= 0 && worker.pricing.trial > 0;

  const send = (overrideText?: string) => {
    const text = (overrideText || input).trim();
    if (!text || thinking || trialBlocked) return;
    const userMsg: Message = {
      id: `u${Date.now()}`,
      role: "user",
      content: text,
      ts: tsNow()
    };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setThinking(true);
    setTimeout(() => {
      const reply = craftReply(worker, text, turn);
      setMessages((m) => [...m, { id: `w${Date.now()}`, role: "worker", content: reply, ts: tsNow() }]);
      setThinking(false);
      setTurn((t) => t + 1);
      onRun();
    }, 1200 + Math.random() * 800);
  };

  // 点击一键抄作业模板
  const handleLoadTemplate = (text: string) => {
    setInput(text);
  };

  return (
    <div className={`${styles.panel} ${styles.panelChat}`}>
      
      {/* —— 对话型一键抄作业 —— */}
      {messages.length <= 1 && templates.length > 0 && !thinking ? (
        <div className={styles.templateSection} style={{ marginBottom: "12px" }}>
          <span className={styles.templateLabel}>一键加载对话模板 (抄作业)</span>
          <div className={styles.templateGrid}>
            {templates.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                className={styles.templateBtn}
                onClick={() => handleLoadTemplate(tpl.text)}
              >
                <Sparkles size={12} className={styles.templateIcon} />
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>数字员工工作对接对话框</h2>
        <span className={styles.panelHint}>
          与 {worker.name} 保持正常职场沟通，每发送一轮消息视为派活一次。
        </span>
      </div>

      <div className={styles.chatWindow} ref={scrollRef}>
        {messages.map((m) => (
          <div
            key={m.id}
            className={`${styles.chatMsg} ${m.role === "user" ? styles.chatMsgUser : styles.chatMsgWorker}`}
          >
            {m.role === "worker" ? (
              <Avatar text={worker.name[0]} bg={worker.bg} size="sm" />
            ) : (
              <span className={styles.userAvatar}>我</span>
            )}
            <div className={styles.chatBubble}>
              <div className={styles.chatMeta}>
                <span>{m.role === "worker" ? worker.name : "雇主 (我)"}</span>
                <span>{m.ts}</span>
              </div>
              <div className={styles.chatText}>{m.content}</div>
            </div>
          </div>
        ))}

        {thinking ? (
          <div className={`${styles.chatMsg} ${styles.chatMsgWorker}`}>
            <Avatar text={worker.name[0]} bg={worker.bg} size="sm" />
            <div className={styles.chatBubble}>
              <div className={styles.chatMeta}>
                <span>{worker.name}</span>
                <span>正在构思大纲并整理交付物...</span>
              </div>
              <div className={styles.typing}>
                <span /> <span /> <span />
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className={styles.chatInputBar}>
        <textarea
          className={styles.chatInput}
          rows={2}
          placeholder={trialBlocked ? "试岗已结束，请续费工资账户" : `给 ${worker.name} 安排工作（Enter 发送 / Shift+Enter 换行）...`}
          value={input}
          disabled={trialBlocked}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <button
          className={styles.chatSendBtn}
          type="button"
          onClick={() => send()}
          disabled={!input.trim() || thinking || trialBlocked}
        >
          <Send size={14} style={{ marginRight: "4px" }} />
          <span>{thinking ? "撰写中" : "发送"}</span>
        </button>
      </div>
    </div>
  );
}
