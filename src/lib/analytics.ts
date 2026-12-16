import type { LeaderRow, User } from "@/types";

export const average = (values: number[]) =>
  values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : 0;

/** Ranks students by their average percentage; more assessments taken breaks a tie. */
export function leaderboard(
  students: Pick<User, "id" | "fullName" | "academicYear" | "department">[],
  results: { studentId: string; percentage: number }[],
  limit = 10,
): LeaderRow[] {
  const byStudent = new Map<string, number[]>();
  for (const r of results) {
    const list = byStudent.get(r.studentId) ?? [];
    list.push(r.percentage);
    byStudent.set(r.studentId, list);
  }
  const rows: LeaderRow[] = [];
  for (const s of students) {
    const scores = byStudent.get(s.id);
    if (!scores?.length) continue;
    rows.push({
      studentId: s.id,
      name: s.fullName,
      academicYear: s.academicYear,
      department: s.department,
      score: average(scores),
      assessments: scores.length,
    });
  }
  return rows.sort((a, b) => b.score - a.score || b.assessments - a.assessments).slice(0, limit);
}

export function groupAverage<T>(items: T[], key: (t: T) => string, value: (t: T) => number) {
  const groups = new Map<string, number[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k) ?? [];
    list.push(value(item));
    groups.set(k, list);
  }
  return [...groups.entries()].map(([name, values]) => ({ name, average: average(values), count: values.length }));
}
