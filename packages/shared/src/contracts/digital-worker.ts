import type { AgentAdapterRuntime } from "./agent-adapter";

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DigitalWorkerAvailabilityStatus =
  | "available"
  | "outside_working_hours"
  | "paused"
  | "at_capacity"
  | "unhealthy"
  | "suspended";

export type DigitalWorkerHealthStatus = "healthy" | "degraded" | "unreachable" | "untested";

export type DigitalWorkerOwnerAccessSource = "official" | "invited_owner" | "open_signup";
export type DigitalWorkerOwnerAccessStatus = "pending_review" | "approved" | "rejected" | "suspended";
export type DigitalWorkerListingStatus = "draft" | "pending_review" | "listed" | "rejected" | "suspended";

export interface WorkingTimeWindow {
  weekday: Weekday;
  startTime: string;
  endTime: string;
}

export interface DigitalWorkerWorkingHours {
  timezone: string;
  weeklyWindows: WorkingTimeWindow[];
  holidayDates?: string[];
  pauseUntil?: string;
}

export interface DigitalWorkerCapacity {
  maxConcurrentTasks: number;
  dailyTaskLimit: number;
  cooldownMinutes?: number;
}

export interface DigitalWorkerEndpointAuth {
  type: "platform_signature" | "bearer_token";
  keyId?: string;
}

export interface DigitalWorkerEndpointConfig {
  dispatchUrl: string;
  callbackAuth: DigitalWorkerEndpointAuth;
  healthCheckUrl?: string;
  timeoutSeconds: number;
  retryLimit: number;
}

export interface DigitalWorkerOwnerAccess {
  source: DigitalWorkerOwnerAccessSource;
  status: DigitalWorkerOwnerAccessStatus;
}

export interface DigitalWorkerRuntimeConfig {
  digitalWorkerId: string;
  ownerId: string;
  ownerAccess?: DigitalWorkerOwnerAccess;
  listingStatus?: DigitalWorkerListingStatus;
  workingHours: DigitalWorkerWorkingHours;
  capacity: DigitalWorkerCapacity;
  endpoint: DigitalWorkerEndpointConfig;
  adapter?: AgentAdapterRuntime;
  healthStatus: DigitalWorkerHealthStatus;
  availabilityStatus: DigitalWorkerAvailabilityStatus;
  currentConcurrentTasks: number;
  acceptedTasksToday: number;
}

export function canDigitalWorkerReceiveDispatch(config: DigitalWorkerRuntimeConfig): boolean {
  return (
    config.availabilityStatus === "available" &&
    config.healthStatus === "healthy" &&
    config.currentConcurrentTasks < config.capacity.maxConcurrentTasks &&
    config.acceptedTasksToday < config.capacity.dailyTaskLimit
  );
}
