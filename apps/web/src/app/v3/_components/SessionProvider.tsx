"use client";

import { useEffect, useSyncExternalStore } from "react";
import { PRESET_USERS, type SessionState, type SessionUser } from "../_data/session";

const STORAGE_KEY = "v3.mockSessionUserId";

type Listener = () => void;

let state: SessionState = { status: "guest" };
const listeners = new Set<Listener>();
let hydrated = false;

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): SessionState {
  return state;
}

const SERVER_SNAPSHOT: SessionState = { status: "guest" };

function getServerSnapshot(): SessionState {
  return SERVER_SNAPSHOT;
}

function hydrateFromStorage() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  const id = window.localStorage.getItem(STORAGE_KEY);
  if (!id) return;
  const user = PRESET_USERS.find((u) => u.id === id);
  if (user) {
    state = { status: "signed_in", user };
    emit();
  }
}

export function signIn(userId: string) {
  const user = PRESET_USERS.find((u) => u.id === userId);
  if (!user) return;
  state = { status: "signed_in", user };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, user.id);
  }
  emit();
}

export function signOut() {
  state = { status: "guest" };
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  emit();
}

/**
 * 用 useSyncExternalStore 订阅模块级 session store。
 * 这样无需 React Context，避免 Provider/children 的类型摩擦。
 */
export function useSession() {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => {
    hydrateFromStorage();
  }, []);
  return { state: current, signIn, signOut };
}

export function useCurrentUser(): SessionUser | undefined {
  const { state: s } = useSession();
  return s.status === "signed_in" ? s.user : undefined;
}
