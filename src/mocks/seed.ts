import { gradeAttempt } from "@/lib/assessment-rules";
import { DEPARTMENTS, type AcademicYear, type Assessment, type Attempt, type ProctorLog, type Question, type Result, type Settings, type StoredUser, type ViolationType } from "@/types";
import { QUESTION_BANK } from "./question-bank";

export interface Db {
  users: StoredUser[];
  assessments: Assessment[];
  questions: Question[];
  attempts: Attempt[];
  results: Result[];
  logs: ProctorLog[];
  settings: Settings;
}

export const DEMO_STUDENT = { email: "ananya.reddy@student.edu", password: "Student@123" };
export const DEMO_ADMIN = { email: "admin@examdesk.edu", password: "Admin@123" };

const NAMES = [
  "Ananya Reddy", "Karthik Iyer", "Sneha Patel", "Arjun Nair", "Divya Sharma", "Rahul Menon",
  "Priya Venkatesh", "Vikram Rao", "Lakshmi Pillai", "Aditya Kulkarni", "Meghana Shetty", "Sai Teja Goud",
  "Nandini Joshi", "Harish Babu", "Keerthi Suresh", "Rohan Desai", "Pooja Hegde", "Manoj Kumar",
  "Swathi Naidu", "Abhishek Singh", "Tanvi Gupta", "Naveen Chandra", "Ishita Banerjee", "Varun Mishra",
  "Deepika Raman", "Siddharth Jain", "Bhavana Krishnan", "Yash Agarwal", "Shruti Bose", "Pranav Mohan",
  "Aishwarya Das", "Gautham Varma",
];

const SPECS: Record<AcademicYear, [string, string, string][]> = {
  1: [
    ["Engineering Mathematics – Unit Test 1", "maths", "Differentiation, integration and matrices."],
    ["Programming in C – Fundamentals", "cprog", "Data types, operators, loops and arrays."],
    ["Quantitative Aptitude – Weekly Test", "aptitude", "Percentages, ratios, series and time and work."],
    ["Programming in C – Pointers and Memory", "cprog", "Pointers, strings and dynamic memory."],
  ],
  2: [
    ["Data Structures – Mid Term", "ds", "Stacks, queues, trees and searching."],
    ["Database Management Systems – Quiz 1", "dbms", "Keys, normalisation and SQL basics."],
    ["Data Structures – Weekly Test 4", "ds", "Sorting, hashing and tree traversals."],
    ["Operating Systems – Unit Test 2", "os", "Scheduling, deadlocks and memory management."],
  ],
  3: [
    ["Computer Networks – Mid Term", "networks", "OSI layers, addressing and transport protocols."],
    ["Operating Systems – Internal Assessment", "os", "Processes, synchronisation and paging."],
    ["Web Technologies – Lab Assessment", "web", "HTML, React, Express and MongoDB basics."],
    ["Database Management Systems – Unit Test 3", "dbms", "Transactions, joins and indexing."],
  ],
  4: [
    ["Placement Aptitude – Mock Test 1", "aptitude", "Timed aptitude round in placement format."],
    ["Full Stack Development – Assessment", "web", "MERN stack concepts and REST APIs."],
    ["Placement Technical – Mock Test 2", "ds", "Core data structures and algorithms."],
    ["Computer Networks – Revision Test", "networks", "Quick revision of networking fundamentals."],
  ],
};

const INSTRUCTIONS = [
  "Read every question carefully before answering.",
  "Each question has four options and only one correct answer.",
  "Your answers are saved automatically as you go.",
  "The assessment opens in fullscreen. Leaving fullscreen or switching tabs is recorded as a warning.",
  "The assessment is submitted automatically when the timer runs out.",
].join("\n");

/** Small seeded generator so the sample data is the same on every fresh start. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const VIOLATIONS: [ViolationType, string][] = [
  ["tab_switch", "Switched to another tab or minimised the browser"],
  ["fullscreen_exit", "Left fullscreen mode"],
  ["window_blur", "Exam window lost focus"],
];

export function buildSeed(now: number): Db {
  const rng = mulberry32(20261216);
  const pick = <T,>(list: T[]): T => list[Math.floor(rng() * list.length)] as T;
  const iso = (ms: number) => new Date(ms).toISOString();
  const yy = new Date(now).getFullYear() % 100;
  const settings: Settings = { defaultWarningLimit: 3, defaultOnLimit: "submit", passPercentage: 40 };

  const users: StoredUser[] = [
    {
      id: "usr_admin", role: "admin", fullName: "Dr. Suresh Raghavan", email: DEMO_ADMIN.email,
      password: DEMO_ADMIN.password, rollNumber: "ADMIN", academicYear: 1, department: "Examination Cell",
      section: "-", active: true, createdAt: iso(now - 200 * DAY),
    },
  ];
  NAMES.forEach((fullName, i) => {
    const demo = i === 0;
    const academicYear = (demo ? 2 : (i % 4) + 1) as AcademicYear;
    const department = demo ? "CSE" : pick(DEPARTMENTS);
    users.push({
      id: `usr_${i + 1}`, role: "student", fullName,
      email: `${fullName.toLowerCase().replace(/[^a-z]+/g, ".")}@student.edu`,
      password: DEMO_STUDENT.password,
      rollNumber: `${yy - academicYear + 1}${department}${String(101 + i)}`,
      academicYear, department, section: demo ? "A" : pick(["A", "B"]),
      active: i !== 21, createdAt: iso(now - (150 - i * 3) * DAY),
    });
  });
  const skill = new Map(users.map((u) => [u.id, 0.42 + rng() * 0.52]));
  skill.set("usr_1", 0.8);

  const assessments: Assessment[] = [];
  const questions: Question[] = [];
  const attempts: Attempt[] = [];
  const results: Result[] = [];
  const logs: ProctorLog[] = [];

  // [start offset, end offset] in days from now: two closed, one open, one upcoming.
  const windows: [number, number][] = [[-20, -18], [-9, -8], [-1, 3], [4, 6]];
  const addAssessment = (
    id: string, year: AcademicYear, spec: [string, string, string], startAt: number, endAt: number,
    extra: Partial<Assessment> = {},
  ) => {
    const bank = QUESTION_BANK[spec[1]] ?? [];
    const a: Assessment = {
      id, name: spec[0], description: spec[2], academicYear: year, department: null, section: null,
      durationMinutes: 20, totalMarks: bank.length * 2, startAt: iso(startAt), endAt: iso(endAt),
      maxAttempts: 1, negativeMarks: 0, instructions: INSTRUCTIONS, published: true,
      warningLimit: settings.defaultWarningLimit, onLimit: settings.defaultOnLimit,
      createdAt: iso(startAt - 5 * DAY), ...extra,
    };
    assessments.push(a);
    bank.forEach(([text, options, correctIndex], qi) =>
      questions.push({ id: `${id}_q${qi + 1}`, assessmentId: id, text, options: [...options], correctIndex, marks: 2 }),
    );
    return a;
  };

  const sit = (a: Assessment, skipStudentId?: string) => {
    const qs = questions.filter((q) => q.assessmentId === a.id);
    const start = Date.parse(a.startAt);
    for (const u of users) {
      if (u.role !== "student" || u.academicYear !== a.academicYear || u.id === skipStudentId) continue;
      if (a.department && a.department !== u.department) continue;
      if (u.id !== "usr_1" && rng() > 0.9) continue;
      const s = skill.get(u.id) ?? 0.6;
      const answers: Record<string, number> = {};
      for (const q of qs) {
        if (rng() > 0.93) continue;
        answers[q.id] = rng() < s ? q.correctIndex : (q.correctIndex + 1 + Math.floor(rng() * 3)) % 4;
      }
      const startedAt = start + Math.floor(rng() * 20) * HOUR;
      const submittedAt = startedAt + (8 + Math.floor(rng() * 12)) * 60_000;
      const violations = u.id === "usr_1" ? 0 : rng() < 0.22 ? 1 + Math.floor(rng() * a.warningLimit) : 0;
      const auto = violations >= a.warningLimit;
      const attemptId = `att_${a.id}_${u.id}`;
      attempts.push({
        id: attemptId, assessmentId: a.id, studentId: u.id, startedAt: iso(startedAt), submittedAt: iso(submittedAt),
        status: auto ? "auto_submitted" : "submitted", answers, marked: [], violations, flagged: false,
      });
      for (let v = 0; v < violations; v++) {
        const [type, message] = pick(VIOLATIONS);
        logs.push({
          id: `log_${attemptId}_${v}`, attemptId, assessmentId: a.id, studentId: u.id, type,
          message: `${message} (warning ${v + 1} of ${a.warningLimit})`, at: iso(startedAt + (v + 2) * 150_000),
        });
      }
      if (auto) {
        logs.push({
          id: `log_${attemptId}_auto`, attemptId, assessmentId: a.id, studentId: u.id, type: "auto_submitted",
          message: "Warning limit reached. The assessment was submitted automatically.", at: iso(submittedAt),
        });
      }
      results.push({
        id: `res_${attemptId}`, attemptId, assessmentId: a.id, studentId: u.id, submittedAt: iso(submittedAt),
        ...gradeAttempt(qs, answers, a.negativeMarks, settings.passPercentage),
      });
    }
  };

  for (const year of [1, 2, 3, 4] as AcademicYear[]) {
    SPECS[year].forEach((spec, i) => {
      const [from, to] = windows[i] ?? [0, 1];
      const extra: Partial<Assessment> = i === 1 ? { negativeMarks: 0.5, durationMinutes: 15 } : {};
      const a = addAssessment(`asm_${year}_${i + 1}`, year, spec, now + from * DAY, now + to * DAY, extra);
      if (to < 0) sit(a);
    });
  }
  // Extra second-year examples: a missed test, a department-only test and an unpublished draft.
  const missed = addAssessment("asm_2_5", 2, ["Quantitative Aptitude – Practice Round", "aptitude", "Optional practice round for placements."], now - 5 * DAY, now - 4 * DAY);
  sit(missed, "usr_1");
  addAssessment("asm_2_6", 2, ["Web Technologies – CSE Lab Test", "web", "Lab test for the CSE department only."], now - 2 * HOUR, now + 2 * DAY, { department: "CSE", maxAttempts: 2 });
  addAssessment("asm_2_7", 2, ["Computer Networks – Surprise Quiz", "networks", "Draft quiz, not yet published."], now + 8 * DAY, now + 9 * DAY, { published: false });

  return { users, assessments, questions, attempts, results, logs, settings };
}
