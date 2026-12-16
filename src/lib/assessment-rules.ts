import type {
  Assessment,
  Attempt,
  LimitAction,
  PerformanceStatus,
  Question,
  Score,
  StudentAssessmentStatus,
  User,
} from "@/types";

type Audience = Pick<Assessment, "academicYear" | "department" | "section" | "published">;
type Learner = Pick<User, "academicYear" | "department" | "section">;

/** A student may only see and sit published assessments for their own year (and department/section when set). */
export function canAccessAssessment(student: Learner, assessment: Audience): boolean {
  if (!assessment.published) return false;
  if (assessment.academicYear !== student.academicYear) return false;
  if (assessment.department && assessment.department !== student.department) return false;
  if (assessment.section && assessment.section !== student.section) return false;
  return true;
}

type Window = Pick<Assessment, "startAt" | "endAt" | "maxAttempts">;

export function studentStatus(
  assessment: Window,
  now: number,
  submittedCount: number,
  hasInProgress: boolean,
): StudentAssessmentStatus {
  const start = Date.parse(assessment.startAt);
  const end = Date.parse(assessment.endAt);
  if (now < start) return "upcoming";
  if (hasInProgress && now <= end) return "in_progress";
  if (submittedCount >= assessment.maxAttempts) return "completed";
  if (now > end) return submittedCount > 0 ? "completed" : "expired";
  return "active";
}

export type AdminStatus = "draft" | "scheduled" | "live" | "closed";
export function adminStatus(
  assessment: Pick<Assessment, "startAt" | "endAt" | "published">,
  now: number,
): AdminStatus {
  if (!assessment.published) return "draft";
  if (now < Date.parse(assessment.startAt)) return "scheduled";
  if (now > Date.parse(assessment.endAt)) return "closed";
  return "live";
}

export function performanceStatus(percentage: number, passPercentage: number): PerformanceStatus {
  if (percentage < passPercentage) return "Needs Improvement";
  if (percentage >= 85) return "Excellent";
  if (percentage >= 70) return "Good";
  return "Average";
}

/** Scores objective questions. Wrong answers lose `negativeMarks` each; the total never drops below 0. */
export function gradeAttempt(
  questions: Pick<Question, "id" | "correctIndex" | "marks">[],
  answers: Record<string, number>,
  negativeMarks: number,
  passPercentage: number,
): Score {
  let correct = 0;
  let incorrect = 0;
  let totalMarks = 0;
  let earned = 0;
  for (const q of questions) {
    totalMarks += q.marks;
    const picked = answers[q.id];
    if (picked === undefined) continue;
    if (picked === q.correctIndex) {
      correct += 1;
      earned += q.marks;
    } else {
      incorrect += 1;
      earned -= negativeMarks;
    }
  }
  const obtainedMarks = Math.max(0, Math.round(earned * 100) / 100);
  const percentage = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 1000) / 10 : 0;
  return {
    totalQuestions: questions.length,
    attempted: correct + incorrect,
    correct,
    incorrect,
    unanswered: questions.length - correct - incorrect,
    totalMarks,
    obtainedMarks,
    percentage,
    performance: performanceStatus(percentage, passPercentage),
    passed: percentage >= passPercentage,
  };
}

/** What happens after the nth recorded violation, given the admin's limit and chosen action. */
export function violationOutcome(count: number, limit: number, onLimit: LimitAction): "warn" | LimitAction {
  return count >= limit ? onLimit : "warn";
}

/** An attempt ends when its duration runs out or the assessment window closes, whichever is first. */
export function attemptDeadline(
  assessment: Pick<Assessment, "durationMinutes" | "endAt">,
  attempt: Pick<Attempt, "startedAt">,
): number {
  return Math.min(
    Date.parse(attempt.startedAt) + assessment.durationMinutes * 60_000,
    Date.parse(assessment.endAt),
  );
}
