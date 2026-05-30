# 第一期开内测上线就绪报告

日期：2026-05-29

## 结论

当前状态：真实上线内测 **No-Go**，允许进入第一期内测前的封闭演练准备阶段。

本次复核后的判断：

- PC Web 主链路、订单骨架、后台动作和 owner 工作台已有可演练基础。
- 登录/注册入口已从演示身份选择调整为真实内测语义。
- 受保护环境已增加生产门禁，防止默认 secret、demo header、memory/file 仓储进入 beta/production。
- 但完整手机号/邮箱登录、注册记录持久化、真实托管凭证、去 seed/mock fallback、封闭演练证据仍未完成。

因此当前只能进入 **封闭演练**，不能直接开放真实用户内测。

## 本批完成

- 修复 file 仓储 callback 幂等测试口径，重复 callback 按当前服务契约返回成功且不重复交付。
- 新增 owner 订单动作服务和 `/api/studio/orders/[orderId]/actions`。
- owner 可对本人订单请求雇主补充资料，跨 owner 被拒绝。
- 用户订单详情可看到待补充资料并提交文本回复。
- owner 订单详情展示补充资料请求/回复状态，并移除静态假按钮。
- `/studio` 派单详情入口改为当前 owner 的真实订单。
- 后台订单主表、退款单、结算记录更新加入状态条件和 affected rows 检查。
- 0 行更新统一返回刷新提示，不写审计、不返回成功。

## 验证结果

已通过：

```bash
pnpm --filter @ai-worker-market/shared build
cd apps/web && node_modules/.bin/tsc --noEmit
cd apps/web && for f in $(find src -name '*.test.ts' | sort); do node_modules/.bin/tsx "$f" || exit 1; done
cd packages/shared && for f in $(find src -name '*.test.ts' | sort); do ../../apps/web/node_modules/.bin/tsx "$f" || exit 1; done
```

说明：`tsx` 在当前沙箱内创建 IPC pipe 会被拦截，测试是在用户批准的沙箱外执行。

## 第一期开内测范围

- PC Web 为主链路。
- 雇主、owner、operator 使用封闭演练账号登录。
- 支付允许先做人工托管/模拟托管，但必须记录订单和处理证据。
- 生产类环境必须使用 MySQL 仓储。
- 数字员工拥有者可通过邀请码注册，不开放无邀请码自由注册。
- 补充资料只支持文本，不支持附件上传和消息通知。

## 当前 No-Go 阻塞

- 雇主注册已进入直接开通账号的后端最小闭环，但还不是完整手机号/邮箱 + 密码/验证码账号体系。
- Owner 已进入邀请码注册的后端最小闭环，但邀请码发行、管理、失效策略仍需补齐。
- 订单、任务、owner、数字员工仍存在 seed/mock/fallback 路径。
- 支付仍为 mock provider，缺少真实支付或人工托管凭证闭环。
- `/v3/*` 已收敛为重定向，但尚未完成全站可见文案截图验收。
- 尚未完成 3 单封闭演练：正常完成、申请修改、申请退款。

## 封闭演练 Go 条件

- 3 个角色账号可登录：雇主、owner、operator/admin。
- 真实 MySQL 环境配置完整：`DATABASE_URL`、`FULFILLMENT_REPOSITORY=mysql`、`AUTH_SESSION_SECRET`、`INTERNAL_JOB_TOKEN`、`PLATFORM_SIGNATURE_SECRET`。
- 3 单演练全部通过并留存记录：正常完成单、修改单、退款单。
- 普通用户和 owner 页面不暴露内部技术词或开发期入口。
- 订单、支付/托管、需求、派单、交付、质检、售后、结算状态一致。
- 失败场景有人工兜底 SOP 和负责人。

## P1 后置

- 真实微信/支付宝/银行卡支付、退款和打款 provider。
- 技术接入配置页、健康检查、接口地址和密钥管理。
- 收益趋势、提现、自动结算、结算对账。
- 数据库级 FK、枚举、金额非负、开放退款唯一约束。
- MySQL 真实并发测试完整矩阵。
- 小程序/H5 完整订单操作路径。

## GitHub 发布目标

目标仓库：`https://github.com/jonathan7591/ai-worker.git`

建议下一步：

1. 执行 `docs/80-first-beta-closed-rehearsal-checklist.md` 封闭演练清单。
2. 补齐真实账号、注册记录持久化、人工托管凭证闭环。
3. 通过封闭演练后，再进入 3-5 个真实用户的小范围 Go。
