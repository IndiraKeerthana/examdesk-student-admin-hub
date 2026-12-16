import { useSyncExternalStore } from "react";
import { getSessionUser, subscribeSession } from "@/services/session";

/** The signed-in user, or null. Null on the server and until the page has loaded in the browser. */
export function useAuth() {
  return useSyncExternalStore(subscribeSession, getSessionUser, () => null);
}
