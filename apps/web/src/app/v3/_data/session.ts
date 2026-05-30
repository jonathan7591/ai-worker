export type Role = "hirer" | "developer" | "admin";

export interface SessionUser {
  id: string;
  name: string;
  avatarEmoji: string;
  avatarBg: string;
  roles: Role[];
}

export type SessionState =
  | { status: "guest" }
  | { status: "signed_in"; user: SessionUser };

export const PRESET_USERS: SessionUser[] = [
  {
    id: "u_hirer",
    name: "李老板",
    avatarEmoji: "👨‍💼",
    avatarBg: "linear-gradient(135deg, #d9eee8 0%, #b8e0d2 100%)",
    roles: ["hirer"]
  },
  {
    id: "u_dev",
    name: "陈开发",
    avatarEmoji: "👩‍💻",
    avatarBg: "linear-gradient(135deg, #fde7d4 0%, #f5c08a 100%)",
    roles: ["hirer", "developer"]
  },
  {
    id: "u_admin",
    name: "运营小王",
    avatarEmoji: "🛠️",
    avatarBg: "linear-gradient(135deg, #ecf6f3 0%, #c8e8db 100%)",
    roles: ["hirer", "developer", "admin"]
  }
];

export const ROLE_LABELS: Record<Role, string> = {
  hirer: "雇主",
  developer: "开发者",
  admin: "运营"
};

export function hasRole(state: SessionState, role: Role): boolean {
  return state.status === "signed_in" && state.user.roles.includes(role);
}
