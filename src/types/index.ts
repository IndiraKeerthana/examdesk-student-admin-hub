export type Role = "admin" | "student";
export type AcademicYear = 1 | 2 | 3 | 4;

export const ACADEMIC_YEARS: AcademicYear[] = [1, 2, 3, 4];
export const YEAR_LABEL: Record<AcademicYear, string> = {
  1: "First Year",
  2: "Second Year",
  3: "Third Year",
  4: "Fourth Year",
};
export const YEAR_SHORT: Record<AcademicYear, string> = {
  1: "1st Year",
  2: "2nd Year",
  3: "3rd Year",
  4: "4th Year",
};
export const DEPARTMENTS = ["CSE", "IT", "ECE", "EEE", "MECH", "CIVIL"];
export const SECTIONS = ["A", "B", "C"];

export function toAcademicYear(value: unknown): AcademicYear | null {
  const n = Number(value);
  return n === 1 || n === 2 || n === 3 || n === 4 ? n : null;
}

export interface User {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  rollNumber: string;
  academicYear: AcademicYear;
  department: string;
  section: string;
  active: boolean;
  createdAt: string;
}
/** Only the sample data layer holds passwords; the real backend stores bcrypt hashes. */
export interface StoredUser extends User {
  password: string;
}

export type LimitAction = "submit" | "flag";

export interface Assessment {
  id: string;
  name: string;
  description: string;
  academicYear: AcademicYear;
  department: string | null;
  section: string | null;
  durationMinutes: number;
  totalMarks: number;
  startAt: string;
  endAt: string;
  maxAttempts: number;
  /** Marks deducted for each wrong answer; 0 turns negative marking off. */
  negativeMarks: number;
  instructions: string;
  published: boolean;
  warningLimit: number;
  onLimit: LimitAction;
  createdAt: string;
}
export type AssessmentInput = Omit<Assessment, "id" | "createdAt">;

export interface Question {
  id: string;
  assessmentId: string;
  text: string;
  options: string[];
  correctIndex: number;
  marks: number;
}
export type QuestionInput = Omit<Question, "id" | "assessmentId">;
/** What a student receives while sitting an exam: no correct answer. */
export type PublicQuestion = Omit<Question, "correctIndex">;

export type AttemptStatus = "in_progress" | "submitted" | "auto_submitted";
export interface Attempt {
  id: string;
  assessmentId: string;
  studentId: string;
  startedAt: string;
  submittedAt: string | null;
  status: AttemptStatus;
  answers: Record<string, number>;
  marked: string[];
  violations: number;
  flagged: boolean;
}

export type PerformanceStatus = "Excellent" | "Good" | "Average" | "Needs Improvement";
export interface Score {
  totalQuestions: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  performance: PerformanceStatus;
  passed: boolean;
}
export interface Result extends Score {
  id: string;
  attemptId: string;
  assessmentId: string;
  studentId: string;
  submittedAt: string;
}

export type ViolationType = "fullscreen_exit" | "tab_switch" | "window_blur";
export type LogType = ViolationType | "auto_submitted" | "flagged";
export interface ProctorLog {
  id: string;
  attemptId: string;
  assessmentId: string;
  studentId: string;
  type: LogType;
  message: string;
  at: string;
}

export interface Settings {
  defaultWarningLimit: number;
  defaultOnLimit: LimitAction;
  passPercentage: number;
}

// ---- Shapes returned by the API layer ----
export type StudentAssessmentStatus = "upcoming" | "active" | "in_progress" | "completed" | "expired";
export interface StudentAssessment extends Assessment {
  questionCount: number;
  marksTotal: number;
  attemptsUsed: number;
  status: StudentAssessmentStatus;
}
export interface AdminAssessment extends Assessment {
  questionCount: number;
  questionMarks: number;
  attemptCount: number;
}
export interface ResultRow extends Result {
  assessmentName: string;
  academicYear: AcademicYear;
  studentName: string;
  rollNumber: string;
  department: string;
  section: string;
  violations: number;
  flagged: boolean;
  autoSubmitted: boolean;
}
export interface ReviewItem {
  text: string;
  options: string[];
  selected: number | null;
  correctIndex: number;
  marks: number;
}
export interface LogRow extends ProctorLog {
  studentName: string;
  rollNumber: string;
  assessmentName: string;
}
export interface LeaderRow {
  studentId: string;
  name: string;
  academicYear: AcademicYear;
  department: string;
  score: number;
  assessments: number;
}
export interface ViolationResponse {
  count: number;
  limit: number;
  outcome: "warn" | LimitAction;
  result: Result | null;
}
