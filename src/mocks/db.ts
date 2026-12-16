import { buildSeed, type Db } from "./seed";

/**
 * Stand-in for MongoDB while the app runs on sample data. Everything lives in this browser's
 * storage; the real collections are Users, Assessments, Questions, Attempts, Results and ProctoringLogs.
 */
const KEY = "examdesk.db.v1";
let cache: Db | null = null;

export function getDb(): Db {
  if (cache) return cache;
  if (typeof window === "undefined") throw new Error("Sample data is only available in the browser.");
  const raw = window.localStorage.getItem(KEY);
  if (raw) {
    try {
      cache = JSON.parse(raw) as Db;
      return cache;
    } catch {
      // fall through to a fresh set of sample data
    }
  }
  cache = buildSeed(Date.now());
  persist();
  return cache;
}

export function persist() {
  if (cache) window.localStorage.setItem(KEY, JSON.stringify(cache));
}

export function resetDb() {
  cache = buildSeed(Date.now());
  persist();
}
