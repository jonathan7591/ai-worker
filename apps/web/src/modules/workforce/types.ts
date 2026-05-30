export type WorkerAvailability = "online" | "busy" | "idle";

export interface CommandStat {
  label: string;
  value: string;
  note: string;
}

export interface WorkerAbility {
  label: string;
  value: number;
}

export interface DispatchTask {
  id: string;
  title: string;
  price: string;
  time: string;
  material: string;
  deliverables: string;
  revisionRule: string;
}

export interface DigitalWorker {
  id: string;
  name: string;
  role: string;
  categoryTone: string;
  creator: string;
  creatorBadge: string;
  status: string;
  tone: WorkerAvailability;
  queue: string;
  avatar: string;
  skill: string;
  description: string;
  bestFor: string;
  startingPrice: string;
  deliveryTime: string;
  successRate: string;
  rating: string;
  completed: string;
  response: string;
  unavailableReason?: string;
  abilities: WorkerAbility[];
  tasks: DispatchTask[];
}

export interface ActivityItem {
  status: string;
  title: string;
  worker: string;
  time: string;
}
