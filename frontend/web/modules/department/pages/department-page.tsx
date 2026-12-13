"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, ClipboardCheck, HelpCircle, Users } from "lucide-react";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import { Badge, Card, EmptyState, PageHeading } from "@/components/ui/core";
import { cn, formatDate } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <DepartmentView />
    </Ready>
  );
}

interface Row {
  c: (typeof seed.courses)[number];
  roster: number;
  lastPct: number | null;
  lastDate: string | null;
  openQ: number;
  live: boolean;
}

function DepartmentView() {
  const { state, person } = useAgora();

  const rows = React.useMemo<Row[]>(() => {
    return (seed.courses as unknown as Row["c"][]).map((c) => {
      const roster = rosterFor(c.id, state.extraEnrollments);
      const closed = state.attendanceSessions.filter(
        (s) => s.courseId === c.id && s.status === "closed",
      );
      const last = closed[0];
      const live = state.attendanceSessions.some((s) => s.courseId === c.id && s.status === "open");
      return {
        c,
        roster,
        lastDate: last?.date ?? null,
        lastPct: last ? Math.round((last.presentIds.length / Math.max(1, roster)) * 100) : null,
        openQ: state.questions.filter(
          (q) => q.courseId === c.id && q.status !== "resolved" && q.answers.length === 0,
        ).length,
        live,
      };
    });
  }, [state.extraEnrollments, state.attendanceSessions, state.questions]);

  const totalClass = rows.reduce((n, r) => n + r.c.enrolledCount, 0);

  return (
    <div>
      <PageHeading
        title="Department"
        description="Marine Engineering at a glance — every course, its staff, class size, latest register and student question backlog. Simulated department data."
        actions={
          <Link
            href="/announcements"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[12.5px] font-medium transition-colors hover:bg-sunken hover:text-ink"
          >
            <Users className="size-3.5" /> Post an announcement
          </Link>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MiniStat icon={BookOpen} label="Courses of study" value={String(rows.length)} />
        <MiniStat
          icon={Users}
          label="Teaching staff"
          value={String(seed.people.filter((p) => p.role === "lecturer").length)}
        />
        <MiniStat icon={ClipboardCheck} label="Seats across courses" value={String(totalClass)} />
        <MiniStat
          icon={HelpCircle}
          label="Unanswered questions"
          value={String(rows.reduce((n, r) => n + r.openQ, 0))}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-wide text-ink-faint">
                <th className="px-5 py-3 font-semibold">Course</th>
                <th className="px-3 py-3 font-semibold">Lecturer</th>
                <th className="px-3 py-3 text-center font-semibold">Credits</th>
                <th className="px-3 py-3 text-center font-semibold">Class size</th>
                <th className="px-3 py-3 font-semibold">Last register</th>
                <th className="px-5 py-3 text-center font-semibold">Questions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ c, roster, lastPct, lastDate, openQ, live }) => (
                <tr key={c.id} className="transition-colors hover:bg-sunken/50">
                  <td className="px-5 py-3">
                    <Link href={`/courses/${c.id}`} className="block">
                      <span className="flex items-center gap-2">
                        <Badge variant="accent">{c.code}</Badge>
                        {live ? (
                          <span className="relative flex size-2">
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                            <span className="relative inline-flex size-2 rounded-full bg-success" />
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block font-medium text-ink">{c.title}</span>
                      <span className="text-[11.5px] text-ink-faint">{c.semester}</span>
                    </Link>
                  </td>
                  <td className="px-3 py-3">
                    <span className="text-ink">{person(c.lecturerId)?.name}</span>
                    <span className="block text-[11.5px] text-ink-faint">
                      {person(c.lecturerId)?.title}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums text-ink-soft">{c.credits}</td>
                  <td className="px-3 py-3 text-center tabular-nums text-ink-soft">
                    {c.enrolledCount}
                    <span className="block text-[11px] text-ink-faint">{roster} in cohort</span>
                  </td>
                  <td className="px-3 py-3">
                    {lastPct !== null ? (
                      <span
                        className={cn(
                          "font-medium tabular-nums",
                          lastPct >= 75 ? "text-success" : lastPct >= 40 ? "text-warn-ink" : "text-danger",
                        )}
                      >
                        {lastPct}% present
                      </span>
                    ) : (
                      <span className="text-ink-faint">—</span>
                    )}
                    {lastDate ? (
                      <span className="block text-[11px] text-ink-faint">
                        {formatDate(lastDate, { day: "numeric", month: "short" })}
                      </span>
                    ) : (
                      <span className="block text-[11px] text-ink-faint">no session yet</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-center">
                    {openQ > 0 ? (
                      <Badge variant="warn">{openQ} open</Badge>
                    ) : (
                      <Badge variant="neutral">clear</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-5 py-3 text-[11.5px] leading-relaxed text-ink-faint">
          Last-register percentages come from the current cohort. Class size is the full department
          intake for that course.
        </p>
      </Card>

      <Card className="mt-4 p-5">
        <EmptyState
          className="border-0"
          icon={ClipboardCheck}
          title="Course management tools arrive next"
          description="Request-based access and course rep assignment land in a following build stage — numbers you see here are already live."
        />
      </Card>
    </div>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-3xl border border-line bg-surface p-4">
      <Icon className="size-4 text-ink-faint" />
      <p className="mt-2 text-[20px] font-semibold tabular-nums leading-none text-ink">{value}</p>
      <p className="mt-1.5 text-[11.5px] leading-snug text-ink-faint">{label}</p>
    </div>
  );
}

function rosterFor(courseId: string, extra: { studentId: string; courseId: string }[]): number {
  const ids = new Set<string>();
  for (const e of seed.enrollments) if (e.courseId === courseId) ids.add(e.studentId);
  for (const e of extra) if (e.courseId === courseId) ids.add(e.studentId);
  return ids.size;
}
