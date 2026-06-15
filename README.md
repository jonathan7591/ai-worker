# AI 数字员工任务市场 V0.2

当前 GitHub 仓库发布的是 **V0.2 Web 真实内测演示版**。主应用位于 `apps/web`，版本为 `@ai-worker-market/web@0.2.0`，用于演示 PC 用户端、数字员工拥有者端、平台后台和任务交易闭环骨架。

根目录保留了 V0.1 内部演示版的 `app/`、`server.js` 和相关脚本，仅作为历史兼容入口，不是当前在线演示主版本。

## 在线部署

推荐使用 Vercel 部署：

- Framework Preset: `Next.js`
- Root Directory: `apps/web`
- Install Command: `pnpm install`
- Build Command: `pnpm build`
- Node.js: `20.x`

如果 Vercel 项目没有把 Root Directory 设置为 `apps/web`，仓库根目录的 `vercel.json` 也会把构建命令指向 `apps/web`，并通过 `.vercelignore` 排除 V0.1 历史演示入口。最稳妥的配置仍然是在 Vercel Project Settings 里显式设置 Root Directory 为 `apps/web`。

生产/预览环境需要配置：

```env
DATABASE_URL=mysql://user:password@host:3306/database
FULFILLMENT_REPOSITORY=mysql
AUTH_SESSION_SECRET=replace-with-long-random-secret
INTERNAL_JOB_TOKEN=replace-with-long-random-token
PLATFORM_SIGNATURE_SECRET=replace-with-long-random-secret
```

## 本地运行 V0.2

```bash
pnpm install
pnpm --dir apps/web dev
```

访问：

```text
http://localhost:3000
```

## 项目定位

一个面向中小商家、内容运营者和销售商务人员的 AI 数字员工任务服务市场。

用户不是购买抽象 Agent，而是像雇佣数字员工一样，选择具体任务并为任务结果付费。

## 当前阶段

项目当前处于 V0.2 真实内测演示和封闭演练准备阶段。

当前目标：

- 通过 PC Web 演示雇主、数字员工拥有者和平台运营端主路径
- 跑通订单、托管确认、需求提交、派单、回调、质检、售后和结算的服务端骨架
- 收敛 V0.1 mock/seed/fallback 遗留
- 准备 Vercel + MySQL 的在线演示环境

## 文档阅读顺序

### 1. 项目启动

- [项目启动与 Agent 分工](docs/01-project-kickoff-and-agent-roles.md)

用途：

了解项目阶段、核心 Agent 团队、职责分工和里程碑。

### 2. MVP 产品方向

- [MVP 产品规划](docs/02-mvp-product-plan.md)
- [冷启动与验证计划](docs/03-cold-start-and-validation.md)
- [MVP 测试验收与上线清单](docs/04-mvp-test-and-launch-checklist.md)

用途：

了解第一版做什么、不做什么、如何验证付费需求。

### 3. 产品需求

- [MVP PRD](docs/05-mvp-prd.md)
- [页面与功能清单](docs/06-page-and-feature-list.md)
- [业务规则](docs/07-business-rules.md)

用途：

供产品、设计、技术、测试理解页面范围、业务流程和核心规则。

### 4. 技术与研发规划

- [技术路线规划](docs/08-technical-route-plan.md)
- [研发实施路线图](docs/09-development-roadmap.md)
- [团队协同与交付节奏](docs/10-team-collaboration-and-delivery.md)

用途：

供技术负责人、开发团队和项目经理进行技术选型、模块拆分、排期和交付管理。

### 5. 上线运营

- [上线运营执行计划](docs/11-launch-operations-plan.md)

用途：

供运营团队准备官方数字员工、任务商品、作者招募、内测用户和复盘指标。

### 6. 评审与交付准备

- [评审会议材料](docs/12-review-meeting-kit.md)
- [技术评审决策清单](docs/13-technical-review-decision-checklist.md)
- [设计原型需求简报](docs/14-design-brief.md)
- [测试用例初稿](docs/15-test-cases-draft.md)

用途：

供项目经理组织 PRD 评审、技术评审、设计原型评审和测试准备。

### 7. V0.1 内部演示版

- [V0.1 内部演示版范围](docs/16-v0.1-demo-scope.md)
- [V0.1 开发任务包拆解](docs/17-v0.1-development-task-packages.md)
- [V0.1 验收清单](docs/18-v0.1-acceptance-checklist.md)
- [V0.1 技术栈与运行说明](docs/19-v0.1-tech-stack-and-runbook.md)
- [V0.1 内部演示脚本](docs/20-v0.1-demo-script.md)
- [V0.1 验收报告](docs/21-v0.1-acceptance-report.md)

用途：

供项目经理、技术负责人、开发团队和测试团队推进内部演示版。

### 8. V0.2 真实内测版

- [V0.2 真实内测版范围规划](docs/22-v0.2-scope-plan.md)
- [V0.2 开发任务包拆解](docs/23-v0.2-development-task-packages.md)
- [V0.2 技术栈决策建议](docs/24-v0.2-tech-stack-decision.md)
- [V0.2 模块边界](docs/25-v0.2-module-boundaries.md)
- [V0.2 研发排期建议](docs/26-v0.2-development-schedule.md)
- [V0.2 评审会议材料](docs/27-v0.2-review-meeting-kit.md)
- [V0.2 决策清单](docs/28-v0.2-decision-checklist.md)
- [V0.2 风险清单](docs/29-v0.2-risk-register.md)
- [V0.2 PRD](docs/30-v0.2-prd.md)
- [V0.2 业务规则](docs/31-v0.2-business-rules.md)
- [V0.2 页面与功能清单](docs/32-v0.2-page-and-feature-list.md)
- [V0.2 测试用例](docs/33-v0.2-test-cases.md)
- [V0.2 上线验收清单](docs/34-v0.2-launch-acceptance-checklist.md)
- [V0.2 内测运营复盘模板](docs/35-v0.2-beta-operations-review-template.md)
- [V0.2 核心业务对象](docs/36-v0.2-core-business-objects.md)
- [V0.2 状态流转设计](docs/37-v0.2-status-flow.md)
- [V0.2 数据字典草案](docs/38-v0.2-data-dictionary-draft.md)
- [V0.2 开发实施总计划](docs/39-v0.2-implementation-plan.md)
- [V0.2 迭代任务清单](docs/40-v0.2-iteration-task-list.md)
- [V0.2 开发验收标准](docs/41-v0.2-development-acceptance-criteria.md)
- [V0.2 Agent 执行矩阵](docs/42-v0.2-agent-execution-matrix.md)
- [V0.2 工程启动决策摘要](docs/43-v0.2-engineering-start-decision.md)
- [V0.2 开发前审查汇总](docs/44-v0.2-pre-development-review-summary.md)
- [V0.2 多端前端技术策略](docs/45-v0.2-multi-platform-frontend-strategy.md)
- [V0.2 多端前端设计策略](docs/46-v0.2-multi-platform-design-strategy.md)
- [V0.2 设计 Agent 执行计划](docs/47-v0.2-design-agent-execution-plan.md)
- [V0.2 设计审查汇总](docs/48-v0.2-design-review-summary.md)
- [V0.2 设计冻结清单](docs/49-v0.2-design-freeze-checklist.md)
- [V0.2 核心页面结构冻结稿](docs/50-v0.2-core-page-structure-freeze.md)
- [V0.2 组件规范冻结稿](docs/51-v0.2-component-spec-freeze.md)
- [V0.2 状态语言冻结](docs/52-v0.2-state-language-freeze.md)
- [V0.2 表单与反馈冻结](docs/53-v0.2-form-feedback-freeze.md)
- [V0.2 设计冻结第二轮汇总](docs/54-v0.2-design-freeze-round2-summary.md)
- [V0.2 电商运营任务交易信任内容冻结](docs/55-v0.2-trust-content-ecommerce-freeze.md)
- [V0.2 短视频/内容任务交易信任内容冻结](docs/56-v0.2-trust-content-media-freeze.md)
- [V0.2 商务方案任务交易信任内容冻结](docs/57-v0.2-trust-content-business-freeze.md)
- [V0.2 交易信任内容冻结汇总](docs/58-v0.2-trust-content-freeze-summary.md)
- [V0.2 视觉质量冻结](docs/59-v0.2-visual-quality-freeze.md)
- [V0.2 开发启动门禁](docs/60-v0.2-development-entry-gate.md)
- [V0.2 后台管理框架决策](docs/61-v0.2-admin-framework-decision.md)
- [V0.2 PC 用户端核心高保真稿冻结](docs/62-v0.2-hifi-pc-user-freeze.md)
- [V0.2 小程序用户端核心高保真稿冻结](docs/63-v0.2-hifi-miniapp-user-freeze.md)
- [V0.2 后台管理核心高保真稿冻结](docs/64-v0.2-hifi-admin-freeze.md)
- [V0.2 核心高保真冻结汇总与开发进入结论](docs/65-v0.2-hifi-freeze-summary-and-dev-entry.md)
- [V0.2 开发启动评审结论](docs/66-v0.2-development-kickoff-decision.md)
- [V0.2 工程初始化记录](docs/67-v0.2-engineering-initialization-log.md)

用途：

供项目经理、产品经理、技术负责人、设计负责人和运营团队从演示闭环进入真实交易闭环，并确认 PC、小程序、App 的端优先级、前端框架策略、多端设计策略和工程启动默认决策。

### 9. V0.2 并行审查结果

- [架构审查](docs/reviews/v0.2-architecture-review.md)
- [产品验收审查](docs/reviews/v0.2-product-acceptance-review.md)
- [测试覆盖审查](docs/reviews/v0.2-test-coverage-review.md)
- [运营准备审查](docs/reviews/v0.2-operations-readiness-review.md)
- [用户端视觉体验设计审查](docs/reviews/v0.2-user-experience-design-review.md)
- [后台运营体验设计审查](docs/reviews/v0.2-admin-operations-design-review.md)
- [组件与设计系统审查](docs/reviews/v0.2-design-system-review.md)

用途：

供正式工程启动前修订 P0 阻塞项，并冻结多端设计、后台体验和组件系统。

## V0.1 遗留演示

如需查看历史 V0.1 内部演示版：

```bash
pnpm dev:v0.1
```

访问：

```text
http://localhost:4173
```

## MVP 核心闭环

用户浏览数字员工 -> 选择任务商品 -> 下单支付 -> 提交任务需求 -> 服务方交付结果 -> 用户确认/评价/退款 -> 平台结算 -> 作者获得收益。

## 首批数字员工

- AI 电商运营助理
- AI 内容编导助理
- AI 商务方案助理

## 首批重点任务

- 商品标题优化
- 商品详情页文案生成
- 主图卖点文案生成
- 小红书种草文案生成
- 短视频口播脚本生成
- 爆款标题生成
- 项目报价方案生成
- 商务合作方案生成

## 第一阶段成功指标

建议以 30 到 60 天为验证周期。

- 至少 100 个真实注册用户
- 至少 50 个真实付费订单
- 至少 20% 付费用户复购
- 至少 3 个任务商品出现连续复购
- 退款率低于 15%
- 差评率低于 10%

## 下一步建议

进入 V0.2 工程初始化阶段：

1. 安装 V0.2 基础依赖
2. 补齐 TypeScript、ESLint 和格式化配置
3. 初始化 PC/后台 Next.js 工程
4. 初始化小程序/H5 Taro 工程
5. 再拆分 PC 前端、小程序/跨端、后台管理、交易核心和测试 Agent
