const workers = [
  {
    id: "ecommerce",
    name: "AI 电商运营助理",
    intro: "帮中小商家完成商品标题、详情页、主图卖点和活动文案。",
    audience: "淘宝、拼多多、抖店、小红书店铺商家",
    color: "green"
  },
  {
    id: "content",
    name: "AI 内容编导助理",
    intro: "帮内容团队完成小红书文案、短视频脚本、爆款标题和分镜。",
    audience: "短视频创作者、小红书运营、品牌内容团队",
    color: "blue"
  },
  {
    id: "business",
    name: "AI 商务方案助理",
    intro: "帮销售和老板快速生成报价方案、合作方案和跟进话术。",
    audience: "中小企业老板、销售、商务、顾问",
    color: "amber"
  }
];

const tasks = [
  {
    id: "title",
    workerId: "ecommerce",
    name: "商品标题优化",
    price: 19,
    eta: "2 小时内",
    summary: "基于商品卖点和平台风格生成 5 个可测试标题。",
    deliverable: "5 个标题方案 + 每个标题的适用理由",
    fields: ["商品名称", "商品类目", "核心卖点", "目标用户", "参考标题"],
    sample: "标题 A：春夏通勤显瘦西装裤女 高腰垂感直筒不易皱\n适用理由：突出季节、场景、版型和材质利益点。"
  },
  {
    id: "detail",
    workerId: "ecommerce",
    name: "商品详情页文案生成",
    price: 59,
    eta: "12 小时内",
    summary: "生成一版商品详情页结构和完整销售文案。",
    deliverable: "详情页结构 + 卖点段落 + 购买理由 + FAQ",
    fields: ["商品名称", "商品类目", "核心卖点", "目标用户", "风格要求"],
    sample: "首屏卖点：一条适合通勤和周末的垂感西装裤。\n核心段落：高腰剪裁拉长腿部比例，垂感面料减少膝盖鼓包，久坐也能保持利落。"
  },
  {
    id: "hero-copy",
    workerId: "ecommerce",
    name: "主图卖点文案生成",
    price: 29,
    eta: "4 小时内",
    summary: "生成适合电商主图的短卖点和利益点表达。",
    deliverable: "8 条主图短文案 + 3 组版面层级建议",
    fields: ["商品名称", "商品卖点", "主图风格", "目标用户", "禁用词"],
    sample: "主标题：久坐不紧绷\n副标题：高腰垂感版型，通勤也有松弛感"
  },
  {
    id: "redbook",
    workerId: "content",
    name: "小红书种草文案生成",
    price: 49,
    eta: "8 小时内",
    summary: "生成一篇贴近平台语感的小红书种草文案。",
    deliverable: "正文 + 标题 + 标签 + 评论区引导",
    fields: ["产品/主题", "账号定位", "目标人群", "内容风格", "参考账号"],
    sample: "标题：这条裤子让我把通勤穿搭固定下来了\n正文：以前买西装裤最怕坐一上午膝盖鼓包，这条的垂感真的比较稳..."
  },
  {
    id: "script",
    workerId: "content",
    name: "短视频口播脚本生成",
    price: 69,
    eta: "12 小时内",
    summary: "生成 60 到 90 秒口播脚本，含开头钩子和转化点。",
    deliverable: "脚本正文 + 镜头提示 + 结尾行动引导",
    fields: ["视频主题", "目标平台", "账号定位", "目标人群", "希望语气"],
    sample: "开头：如果你每天出门前都觉得衣柜里少一条能撑场面的裤子，这条可以先看看。\n中段：它不是那种硬挺到难受的西装裤..."
  },
  {
    id: "headline",
    workerId: "content",
    name: "爆款标题生成",
    price: 19,
    eta: "2 小时内",
    summary: "围绕主题生成多平台标题备选。",
    deliverable: "20 个标题 + 适用平台建议",
    fields: ["内容主题", "目标平台", "目标人群", "关键词", "避免方向"],
    sample: "1. 我终于找到不显胯的通勤裤了\n2. 梨形身材别乱买西装裤，先看这 3 个细节"
  },
  {
    id: "quote",
    workerId: "business",
    name: "项目报价方案生成",
    price: 199,
    eta: "24 小时内",
    summary: "生成一版面向客户的报价说明和服务范围。",
    deliverable: "方案结构 + 服务范围 + 报价说明 + 交付周期",
    fields: ["项目背景", "客户类型", "服务内容", "预算区间", "沟通目标"],
    sample: "报价结构：基础服务包、进阶服务包、专项增值项。\n说明：先锁定首月交付边界，再按效果复盘扩展。"
  },
  {
    id: "proposal",
    workerId: "business",
    name: "商务合作方案生成",
    price: 299,
    eta: "48 小时内",
    summary: "生成用于初步沟通的商务合作方案。",
    deliverable: "合作背景 + 合作目标 + 执行路径 + 双方权益",
    fields: ["公司背景", "合作对象", "合作目标", "资源优势", "期望动作"],
    sample: "合作目标：通过内容共创和渠道互推获取精准线索。\n执行路径：先做 2 周主题测试，再进入月度合作。"
  }
];

const baseTasks = tasks.map((task) => ({ ...task }));

const statusLabels = {
  need: "待提交需求",
  pending: "待处理",
  doing: "处理中",
  delivered: "已交付",
  revision: "修改中",
  refund: "退款中",
  done: "已完成",
  closed: "已关闭"
};

const defaultState = {
  view: "home",
  workerId: null,
  taskId: null,
  orderId: null,
  customTasks: [],
  authorApplications: [
    {
      id: "A20260523001",
      type: "个人作者",
      name: "林舟",
      contact: "linzhou@example.com",
      specialty: "电商详情页、小红书种草文案",
      cases: "曾为女装、家居、食品类商家生成商品文案和内容脚本。",
      status: "pending",
      note: ""
    }
  ],
  serviceApplications: [
    {
      id: "S20260523001",
      author: "林舟",
      workerId: "ecommerce",
      name: "食品类商品详情页文案生成",
      price: 79,
      eta: "24 小时内",
      description: "适合零食、生鲜、地方特产商家的详情页文案生成。",
      sample: "首屏卖点：把产地风味装进日常零食柜。",
      status: "pending",
      note: ""
    }
  ],
  orders: [
    {
      id: "D20260523001",
      taskId: "detail",
      status: "delivered",
      demand: {
        "商品名称": "高腰垂感西装裤",
        "商品类目": "女装",
        "核心卖点": "显瘦、不易皱、适合通勤",
        "目标用户": "25-35 岁职场女性",
        "风格要求": "专业、有购买冲动"
      },
      result: "详情页结构：\n1. 首屏一句话卖点：久坐也保持利落的通勤西装裤。\n2. 核心卖点：高腰线、垂感面料、不易皱、显腿直。\n3. 使用场景：通勤、会议、周末轻正式。\n4. FAQ：是否容易皱？是否适合梨形身材？",
      review: null,
      note: ""
    },
    {
      id: "D20260523002",
      taskId: "redbook",
      status: "refund",
      demand: {
        "产品/主题": "通勤西装裤",
        "账号定位": "职场穿搭",
        "目标人群": "通勤女性",
        "内容风格": "真实测评",
        "参考账号": "轻熟穿搭类账号"
      },
      result: "小红书文案初稿已交付，用户认为语气偏广告，申请退款中。",
      review: null,
      note: "用户申请退款：文案不够真实。"
    }
  ]
};

let state = loadState();

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem("aiMarketDemoState") || "null");
    if (!stored) return structuredClone(defaultState);
    return {
      ...structuredClone(defaultState),
      ...stored,
      view: "home",
      workerId: null,
      taskId: null,
      orderId: null
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function persistState() {
  const { view, workerId, taskId, orderId, ...stored } = state;
  localStorage.setItem("aiMarketDemoState", JSON.stringify(stored));
}

function resetDemoState() {
  localStorage.removeItem("aiMarketDemoState");
  state = structuredClone(defaultState);
  render();
}

function allTasks() {
  return [...baseTasks, ...(state.customTasks || [])];
}

const app = document.querySelector("#app");

function money(value) {
  return `¥${value}`;
}

function getTask(id) {
  return allTasks().find((task) => task.id === id);
}

function getWorker(id) {
  return workers.find((worker) => worker.id === id);
}

function setView(view, params = {}) {
  state = { ...state, view, ...params };
  persistState();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function navButton(view, label) {
  return `<button class="${state.view === view ? "active" : ""}" data-nav="${view}">${label}</button>`;
}

function layout(content) {
  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand">AI 数字员工任务市场 <span>V0.1 内部演示版</span></div>
        <nav class="nav">
          ${navButton("home", "首页")}
          ${navButton("workers", "数字员工")}
          ${navButton("orders", "用户订单")}
          ${navButton("author", "作者入驻")}
          ${navButton("provider", "服务方处理台")}
          ${navButton("admin", "平台后台")}
          <button data-action="reset-demo">重置演示</button>
        </nav>
      </header>
      <main class="main">${content}</main>
    </div>
  `;
  document.querySelectorAll("[data-nav]").forEach((button) => {
    button.addEventListener("click", () => setView(button.dataset.nav));
  });
  document.querySelector('[data-action="reset-demo"]').addEventListener("click", () => {
    if (confirm("确定要重置 V0.1 演示数据吗？")) resetDemoState();
  });
}

function workerCard(worker) {
  const workerTasks = allTasks().filter((task) => task.workerId === worker.id);
  return `
    <article class="card clickable" data-worker="${worker.id}">
      <div class="meta"><span class="tag">${worker.audience}</span></div>
      <h3>${worker.name}</h3>
      <p>${worker.intro}</p>
      <div class="meta">
        <span class="status done">${workerTasks.length} 个任务</span>
        <span class="status">起步 ${money(Math.min(...workerTasks.map((task) => task.price)))}</span>
      </div>
      <button class="primary">查看可雇佣任务</button>
    </article>
  `;
}

function taskCard(task) {
  return `
    <article class="card clickable" data-task="${task.id}">
      <div class="meta"><span class="tag">${getWorker(task.workerId).name}</span><span class="status">${task.eta}</span></div>
      <h3>${task.name}</h3>
      <p>${task.summary}</p>
      <div class="meta"><span class="price">${money(task.price)}</span></div>
      <button class="primary">查看任务</button>
    </article>
  `;
}

function home() {
  layout(`
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow">数字员工 + 任务下单 + 结果交付</div>
        <h1>雇一个 AI 数字员工，帮你完成具体工作。</h1>
        <p>不用学习 AI 工具，不用写提示词。选择一个任务，提交需求，拿到可用结果。V0.1 先验证电商运营、内容编导和商务方案三个场景。</p>
        <div class="actions">
          <button class="primary" data-action="browse">浏览数字员工</button>
          <button class="ghost" data-action="demo">查看演示订单</button>
        </div>
      </div>
      <div class="hero-board">
        <div class="workflow">
          <div class="workflow-card"><strong>1. 选择数字员工</strong><small>AI 电商运营、AI 内容编导、AI 商务方案助理。</small></div>
          <div class="workflow-card"><strong>2. 购买具体任务</strong><small>详情页文案、短视频脚本、报价方案等标准任务。</small></div>
          <div class="workflow-card"><strong>3. 提交业务需求</strong><small>按任务填写商品、账号、客户或项目背景。</small></div>
          <div class="workflow-card"><strong>4. 查看交付结果</strong><small>确认完成、评价、申请修改或退款。</small></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div><h2>首批数字员工</h2><p>前台像雇佣员工，交易上按具体任务下单。</p></div>
      </div>
      <div class="grid">${workers.map(workerCard).join("")}</div>
    </section>

    <section class="section">
      <div class="section-head">
        <div><h2>热门任务商品</h2><p>V0.1 使用模拟支付和模拟订单，先跑通业务闭环。</p></div>
      </div>
      <div class="grid">${allTasks().slice(0, 6).map(taskCard).join("")}</div>
    </section>
  `);
  bindCommon();
  document.querySelector('[data-action="browse"]').addEventListener("click", () => setView("workers"));
  document.querySelector('[data-action="demo"]').addEventListener("click", () => setView("orders"));
}

function workersView() {
  layout(`
    <section class="section">
      <div class="section-head">
        <div><h2>数字员工</h2><p>每个数字员工都是一个工作角色，下面挂载可购买的任务商品。</p></div>
      </div>
      <div class="grid">${workers.map(workerCard).join("")}</div>
    </section>
  `);
  bindCommon();
}

function workerDetail() {
  const worker = getWorker(state.workerId) || workers[0];
  const workerTasks = allTasks().filter((task) => task.workerId === worker.id);
  layout(`
    <section class="split">
      <div class="stack">
        <div class="panel">
          <div class="eyebrow">${worker.audience}</div>
          <h1 style="font-size:54px">${worker.name}</h1>
          <p>${worker.intro}</p>
          <div class="meta"><span class="status done">${workerTasks.length} 个可下单任务</span><span class="status">官方演示服务</span></div>
        </div>
        <div class="grid two">${workerTasks.map(taskCard).join("")}</div>
      </div>
      <aside class="panel">
        <h3>适合谁</h3>
        <p>${worker.audience}</p>
        <h3>服务保障</h3>
        <p>V0.1 支持模拟下单、结果查看、确认完成、评价、修改和退款申请。</p>
      </aside>
    </section>
  `);
  bindCommon();
}

function taskDetail() {
  const task = getTask(state.taskId) || allTasks()[0];
  layout(`
    <section class="split">
      <div class="stack">
        <div class="panel">
          <div class="meta"><span class="tag">${getWorker(task.workerId).name}</span><span class="status">${task.eta}</span></div>
          <h1 style="font-size:54px">${task.name}</h1>
          <p>${task.summary}</p>
          <div class="price">${money(task.price)}</div>
          <div class="actions"><button class="primary" data-action="order">模拟下单</button><button class="ghost" data-worker="${task.workerId}">返回数字员工</button></div>
        </div>
        <div class="panel">
          <h2>交付样例</h2>
          <div class="result-box">${task.sample}</div>
        </div>
      </div>
      <aside class="stack">
        <div class="panel"><h3>交付内容</h3><p>${task.deliverable}</p></div>
        <div class="panel"><h3>需要你提供</h3><div class="meta">${task.fields.map((field) => `<span class="tag">${field}</span>`).join("")}</div></div>
        <div class="panel"><h3>售后规则</h3><p>默认支持 1 次修改；结果明显无效或超出交付时效，可申请退款并由平台处理。</p></div>
      </aside>
    </section>
  `);
  bindCommon();
  document.querySelector('[data-action="order"]').addEventListener("click", () => setView("checkout", { taskId: task.id }));
}

function checkout() {
  const task = getTask(state.taskId) || allTasks()[0];
  layout(`
    <section class="split">
      <form class="panel form" id="checkoutForm">
        <h2>提交任务需求</h2>
        ${task.fields
          .map(
            (field, index) => `
              <div class="field">
                <label>${field}</label>
                ${index === task.fields.length - 1 ? `<textarea name="${field}" required placeholder="请填写${field}"></textarea>` : `<input name="${field}" required placeholder="请填写${field}" />`}
              </div>
            `
          )
          .join("")}
        <button class="primary" type="submit">模拟支付并提交订单</button>
      </form>
      <aside class="panel">
        <h3>${task.name}</h3>
        <p>${task.summary}</p>
        <div class="price">${money(task.price)}</div>
        <p>预计交付：${task.eta}</p>
      </aside>
    </section>
  `);
  document.querySelector("#checkoutForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const order = {
      id: `D${Date.now().toString().slice(-10)}`,
      taskId: task.id,
      status: "pending",
      demand: data,
      result: "",
      review: null,
      note: ""
    };
    state.orders.unshift(order);
    setView("orderDetail", { orderId: order.id });
  });
}

function statusClass(status) {
  if (status === "done" || status === "delivered") return "done";
  if (status === "refund" || status === "closed") return "danger";
  return "warn";
}

function ordersView() {
  layout(`
    <section class="section">
      <div class="section-head">
        <div><h2>用户订单</h2><p>这里展示 V0.1 的模拟订单状态。</p></div>
      </div>
      <div class="stack">
        ${state.orders
          .map((order) => {
            const task = getTask(order.taskId);
            return `
              <article class="card clickable" data-order="${order.id}">
                <div class="meta"><span class="status ${statusClass(order.status)}">${statusLabels[order.status]}</span><span class="tag">${getWorker(task.workerId).name}</span></div>
                <h3>${task.name}</h3>
                <p>订单号：${order.id}</p>
              </article>
            `;
          })
          .join("")}
      </div>
    </section>
  `);
  document.querySelectorAll("[data-order]").forEach((item) => item.addEventListener("click", () => setView("orderDetail", { orderId: item.dataset.order })));
}

function orderDetail() {
  const order = state.orders.find((item) => item.id === state.orderId) || state.orders[0];
  const task = getTask(order.taskId);
  layout(`
    <section class="split">
      <div class="stack">
        <div class="panel">
          <div class="meta"><span class="status ${statusClass(order.status)}">${statusLabels[order.status]}</span><span class="tag">${task.name}</span></div>
          <h2>订单 ${order.id}</h2>
          <div class="timeline">
            ${["pending", "doing", "delivered", "done"].map((status) => `<div class="step ${order.status === status ? "active" : ""}"><span class="dot"></span><div><strong>${statusLabels[status]}</strong></div></div>`).join("")}
          </div>
        </div>
        <div class="panel"><h3>你提交的需求</h3><div class="result-box">${Object.entries(order.demand).map(([key, value]) => `${key}：${value}`).join("\n")}</div></div>
        <div class="panel">
          <h3>交付结果</h3>
          ${order.result ? `<div class="result-box">${order.result}</div>` : `<div class="empty">服务方尚未提交结果，可到服务方处理台模拟交付。</div>`}
        </div>
      </div>
      <aside class="stack">
        <div class="panel">
          <h3>订单动作</h3>
          <div class="actions">
            <button class="primary" data-action="done">确认完成</button>
            <button class="ghost" data-action="review">评价</button>
            <button class="plain" data-action="revision">申请修改</button>
            <button class="danger" data-action="refund">申请退款</button>
          </div>
        </div>
        <div class="panel"><h3>售后记录</h3><p>${order.note || "暂无售后记录。"}</p>${order.review ? `<p>评价：${order.review}</p>` : ""}</div>
      </aside>
    </section>
  `);
  document.querySelector('[data-action="done"]').addEventListener("click", () => updateOrder(order.id, { status: "done" }));
  document.querySelector('[data-action="review"]').addEventListener("click", () => {
    const review = prompt("请输入评价：", "结果可用，交付清晰。");
    if (review) updateOrder(order.id, { review, status: "done" });
  });
  document.querySelector('[data-action="revision"]').addEventListener("click", () => {
    const note = prompt("请输入修改原因：", "希望语气更自然，减少广告感。");
    if (note) updateOrder(order.id, { note: `修改申请：${note}`, status: "revision" });
  });
  document.querySelector('[data-action="refund"]').addEventListener("click", () => {
    const note = prompt("请输入退款原因：", "结果与需求不一致。");
    if (note) updateOrder(order.id, { note: `退款申请：${note}`, status: "refund" });
  });
}

function updateOrder(orderId, patch) {
  state.orders = state.orders.map((order) => (order.id === orderId ? { ...order, ...patch } : order));
  setView("orderDetail", { orderId });
}

function providerView() {
  layout(`
    <section class="section">
      <div class="section-head"><div><h2>服务方处理台</h2><p>官方服务或邀约作者在这里查看需求并提交结果。</p></div></div>
      <div class="stack">
        ${state.orders
          .map((order) => {
            const task = getTask(order.taskId);
            return `
              <article class="panel">
                <div class="meta"><span class="status ${statusClass(order.status)}">${statusLabels[order.status]}</span><span class="tag">${task.name}</span></div>
                <h3>${order.id}</h3>
                <p>${Object.entries(order.demand).map(([key, value]) => `${key}：${value}`).join(" / ")}</p>
                <textarea data-result="${order.id}" placeholder="填写模拟交付结果">${order.result || ""}</textarea>
                <div class="actions"><button class="primary" data-submit-result="${order.id}">提交结果</button><button class="ghost" data-doing="${order.id}">标记处理中</button></div>
              </article>
            `;
          })
          .join("")}
      </div>
    </section>
  `);
  document.querySelectorAll("[data-submit-result]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.submitResult;
      const result = document.querySelector(`[data-result="${id}"]`).value.trim();
      if (!result) return alert("请填写交付结果");
      state.orders = state.orders.map((order) => (order.id === id ? { ...order, result, status: "delivered" } : order));
      persistState();
      render();
    });
  });
  document.querySelectorAll("[data-doing]").forEach((button) => button.addEventListener("click", () => updateOrder(button.dataset.doing, { status: "doing" })));
}

function authorView() {
  layout(`
    <section class="split">
      <form class="panel form" id="authorForm">
        <h2>作者入驻申请</h2>
        <p>适合已经能提供 AI 任务服务的个人作者、团队服务商或行业顾问。</p>
        <div class="field">
          <label>作者类型</label>
          <select name="type" required>
            <option value="个人作者">个人作者</option>
            <option value="团队服务商">团队服务商</option>
            <option value="企业服务商">企业服务商</option>
          </select>
        </div>
        <div class="field"><label>名称</label><input name="name" required placeholder="请输入作者或团队名称" /></div>
        <div class="field"><label>联系方式</label><input name="contact" required placeholder="请输入邮箱、微信或手机号" /></div>
        <div class="field"><label>擅长领域</label><input name="specialty" required placeholder="例如：电商详情页、小红书文案、商务方案" /></div>
        <div class="field"><label>过往案例</label><textarea name="cases" required placeholder="请描述你做过的服务案例"></textarea></div>
        <div class="actions">
          <button class="primary" type="submit">提交入驻申请</button>
          <button class="ghost" type="button" data-action="sample-author">填入示例并提交</button>
        </div>
      </form>

      <aside class="stack">
        <form class="panel form" id="serviceForm">
          <h2>提交任务服务</h2>
          <div class="field"><label>服务名称</label><input name="name" required placeholder="例如：食品类商品详情页文案生成" /></div>
          <div class="field">
            <label>所属数字员工</label>
            <select name="workerId" required>
              ${workers.map((worker) => `<option value="${worker.id}">${worker.name}</option>`).join("")}
            </select>
          </div>
          <div class="field"><label>作者名称</label><input name="author" required placeholder="请输入服务作者名称" /></div>
          <div class="field"><label>价格</label><input name="price" required placeholder="例如：79" /></div>
          <div class="field"><label>预计交付时间</label><input name="eta" required placeholder="例如：24 小时内" /></div>
          <div class="field"><label>服务描述</label><textarea name="description" required placeholder="说明适合谁、交付什么"></textarea></div>
          <div class="field"><label>交付样例</label><textarea name="sample" required placeholder="粘贴一段示例结果"></textarea></div>
          <div class="actions">
            <button class="primary" type="submit">提交服务审核</button>
            <button class="ghost" type="button" data-action="sample-service">填入示例并提交</button>
          </div>
        </form>
      </aside>
    </section>

    <section class="section">
      <div class="section-head"><div><h2>我的申请</h2><p>V0.1 演示入驻申请和服务审核的最小流程。</p></div></div>
      <div class="grid two">
        <div class="panel">
          <h3>入驻申请</h3>
          <table class="table">
            <thead><tr><th>名称</th><th>类型</th><th>状态</th></tr></thead>
            <tbody>${state.authorApplications.map((item) => `<tr><td>${item.name}</td><td>${item.type}</td><td><span class="status ${item.status === "approved" ? "done" : item.status === "rejected" ? "danger" : "warn"}">${reviewStatus(item.status)}</span></td></tr>`).join("")}</tbody>
          </table>
        </div>
        <div class="panel">
          <h3>服务审核</h3>
          <table class="table">
            <thead><tr><th>服务</th><th>数字员工</th><th>状态</th></tr></thead>
            <tbody>${state.serviceApplications.map((item) => `<tr><td>${item.name}</td><td>${getWorker(item.workerId).name}</td><td><span class="status ${item.status === "approved" ? "done" : item.status === "rejected" ? "danger" : "warn"}">${reviewStatus(item.status)}</span></td></tr>`).join("")}</tbody>
          </table>
        </div>
      </div>
    </section>
  `);

  document.querySelector("#authorForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.authorApplications.unshift({
      id: `A${Date.now().toString().slice(-10)}`,
      ...data,
      status: "pending",
      note: ""
    });
    setView("author");
  });

  document.querySelector('[data-action="sample-author"]').addEventListener("click", () => {
    state.authorApplications.unshift({
      id: `A${Date.now().toString().slice(-10)}`,
      type: "团队服务商",
      name: "青禾电商 AI 工作室",
      contact: "qinghe@example.com",
      specialty: "电商详情页、主图文案、小红书种草",
      cases: "服务过女装、食品、家居商家，擅长详情页结构和卖点提炼。",
      status: "pending",
      note: ""
    });
    setView("author");
  });

  document.querySelector("#serviceForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    state.serviceApplications.unshift({
      id: `S${Date.now().toString().slice(-10)}`,
      ...data,
      price: Number(data.price) || 0,
      status: "pending",
      note: ""
    });
    setView("author");
  });

  document.querySelector('[data-action="sample-service"]').addEventListener("click", () => {
    state.serviceApplications.unshift({
      id: `S${Date.now().toString().slice(-10)}`,
      author: "青禾电商 AI 工作室",
      workerId: "ecommerce",
      name: "女装商品详情页文案生成",
      price: 89,
      eta: "24 小时内",
      description: "适合女装商家生成详情页结构、卖点文案和购买理由。",
      sample: "首屏卖点：一条适合通勤和周末的显瘦西装裤。",
      status: "pending",
      note: ""
    });
    setView("author");
  });
}

function reviewStatus(status) {
  return {
    pending: "待审核",
    approved: "审核通过",
    rejected: "审核驳回",
    changes: "需修改"
  }[status] || status;
}

function adminView() {
  const rows = state.orders
    .map((order) => {
      const task = getTask(order.taskId);
      return `<tr><td>${order.id}</td><td>${task.name}</td><td><span class="status ${statusClass(order.status)}">${statusLabels[order.status]}</span></td><td>${order.note || "无"}</td><td><button class="ghost" data-order="${order.id}">查看</button></td></tr>`;
    })
    .join("");
  const authorRows = state.authorApplications
    .map(
      (item) => `
        <tr>
          <td>${item.name}</td>
          <td>${item.type}</td>
          <td>${item.specialty}</td>
          <td><span class="status ${item.status === "approved" ? "done" : item.status === "rejected" ? "danger" : "warn"}">${reviewStatus(item.status)}</span></td>
          <td>
            <button class="ghost" data-author-approve="${item.id}">通过作者</button>
            <button class="danger" data-author-reject="${item.id}">驳回作者</button>
          </td>
        </tr>
      `
    )
    .join("");
  const serviceRows = state.serviceApplications
    .map(
      (item) => `
        <tr>
          <td>${item.name}</td>
          <td>${item.author}</td>
          <td>${getWorker(item.workerId).name}</td>
          <td>${money(item.price)}</td>
          <td><span class="status ${item.status === "approved" ? "done" : item.status === "rejected" ? "danger" : "warn"}">${reviewStatus(item.status)}</span></td>
          <td>
            <button class="ghost" data-service-approve="${item.id}">通过服务</button>
            <button class="danger" data-service-reject="${item.id}">驳回服务</button>
          </td>
        </tr>
      `
    )
    .join("");

  layout(`
    <section class="section">
      <div class="section-head"><div><h2>平台后台</h2><p>V0.1 后台用于演示内容配置、订单管理和售后处理。</p></div></div>
      <div class="grid">
        <div class="card"><h3>数字员工</h3><div class="price">${workers.length}</div><p>已配置角色</p></div>
        <div class="card"><h3>任务商品</h3><div class="price">${allTasks().length}</div><p>可演示任务</p></div>
        <div class="card"><h3>待审核</h3><div class="price">${state.authorApplications.filter((item) => item.status === "pending").length + state.serviceApplications.filter((item) => item.status === "pending").length}</div><p>作者与服务</p></div>
      </div>
      <div class="panel section">
        <h2>订单管理</h2>
        <table class="table"><thead><tr><th>订单</th><th>任务</th><th>状态</th><th>售后备注</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table>
      </div>
      <div class="panel section">
        <h2>作者审核</h2>
        <table class="table"><thead><tr><th>名称</th><th>类型</th><th>擅长领域</th><th>状态</th><th>操作</th></tr></thead><tbody>${authorRows}</tbody></table>
      </div>
      <div class="panel section">
        <h2>服务审核</h2>
        <table class="table"><thead><tr><th>服务</th><th>作者</th><th>数字员工</th><th>价格</th><th>状态</th><th>操作</th></tr></thead><tbody>${serviceRows}</tbody></table>
      </div>
    </section>
  `);
  document.querySelectorAll("[data-order]").forEach((button) => button.addEventListener("click", () => setView("orderDetail", { orderId: button.dataset.order })));
  document.querySelectorAll("[data-author-approve]").forEach((button) => button.addEventListener("click", () => updateAuthorApplication(button.dataset.authorApprove, "approved")));
  document.querySelectorAll("[data-author-reject]").forEach((button) => button.addEventListener("click", () => updateAuthorApplication(button.dataset.authorReject, "rejected")));
  document.querySelectorAll("[data-service-approve]").forEach((button) => button.addEventListener("click", () => updateServiceApplication(button.dataset.serviceApprove, "approved")));
  document.querySelectorAll("[data-service-reject]").forEach((button) => button.addEventListener("click", () => updateServiceApplication(button.dataset.serviceReject, "rejected")));
}

function updateAuthorApplication(id, status) {
  state.authorApplications = state.authorApplications.map((item) => (item.id === id ? { ...item, status } : item));
  setView("admin");
}

function updateServiceApplication(id, status) {
  state.serviceApplications = state.serviceApplications.map((item) => (item.id === id ? { ...item, status } : item));
  if (status === "approved") {
    const service = state.serviceApplications.find((item) => item.id === id);
    const alreadyListed = state.customTasks.some((task) => task.sourceServiceId === id);
    if (service && !alreadyListed) {
      state.customTasks.unshift({
        id: `service-${id}`,
        sourceServiceId: id,
        workerId: service.workerId,
        name: service.name,
        price: Number(service.price) || 0,
        eta: service.eta,
        summary: service.description,
        deliverable: "作者提交的标准化任务服务，平台已审核通过。",
        fields: ["任务背景", "目标用户", "核心要求", "参考案例", "风格要求"],
        sample: service.sample
      });
    }
  }
  setView("admin");
}

function bindCommon() {
  document.querySelectorAll("[data-worker]").forEach((item) => item.addEventListener("click", () => setView("workerDetail", { workerId: item.dataset.worker })));
  document.querySelectorAll("[data-task]").forEach((item) => item.addEventListener("click", () => setView("taskDetail", { taskId: item.dataset.task })));
}

function render() {
  const views = {
    home,
    workers: workersView,
    workerDetail,
    taskDetail,
    checkout,
    orders: ordersView,
    orderDetail,
    author: authorView,
    provider: providerView,
    admin: adminView
  };
  views[state.view]();
}

render();
