import { DEPARTMENTS, toAcademicYear, type AcademicYear, type QuestionInput } from "@/types";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = String(v);
          return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\r\n");
}

export interface InvalidRow {
  row: number;
  reason: string;
}
export interface Validation<T> {
  valid: T[];
  invalid: InvalidRow[];
}

const cellAt = (r: string[], i: number) => (r[i] ?? "").trim();

/** Drops a heading row when the first cell matches the template's first heading. */
function body(rows: string[][], firstHeading: RegExp): { row: string[]; line: number }[] {
  const hasHeader = firstHeading.test(cellAt(rows[0] ?? [], 0));
  return rows.slice(hasHeader ? 1 : 0).map((row, i) => ({ row, line: i + (hasHeader ? 2 : 1) }));
}

export const QUESTION_TEMPLATE = toCsv([
  ["Question", "Option A", "Option B", "Option C", "Option D", "Correct Option", "Marks"],
  ["Which data structure works on the LIFO principle?", "Queue", "Stack", "Tree", "Graph", "B", 2],
  ["What is the time complexity of binary search?", "O(n)", "O(log n)", "O(n log n)", "O(1)", "B", 2],
]);

export function validateQuestionRows(rows: string[][]): Validation<QuestionInput> {
  const out: Validation<QuestionInput> = { valid: [], invalid: [] };
  for (const { row, line } of body(rows, /^question$/i)) {
    const text = cellAt(row, 0);
    const options = [1, 2, 3, 4].map((i) => cellAt(row, i));
    const correct = cellAt(row, 5).toUpperCase();
    const marks = Number(cellAt(row, 6));
    const correctIndex = ["A", "B", "C", "D"].indexOf(correct);
    let reason = "";
    if (!text) reason = "Question text is missing";
    else if (options.some((o) => !o)) reason = "All four options are required";
    else if (new Set(options).size < 4) reason = "Options must be different from each other";
    else if (correctIndex < 0) reason = "Correct option must be A, B, C or D";
    else if (!Number.isFinite(marks) || marks <= 0) reason = "Marks must be a number above 0";
    if (reason) out.invalid.push({ row: line, reason });
    else out.valid.push({ text, options, correctIndex, marks });
  }
  return out;
}

export interface StudentDraft {
  fullName: string;
  email: string;
  rollNumber: string;
  academicYear: AcademicYear;
  department: string;
  section: string;
  password: string;
}
export const DEFAULT_IMPORT_PASSWORD = "Welcome@123";

export const STUDENT_TEMPLATE = toCsv([
  ["Full Name", "Email", "Roll Number", "Academic Year", "Department", "Section", "Password"],
  ["Meera Krishnan", "meera.krishnan@student.edu", "26CSE101", 1, "CSE", "A", "Welcome@123"],
  ["Rohit Verma", "rohit.verma@student.edu", "25ECE102", 2, "ECE", "B", ""],
]);

export function validateStudentRows(
  rows: string[][],
  takenEmails: string[],
  takenRolls: string[],
): Validation<StudentDraft> {
  const out: Validation<StudentDraft> = { valid: [], invalid: [] };
  const emails = new Set(takenEmails.map((e) => e.toLowerCase()));
  const rolls = new Set(takenRolls.map((r) => r.toUpperCase()));
  for (const { row, line } of body(rows, /^full name$/i)) {
    const fullName = cellAt(row, 0);
    const email = cellAt(row, 1).toLowerCase();
    const rollNumber = cellAt(row, 2).toUpperCase();
    const academicYear = toAcademicYear(cellAt(row, 3));
    const department = cellAt(row, 4).toUpperCase();
    const section = cellAt(row, 5).toUpperCase();
    const password = cellAt(row, 6) || DEFAULT_IMPORT_PASSWORD;
    let reason = "";
    if (fullName.length < 2) reason = "Full name is missing";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) reason = "Email address is not valid";
    else if (emails.has(email)) reason = "Email is already registered or repeated";
    else if (!rollNumber) reason = "Roll number is missing";
    else if (rolls.has(rollNumber)) reason = "Roll number is already registered or repeated";
    else if (!academicYear) reason = "Academic year must be 1, 2, 3 or 4";
    else if (!DEPARTMENTS.includes(department)) reason = `Department must be one of ${DEPARTMENTS.join(", ")}`;
    else if (!section) reason = "Section is missing";
    else if (password.length < 6) reason = "Password must have at least 6 characters";
    if (reason || !academicYear) out.invalid.push({ row: line, reason });
    else {
      emails.add(email);
      rolls.add(rollNumber);
      out.valid.push({ fullName, email, rollNumber, academicYear, department, section, password });
    }
  }
  return out;
}
