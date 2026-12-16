import { describe, expect, it } from "vitest";
import { leaderboard } from "@/lib/analytics";
import { attemptDeadline, canAccessAssessment, gradeAttempt, studentStatus, violationOutcome } from "@/lib/assessment-rules";
import { parseCsv, validateQuestionRows, validateStudentRows } from "@/lib/csv";

const student = { academicYear: 2 as const, department: "CSE", section: "A" };
const open = { academicYear: 2 as const, department: null, section: null, published: true };

describe("academic year access", () => {
  it("lets a second-year student see a second-year assessment", () => {
    expect(canAccessAssessment(student, open)).toBe(true);
  });
  it.each([1, 3, 4] as const)("blocks a second-year student from year %i assessments", (year) => {
    expect(canAccessAssessment(student, { ...open, academicYear: year })).toBe(false);
  });
  it("applies department and section restrictions when set", () => {
    expect(canAccessAssessment(student, { ...open, department: "ECE" })).toBe(false);
    expect(canAccessAssessment(student, { ...open, department: "CSE", section: "B" })).toBe(false);
    expect(canAccessAssessment(student, { ...open, department: "CSE", section: "A" })).toBe(true);
  });
  it("hides unpublished assessments", () => {
    expect(canAccessAssessment(student, { ...open, published: false })).toBe(false);
  });
});

describe("assessment status for a student", () => {
  const a = { startAt: "2026-01-10T09:00:00Z", endAt: "2026-01-12T09:00:00Z", maxAttempts: 1 };
  const at = (iso: string) => Date.parse(iso);
  it("is upcoming before the start, active inside the window", () => {
    expect(studentStatus(a, at("2026-01-09T00:00:00Z"), 0, false)).toBe("upcoming");
    expect(studentStatus(a, at("2026-01-11T00:00:00Z"), 0, false)).toBe("active");
  });
  it("is completed once every attempt is used, expired when missed", () => {
    expect(studentStatus(a, at("2026-01-11T00:00:00Z"), 1, false)).toBe("completed");
    expect(studentStatus(a, at("2026-01-13T00:00:00Z"), 0, false)).toBe("expired");
  });
  it("shows an unfinished attempt as in progress", () => {
    expect(studentStatus(a, at("2026-01-11T00:00:00Z"), 0, true)).toBe("in_progress");
  });
});

describe("scoring", () => {
  const questions = [
    { id: "a", correctIndex: 0, marks: 2 },
    { id: "b", correctIndex: 1, marks: 2 },
    { id: "c", correctIndex: 2, marks: 2 },
    { id: "d", correctIndex: 3, marks: 4 },
  ];
  it("counts correct, incorrect and unanswered questions and marks", () => {
    const score = gradeAttempt(questions, { a: 0, b: 3, d: 3 }, 0, 40);
    expect(score).toMatchObject({
      totalQuestions: 4, attempted: 3, correct: 2, incorrect: 1, unanswered: 1,
      totalMarks: 10, obtainedMarks: 6, percentage: 60, performance: "Average", passed: true,
    });
  });
  it("deducts negative marks for wrong answers and never goes below zero", () => {
    expect(gradeAttempt(questions, { a: 0, b: 3 }, 0.5, 40).obtainedMarks).toBe(1.5);
    expect(gradeAttempt(questions, { a: 1, b: 3 }, 1, 40).obtainedMarks).toBe(0);
  });
  it("marks a score under the pass percentage as not passed", () => {
    const score = gradeAttempt(questions, { a: 0 }, 0, 40);
    expect(score.passed).toBe(false);
    expect(score.performance).toBe("Needs Improvement");
  });
});

describe("proctoring limit", () => {
  it("warns below the limit and applies the admin's action at the limit", () => {
    expect(violationOutcome(2, 3, "submit")).toBe("warn");
    expect(violationOutcome(3, 3, "submit")).toBe("submit");
    expect(violationOutcome(3, 3, "flag")).toBe("flag");
  });
});

describe("attempt deadline", () => {
  it("ends at the duration or the window close, whichever is first", () => {
    const a = { durationMinutes: 30, endAt: "2026-01-12T09:00:00Z" };
    expect(attemptDeadline(a, { startedAt: "2026-01-11T09:00:00Z" })).toBe(Date.parse("2026-01-11T09:30:00Z"));
    expect(attemptDeadline(a, { startedAt: "2026-01-12T08:50:00Z" })).toBe(Date.parse("2026-01-12T09:00:00Z"));
  });
});

describe("bulk upload validation", () => {
  it("separates valid and invalid question rows with reasons", () => {
    const rows = parseCsv(
      'Question,Option A,Option B,Option C,Option D,Correct Option,Marks\n"What is 2 + 2, exactly?",1,2,3,4,D,2\nNo answer,1,2,3,4,E,2\nMissing option,1,,3,4,A,2\n',
    );
    const out = validateQuestionRows(rows);
    expect(out.valid).toEqual([{ text: "What is 2 + 2, exactly?", options: ["1", "2", "3", "4"], correctIndex: 3, marks: 2 }]);
    expect(out.invalid.map((i) => i.row)).toEqual([3, 4]);
  });
  it("rejects students with a bad year or an email already in use", () => {
    const rows = [
      ["Full Name", "Email", "Roll Number", "Academic Year", "Department", "Section", "Password"],
      ["Meera K", "meera@student.edu", "26CSE1", "1", "CSE", "A", ""],
      ["Bad Year", "bad@student.edu", "26CSE2", "5", "CSE", "A", ""],
      ["Taken", "taken@student.edu", "26CSE3", "2", "CSE", "A", ""],
    ];
    const out = validateStudentRows(rows, ["taken@student.edu"], []);
    expect(out.valid).toHaveLength(1);
    expect(out.invalid).toHaveLength(2);
  });
});

describe("top performers", () => {
  it("ranks by average percentage and keeps the top entries", () => {
    const students = [
      { id: "1", fullName: "A", academicYear: 1 as const, department: "CSE" },
      { id: "2", fullName: "B", academicYear: 2 as const, department: "ECE" },
      { id: "3", fullName: "C", academicYear: 3 as const, department: "IT" },
    ];
    const rows = leaderboard(students, [
      { studentId: "1", percentage: 60 }, { studentId: "1", percentage: 80 }, { studentId: "2", percentage: 90 },
    ], 10);
    expect(rows.map((r) => [r.name, r.score])).toEqual([["B", 90], ["A", 70]]);
  });
});
