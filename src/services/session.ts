import { getDb } from "@/mocks/db";
import type { StoredUser, User } from "@/types";

/** Holds who is signed in. With the real backend this becomes the JWT returned by POST /api/auth/login. */
const KEY = "examdesk.session";
const listeners = new Set<() => void>();
let current: User | null | undefined;

export function toPublicUser(u: StoredUser): User {
  const { password: _password, ...rest } = u;
  return rest;
}

export function getSessionUser(): User | null {
  if (typeof window === "undefined") return null;
  if (current === undefined) {
    const id = window.localStorage.getItem(KEY);
    const found = id ? getDb().users.find((u) => u.id === id && u.active) : undefined;
    current = found ? toPublicUser(found) : null;
  }
  return current;
}

export function setSessionUser(user: User | null) {
  current = user;
  if (user) window.localStorage.setItem(KEY, user.id);
  else window.localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

export function subscribeSession(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
