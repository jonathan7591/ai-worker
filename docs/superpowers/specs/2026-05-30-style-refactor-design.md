# 样式全面重构 · 设计 Spec

- 日期：2026-05-30
- 范围：`apps/web` 主线（PC 用户端 / 作者端 / 平台后台），即 `apps/web/src/app/` 下的正式主线路由
- 不在本次范围：`app/`（V0.1 演示版，legacy）、`apps/miniapp`（Taro 小程序，后续单独评估）
- 状态：已通过分节评审，待落地

---

## 1. 背景与动机

主线 Web 当前样式存在系统性问题（基于代码与真机截图核实）：

- **巨型全局 CSS**：`globals.css`（3373 行）+ `modules/guild/guild.css`（11300 行）≈ **1.47 万行**手写、全局作用域、按页面前缀分区（`.market-*` `.checkout-*` `.author-*` `.workforce-*` `.command-*` `.admin-*` `.blueprint-*` `.guild-*`）。改一处易误伤。
- **无设计 token**：颜色全硬编码。仅两个文件就有 **3 种主蓝**（`#1b66ff`×14、`#1d4ed8`×19、`#175cd3`×3）混用；灰阶 `#646a73 / #4e5969 / #667085 / #475467` 各处不一；容器宽度 5 种（1180/1240/1360/1380/1400）。
- **装了 Ant Design 5 却没用它驱动视觉**：页面是手写 CSS，antd 仅零星用于个别交互。
- **视觉通用**：通用 SaaS 蓝、系统字体、统一 8px 圆角、卡片均匀铺排 —— "clean but forgettable"，无品牌记忆点。
- **响应式两极分化**：营销页（guild.css，9 个断点）较完善；工具页（globals.css）**只有 1 个 760px 断点**且为 desktop-first 补丁，760–1180 平板区间固定侧栏挤压，5 列直接跳 1 列。
- **双线体验**：`/v3/*`（CSS Modules + theme.css）与主线并存，文档（docs 71/79/80）要求收敛为重定向。

## 2. 目标（四位一体，经确认）

1. **可维护性 / 工程化**：拆掉全局巨石，建 token 体系 + CSS Modules，消除命名冲突与死代码。
2. **视觉升级 / 品牌化**：全新品牌设计语言，去通用感，建立记忆点。
3. **响应式 / 移动端**：mobile-first，手机与 PC 同等重要。
4. **统一设计体系**：Ant Design 5 token 驱动整站。

## 3. 设计语言（已定调）

- **气质**：活力亲和 · 消费互联网 + AI 平台科技感（面向中小商家 / 创作者；核心卖点托管支付、平台质检、结果保障）。
- **主色：智巡蓝紫 Indigo**
  - 实色主色 `--color-primary: #4F46E5`（常规 UI）
  - 品牌渐变 `--brand-gradient: linear-gradient(135deg, #6366F1, #8B5CF6)`
  - **约定：渐变只用于 AI / 品牌高光时刻**（hero、AI 派发标识、主 CTA、价格强调、品牌头像），常规 UI 用实色，避免满屏渐变发腻。
- **功能色独立于品牌色**（解决现状状态色与主色混用）：
  - success `#099250` / warning `#B54708` / danger `#E5484D` / info（可复用 primary 浅阶）
  - 各配 soft 背景色用于标签底。
- **质感**：偏暖中性灰阶、较大圆角、柔和阴影、克制微辉光，强化亲和与智能感。
- **字体**：display（标题，有亲和力）+ 干净黑体正文；流式排版用 `clamp()` 统一。
- **确切色阶 / 字体 / 阴影样张在 Phase 0 用对比样张敲定**，本 spec 只定方向与语义。

## 4. 架构（路线 A：antd token 单一真源 + 共享 UI 包 + CSS Modules）

### 4.1 包结构

```
packages/ui/                      # 新建共享设计系统包
├── tokens/
│   ├── tokens.ts                 # 唯一真源：色 / 字 / 间距 / 圆角 / 阴影 / 断点
│   ├── antd-theme.ts             # 由 tokens 生成 antd ConfigProvider 主题对象
│   └── tokens.css                # 由 tokens 生成 CSS 变量（供 CSS Modules 消费）
├── primitives/                   # 薄封装的品牌专属组件
├── ThemeProvider.tsx             # 包 antd ConfigProvider + 注入 tokens.css
└── index.ts                      # 仅导出 ThemeProvider / tokens / primitives
```

`tokens.ts` 同时生成 **antd theme** 与 **CSS 变量**，杜绝漂移。

### 4.2 Token 分层（语义化）

- **原始层 `palette`**：品牌色阶 50–900、中性灰 0–900、功能色族。
- **语义层 `semantic`**：页面只用语义 token，不碰原始值。
  `--color-primary` / `--brand-gradient` / `--bg-page` / `--bg-surface` / `--text-primary` / `--text-muted` / `--border` …
- **尺度**：`--space-*`（4/8/12… spacing scale）、`--radius-sm/md/lg/pill`、`--shadow-1/2/3`、`--font-display/body`、断点 token、容器宽度 token。

### 4.3 组件三层

1. **Tokens & Theme**（`packages/ui/tokens`）— 唯一真源，无 UI。
2. **Primitives**（薄封装，只封品牌专属或需统一者）：
   `<BrandButton>`（渐变态）、`<Surface>`（卡片容器）、`<StatusTag>`（订单状态语义色，8 状态映射独立功能色）、`<PriceText>`（渐变价格）、`<AIChip>`（派发高光）、`<PageContainer>`（统一容器宽度 + 响应式 padding）。其余一律直接用 antd 组件（Button/Table/Form/Modal/Select/DatePicker/Drawer…），统一主题化。
3. **业务组件**（留在 `apps/web`）：任务卡、数字员工卡、订单时间线等，用上两层拼，样式走 **CSS Modules 消费 CSS 变量**。

### 4.4 约束

- 页面 / 业务组件**只允许**用语义 token 与 primitives，**禁止裸 hex / 裸全局选择器**（stylelint 卡死）。
- 品牌渐变作为 CSS 变量 `--brand-gradient`（antd 主色 token 不支持渐变）。
- `packages/ui` 对外只暴露 ThemeProvider / tokens / primitives，内部可改不影响业务页。

### 4.5 图标与图像系统

不是全站纯色块；图标 / 头像 / 图片 / 插画 / 装饰图形统一规范、token 驱动。现状已有资产基础：`lucide-react` 图标、角色 SVG 插画头像（`avatar-*.svg`）+ icon 兜底、PNG 徽章 / Hero / Logo，但均用裸 `<img>`（未走 `next/image`）。

**1. 图标（icons）**
- 统一沿用 `lucide-react`，按需引入（tree-shaking）。
- Token 化：`--icon-sm/md/lg` 尺寸、统一线宽；颜色用 `currentColor` 继承语义 token（自动跟随主题 / 状态色，禁写死）。
- 彩色图标芯片改走 token 化 soft 背景，不再裸 hex。

**2. 数字员工头像（已定方案）**
- **插画为主 + 渐变首字兜底**：角色 SVG 插画优先；缺图时用 Indigo 品牌渐变首字头像兜底。
- 正式化为 primitive `<AgentAvatar>`：统一圆角方形状、尺寸档、tone 变体全走 token；内置 image→gradient-initial 降级逻辑。
- 不要求每个角色都出原创插画，控制资产生产成本。

**3. 图片处理（imagery）**
- 裸 `<img>` → **`next/image`**：懒加载、响应式 `sizes`、固定宽高比防布局抖动（CLS）。
- 定义 aspect-ratio token + 统一圆角 / 边框处理；PNG 徽章尽量转 SVG。

**4. 插画与空状态**
- 定一套与头像插画同源、套 Indigo 调色的风格，用于空状态 / 引导 / 错误页。
- 轻量做法：**图标 + 渐变几何**拼装 spot 插画，避免每处都画原创大图。

**5. 装饰 / 品牌图形**
- AI 母题（✦ 火花、节点、流线）+ 渐变网格，**只用于 hero / AI 高光时刻**（呼应「渐变不满屏」约定），克制、token 驱动。

**6. 类目色编码（已定方案）**
- **保留受控多色**：任务类目沿用绿 / 橙 / 红 / 紫多色（助快速区分任务类型），但收成一套与 Indigo 谐调的 **「类目调色板」token**（`--cat-*`），不再随意用色；与品牌色、功能色三套体系解耦。

**7. 资产管线**
- `public/assets/` 规范命名 + svgo 压缩 + `next/image` 统一调用 + lucide 按需引入。

## 5. 响应式策略（mobile-first）

### 5.1 断点 token（唯一真源）

```
--bp-sm: 640px   --bp-md: 768px   --bp-lg: 1024px   --bp-xl: 1280px   --bp-2xl: 1536px
--container-content: 1200px   --container-wide: 1360px
```

`--bp-lg`（1024）是现状最缺的一层，专治 760–1180 挤压。容器从 5 种收敛为 2 种。

### 5.2 三段式布局（贯穿工具页）

- **手机（base）**：单列纵向堆叠；侧栏 / 筛选 / 订单栏收进 **antd Drawer**（抽屉）；吸顶栏精简 / 汉堡。
- **平板（md–lg）**：两列（主 + 次）；固定侧栏在此先收缩或转顶部，消除挤压。
- **桌面（xl+）**：完整三列。

### 5.3 专项移动适配

- **表格转卡片**：admin / 订单等宽表，手机下用「字段标签 + 值」卡片式，不横向挤。
- **触控目标** ≥ 44×44px。
- **网格自适应**：`repeat(auto-fit, minmax(min(100%, 220px), 1fr))`。
- **流式排版**：标题统一 `clamp()`。

### 5.4 验证

每页迁移在 **390 / 768 / 1024 / 1440** 四宽度截图核对 + 自动检测横向溢出（Playwright，`scrollWidth > clientWidth` 即失败）。

## 6. CSS 架构与迁移

### 6.1 目标结构

```
packages/ui/                     # 设计系统
apps/web/src/
├── app/layout.tsx               # 顶层包 <ThemeProvider>，引 tokens.css 一次
├── app/<route>/page.tsx + page.module.css   # 页样式作用域隔离，消费 CSS 变量
└── components/<X>/X.module.css
（删除）globals.css 页面级巨块、guild.css、app/v3/
```

`globals.css` 仅保留 reset + tokens.css 引入 + 极少全局基样式（目标 < 1500 行，含 module 拆分后）。

### 6.2 渐进式迁移（strangler，新旧共存、随时可上线）

不锁库、不停业务；每迁完一页删对应旧 CSS 块，旧文件持续缩小至清零。

- **Phase 0 设计语言定调**：敲定 Indigo 确切色阶 / 字体 / 阴影样张；搭 `packages/ui` 骨架 + ThemeProvider 接入（不改页面）。
- **Phase 1 地基**：tokens + antd 主题化 + primitives + stylelint 规则 + 响应式工具 + 视觉回归脚本。
- **Phase 2 试点页**：首页（营销，低风险，展示新语言）+ 任务详情 / 下单（核心转化路径）。立样板。
- **Phase 3 交易主线**：tasks / checkout / 订单详情 / talent（最高频、现状响应式最弱）。
- **Phase 4 工作台与后台**：studio（owner 工作台）、admin（含表格转卡片）、author。
- **Phase 5 收尾**：删 `app/v3/`、删 guild.css、瘦身 globals.css、清死代码、全站四宽度回归。

### 6.3 v3 清理

Phase 5 删除 `app/v3/` 整个目录（含 `_styles/_components/_data`）。前置：grep 确认无外部链接指向 `/v3/*`；按需加根重定向兜底再删（呼应 docs 71/79/80 收敛为重定向）。

### 6.4 每页迁移完成定义（DoD）

1. 无裸 hex（stylelint 过）
2. 对应旧 CSS 块已删
3. 390 / 768 / 1024 / 1440 四宽度截图核对 + 无横向溢出
4. 关键交互回归通过

## 7. 验收与质量保障

### 7.1 防腐化（CI 卡口）

- **stylelint**：禁裸 hex / 裸颜色、禁业务页写全局选择器，违反则 CI 失败。
- **token 单一真源校验**：断言 CSS 变量与 antd theme 由同一 `tokens.ts` 生成且一致。
- **死代码守卫**：旧 CSS 行数记录基线，迁移中只减不增。

### 7.2 视觉 / 响应式回归

`scripts/visual-check.ts` 固化四宽度截图 + 横向溢出检测，纳入每页 DoD；截图存档供迁移前后对比。

### 7.3 交互回归

核心流程（下单→支付→订单状态、admin 审核 / 退款、studio 派单）跑通；现有 `*.test.ts` 保持绿；触控目标 ≥44px、focus-visible 抽查。

### 7.4 量化成效指标

| 指标 | 现状 | 目标 |
|---|---|---|
| 全局 CSS 行数 | 3373 + 11300 | < 1500（拆进作用域 module） |
| 硬编码颜色 | 3 种蓝 + 散乱灰 | 0 裸 hex（全 token） |
| 容器宽度种类 | 5 | 2 |
| 工具页响应式断点 | 1（760） | 5 档 mobile-first |

### 7.5 分阶段可上线

每个 Phase 结束即一个可合并、可上线里程碑（新旧共存保证不破线上），无需全做完才发。

## 8. 决策记录（本次确认）

| 决策点 | 结论 |
|---|---|
| 首要目标 | 工程化 + 视觉升级 + 响应式 + 统一设计体系（四位一体） |
| 视觉方向 | 全新品牌设计语言 |
| 品牌气质 | 活力亲和 · 消费互联网 + AI 科技感 |
| 主色 | 智巡蓝紫 Indigo（实色 #4F46E5 / 渐变 #6366F1→#8B5CF6），渐变仅用于 AI / 品牌高光 |
| 架构路线 | A：antd token 单一真源 + 共享 UI 包 + CSS Modules |
| antd 接入 | 全量主题化（直接用其组件）+ 薄 primitives 封品牌专属件 |
| 图标库 | 沿用 lucide-react，currentColor 继承语义 token |
| 数字员工头像 | 插画为主 + Indigo 渐变首字兜底（`<AgentAvatar>` primitive） |
| 图片 | 裸 `<img>` → `next/image`；PNG 尽量转 SVG |
| 类目色编码 | 保留受控多色，收成 `--cat-*` 类目调色板 token |
| 防腐化 | stylelint 禁裸 hex / 全局选择器 |
| 响应式 | mobile-first，5 档断点，三段式布局，表格转卡片，手机侧栏用 Drawer |
| 迁移策略 | 渐进式逐页迁移，新旧共存，6 阶段 |
| 试点页 | 首页 + 任务下单 |
| v3 | 删除（Phase 5） |
| 移动端 | mobile-first，手机与 PC 同等重要 |

## 9. 风险与权衡

- **前期地基成本**：Phase 0–1 不直接产出可见页面改动，需先建包 / 定 token。缓解：Phase 2 试点尽快出可见成果。
- **antd 默认风格与品牌活力调性**：靠 ConfigProvider token + primitives 覆盖，渐变 / 圆角 / 间距统一拉到品牌侧。
- **迁移期双套样式并存**：体积短期偏大，靠 strangler + 死代码守卫保证持续收敛。
- **表格转卡片**为移动端最高风险点，集中在 Phase 4，预留充分验证。
```
