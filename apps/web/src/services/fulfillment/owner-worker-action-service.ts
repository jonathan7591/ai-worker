import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  auditLogEntries,
  digitalWorkers,
  fulfillmentOrders
} from "../../db/schema";
import { seedDigitalWorkers, seedOrderSnapshots } from "../../db/seed-data";

export type OwnerWorkerAction = "pause_accepting" | "resume_accepting" | "update_capacity";

export interface ApplyOwnerWorkerActionInput {
  ownerId: string;
  digitalWorkerId: string;
  actorUserId?: string;
  action: OwnerWorkerAction;
  reason?: string;
  pauseUntil?: string;
  capacity?: {
    maxConcurrentTasks?: number;
    dailyTaskLimit?: number;
    cooldownMinutes?: number;
  };
}

export interface OwnerWorkerActionResult {
  ok: true;
  simulated: boolean;
  digitalWorkerId: string;
  message: string;
  worker: OwnerWorkerRecord;
}

export interface OwnerWorkerActionFailure {
  ok: false;
  reason: string;
}

export type OwnerWorkerActionOutcome = OwnerWorkerActionResult | OwnerWorkerActionFailure;

export interface OwnerWorkerRecord {
  digitalWorkerId: string;
  ownerId: string;
  name: string;
  listingStatus: string;
  verificationStatus: string;
  workingHours: OwnerWorkingHours;
  capacity: OwnerWorkerCapacity;
}

export interface OwnerWorkingHours {
  timezone: string;
  weeklyWindows: Array<{ weekday: number; startTime: string; endTime: string }>;
  holidayDates?: string[];
  pauseUntil?: string;
}

export interface OwnerWorkerCapacity {
  maxConcurrentTasks: number;
  dailyTaskLimit: number;
  cooldownMinutes?: number;
}

export interface OwnerWorkerActionOption {
  action: OwnerWorkerAction;
  label: string;
  enabled: boolean;
  disabledReason?: string;
}

let ownerWorkerActionDb: any;

export async function applyOwnerWorkerAction(
  input: ApplyOwnerWorkerActionInput,
  db?: any
): Promise<OwnerWorkerActionOutcome> {
  const normalizedReason = input.reason?.trim();
  const seedMode = !process.env.DATABASE_URL && !db;
  const worker = seedMode
    ? getSeedOwnerWorker(input.ownerId, input.digitalWorkerId)
    : await getDbOwnerWorker(input.ownerId, input.digitalWorkerId, db ?? getOwnerWorkerActionDb());

  if (!worker) {
    return { ok: false, reason: "数字员工不存在或你无权操作。" };
  }

  const activeOrderCount = seedMode
    ? getSeedActiveOrderCount(input.ownerId, input.digitalWorkerId)
    : await getDbActiveOrderCount(input.ownerId, input.digitalWorkerId, db ?? getOwnerWorkerActionDb());
  const reduced = reduceOwnerWorkerAction(worker, input, activeOrderCount);
  if (!reduced.ok) return reduced;

  if (seedMode) {
    return {
      ...reduced,
      simulated: true,
      message: `${reduced.message}（预览模式未写入数据库）`
    };
  }

  const queryDb = db ?? getOwnerWorkerActionDb();
  const beforeState = summarizeWorker(worker);
  const afterState = summarizeWorker(reduced.worker);

  await queryDb.transaction(async (tx: any) => {
    await tx.update(digitalWorkers)
      .set({
        workingHours: reduced.worker.workingHours,
        capacity: reduced.worker.capacity,
        updatedAt: new Date()
      })
      .where(and(
        eq(digitalWorkers.digitalWorkerId, input.digitalWorkerId),
        eq(digitalWorkers.ownerId, input.ownerId)
      ));

    await tx.insert(auditLogEntries).values({
      auditLogId: `audit-owner-worker-${Date.now()}-${input.digitalWorkerId}`,
      orderId: null,
      actorUserId: input.actorUserId ?? input.ownerId,
      actorRole: "owner",
      action: input.action,
      beforeState,
      afterState,
      reason: normalizedReason || getDefaultReason(input.action)
    });
  });

  return reduced;
}

export function reduceOwnerWorkerAction(
  worker: OwnerWorkerRecord,
  input: Pick<ApplyOwnerWorkerActionInput, "action" | "pauseUntil" | "capacity">,
  activeOrderCount = 0
): OwnerWorkerActionOutcome {
  if (input.action === "pause_accepting") {
    if (worker.listingStatus !== "listed") {
      return { ok: false, reason: "当前状态不能暂停接单。" };
    }
    const pauseUntil = normalizePauseUntil(input.pauseUntil);
    return {
      ok: true,
      simulated: false,
      digitalWorkerId: worker.digitalWorkerId,
      message: "已暂停接单",
      worker: {
        ...worker,
        workingHours: {
          ...worker.workingHours,
          pauseUntil
        }
      }
    };
  }

  if (input.action === "resume_accepting") {
    if (worker.verificationStatus !== "passed") {
      return { ok: false, reason: "审核未通过，暂不能恢复接单。" };
    }
    if (!worker.workingHours.pauseUntil || new Date(worker.workingHours.pauseUntil) <= new Date()) {
      return { ok: false, reason: "当前数字员工未暂停接单。" };
    }
    const { pauseUntil: _pauseUntil, ...workingHours } = worker.workingHours;
    return {
      ok: true,
      simulated: false,
      digitalWorkerId: worker.digitalWorkerId,
      message: "已恢复接单",
      worker: {
        ...worker,
        workingHours
      }
    };
  }

  const nextCapacity = normalizeCapacity(input.capacity, worker.capacity);
  if (!nextCapacity.ok) return nextCapacity;
  if (nextCapacity.capacity.maxConcurrentTasks < activeOrderCount) {
    return { ok: false, reason: "当前运行中工单超过新的并发数，请处理完成后再降低。" };
  }

  return {
    ok: true,
    simulated: false,
    digitalWorkerId: worker.digitalWorkerId,
    message: "容量已更新",
    worker: {
      ...worker,
      capacity: nextCapacity.capacity
    }
  };
}

export function getOwnerWorkerActionOptions(worker: OwnerWorkerRecord): OwnerWorkerActionOption[] {
  const paused = Boolean(worker.workingHours.pauseUntil && new Date(worker.workingHours.pauseUntil) > new Date());
  return [
    {
      action: paused ? "resume_accepting" : "pause_accepting",
      label: paused ? "恢复接单" : "暂停接单",
      enabled: worker.listingStatus === "listed" && (paused || worker.verificationStatus === "passed"),
      disabledReason: worker.listingStatus !== "listed" ? "当前状态不可接单" : undefined
    },
    {
      action: "update_capacity",
      label: "调整容量",
      enabled: true
    }
  ];
}

function normalizeCapacity(
  capacity: ApplyOwnerWorkerActionInput["capacity"],
  current: OwnerWorkerCapacity
): { ok: true; capacity: OwnerWorkerCapacity } | OwnerWorkerActionFailure {
  const maxConcurrentTasks = Number(capacity?.maxConcurrentTasks ?? current.maxConcurrentTasks);
  const dailyTaskLimit = Number(capacity?.dailyTaskLimit ?? current.dailyTaskLimit);
  const cooldownMinutes = capacity?.cooldownMinutes === undefined ? current.cooldownMinutes : Number(capacity.cooldownMinutes);

  if (!Number.isInteger(maxConcurrentTasks) || maxConcurrentTasks < 1 || maxConcurrentTasks > 50) {
    return { ok: false, reason: "并发数必须是 1 到 50 的整数。" };
  }
  if (!Number.isInteger(dailyTaskLimit) || dailyTaskLimit < 1 || dailyTaskLimit > 500) {
    return { ok: false, reason: "每日接单上限必须是 1 到 500 的整数。" };
  }
  if (dailyTaskLimit < maxConcurrentTasks) {
    return { ok: false, reason: "每日接单上限不能小于并发数。" };
  }
  if (cooldownMinutes !== undefined && (!Number.isInteger(cooldownMinutes) || cooldownMinutes < 0 || cooldownMinutes > 1440)) {
    return { ok: false, reason: "接单间隔必须是 0 到 1440 的整数。" };
  }

  return {
    ok: true,
    capacity: {
      maxConcurrentTasks,
      dailyTaskLimit,
      ...(cooldownMinutes === undefined ? {} : { cooldownMinutes })
    }
  };
}

function normalizePauseUntil(value: string | undefined): string {
  if (value) {
    const date = new Date(value);
    if (Number.isFinite(date.getTime()) && date > new Date()) return date.toISOString();
  }
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
}

function getSeedOwnerWorker(ownerId: string, digitalWorkerId: string): OwnerWorkerRecord | null {
  const worker = seedDigitalWorkers.find((item) => item.ownerId === ownerId && item.digitalWorkerId === digitalWorkerId);
  return worker ? mapWorkerRecord(worker) : null;
}

async function getDbOwnerWorker(ownerId: string, digitalWorkerId: string, db: any): Promise<OwnerWorkerRecord | null> {
  const rows = await db.select({
    digitalWorkerId: digitalWorkers.digitalWorkerId,
    ownerId: digitalWorkers.ownerId,
    name: digitalWorkers.name,
    listingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    workingHours: digitalWorkers.workingHours,
    capacity: digitalWorkers.capacity
  })
    .from(digitalWorkers)
    .where(and(eq(digitalWorkers.digitalWorkerId, digitalWorkerId), eq(digitalWorkers.ownerId, ownerId)))
    .limit(1);

  return rows[0] ? mapWorkerRecord(rows[0]) : null;
}

function getSeedActiveOrderCount(ownerId: string, digitalWorkerId: string): number {
  return seedOrderSnapshots.filter((order) =>
    order.ownerId === ownerId &&
    order.digitalWorkerId === digitalWorkerId &&
    ["assigned", "in_progress", "delivered_to_platform", "quality_checking"].includes(order.orderStatus)
  ).length;
}

async function getDbActiveOrderCount(ownerId: string, digitalWorkerId: string, db: any): Promise<number> {
  const rows = await db.select({
    orderId: fulfillmentOrders.orderId,
    orderStatus: fulfillmentOrders.orderStatus
  })
    .from(fulfillmentOrders)
    .where(and(eq(fulfillmentOrders.ownerId, ownerId), eq(fulfillmentOrders.digitalWorkerId, digitalWorkerId)))
    .limit(100);
  return rows.filter((row: Record<string, unknown>) =>
    ["assigned", "in_progress", "delivered_to_platform", "quality_checking"].includes(String(row.orderStatus ?? ""))
  ).length;
}

function mapWorkerRecord(row: Record<string, unknown>): OwnerWorkerRecord {
  const capacity = row.capacity as Partial<OwnerWorkerCapacity> | undefined;
  return {
    digitalWorkerId: String(row.digitalWorkerId),
    ownerId: String(row.ownerId),
    name: String(row.name),
    listingStatus: String(row.listingStatus),
    verificationStatus: String(row.verificationStatus),
    workingHours: row.workingHours as OwnerWorkingHours,
    capacity: {
      maxConcurrentTasks: Number(capacity?.maxConcurrentTasks ?? 1),
      dailyTaskLimit: Number(capacity?.dailyTaskLimit ?? 1),
      ...(capacity?.cooldownMinutes === undefined ? {} : { cooldownMinutes: Number(capacity.cooldownMinutes) })
    }
  };
}

function summarizeWorker(worker: OwnerWorkerRecord): Record<string, unknown> {
  return {
    digitalWorkerId: worker.digitalWorkerId,
    listingStatus: worker.listingStatus,
    verificationStatus: worker.verificationStatus,
    pauseUntil: worker.workingHours.pauseUntil,
    capacity: worker.capacity
  };
}

function getDefaultReason(action: OwnerWorkerAction): string {
  if (action === "pause_accepting") return "拥有者暂停接单";
  if (action === "resume_accepting") return "拥有者恢复接单";
  return "拥有者调整接单容量";
}

function getOwnerWorkerActionDb(): any {
  if (!ownerWorkerActionDb) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to apply owner worker actions.");
    }
    const pool = mysql.createPool(databaseUrl);
    ownerWorkerActionDb = drizzle(pool, { mode: "default" });
  }
  return ownerWorkerActionDb;
}
