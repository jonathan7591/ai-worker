import {
  canDigitalWorkerReceiveDispatch,
  type DigitalWorkerRuntimeConfig
} from "../contracts/digital-worker";
import { isWithinWorkingHours } from "./dispatch-service";

export type WorkerDispatchIneligibilityReason =
  | "eligible"
  | "owner_not_approved"
  | "owner_not_invited"
  | "listing_not_live"
  | "adapter_not_verified"
  | "unavailable"
  | "outside_working_hours"
  | "paused"
  | "holiday";

export interface WorkerDispatchEligibility {
  eligible: boolean;
  reason: WorkerDispatchIneligibilityReason;
}

export function canWorkerBeListed(worker: DigitalWorkerRuntimeConfig): boolean {
  const access = worker.ownerAccess;

  if (!access) {
    return false;
  }

  return (
    (access.source === "official" || access.source === "invited_owner") &&
    access.status === "approved"
  );
}

export function explainWorkerDispatchEligibility(
  worker: DigitalWorkerRuntimeConfig,
  now: Date = new Date()
): WorkerDispatchEligibility {
  if (!canWorkerBeListed(worker)) {
    return {
      eligible: false,
      reason: worker.ownerAccess?.source === "open_signup" ? "owner_not_invited" : "owner_not_approved"
    };
  }

  if (worker.listingStatus !== "listed") {
    return { eligible: false, reason: "listing_not_live" };
  }

  if (worker.adapter?.verificationStatus !== "passed") {
    return { eligible: false, reason: "adapter_not_verified" };
  }

  if (isHoliday(worker, now)) {
    return { eligible: false, reason: "holiday" };
  }

  if (worker.workingHours.pauseUntil && new Date(worker.workingHours.pauseUntil) > now) {
    return { eligible: false, reason: "paused" };
  }

  if (!isWithinWorkingHours(worker.workingHours.timezone, worker.workingHours.weeklyWindows, now)) {
    return { eligible: false, reason: "outside_working_hours" };
  }

  if (!canDigitalWorkerReceiveDispatch(worker)) {
    return { eligible: false, reason: "unavailable" };
  }

  return { eligible: true, reason: "eligible" };
}

function isHoliday(worker: DigitalWorkerRuntimeConfig, now: Date): boolean {
  const holidayDates = worker.workingHours.holidayDates ?? [];

  if (holidayDates.length === 0) {
    return false;
  }

  const dateText = new Intl.DateTimeFormat("en-CA", {
    timeZone: worker.workingHours.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);

  return holidayDates.includes(dateText);
}
