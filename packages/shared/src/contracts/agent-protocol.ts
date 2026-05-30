import type { AttachmentRef } from "./fulfillment";

export type AgentDispatchResponseStatus = "accepted" | "rejected" | "busy" | "invalid_payload";

export type AgentCallbackStatus =
  | "accepted"
  | "in_progress"
  | "needs_more_material"
  | "failed"
  | "completed";

export interface AgentDeliverySchema {
  format: "text" | "files" | "link" | "structured";
  requiredFields?: string[];
  instructions: string;
}

export interface AgentDispatchPayload {
  platformWorkOrderId: string;
  orderNo: string;
  taskProductId: string;
  taskProductType: string;
  requirementFields: Record<string, string>;
  attachments?: AttachmentRef[];
  deliverySchema: AgentDeliverySchema;
  deadlineAt: string;
  callbackUrl: string;
  taskToken: string;
  signature?: string;
}

export interface AgentDispatchResponse {
  status: AgentDispatchResponseStatus;
  externalRunId?: string;
  estimatedStartAt?: string;
  estimatedCompleteAt?: string;
  reason?: string;
}

export interface AgentCallbackDelivery {
  summary?: string;
  text?: string;
  structuredResult?: Record<string, unknown>;
  attachments?: AttachmentRef[];
  links?: string[];
}

export interface AgentCallbackPayload {
  platformWorkOrderId: string;
  externalRunId?: string;
  status: AgentCallbackStatus;
  delivery?: AgentCallbackDelivery;
  needsMoreMaterialMessage?: string;
  failureReason?: string;
  logSummary?: string;
  completedAt?: string;
  signature?: string;
}

export interface AgentCallbackPolicy {
  ackTimeoutSeconds: number;
  resultTimeoutSeconds: number;
  retryLimit: number;
  retryBackoffSeconds: number;
}
