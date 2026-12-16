import { format } from "date-fns";

export const formatDateTime = (iso: string) => format(new Date(iso), "d MMM yyyy, h:mm a");
export const formatDate = (iso: string) => format(new Date(iso), "d MMM yyyy");

/** ISO string to the value a datetime-local input expects, in the viewer's time zone. */
export const toLocalInput = (iso: string) => format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
export const fromLocalInput = (value: string) => new Date(value).toISOString();

export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return `${h > 0 ? `${pad(h)}:` : ""}${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
