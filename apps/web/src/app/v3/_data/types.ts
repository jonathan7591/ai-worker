export type WorkerForm = "form" | "chat";

export type WorkerStatus = "on_duty" | "busy" | "off_duty";

export type FieldType = "text" | "textarea" | "select" | "radio" | "image";

export interface WorkerField {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  maxImages?: number;
}

export interface WorkerSample {
  title: string;
  before?: string;
  after: string;
  description?: string;
}

export interface WorkerReview {
  id: string;
  user: string;
  rating: number;
  date: string;
  content: string;
}

export interface WorkerPricing {
  trial: number;
  perRun: number;
  monthly?: { price: number; quota: number; overage: number };
}

export interface Worker {
  id: string;
  workerNo: string;
  name: string;
  jobTitle: string;
  department: string;
  status: WorkerStatus;
  rating: number;
  served: number;
  daysAtWork: number;
  intro: string;
  description: string;
  expertise: string[];
  pricing: WorkerPricing;
  form: WorkerForm;
  fields?: WorkerField[];
  samples: WorkerSample[];
  emoji: string;
  bg: string;
  reviews: WorkerReview[];
  greeting?: string;
}

export interface MeRecord {
  id: string;
  workerId: string;
  workerName: string;
  workerEmoji: string;
  workerBg: string;
  workTitle: string;
  ranAt: string;
  charged: number;
  fromTrial?: boolean;
}

export interface MeSubscription {
  workerId: string;
  workerName: string;
  workerEmoji: string;
  workerBg: string;
  monthlyPrice: number;
  remainingQuota: number;
  totalQuota: number;
  nextRenew: string;
}

export interface MeHired {
  workerId: string;
  hiredCount: number;
  lastUsedAt: string;
}
