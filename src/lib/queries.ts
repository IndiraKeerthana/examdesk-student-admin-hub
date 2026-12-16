import { queryOptions } from "@tanstack/react-query";
import { api } from "@/services/api";

/** One place for query keys, so a save can refresh every screen that shows the same data. */
export const queries = {
  leaderboard: () => queryOptions({ queryKey: ["leaderboard"], queryFn: api.student.leaderboard }),
  myAssessments: () => queryOptions({ queryKey: ["student", "assessments"], queryFn: api.student.assessments }),
  myResults: () => queryOptions({ queryKey: ["student", "results"], queryFn: api.student.results }),
  myResult: (attemptId: string) => queryOptions({ queryKey: ["student", "results", attemptId], queryFn: () => api.student.result(attemptId) }),
  exam: (assessmentId: string) => queryOptions({ queryKey: ["student", "exam", assessmentId], queryFn: () => api.student.exam(assessmentId), staleTime: Infinity, gcTime: 0 }),
  students: () => queryOptions({ queryKey: ["admin", "students"], queryFn: api.admin.students }),
  assessments: () => queryOptions({ queryKey: ["admin", "assessments"], queryFn: api.admin.assessments }),
  assessment: (id: string) => queryOptions({ queryKey: ["admin", "assessments", id], queryFn: () => api.admin.assessment(id) }),
  results: () => queryOptions({ queryKey: ["admin", "results"], queryFn: api.admin.results }),
  logs: () => queryOptions({ queryKey: ["admin", "logs"], queryFn: api.admin.logs }),
  settings: () => queryOptions({ queryKey: ["admin", "settings"], queryFn: api.admin.settings }),
};
