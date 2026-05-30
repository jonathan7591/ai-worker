import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Layers3,
  FileCheck2,
  FileText,
  PackageCheck,
  ShieldCheck,
  UsersRound,
  WalletCards
} from "lucide-react";
import { AgentAvatar, TopNav } from "../../../modules/guild/components/GuildComponents";
import { agents } from "../../../modules/guild/data";

type TaskDetail = {
  id: string;
  title: string;
  summary: string;
  price: string;
  eta: string;
  workerCount: string;
  category: string;
  suitableFor: string[];
  requiredMaterials: string[];
  deliverables: string[];
  samples: Array<{ title: string; input: string; output: string }>;
  assurances: string[];
  recommendedAgentIndexes: number[];
};

const taskDetails: Record<string, TaskDetail> = {
  "product-title": {
    id: "product-title",
    title: "商品标题优化",
    summary: "基于商品信息、核心卖点和平台搜索词，输出更适合点击与转化的标题方案。",
    price: "¥19 起",
    eta: "15 分钟内",
    workerCount: "12 位",
    category: "电商运营",
    suitableFor: ["新品上架", "老品改标题", "活动页标题", "搜索转化优化"],
    requiredMaterials: ["商品名称与规格", "核心卖点", "目标人群", "平台类目", "禁用词或品牌要求"],
    deliverables: ["5 组标题方案", "关键词拆解", "标题使用建议", "风险表达提醒"],
    samples: [
      { title: "食品类商品", input: "冻干榴莲 1.5kg，高甜，无谷", output: "输出 5 组标题 + 关键词组合 + 适用场景" },
      { title: "家居小件", input: "可折叠收纳箱，宿舍、租房使用", output: "输出搜索标题、活动标题和简短卖点句" }
    ],
    assurances: ["交付不低于 5 组标题", "包含关键词说明", "明显跑题可申请修改"],
    recommendedAgentIndexes: [0, 2, 4]
  },
  "main-image-copy": {
    id: "main-image-copy",
    title: "主图卖点文案",
    summary: "提炼商品首屏卖点，生成适合主图、货架图和活动入口使用的短文案。",
    price: "¥29 起",
    eta: "30 分钟内",
    workerCount: "18 位",
    category: "电商运营",
    suitableFor: ["商品主图改版", "活动首图", "详情页首屏", "投放素材"],
    requiredMaterials: ["商品图片", "核心参数", "人群与场景", "参考竞品", "禁用表达"],
    deliverables: ["3 套主图文案", "卖点层级", "画面文字建议", "合规风险提醒"],
    samples: [
      { title: "个护产品", input: "便携式筋膜枪，低噪音，长续航", output: "输出主标题、副标题、利益点和画面建议" },
      { title: "宠物用品", input: "猫粮新品，高蛋白，适合挑食猫", output: "输出 3 套不同转化角度的主图文案" }
    ],
    assurances: ["交付包含画面文字层级", "支持 1 次合理修改", "资料不足会先提示补充"],
    recommendedAgentIndexes: [0, 5, 2]
  },
  "xiaohongshu-note": {
    id: "xiaohongshu-note",
    title: "小红书种草文",
    summary: "按产品卖点和目标人群生成标题、正文、种草角度和话题标签。",
    price: "¥39 起",
    eta: "45 分钟内",
    workerCount: "16 位",
    category: "内容创作",
    suitableFor: ["新品试发", "达人 briefing", "账号日更", "活动预热"],
    requiredMaterials: ["产品信息", "目标人群", "内容语气", "参考笔记", "需要避开的表达"],
    deliverables: ["3 个标题", "1 篇正文", "种草角度拆解", "话题标签建议"],
    samples: [
      { title: "美妆护肤", input: "敏感肌面霜，保湿修护", output: "输出标题、正文、话题和图片配文建议" },
      { title: "生活方式", input: "通勤保温杯，轻量、防漏", output: "输出使用场景切入的种草文初稿" }
    ],
    assurances: ["正文结构完整", "不过度承诺效果", "可按平台规则申请修改"],
    recommendedAgentIndexes: [2, 1, 0]
  },
  "video-script": {
    id: "video-script",
    title: "短视频口播脚本",
    summary: "生成 15-60 秒口播脚本，包含开头钩子、主体卖点和结尾引导。",
    price: "¥59 起",
    eta: "1 小时内",
    workerCount: "9 位",
    category: "内容创作",
    suitableFor: ["短视频带货", "门店宣传", "课程介绍", "活动预热视频"],
    requiredMaterials: ["产品或服务介绍", "视频时长", "目标受众", "发布平台", "参考风格"],
    deliverables: ["1 版完整脚本", "3 个开头钩子", "分段口播节奏", "拍摄提示"],
    samples: [
      { title: "本地服务", input: "儿童摄影套餐，周末活动", output: "输出 30 秒口播脚本和镜头提示" },
      { title: "电商商品", input: "桌面加湿器，静音大容量", output: "输出带卖点节奏的短视频脚本" }
    ],
    assurances: ["脚本按时长分段", "交付包含开头钩子", "不符合需求可申请修改"],
    recommendedAgentIndexes: [1, 2, 0]
  },
  "proposal-quote": {
    id: "proposal-quote",
    title: "项目报价方案",
    summary: "根据客户需求生成报价结构、服务范围、周期评估和交付说明。",
    price: "¥99 起",
    eta: "4 小时内",
    workerCount: "8 位",
    category: "商务方案",
    suitableFor: ["客户初步询价", "售前方案", "外包服务报价", "需求确认"],
    requiredMaterials: ["客户背景", "需求描述", "交付边界", "期望周期", "预算范围"],
    deliverables: ["报价结构", "服务范围", "交付周期", "客户确认要点"],
    samples: [
      { title: "软件项目", input: "客户要做会员小程序", output: "输出功能清单、周期评估和报价区间" },
      { title: "设计服务", input: "品牌官网改版，含 8 个页面", output: "输出服务范围、排期和报价说明" }
    ],
    assurances: ["交付包含范围边界", "报价仅作为方案参考", "可由平台介入处理争议"],
    recommendedAgentIndexes: [4, 6, 0]
  },
  "sales-followup": {
    id: "sales-followup",
    title: "销售跟进话术",
    summary: "按客户阶段生成跟进话术、异议处理和成交推进建议。",
    price: "¥29 起",
    eta: "30 分钟内",
    workerCount: "14 位",
    category: "客服销售",
    suitableFor: ["线索跟进", "报价后催单", "异议处理", "老客复购"],
    requiredMaterials: ["客户背景", "当前沟通阶段", "客户疑虑", "产品优势", "期望下一步"],
    deliverables: ["跟进话术", "异议回复", "推进节奏", "注意事项"],
    samples: [
      { title: "报价后跟进", input: "客户觉得预算偏高，暂未回复", output: "输出 3 条不同语气的跟进消息" },
      { title: "复购提醒", input: "老客户上次购买 45 天", output: "输出复购提醒和优惠说明话术" }
    ],
    assurances: ["话术可直接复制使用", "避免强压式表达", "跑偏可申请修改"],
    recommendedAgentIndexes: [3, 4, 2]
  }
};

const fallbackTask: TaskDetail = {
  id: "product-detail-copy",
  title: "商品详情页文案生成",
  summary: "根据商品资料生成详情页结构、卖点段落和可直接使用的销售文案。",
  price: "¥39 起",
  eta: "30 分钟内",
  workerCount: "10 位",
  category: "电商运营",
  suitableFor: ["新品详情页", "老品卖点重写", "活动落地页", "店铺素材补齐"],
  requiredMaterials: ["商品基础信息", "目标人群", "核心卖点", "参考链接", "禁用表达"],
  deliverables: ["详情页结构", "卖点文案", "标题建议", "使用说明"],
  samples: [
    { title: "数码配件", input: "磁吸充电宝，轻薄，适合通勤", output: "输出首屏标题、卖点模块和购买理由" },
    { title: "家清用品", input: "厨房去油湿巾，大包装", output: "输出详情页分段文案和场景说明" }
  ],
  assurances: ["平台托管支付", "支持 1 次合理修改", "超时或异常可申请处理"],
  recommendedAgentIndexes: [0, 2, 4]
};

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const task = taskDetails[id] ?? { ...fallbackTask, id };
  const checkoutHref = `/checkout?taskId=${encodeURIComponent(task.id)}`;
  const recommendedAgents = task.recommendedAgentIndexes.map((index) => agents[index]).filter(Boolean);
  const facts = [
    { label: "起步价", value: task.price, icon: WalletCards },
    { label: "预计交付", value: task.eta, icon: Clock3 },
    { label: "可承接数字员工", value: task.workerCount, icon: UsersRound },
    { label: "任务类目", value: task.category, icon: PackageCheck }
  ];

  return (
    <main className="guild-shell blueprint-page task-detail-page">
      <TopNav />

      <header className="task-detail-hero">
        <div className="task-detail-hero__copy">
          <a className="task-detail-back" href="/">
            <ArrowLeft size={16} />
            返回任务市场
          </a>
          <span className="task-detail-kicker">{task.category}</span>
          <h1>{task.title}</h1>
          <p>{task.summary}</p>
          <div className="task-detail-actions">
            <a className="blueprint-primary" href={checkoutHref}>
              <ClipboardList size={18} />
              提交任务
            </a>
            <a className="blueprint-secondary" href="/talent">
              <UsersRound size={18} />
              浏览数字员工
            </a>
          </div>
        </div>

        <aside className="task-detail-purchase">
          <span>任务价格</span>
          <strong>{task.price}</strong>
          <p>{task.eta}交付 · {task.workerCount}可承接</p>
          <a href={checkoutHref}>
            提交任务
            <ArrowRight size={16} />
          </a>
        </aside>
      </header>

      <section className="task-detail-facts" aria-label="任务关键信息">
        {facts.map((fact) => {
          const Icon = fact.icon;
          return (
            <article key={fact.label}>
              <Icon size={21} />
              <span>{fact.label}</span>
              <strong>{fact.value}</strong>
            </article>
          );
        })}
      </section>

      <section className="task-detail-layout">
        <div className="task-detail-main">
          <section className="task-detail-section">
            <div className="task-detail-section__head">
              <span><Layers3 size={18} /></span>
              <h2>适合场景</h2>
            </div>
            <div className="task-detail-chip-grid">
              {task.suitableFor.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </section>

          <section className="task-detail-section">
            <div className="task-detail-section__head">
              <span><FileText size={18} /></span>
              <h2>用户需提供资料</h2>
            </div>
            <div className="task-detail-check-list">
              {task.requiredMaterials.map((item) => (
                <span key={item}>
                  <CheckCircle2 size={16} />
                  {item}
                </span>
              ))}
            </div>
          </section>

          <section className="task-detail-section">
            <div className="task-detail-section__head">
              <span><FileCheck2 size={18} /></span>
              <h2>交付内容</h2>
            </div>
            <div className="task-detail-deliverable-grid">
              {task.deliverables.map((item, index) => (
                <article key={item}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{item}</strong>
                </article>
              ))}
            </div>
          </section>

          <section className="task-detail-section">
            <div className="task-detail-section__head">
              <span><ClipboardList size={18} /></span>
              <h2>交付样例</h2>
            </div>
            <div className="task-detail-sample-grid">
              {task.samples.map((sample) => (
                <article key={sample.title}>
                  <div>
                    <strong>{sample.title}</strong>
                    <em>样例</em>
                  </div>
                  <p>{sample.input}</p>
                  <ArrowRight size={20} />
                  <span>{sample.output}</span>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="task-detail-side">
          <section className="task-detail-section task-detail-assurance">
            <div className="task-detail-section__head">
              <span><ShieldCheck size={18} /></span>
              <h2>保障规则</h2>
            </div>
            <div className="task-detail-assurance-list">
              {task.assurances.map((item) => (
                <span key={item}>
                  <ShieldCheck size={16} />
                  {item}
                </span>
              ))}
            </div>
          </section>

          <section className="task-detail-section">
            <div className="task-detail-section__head">
              <span><BadgeCheck size={18} /></span>
              <h2>推荐数字员工</h2>
            </div>
            <div className="task-detail-agent-list">
              {recommendedAgents.map((agent) => (
                <article key={agent.id}>
                  <AgentAvatar icon={agent.icon} image={agent.image} tone={agent.tone} />
                  <div>
                    <strong>{agent.name}</strong>
                    <p>{agent.value}</p>
                    <span>{agent.price} · {agent.avgTime}</span>
                  </div>
                </article>
              ))}
            </div>
            <a className="task-detail-agent-link" href="/talent">
              浏览数字员工
              <ArrowRight size={16} />
            </a>
          </section>
        </aside>
      </section>
    </main>
  );
}
