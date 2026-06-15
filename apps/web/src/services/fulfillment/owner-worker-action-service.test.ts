import {
  applyOwnerWorkerAction,
  reduceOwnerWorkerAction,
  type OwnerWorkerRecord
} from "./owner-worker-action-service";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const pause = await applyOwnerWorkerAction({
    ownerId: "invited-owner-001",
    digitalWorkerId: "dw-invited-redbook-001",
    action: "pause_accepting",
    reason: "夜间维护"
  });
  equal(pause.ok, true);
  if (pause.ok) {
    equal(pause.simulated, true);
    equal(Boolean(pause.worker.workingHours.pauseUntil), true);
    equal(JSON.stringify(pause).includes("secretRef"), false);
  }

  const crossOwner = await applyOwnerWorkerAction({
    ownerId: "official-owner",
    digitalWorkerId: "dw-invited-redbook-001",
    action: "pause_accepting"
  });
  equal(crossOwner.ok, false);

  const pausedWorker: OwnerWorkerRecord = {
    ...baseWorker(),
    workingHours: {
      ...baseWorker().workingHours,
      pauseUntil: new Date(Date.now() + 60_000).toISOString()
    }
  };
  const resume = reduceOwnerWorkerAction(pausedWorker, { action: "resume_accepting" });
  equal(resume.ok, true);
  if (resume.ok) {
    equal(resume.worker.workingHours.pauseUntil, undefined);
  }

  const unverifiedResume = reduceOwnerWorkerAction({
    ...pausedWorker,
    verificationStatus: "pending"
  }, { action: "resume_accepting" });
  equal(unverifiedResume.ok, false);

  const invalidCapacity = reduceOwnerWorkerAction(baseWorker(), {
    action: "update_capacity",
    capacity: { tier: "unlimited" }
  });
  equal(invalidCapacity.ok, false);

  const numericCapacity = reduceOwnerWorkerAction(baseWorker(), {
    action: "update_capacity",
    capacity: { maxConcurrentTasks: 3, dailyTaskLimit: 18 }
  });
  equal(numericCapacity.ok, false);

  const belowRunning = reduceOwnerWorkerAction(baseWorker(), {
    action: "update_capacity",
    capacity: { tier: "low" }
  }, 2);
  equal(belowRunning.ok, false);

  const validCapacity = reduceOwnerWorkerAction(baseWorker(), {
    action: "update_capacity",
    capacity: { tier: "high" }
  }, 2);
  equal(validCapacity.ok, true);
  if (validCapacity.ok) {
    equal(validCapacity.worker.capacity.tier, "high");
    equal(validCapacity.worker.capacity.maxConcurrentTasks, 5);
    equal(validCapacity.worker.capacity.dailyTaskLimit, 30);
  }
}

function baseWorker(): OwnerWorkerRecord {
  return {
    digitalWorkerId: "dw-test",
    ownerId: "owner-test",
    name: "测试数字员工",
    listingStatus: "listed",
    verificationStatus: "passed",
    workingHours: {
      timezone: "Asia/Shanghai",
      weeklyWindows: [{ weekday: 1, startTime: "00:00", endTime: "23:59" }]
    },
    capacity: {
      maxConcurrentTasks: 4,
      dailyTaskLimit: 20
    }
  };
}

void main();
