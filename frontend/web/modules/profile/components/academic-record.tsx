"use client";

import React from "react";
import { Calculator, Plus, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/core";
import {
  cgpa,
  classOfDegree,
  fmt2,
  carryoversOf,
  semestersOf,
} from "@/lib/gpa";
import { GRADE_POINTS, type GradeLetter, type GradeRecord } from "@/lib/types";
import { cn } from "@/lib/utils";

const GRADES: GradeLetter[] = ["A", "B", "C", "D", "E", "F"];

interface CalcRow {
  id: string;
  code: string;
  credits: number;
  grade: GradeLetter;
}

let rowSeq = 0;
const newRow = (): CalcRow => ({
  id: `calc_${rowSeq++}`,
  code: "",
  credits: 3,
  grade: "A",
});

export function AcademicRecord({
  records,
  sample = false,
}: {
  records: GradeRecord[];
  sample?: boolean;
}) {
  const cg = cgpa(records);
  const cls = classOfDegree(cg.cgpa);
  const semesters = semestersOf(records);
  const { failed, resolved } = carryoversOf(records);
  const outstanding = failed.filter((f) => !resolved.some((r) => r.code === f.code));

  const [calcOpen, setCalcOpen] = React.useState(false);
  const [rows, setRows] = React.useState<CalcRow[]>(() => [newRow(), newRow()]);

  const calcCredits = rows.reduce((n, r) => n + (Number(r.credits) || 0), 0);
  const calcPoints = rows.reduce(
    (n, r) => n + (Number(r.credits) || 0) * GRADE_POINTS[r.grade],
    0,
  );
  const calcGpa = calcCredits ? calcPoints / calcCredits : 0;
  const projectedCredits = cg.credits + calcCredits;
  const projectedPoints =
    records.reduce((n, r) => n + r.credits * GRADE_POINTS[r.grade], 0) + calcPoints;
  const projectedCgpa = projectedCredits ? projectedPoints / projectedCredits : 0;

  const update = (id: string, patch: Partial<CalcRow>) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <div className="flex flex-col gap-5">
      {/* Summary */}
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-semibold text-ink">Academic record</h2>
            {sample ? <Badge variant="outline">sample transcript</Badge> : null}
          </div>
          <Badge variant={cls.tone as "success" | "accent" | "warn" | "danger"}>
            {cls.label}
          </Badge>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="CGPA (5.0)" value={cg.credits ? fmt2(cg.cgpa) : "—"} accent />
          <Stat label="Total credits" value={String(cg.credits)} />
          <Stat label="Semesters" value={String(semesters.length)} />
          <Stat
            label="Carryovers"
            value={String(outstanding.length)}
            tone={outstanding.length > 0 ? "warn" : "neutral"}
          />
        </div>

        {outstanding.length > 0 ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-warn-ink/20 bg-warn-soft px-3 py-2 text-[12px] text-warn-ink">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {outstanding.length} outstanding carryover
              {outstanding.length > 1 ? "s" : ""}:{" "}
              {outstanding.map((f) => f.code).join(", ")}. Clearing these lifts your CGPA.
            </span>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setCalcOpen((v) => !v)}>
            <Calculator className="size-3.5" /> {calcOpen ? "Hide" : "Open"} GPA calculator
          </Button>
        </div>

        {calcOpen ? (
          <div className="mt-4 rounded-3xl border border-line bg-sunken/50 p-3">
            <p className="text-[12px] font-medium text-ink">GPA calculator (what-if)</p>
            <p className="mt-0.5 text-[11.5px] text-ink-faint">
              Add courses you expect this semester to preview your GPA and projected CGPA.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead>
                  <tr className="text-[10.5px] uppercase tracking-wide text-ink-faint">
                    <th className="pb-2 pr-2 font-semibold">Course</th>
                    <th className="pb-2 pr-2 font-semibold">Units</th>
                    <th className="pb-2 pr-2 font-semibold">Grade</th>
                    <th className="pb-2 font-semibold" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-1 pr-2">
                        <Input
                          value={r.code}
                          onChange={(e) => update(r.id, { code: e.target.value })}
                          placeholder="e.g. MEE 305"
                          className="h-8 w-32"
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <Input
                          type="number"
                          min={1}
                          max={6}
                          value={r.credits}
                          onChange={(e) =>
                            update(r.id, { credits: Number(e.target.value) || 0 })
                          }
                          className="h-8 w-16"
                        />
                      </td>
                      <td className="py-1 pr-2">
                        <select
                          value={r.grade}
                          onChange={(e) =>
                            update(r.id, { grade: e.target.value as GradeLetter })
                          }
                          className="h-8 rounded-lg border border-line-strong bg-surface px-2 text-[13px] text-ink"
                        >
                          {GRADES.map((g) => (
                            <option key={g} value={g}>
                              {g} ({GRADE_POINTS[g]})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1">
                        <button
                          type="button"
                          onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
                          className="rounded-md p-1.5 text-ink-faint hover:bg-sunken hover:text-danger"
                          aria-label="Remove course"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="ghost" onClick={() => setRows((rs) => [...rs, newRow()])}>
                <Plus className="size-3.5" /> Add course
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setRows([newRow(), newRow()])}>
                <RotateCcw className="size-3.5" /> Clear
              </Button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <MiniStat label="This semester GPA" value={calcCredits ? fmt2(calcGpa) : "—"} />
              <MiniStat label="Credits added" value={String(calcCredits)} />
              <MiniStat
                label="Projected CGPA"
                value={projectedCredits ? fmt2(projectedCgpa) : "—"}
                accent
              />
            </div>
          </div>
        ) : null}
      </Card>

      {/* Semester breakdown */}
      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-ink">Results by semester</h2>
        {semesters.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-ink-faint">
            No results recorded yet — your transcript will build up here as semesters complete.
          </p>
        ) : (
          <div className="mt-3 flex flex-col gap-4">
            {semesters.map((s) => (
              <div key={s.semester}>
                <div className="flex items-center justify-between">
                  <p className="text-[12.5px] font-semibold text-ink">
                    {s.semester}
                    <span className="ml-2 font-normal text-ink-faint">
                      {s.rows[0]?.level ?? ""}
                    </span>
                  </p>
                  <Badge variant={s.gpa >= 3.5 ? "success" : s.gpa >= 2.4 ? "accent" : "warn"}>
                    GPA {fmt2(s.gpa)} · {s.credits} units
                  </Badge>
                </div>
                <div className="mt-1.5 overflow-x-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-faint">
                        <th className="py-1.5 pr-3 font-semibold">Course</th>
                        <th className="py-1.5 pr-3 font-semibold">Units</th>
                        <th className="py-1.5 pr-3 font-semibold">Score</th>
                        <th className="py-1.5 font-semibold">Grade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.rows.map((r) => (
                        <tr key={r.id} className="border-b border-line/60 last:border-0">
                          <td className="py-1.5 pr-3">
                            <span className="font-medium text-ink">{r.code}</span>
                            <span className="ml-2 text-ink-faint">{r.title}</span>
                            {r.isRepeat || r.status === "carryover" ? (
                              <Badge variant="warn" className="ml-2 align-middle">
                                carryover
                              </Badge>
                            ) : null}
                          </td>
                          <td className="py-1.5 pr-3 tabular-nums text-ink-soft">
                            {r.credits}
                          </td>
                          <td className="py-1.5 pr-3 tabular-nums text-ink-soft">{r.score}</td>
                          <td className="py-1.5">
                            <Badge variant={r.grade === "F" ? "danger" : "success"}>
                              {r.grade}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
  tone = "neutral",
}: {
  label: string;
  value: string;
  accent?: boolean;
  tone?: "neutral" | "warn";
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border p-3",
        tone === "warn" ? "border-warn-ink/20 bg-warn-soft/40" : "border-line bg-surface",
      )}
    >
      <p
        className={cn(
          "text-[20px] font-semibold tabular-nums leading-none",
          accent ? "text-accent" : "text-ink",
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[11px] leading-snug text-ink-faint">{label}</p>
    </div>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2">
      <p
        className={cn(
          "text-[16px] font-semibold tabular-nums leading-none",
          accent ? "text-accent" : "text-ink",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-[10.5px] leading-snug text-ink-faint">{label}</p>
    </div>
  );
}
