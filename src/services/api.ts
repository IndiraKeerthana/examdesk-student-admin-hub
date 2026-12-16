/**
 * The single API layer the screens talk to. Each function names the REST endpoint it stands for,
 * so connecting the Node/Express backend means replacing a function body with a fetch to that
 * endpoint (sending the JWT) and nothing in the screens changes.
 *
 * Until then the bodies run against sample data in the browser (src/mocks). The role, ownership
 * and academic-year checks below are the ones the Express middleware and controllers must repeat:
 * a browser-only check is a convenience, not security.
 */
import { z } from "zod";
import { leaderboard } from "@/lib/analytics";
import { attemptDeadline, canAccessAssessment, gradeAttempt, studentStatus, violationOutcome } from "@/lib/assessment-rules";
import type { StudentDraft } from "@/lib/csv";
import { getDb, persist, resetDb } from "@/mocks/db";
import type { Db } from "@/mocks/seed";
import {
  DEPARTMENTS,
  type AdminAssessment, type Assessment, type AssessmentInput, type Attempt, type LeaderRow, type LogRow,
  type LogType, type PublicQuestion, type Question, type QuestionInput, type Result, type ResultRow,
  type ReviewItem, type Role, type Settings, type StoredUser, type StudentAssessment, type User,
  type ViolationResponse, type ViolationType,
} from "@/types";
import { getSessionUser, setSessionUser, toPublicUser } from "./session";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const wait = (ms = 160) => new Promise((resolve) => setTimeout(resolve, ms));
const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
const nowIso = () => new Date().toISOString();

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const out = schema.safeParse(value);
  if (!out.success) throw new ApiError(400, out.error.issues[0]?.message ?? "Please check the details you entered.");
  return out.data;
}

/** Stands in for the JWT + role middleware. */
function requireUser(role?: Role): StoredUser {
  const session = getSessionUser();
  const user = session ? getDb().users.find((u) => u.id === session.id) : undefined;
  if (!user || !user.active) throw new ApiError(401, "Please sign in again.");
  if (role && user.role !== role) throw new ApiError(403, "You do not have access to this.");
  return user;
}

function find<T extends { id: string }>(list: T[], id: string, what: string): T {
  const item = list.find((x) => x.id === id);
  if (!item) throw new ApiError(404, `${what} not found.`);
  return item;
}

const VIOLATION_TEXT: Record<ViolationType, string> = {
  fullscreen_exit: "Left fullscreen mode",
  tab_switch: "Switched to another tab or minimised the browser",
  window_blur: "Exam window lost focus",
};

function addLog(db: Db, attempt: Attempt, type: LogType, message: string) {
  db.logs.push({
    id: newId("log"), attemptId: attempt.id, assessmentId: attempt.assessmentId,
    studentId: attempt.studentId, type, message, at: nowIso(),
  });
}

function finalize(db: Db, attempt: Attempt, auto: boolean): Result {
  const existing = db.results.find((r) => r.attemptId === attempt.id);
  if (existing) return existing;
  const assessment = find(db.assessments, attempt.assessmentId, "Assessment");
  const questions = db.questions.filter((q) => q.assessmentId === assessment.id);
  attempt.status = auto ? "auto_submitted" : "submitted";
  attempt.submittedAt = nowIso();
  const result: Result = {
    id: newId("res"), attemptId: attempt.id, assessmentId: assessment.id, studentId: attempt.studentId,
    submittedAt: attempt.submittedAt,
    ...gradeAttempt(questions, attempt.answers, assessment.negativeMarks, db.settings.passPercentage),
  };
  db.results.push(result);
  return result;
}

/** Attempts whose time ran out while the student was away are closed and scored. */
function closeOverdue(db: Db, studentId: string) {
  let changed = false;
  for (const attempt of db.attempts) {
    if (attempt.studentId !== studentId || attempt.status !== "in_progress") continue;
    const assessment = db.assessments.find((a) => a.id === attempt.assessmentId);
    if (!assessment || Date.now() >= attemptDeadline(assessment, attempt)) {
      if (assessment) finalize(db, attempt, true);
      changed = true;
    }
  }
  if (changed) persist();
}

function toStudentAssessment(db: Db, a: Assessment, studentId: string): StudentAssessment {
  const mine = db.attempts.filter((t) => t.assessmentId === a.id && t.studentId === studentId);
  const questions = db.questions.filter((q) => q.assessmentId === a.id);
  const submitted = mine.filter((t) => t.status !== "in_progress").length;
  return {
    ...a,
    questionCount: questions.length,
    marksTotal: questions.reduce((sum, q) => sum + q.marks, 0),
    attemptsUsed: submitted,
    status: studentStatus(a, Date.now(), submitted, mine.some((t) => t.status === "in_progress")),
  };
}

function toResultRow(db: Db, r: Result): ResultRow | null {
  const student = db.users.find((u) => u.id === r.studentId);
  const assessment = db.assessments.find((a) => a.id === r.assessmentId);
  const attempt = db.attempts.find((t) => t.id === r.attemptId);
  if (!student || !assessment) return null;
  return {
    ...r,
    assessmentName: assessment.name, academicYear: assessment.academicYear,
    studentName: student.fullName, rollNumber: student.rollNumber,
    department: student.department, section: student.section,
    violations: attempt?.violations ?? 0, flagged: attempt?.flagged ?? false,
    autoSubmitted: attempt?.status === "auto_submitted",
  };
}

const newestFirst = <T extends { submittedAt: string }>(rows: T[]) =>
  rows.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));

function ownAttempt(db: Db, attemptId: string, studentId: string): Attempt {
  const attempt = find(db.attempts, attemptId, "Attempt");
  if (attempt.studentId !== studentId) throw new ApiError(403, "This attempt belongs to another student.");
  return attempt;
}

const email = z.string().trim().toLowerCase().email("Enter a valid email address.");
const password = z.string().min(6, "Password must have at least 6 characters.");
const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name."),
  email,
  password,
  rollNumber: z.string().trim().toUpperCase().min(3, "Enter your roll number."),
  academicYear: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  department: z.string().refine((d) => DEPARTMENTS.includes(d), "Choose a department."),
  section: z.string().trim().toUpperCase().min(1, "Choose a section."),
});
export type RegisterInput = z.infer<typeof registerSchema>;

const assessmentSchema = z
  .object({
    name: z.string().trim().min(3, "Give the assessment a name."),
    description: z.string().trim(),
    academicYear: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    department: z.string().nullable(),
    section: z.string().nullable(),
    durationMinutes: z.number().int().min(1, "Duration must be at least 1 minute.").max(600),
    totalMarks: z.number().min(1, "Total marks must be above 0."),
    startAt: z.string().min(1, "Choose a start date and time."),
    endAt: z.string().min(1, "Choose an end date and time."),
    maxAttempts: z.number().int().min(1, "Allow at least 1 attempt.").max(10),
    negativeMarks: z.number().min(0, "Negative marks cannot be below 0."),
    instructions: z.string().trim(),
    published: z.boolean(),
    warningLimit: z.number().int().min(1, "Warning limit must be at least 1.").max(20),
    onLimit: z.enum(["submit", "flag"]),
  })
  .refine((a) => Date.parse(a.endAt) > Date.parse(a.startAt), "End date must be after the start date.");

const questionSchema = z.object({
  text: z.string().trim().min(3, "Enter the question."),
  options: z.array(z.string().trim().min(1, "Fill in all four options.")).length(4, "Four options are required."),
  correctIndex: z.number().int().min(0).max(3),
  marks: z.number().positive("Marks must be above 0."),
});

function assertUnique(db: Db, mail: string, roll: string, exceptId?: string) {
  if (db.users.some((u) => u.id !== exceptId && u.email === mail)) {
    throw new ApiError(409, "This email address is already registered.");
  }
  if (db.users.some((u) => u.id !== exceptId && u.role === "student" && u.rollNumber === roll)) {
    throw new ApiError(409, "This roll number is already registered.");
  }
}

export const api = {
  auth: {
    /** POST /api/auth/login */
    async login(input: { email: string; password: string; role: Role }): Promise<User> {
      await wait();
      const mail = input.email.trim().toLowerCase();
      const user = getDb().users.find((u) => u.email === mail);
      if (!user || user.password !== input.password) throw new ApiError(401, "Email or password is incorrect.");
      if (user.role !== input.role) {
        throw new ApiError(403, input.role === "admin" ? "This account is not an administrator." : "Administrators sign in from the admin page.");
      }
      if (!user.active) throw new ApiError(403, "This account has been deactivated. Contact your administrator.");
      const pub = toPublicUser(user);
      setSessionUser(pub);
      return pub;
    },
    /** POST /api/auth/register */
    async register(input: RegisterInput): Promise<User> {
      await wait();
      const data = parse(registerSchema, input);
      const db = getDb();
      assertUnique(db, data.email, data.rollNumber);
      const user: StoredUser = { id: newId("usr"), role: "student", active: true, createdAt: nowIso(), ...data };
      db.users.push(user);
      persist();
      const pub = toPublicUser(user);
      setSessionUser(pub);
      return pub;
    },
    /** POST /api/auth/logout */
    logout() {
      setSessionUser(null);
    },
    /** PATCH /api/auth/me — a student cannot change the academic year, department or section they registered with. */
    async updateProfile(input: { fullName: string; email?: string }): Promise<User> {
      await wait();
      const me = requireUser();
      const fullName = parse(z.string().trim().min(2, "Enter your full name."), input.fullName);
      if (input.email !== undefined && me.role === "admin") {
        const mail = parse(email, input.email);
        assertUnique(getDb(), mail, me.rollNumber, me.id);
        me.email = mail;
      }
      me.fullName = fullName;
      persist();
      const pub = toPublicUser(me);
      setSessionUser(pub);
      return pub;
    },
    /** POST /api/auth/change-password */
    async changePassword(input: { current: string; next: string }): Promise<void> {
      await wait();
      const me = requireUser();
      if (me.password !== input.current) throw new ApiError(400, "Your current password is incorrect.");
      me.password = parse(password, input.next);
      persist();
    },
  },

  student: {
    /** GET /api/leaderboard */
    async leaderboard(): Promise<LeaderRow[]> {
      await wait();
      requireUser();
      const db = getDb();
      return leaderboard(db.users.filter((u) => u.role === "student" && u.active), db.results);
    },
    /** GET /api/student/assessments — only the signed-in student's year, department and section. */
    async assessments(): Promise<StudentAssessment[]> {
      await wait();
      const me = requireUser("student");
      const db = getDb();
      closeOverdue(db, me.id);
      return db.assessments
        .filter((a) => canAccessAssessment(me, a))
        .map((a) => toStudentAssessment(db, a, me.id))
        .sort((a, b) => a.startAt.localeCompare(b.startAt));
    },
    /** GET /api/student/assessments/:id/paper — questions without correct answers. */
    async exam(assessmentId: string): Promise<{ assessment: StudentAssessment; questions: PublicQuestion[]; attempt: Attempt | null }> {
      await wait();
      const me = requireUser("student");
      const db = getDb();
      closeOverdue(db, me.id);
      const assessment = find(db.assessments, assessmentId, "Assessment");
      if (!canAccessAssessment(me, assessment)) {
        throw new ApiError(403, "This assessment is not assigned to your academic year, department or section.");
      }
      const questions = db.questions
        .filter((q) => q.assessmentId === assessmentId)
        .map(({ correctIndex: _hidden, ...rest }) => rest);
      const attempt = db.attempts.find(
        (t) => t.assessmentId === assessmentId && t.studentId === me.id && t.status === "in_progress",
      );
      return { assessment: toStudentAssessment(db, assessment, me.id), questions, attempt: attempt ?? null };
    },
    /** POST /api/student/assessments/:id/attempts */
    async startAttempt(assessmentId: string): Promise<Attempt> {
      await wait();
      const me = requireUser("student");
      const db = getDb();
      closeOverdue(db, me.id);
      const assessment = find(db.assessments, assessmentId, "Assessment");
      if (!canAccessAssessment(me, assessment)) {
        throw new ApiError(403, "This assessment is not assigned to your academic year, department or section.");
      }
      const card = toStudentAssessment(db, assessment, me.id);
      if (card.status === "in_progress") {
        const open = db.attempts.find((t) => t.assessmentId === assessmentId && t.studentId === me.id && t.status === "in_progress");
        if (open) return open;
      }
      if (card.status !== "active") throw new ApiError(409, "This assessment cannot be started right now.");
      if (card.questionCount === 0) throw new ApiError(409, "This assessment has no questions yet.");
      const attempt: Attempt = {
        id: newId("att"), assessmentId, studentId: me.id, startedAt: nowIso(), submittedAt: null,
        status: "in_progress", answers: {}, marked: [], violations: 0, flagged: false,
      };
      db.attempts.push(attempt);
      persist();
      return attempt;
    },
    /** PATCH /api/student/attempts/:id — autosave. */
    async saveProgress(attemptId: string, answers: Record<string, number>, marked: string[]): Promise<void> {
      const me = requireUser("student");
      const db = getDb();
      const attempt = ownAttempt(db, attemptId, me.id);
      if (attempt.status !== "in_progress") throw new ApiError(409, "This attempt has already been submitted.");
      const valid = new Set(db.questions.filter((q) => q.assessmentId === attempt.assessmentId).map((q) => q.id));
      attempt.answers = Object.fromEntries(Object.entries(answers).filter(([id, v]) => valid.has(id) && v >= 0 && v <= 3));
      attempt.marked = marked.filter((id) => valid.has(id));
      persist();
    },
    /** POST /api/student/attempts/:id/violations */
    async reportViolation(attemptId: string, type: ViolationType): Promise<ViolationResponse> {
      const me = requireUser("student");
      const db = getDb();
      const attempt = ownAttempt(db, attemptId, me.id);
      const assessment = find(db.assessments, attempt.assessmentId, "Assessment");
      if (attempt.status !== "in_progress") {
        return { count: attempt.violations, limit: assessment.warningLimit, outcome: "warn", result: null };
      }
      attempt.violations += 1;
      addLog(db, attempt, type, `${VIOLATION_TEXT[type]} (warning ${attempt.violations} of ${assessment.warningLimit})`);
      const outcome = violationOutcome(attempt.violations, assessment.warningLimit, assessment.onLimit);
      let result: Result | null = null;
      if (outcome === "submit") {
        result = finalize(db, attempt, true);
        addLog(db, attempt, "auto_submitted", "Warning limit reached. The assessment was submitted automatically.");
      } else if (outcome === "flag" && !attempt.flagged) {
        attempt.flagged = true;
        addLog(db, attempt, "flagged", "Warning limit reached. The attempt was flagged for review.");
      }
      persist();
      return { count: attempt.violations, limit: assessment.warningLimit, outcome, result };
    },
    /** POST /api/student/attempts/:id/submit */
    async submitAttempt(attemptId: string, auto = false): Promise<Result> {
      await wait();
      const me = requireUser("student");
      const db = getDb();
      const result = finalize(db, ownAttempt(db, attemptId, me.id), auto);
      persist();
      return result;
    },
    /** GET /api/student/results — the signed-in student's own results only. */
    async results(): Promise<ResultRow[]> {
      await wait();
      const me = requireUser("student");
      const db = getDb();
      closeOverdue(db, me.id);
      return newestFirst(db.results.filter((r) => r.studentId === me.id).flatMap((r) => toResultRow(db, r) ?? []));
    },
    /** GET /api/student/results/:attemptId — correct answers are included only because the attempt is submitted. */
    async result(attemptId: string): Promise<{ result: ResultRow; review: ReviewItem[] }> {
      await wait();
      const me = requireUser("student");
      const db = getDb();
      const attempt = ownAttempt(db, attemptId, me.id);
      const stored = db.results.find((r) => r.attemptId === attemptId);
      const row = stored ? toResultRow(db, stored) : null;
      if (!row) throw new ApiError(404, "Result not found.");
      const review = db.questions
        .filter((q) => q.assessmentId === attempt.assessmentId)
        .map((q) => ({ text: q.text, options: q.options, selected: attempt.answers[q.id] ?? null, correctIndex: q.correctIndex, marks: q.marks }));
      return { result: row, review };
    },
  },

  admin: {
    /** GET /api/admin/students */
    async students(): Promise<User[]> {
      await wait();
      requireUser("admin");
      return getDb().users.filter((u) => u.role === "student").map(toPublicUser);
    },
    /** PATCH /api/admin/students/:id */
    async saveStudent(id: string, input: Omit<RegisterInput, "password">): Promise<void> {
      await wait();
      requireUser("admin");
      const db = getDb();
      const student = find(db.users, id, "Student");
      const data = parse(registerSchema.omit({ password: true }), input);
      assertUnique(db, data.email, data.rollNumber, id);
      Object.assign(student, data);
      persist();
    },
    /** PATCH /api/admin/students/:id/status */
    async setStudentActive(id: string, active: boolean): Promise<void> {
      await wait();
      requireUser("admin");
      const db = getDb();
      find(db.users, id, "Student").active = active;
      persist();
    },
    /** POST /api/admin/students/import */
    async importStudents(drafts: StudentDraft[]): Promise<number> {
      await wait();
      requireUser("admin");
      const db = getDb();
      let added = 0;
      for (const draft of drafts) {
        const data = registerSchema.safeParse(draft);
        if (!data.success) continue;
        if (db.users.some((u) => u.email === data.data.email || u.rollNumber === data.data.rollNumber)) continue;
        db.users.push({ id: newId("usr"), role: "student", active: true, createdAt: nowIso(), ...data.data });
        added += 1;
      }
      persist();
      return added;
    },
    /** GET /api/admin/assessments */
    async assessments(): Promise<AdminAssessment[]> {
      await wait();
      requireUser("admin");
      const db = getDb();
      return db.assessments
        .map((a) => {
          const qs = db.questions.filter((q) => q.assessmentId === a.id);
          return {
            ...a,
            questionCount: qs.length,
            questionMarks: qs.reduce((sum, q) => sum + q.marks, 0),
            attemptCount: db.attempts.filter((t) => t.assessmentId === a.id && t.status !== "in_progress").length,
          };
        })
        .sort((a, b) => b.startAt.localeCompare(a.startAt));
    },
    /** GET /api/admin/assessments/:id — includes correct answers, admins only. */
    async assessment(id: string): Promise<{ assessment: Assessment; questions: Question[] }> {
      await wait();
      requireUser("admin");
      const db = getDb();
      return { assessment: find(db.assessments, id, "Assessment"), questions: db.questions.filter((q) => q.assessmentId === id) };
    },
    /** POST /api/admin/assessments, PUT /api/admin/assessments/:id */
    async saveAssessment(input: AssessmentInput, id?: string): Promise<Assessment> {
      await wait();
      requireUser("admin");
      const db = getDb();
      const data = parse(assessmentSchema, input);
      if (data.published && id === undefined) throw new ApiError(409, "Add questions before publishing. The assessment was not saved.");
      if (data.published && id && !db.questions.some((q) => q.assessmentId === id)) {
        throw new ApiError(409, "Add at least one question before publishing.");
      }
      let assessment: Assessment;
      if (id) {
        assessment = find(db.assessments, id, "Assessment");
        Object.assign(assessment, data);
      } else {
        assessment = { id: newId("asm"), createdAt: nowIso(), ...data };
        db.assessments.push(assessment);
      }
      persist();
      return assessment;
    },
    /** PATCH /api/admin/assessments/:id/publish */
    async setPublished(id: string, published: boolean): Promise<void> {
      await wait();
      requireUser("admin");
      const db = getDb();
      const assessment = find(db.assessments, id, "Assessment");
      if (published && !db.questions.some((q) => q.assessmentId === id)) {
        throw new ApiError(409, "Add at least one question before publishing.");
      }
      assessment.published = published;
      persist();
    },
    /** DELETE /api/admin/assessments/:id — also removes its questions, attempts, results and logs. */
    async deleteAssessment(id: string): Promise<void> {
      await wait();
      requireUser("admin");
      const db = getDb();
      db.assessments = db.assessments.filter((a) => a.id !== id);
      db.questions = db.questions.filter((q) => q.assessmentId !== id);
      db.attempts = db.attempts.filter((t) => t.assessmentId !== id);
      db.results = db.results.filter((r) => r.assessmentId !== id);
      db.logs = db.logs.filter((l) => l.assessmentId !== id);
      persist();
    },
    /** POST /api/admin/assessments/:id/questions, PUT /api/admin/questions/:id */
    async saveQuestion(assessmentId: string, input: QuestionInput, id?: string): Promise<void> {
      await wait();
      requireUser("admin");
      const db = getDb();
      find(db.assessments, assessmentId, "Assessment");
      const data = parse(questionSchema, input);
      if (id) Object.assign(find(db.questions, id, "Question"), data);
      else db.questions.push({ id: newId("qst"), assessmentId, ...data });
      persist();
    },
    /** DELETE /api/admin/questions/:id */
    async deleteQuestion(id: string): Promise<void> {
      await wait();
      requireUser("admin");
      const db = getDb();
      db.questions = db.questions.filter((q) => q.id !== id);
      persist();
    },
    /** POST /api/admin/assessments/:id/questions/import */
    async importQuestions(assessmentId: string, drafts: QuestionInput[]): Promise<number> {
      await wait();
      requireUser("admin");
      const db = getDb();
      find(db.assessments, assessmentId, "Assessment");
      let added = 0;
      for (const draft of drafts) {
        const data = questionSchema.safeParse(draft);
        if (!data.success) continue;
        db.questions.push({ id: newId("qst"), assessmentId, ...data.data });
        added += 1;
      }
      persist();
      return added;
    },
    /** GET /api/admin/results */
    async results(): Promise<ResultRow[]> {
      await wait();
      requireUser("admin");
      const db = getDb();
      return newestFirst(db.results.flatMap((r) => toResultRow(db, r) ?? []));
    },
    /** GET /api/admin/proctoring-logs */
    async logs(): Promise<LogRow[]> {
      await wait();
      requireUser("admin");
      const db = getDb();
      return db.logs
        .flatMap((l) => {
          const student = db.users.find((u) => u.id === l.studentId);
          const assessment = db.assessments.find((a) => a.id === l.assessmentId);
          if (!student || !assessment) return [];
          return [{ ...l, studentName: student.fullName, rollNumber: student.rollNumber, assessmentName: assessment.name }];
        })
        .sort((a, b) => b.at.localeCompare(a.at));
    },
    /** GET /api/admin/settings */
    async settings(): Promise<Settings> {
      await wait();
      requireUser("admin");
      return { ...getDb().settings };
    },
    /** PUT /api/admin/settings */
    async saveSettings(input: Settings): Promise<void> {
      await wait();
      requireUser("admin");
      const data = parse(
        z.object({
          defaultWarningLimit: z.number().int().min(1, "Warning limit must be at least 1.").max(20),
          defaultOnLimit: z.enum(["submit", "flag"]),
          passPercentage: z.number().min(1, "Pass percentage must be between 1 and 100.").max(100, "Pass percentage must be between 1 and 100."),
        }),
        input,
      );
      getDb().settings = data;
      persist();
    },
    /** Sample-data helper only; has no backend endpoint. */
    async resetSampleData(): Promise<void> {
      await wait();
      requireUser("admin");
      resetDb();
    },
  },
};

