# 第一阶段封闭演练清单

日期：2026-05-29

## 目标

在真实小范围内测前，用封闭账号和受控环境验证 PC Web 主链路。当前目标不是扩大功能，而是证明少量真实用户进入时，账号、权限、订单、交付、退款和运营兜底可控。

## 演练环境

- 环境：staging 或 beta。
- 数据库：MySQL。
- 仓储：`FULFILLMENT_REPOSITORY=mysql`。
- 必备密钥：`AUTH_SESSION_SECRET`、`INTERNAL_JOB_TOKEN`、`PLATFORM_SIGNATURE_SECRET`。
- 禁止：`DEMO_AUTH_MODE=header`、`FULFILLMENT_REPOSITORY=memory`、`FULFILLMENT_REPOSITORY=file`。
- 入口：PC Web；小程序和 `/v3/*` 不作为真实演练入口。

## 角色账号

| 角色 | 数量 | 说明 |
| --- | ---: | --- |
| 雇主 | 1-2 | 发布任务、提交需求、验收、申请修改/退款 |
| Owner | 1 | 使用邀请码注册，查看本人订单、请求补充资料、提交交付 |
| Operator/Admin | 1 | 审核、派单、质检、退款、结算标记 |

## 必跑订单

| 编号 | 场景 | 成功标准 |
| --- | --- | --- |
| R1 | 正常完成单 | 雇主下单、托管确认、提交需求、派单、Owner 交付、后台质检通过、雇主确认完成 |
| R2 | 申请修改单 | 雇主提交修改，Owner 或运营能看到状态，订单不被错误结算 |
| R3 | 退款/争议单 | 雇主申请退款，后台可处理全额/部分/驳回之一，并记录原因和审计 |

## 权限验收

- 匿名用户访问 `/tasks`、`/studio`、`/admin` 必须跳转登录。
- 雇主不能进入 `/studio` 和 `/admin`。
- Owner 通过邀请码注册后不能进入 `/admin`，不能查看其他 owner 的订单。
- Operator 可以质检和处理退款，不能执行仅 admin 可做的结算动作。
- Admin 可以执行结算标记，但必须留下审计记录。

## 页面验收

- `/login` 不展示演示身份选择。
- `/register` 只展示雇主注册和 Owner 邀请码注册，不开放运营协作申请。
- `/v3/*`、`/agent`、`/author` 不作为主入口，访问后应回到正式主线页面。
- 雇主和 Owner 页面不出现 `workflow`、`adapter`、`callback`、`Coze`、`Dify`、`n8n` 等内部接入词。
- 主 CTA 不指向空 `href="#"`。

## 服务端验收

- 缺少受保护环境变量时服务端应阻断。
- 重复支付确认不重复入账或重复派单。
- 重复 callback 不重复交付。
- 错误签名、错误 work order、错误 task token 不改变订单状态。
- 后台过期状态操作不能静默成功。

## Go/No-Go

Go 小范围真实内测的最低条件：

- R1、R2、R3 全部通过。
- 没有 P0 越权、数据丢失、重复结算、退款金额错误、伪造 callback 成功问题。
- 运营、客服、财务兜底负责人明确。
- 每个失败场景都有处理记录和复盘结论。

若任一 P0 未通过，维持 No-Go，只允许继续封闭演练。
