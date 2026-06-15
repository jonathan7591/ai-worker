"use client";

import type { FormEvent } from "react";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, Send, WandSparkles } from "lucide-react";

type ListingFormState = {
  name: string;
  serviceCategory: string;
  taskScopes: string;
  deliveryFormat: string;
  sampleDescription: string;
  workingDays: number[];
  startTime: string;
  endTime: string;
  capacityTier: string;
  integrationMethod: IntegrationMethod;
  bridgePlatform: string;
  dispatchUrl: string;
  productionWebhookUrl: string;
  gatewayEndpoint: string;
  gatewayPermissionNote: string;
  externalAppId: string;
  externalWorkflowId: string;
  externalBaseUrl: string;
};

type IntegrationMethod = "http" | "n8n" | "bridge" | "gateway";

type SubmitState =
  | { type: "idle"; message: string }
  | { type: "success"; message: string; simulated: boolean; workerName: string }
  | { type: "error"; message: string };

const initialState: ListingFormState = {
  name: "",
  serviceCategory: "customer_service",
  taskScopes: "",
  deliveryFormat: "structured_text",
  sampleDescription: "",
  workingDays: [1, 2, 3, 4, 5],
  startTime: "10:00",
  endTime: "18:00",
  capacityTier: "standard",
  integrationMethod: "http",
  bridgePlatform: "coze",
  dispatchUrl: "",
  productionWebhookUrl: "",
  gatewayEndpoint: "",
  gatewayPermissionNote: "",
  externalAppId: "",
  externalWorkflowId: "",
  externalBaseUrl: ""
};

const categoryOptions = [
  { value: "customer_service", label: "私域客服" },
  { value: "social_seed_content", label: "内容种草" },
  { value: "sales_ops", label: "销售运营" },
  { value: "data_ops", label: "数据整理" },
  { value: "custom_workflow", label: "自定义流程" }
];

const integrationOptions: Array<{ value: IntegrationMethod; label: string }> = [
  { value: "http", label: "HTTP 接口接入（direct_live）" },
  { value: "n8n", label: "n8n Webhook 接入（direct_live）" },
  { value: "bridge", label: "桥接服务接入（bridge_live）" },
  { value: "gateway", label: "Agent Gateway 接入（gateway_live）" }
];

const bridgePlatformOptions = [
  { value: "coze", label: "Coze / 扣子" },
  { value: "bailian", label: "百炼" },
  { value: "dify", label: "Dify" },
  { value: "fastgpt", label: "FastGPT" },
  { value: "other", label: "其他" }
];

const deliveryFormatOptions = [
  { value: "structured_text", label: "结构化文本", hint: "适合客服回复、运营建议、审核结论等可验收正文。" },
  { value: "table", label: "表格", hint: "适合数据整理、清单、对比分析和批量结果。" },
  { value: "image_text", label: "图文草稿", hint: "适合种草笔记、海报文案、图文脚本。" },
  { value: "link_attachment", label: "链接/附件", hint: "适合外部文件、云文档或素材包交付。" },
  { value: "json_data", label: "JSON 数据", hint: "适合系统集成、结构化字段回传。" }
];

const weekdayOptions = [
  { value: 1, label: "一" },
  { value: 2, label: "二" },
  { value: 3, label: "三" },
  { value: 4, label: "四" },
  { value: 5, label: "五" },
  { value: 6, label: "六" },
  { value: 7, label: "日" }
];

const capacityTierOptions = [
  { value: "low", label: "低容量", detail: "1 并发 / 每日 5 单" },
  { value: "standard", label: "标准", detail: "2 并发 / 每日 10 单" },
  { value: "high", label: "高容量", detail: "5 并发 / 每日 30 单" },
  { value: "enterprise", label: "企业", detail: "10 并发 / 每日 100 单" }
];

const integrationDocLinks: Record<IntegrationMethod, string> = {
  http: "/docs/integrations#Agent-API",
  n8n: "/docs/integrations#n8n",
  bridge: "/docs/integrations#platform-roadmap",
  gateway: "/docs/integrations#Agent-Gateway"
};

export function OwnerWorkerListingForm() {
  const router = useRouter();
  const [form, setForm] = useState<ListingFormState>(initialState);
  const [submitState, setSubmitState] = useState<SubmitState>({ type: "idle", message: "" });
  const [isPending, startTransition] = useTransition();
  const taskScopes = useMemo(() => parseTaskScopes(form.taskScopes), [form.taskScopes]);
  const integrationHelp = getIntegrationHelp(form.integrationMethod);
  const integrationGate = getIntegrationGate(form.integrationMethod);
  const selectedDelivery = deliveryFormatOptions.find((option) => option.value === form.deliveryFormat);
  const selectedCapacity = capacityTierOptions.find((option) => option.value === form.capacityTier);

  function updateField(field: keyof ListingFormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleWorkingDay(day: number) {
    setForm((current) => {
      const days = current.workingDays.includes(day)
        ? current.workingDays.filter((item) => item !== day)
        : [...current.workingDays, day].sort((a, b) => a - b);
      return { ...current, workingDays: days };
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitState({ type: "idle", message: "" });
    if (taskScopes.length > 8) {
      setSubmitState({ type: "error", message: "任务范围最多 8 个，请删减后再提交。" });
      return;
    }

    startTransition(async () => {
      const adapterType = getBackendAdapterType(form.integrationMethod);
      const gatewayPermissionNote = form.gatewayPermissionNote.trim();
      const sampleDescription = form.integrationMethod === "gateway" && gatewayPermissionNote
        ? `${form.sampleDescription.trim()}\n\nAgent Gateway 权限说明：${gatewayPermissionNote}`
        : form.sampleDescription.trim();
      const payload = {
        name: form.name.trim(),
        serviceCategory: form.serviceCategory,
        taskScopes,
        deliveryFormat: form.deliveryFormat,
        sampleDescription,
        workingDays: form.workingDays,
        startTime: form.startTime,
        endTime: form.endTime,
        capacityTier: form.capacityTier,
        adapterType,
        integrationMethod: form.integrationMethod,
        ...(form.integrationMethod === "bridge" ? { bridgePlatform: form.bridgePlatform } : {}),
        ...(getDispatchUrl(form).trim() ? { dispatchUrl: getDispatchUrl(form).trim() } : {}),
        ...(form.integrationMethod === "n8n" && form.productionWebhookUrl.trim() ? { productionWebhookUrl: form.productionWebhookUrl.trim() } : {}),
        ...(form.integrationMethod === "bridge" && form.externalAppId.trim() ? { externalAppId: form.externalAppId.trim() } : {}),
        ...(form.integrationMethod === "bridge" && form.externalWorkflowId.trim() ? { externalWorkflowId: form.externalWorkflowId.trim() } : {}),
        ...(form.integrationMethod === "bridge" && form.externalBaseUrl.trim() ? { externalBaseUrl: form.externalBaseUrl.trim() } : {})
      };

      try {
        const response = await fetch("/api/studio/agents", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload)
        });
        const result = await response.json();
        if (!response.ok || !result.ok) {
          setSubmitState({ type: "error", message: result.reason ?? "提交未完成，请检查表单后重试。" });
          return;
        }

        const simulatedText = result.simulated ? "本地预览模式已保存到测试数据/预览存储。" : "";
        setSubmitState({
          type: "success",
          message: `已提交审核。${simulatedText}`,
          simulated: Boolean(result.simulated),
          workerName: result.digitalWorker?.name ?? payload.name
        });
        setForm((current) => ({
          ...initialState,
          serviceCategory: current.serviceCategory,
          integrationMethod: current.integrationMethod,
          bridgePlatform: current.bridgePlatform
        }));
        router.refresh();
      } catch {
        setSubmitState({ type: "error", message: "网络或服务暂时不可用，请稍后再试。" });
      }
    });
  }

  return (
    <form className="owner-listing-form" onSubmit={submit}>
      <div className="owner-listing-form__grid">
        <label>
          <span>服务名称</span>
          <input
            required
            maxLength={80}
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
            placeholder="例如：私域客服数字员工"
          />
        </label>
        <label>
          <span>服务分类</span>
          <select value={form.serviceCategory} onChange={(event) => updateField("serviceCategory", event.target.value)}>
            {categoryOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
        <label className="owner-listing-form__wide">
          <span>任务范围</span>
          <input
            required
            value={form.taskScopes}
            onChange={(event) => updateField("taskScopes", event.target.value)}
            placeholder="用逗号或顿号分隔，例如：私域咨询、售后跟进、标签整理"
          />
          <small>{taskScopes.length > 0 ? `将提交 ${taskScopes.length} 个任务范围：${taskScopes.join("、")}` : "请至少填写一个可验收的任务范围。"}</small>
          {taskScopes.length > 8 ? <small className="owner-listing-form__field-error">任务范围最多 8 个，请删减后再提交。</small> : null}
        </label>
        <label>
          <span>交付格式</span>
          <select value={form.deliveryFormat} onChange={(event) => updateField("deliveryFormat", event.target.value)}>
            {deliveryFormatOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <small>{selectedDelivery?.hint}</small>
        </label>
        <label>
          <span>服务时段</span>
          <div className="owner-weekday-grid" role="group" aria-label="可接单日期">
            {weekdayOptions.map((option) => (
              <button
                key={option.value}
                className={form.workingDays.includes(option.value) ? "owner-weekday-chip owner-weekday-chip--active" : "owner-weekday-chip"}
                type="button"
                onClick={() => toggleWorkingDay(option.value)}
                aria-pressed={form.workingDays.includes(option.value)}
              >
                周{option.label}
              </button>
            ))}
          </div>
          {form.workingDays.length === 0 ? <small className="owner-listing-form__field-error">请至少选择一个可接单日期。</small> : null}
        </label>
        <label>
          <span>接单时间</span>
          <div className="owner-time-range">
            <input
              required
              type="time"
              value={form.startTime}
              onChange={(event) => updateField("startTime", event.target.value)}
            />
            <em>至</em>
            <input
              required
              type="time"
              value={form.endTime}
              onChange={(event) => updateField("endTime", event.target.value)}
            />
          </div>
          <small>服务时段会直接影响自动派单，系统会按所选星期和时间生成派单窗口。</small>
        </label>
        <label className="owner-listing-form__wide">
          <span>容量档位</span>
          <div className="owner-option-grid" role="radiogroup" aria-label="容量档位">
            {capacityTierOptions.map((option) => (
              <button
                key={option.value}
                className={form.capacityTier === option.value ? "owner-option-card owner-option-card--active" : "owner-option-card"}
                type="button"
                onClick={() => updateField("capacityTier", option.value)}
                aria-pressed={form.capacityTier === option.value}
              >
                <strong>{option.label}</strong>
                <span>{option.detail}</span>
              </button>
            ))}
          </div>
          <small>当前选择：{selectedCapacity?.detail ?? "请选择容量档位"}。容量作为接单承诺，暂不开放任意数字。</small>
        </label>
        <label>
          <span>接入方式</span>
          <select value={form.integrationMethod} onChange={(event) => updateField("integrationMethod", event.target.value as IntegrationMethod)}>
            {integrationOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <small>{integrationHelp}</small>
          <small>{integrationGate}</small>
          <a className="owner-doc-link" href={integrationDocLinks[form.integrationMethod]} target="_blank" rel="noreferrer">
            <FileText size={14} />
            查看接入文档
          </a>
        </label>
        {form.integrationMethod === "http" ? (
          <label>
            <span>派单接口 URL</span>
            <input
              required
              type="url"
              value={form.dispatchUrl}
              onChange={(event) => updateField("dispatchUrl", event.target.value)}
              placeholder="https://example.com/dispatch"
            />
            <small>平台会向该地址 POST 标准任务内容；自动测试需返回 accepted/completed，并用 callback 回传可验收结果。</small>
          </label>
        ) : null}
        {form.integrationMethod === "n8n" ? (
          <label>
            <span>n8n 生产 Webhook URL</span>
            <input
              required
              type="url"
              value={form.productionWebhookUrl}
              onChange={(event) => updateField("productionWebhookUrl", event.target.value)}
              placeholder="https://n8n.example/webhook/task"
            />
            <small>请使用生产 Webhook；自动测试会调用 Webhook，工作流需保留 callbackUrl 和 taskToken 并回传结果。</small>
          </label>
        ) : null}
        {form.integrationMethod === "bridge" ? (
          <div className="owner-listing-form__template owner-listing-form__wide">
            <label>
              <span>桥接平台</span>
              <select value={form.bridgePlatform} onChange={(event) => updateField("bridgePlatform", event.target.value)}>
                {bridgePlatformOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label>
              <span>桥接服务派单 URL</span>
              <input
                required
                type="url"
                value={form.dispatchUrl}
                onChange={(event) => updateField("dispatchUrl", event.target.value)}
                placeholder="https://bridge.example.com/dispatch"
              />
            </label>
            <label>
              <span>应用 ID（可选）</span>
              <input
                value={form.externalAppId}
                onChange={(event) => updateField("externalAppId", event.target.value)}
                placeholder="例如：app_xxx"
              />
            </label>
            <label>
              <span>工作流 ID（可选）</span>
              <input
                value={form.externalWorkflowId}
                onChange={(event) => updateField("externalWorkflowId", event.target.value)}
                placeholder="例如：workflow_xxx"
              />
            </label>
            <label>
              <span>外部平台 API 地址（可选）</span>
              <input
                type="url"
                value={form.externalBaseUrl}
                onChange={(event) => updateField("externalBaseUrl", event.target.value)}
                placeholder={getBridgeBaseUrlPlaceholder(form.bridgePlatform)}
              />
            </label>
            <p>Coze、百炼、Dify、FastGPT 当前通过 bridge_live 接入，不按平台直连适配上线；桥接层负责调用外部 Agent 平台，并把结果按平台要求回传。</p>
          </div>
        ) : null}
        {form.integrationMethod === "gateway" ? (
          <div className="owner-listing-form__template owner-listing-form__wide">
            <label>
              <span>Gateway 派单地址</span>
              <input
                required
                type="url"
                value={form.gatewayEndpoint}
                onChange={(event) => updateField("gatewayEndpoint", event.target.value)}
                placeholder="https://gateway.example.com/dispatch"
              />
            </label>
            <label className="owner-listing-form__wide">
              <span>权限说明与审核提示</span>
              <textarea
                rows={3}
                value={form.gatewayPermissionNote}
                onChange={(event) => updateField("gatewayPermissionNote", event.target.value)}
                placeholder="说明可执行工具、可访问系统、禁止访问范围、人工确认点和审计方式。"
              />
            </label>
            <p>Agent Gateway 属于 gateway_live；平台会额外审核权限边界、签名 callback、日志摘要和失败清理策略。</p>
          </div>
        ) : null}
        <label className="owner-listing-form__wide">
          <span>验收样例说明</span>
          <textarea
            required
            minLength={12}
            rows={4}
            value={form.sampleDescription}
            onChange={(event) => updateField("sampleDescription", event.target.value)}
            placeholder="说明一次合格交付应该包含哪些字段、判断标准和样例结果。"
          />
        </label>
      </div>

      <div className="owner-listing-form__footer">
        <p><WandSparkles size={15} />提交后进入待审核，审核通过并上架后才会参与接单匹配。</p>
        <button className="guild-primary" type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="guild-spin" size={16} /> : <Send size={16} />}
          {isPending ? "提交中" : "提交上架申请"}
        </button>
      </div>

      {submitState.type !== "idle" ? (
        <div className={`owner-listing-form__message owner-listing-form__message--${submitState.type}`}>
          {submitState.type === "success" ? <CheckCircle2 size={17} /> : null}
          <span>{submitState.type === "success" ? `${submitState.workerName} ${submitState.message}` : submitState.message}</span>
        </div>
      ) : null}
    </form>
  );
}

function parseTaskScopes(input: string): string[] {
  return Array.from(new Set(input
    .split(/[、,，;；\n]/)
    .map((item) => item.trim())
    .filter(Boolean)));
}

function getIntegrationHelp(method: IntegrationMethod): string {
  if (method === "n8n") return "direct_live：适用于已有 n8n 自动化流程的服务，请提供生产 Webhook。";
  if (method === "bridge") return "bridge_live：适用于 Coze、百炼、Dify、FastGPT 等外部平台，由你的桥接服务统一接收平台派单。";
  if (method === "gateway") return "gateway_live：适用于本地、自托管或高权限 Agent，需要补充权限边界并接受额外审核。";
  return "direct_live：适用于能直接接收平台标准 POST 派单并回传结果的服务。";
}

function getIntegrationGate(method: IntegrationMethod): string {
  if (method === "n8n") return "上线测试：Production Webhook 可访问，返回 accepted/completed，并通过平台 callback 回传 completed、failed、needs_more_material。";
  if (method === "bridge") return "上线测试：桥接服务 HTTPS URL 可访问，桥接层完成外部平台调用，并按平台 callback 格式回传结果。";
  if (method === "gateway") return "上线测试：Gateway HTTPS URL 可访问，提交权限说明，使用签名 callback，并通过人工安全复核。";
  return "上线测试：HTTPS 派单 URL 可访问，返回 accepted/completed，并通过平台 callback 回传可验收交付。";
}

function getBackendAdapterType(method: IntegrationMethod): string {
  if (method === "n8n") return "webhook_n8n";
  if (method === "gateway") return "local_agent_gateway";
  return "generic_http";
}

function getDispatchUrl(form: ListingFormState): string {
  return form.integrationMethod === "gateway" ? form.gatewayEndpoint : form.dispatchUrl;
}

function getBridgeBaseUrlPlaceholder(platform: string): string {
  if (platform === "coze") return "https://api.coze.cn";
  if (platform === "bailian") return "https://dashscope.aliyuncs.com";
  if (platform === "dify") return "https://api.dify.ai";
  if (platform === "fastgpt") return "https://api.fastgpt.in";
  return "https://api.example.com";
}
