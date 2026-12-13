import { GRADE_POINTS, type GradeLetter, type GradeRecord } from "./types";

/** Nigerian 5-point letter grade from a raw score. */
export function gradeFor(score: number): { grade: GradeLetter; point: number } {
  if (score >= 70) return { grade: "A", point: GRADE_POINTS.A };
  if (score >= 60) return { grade: "B", point: GRADE_POINTS.B };
  if (score >= 50) return { grade: "C", point: GRADE_POINTS.C };
  if (score >= 45) return { grade: "D", point: GRADE_POINTS.D };
  if (score >= 40) return { grade: "E", point: GRADE_POINTS.E };
  return { grade: "F", point: GRADE_POINTS.F };
}

/** GPA for one completed semester. */
export function gpaFor(records: GradeRecord[], semester: string): {
  gpa: number;
  credits: number;
} {
  const rows = records.filter((r) => r.semester === semester);
  const credits = rows.reduce((n, r) => n + r.credits, 0);
  if (credits === 0) return { gpa: 0, credits: 0 };
  const points = rows.reduce((n, r) => n + r.credits * GRADE_POINTS[r.grade], 0);
  return { gpa: points / credits, credits };
}

/** Cumulative GPA across all completed semesters. */
export function cgpa(records: GradeRecord[]): {
  cgpa: number;
  credits: number;
} {
  const credits = records.reduce((n, r) => n + r.credits, 0);
  if (credits === 0) return { cgpa: 0, credits: 0 };
  const points = records.reduce((n, r) => n + r.credits * GRADE_POINTS[r.grade], 0);
  return { cgpa: points / credits, credits };
}

export function fmt2(n: number): string {
  return n.toFixed(2);
}

/** Class of degree on the Nigerian 5-point scale. */
export function classOfDegree(score: number): {
  label: string;
  tone: "success" | "accent" | "warn" | "danger" | "neutral";
} {
  if (score >= 4.5) return { label: "First Class", tone: "success" };
  if (score >= 3.5) return { label: "Second Class Upper (2:1)", tone: "success" };
  if (score >= 2.4) return { label: "Second Class Lower (2:2)", tone: "accent" };
  if (score >= 1.5) return { label: "Third Class", tone: "warn" };
  if (score >= 1.0) return { label: "Pass", tone: "warn" };
  return { label: "Probation", tone: "danger" };
}

/** Group a student's records by semester, newest last, with per-semester GPA. */
export function semestersOf(records: GradeRecord[]): {
  semester: string;
  credits: number;
  gpa: number;
  rows: GradeRecord[];
}[] {
  const map = new Map<string, GradeRecord[]>();
  for (const r of records) {
    const arr = map.get(r.semester) ?? [];
    arr.push(r);
    map.set(r.semester, arr);
  }
  const out = [...map.entries()].map(([semester, rows]) => {
    const credits = rows.reduce((n, r) => n + r.credits, 0);
    const points = rows.reduce((n, r) => n + r.credits * GRADE_POINTS[r.grade], 0);
    return { semester, rows, credits, gpa: credits ? points / credits : 0 };
  });
  // sort by semester label (e.g. "2024/2025 · First")
  out.sort((a, b) => a.semester.localeCompare(b.semester));
  return out;
}

/** Failed courses and the retakes that resolve them. */
export function carryoversOf(records: GradeRecord[]): {
  failed: GradeRecord[];
  resolved: GradeRecord[];
} {
  const failed = records.filter((r) => r.grade === "F" || r.status === "failed");
  const resolved = records.filter((r) => r.isRepeat || r.status === "carryover");
  return { failed, resolved };
}
