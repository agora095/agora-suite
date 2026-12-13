"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Megaphone,
  School,
  Users,
} from "lucide-react";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import { Badge, Card, EmptyState } from "@/components/ui/core";
import { cn, greeting, timeAgo } from "@/lib/utils";

export function HodDashboard() {
  const { viewer, state, person, now } = useAgora();

  /* ---- Department-wide tallies ---- */
  const stats = React.useMemo(() => {
    const rosterIds = new Set<string>();
    for (const e of seed.enrollments) rosterIds.add(e.studentId);
    for (const e of state.extraEnrollments) rosterIds.add(e.studentId);
    const openQuestions = state.questions.filter((q) => q.status !== "resolved").length;
    const liveSessions = state.attendanceSessions.filter((s) => s.status === "open").length;
    const lecturers = seed.people.filter((p) => p.role === "lecturer").length;
    return {
      students: rosterIds.size,
      lecturers,
      courses: seed.courses.length,
      openQuestions,
      liveSessions,
    };
  }, [state.extraEnrollments, state.questions, state.attendanceSessions]);

  /* ---- Per-course picture: register quality + question backlog ---- */
  const courseRows = React.useMemo(() => {
    return (seed.courses as unknown as CourseRow[]).map((c) => {
      const roster = rosterFor(c.id, state.extraEnrollments);
      const closed = state.attendanceSessions.filter(
        (s) => s.courseId === c.id && s.status === "closed",
      );
      const last = closed[0];
      const lastPct = last
        ? Math.min(100, Math.round((last.presentIds.length / Math.max(1, roster)) * 100))
        : null;
      const openQ = state.questions.filter(
        (q) => q.courseId === c.id && q.status !== "resolved" && q.answers.length === 0,
      ).length;
      return { c, roster, lastPct, openQ };
    });
  }, [state.extraEnrollments, state.attendanceSessions, state.questions]);

  /* ---- Latest department notices ---- */
  const deptNotices = React.useMemo(
    () =>
      state.announcements
        .filter((a) => a.scope === "department")
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [state.announcements],
  );

  /* ---- Lecturers with cheeky workload view ---- */
  const staff = React.useMemo(() => {
    return seed.people
      .filter((p) => p.role === "lecturer")
      .map((p) => {
        const theirCourses = seed.courses.filter((c) => c.lecturerId === p.id);
        const openQ = state.questions.filter(
          (q) => theirCourses.some((c) => c.id === q.courseId) && q.status !== "resolved",
        ).length;
        return { p, theirCourses, openQ };
      });
  }, [state.questions]);

  return (
    <div className="flex flex-col gap-5">
      {/* Welcome */}
      <section className="rounded-[22px] border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(32_30_26/0.04)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.15em] text-ink-faint">{greeting(now)}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[30px]">
              {viewer.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-faint">
              <span className="inline-flex items-center gap-1.5">
                <School className="size-3.5" />
                Head of Department · Marine Engineering
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-3.5" />
                Session 2026/2027 · First Semester
              </span>
            </div>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:flex-row">
            <QuickAction href="/department" icon={BookOpen} label="Department" primary />
            <QuickAction href="/lecturers" icon={School} label="Lecturers" />
            <QuickAction href="/questions" icon={HelpCircle} label="Questions" />
            <QuickAction href="/announcements" icon={Megaphone} label="Announce" />
          </div>
        </div>
      </section>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={Users} label="Students in the cohort" value={stats.students} href="/department" />
        <Stat icon={School} label="Teaching staff" value={stats.lecturers} href="/lecturers" />
        <Stat icon={BookOpen} label="Courses of study" value={stats.courses} href="/department" />
        <Stat
          icon={HelpCircle}
          label="Open questions dept-wide"
          value={stats.openQuestions}
          href="/questions"
          tone={stats.openQuestions > 0 ? "warn" : "neutral"}
        />
      </div>

      {stats.liveSessions > 0 ? (
        <Card className="border-success/25 bg-success-soft/30 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="relative flex size-2 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            <p className="text-[13px] font-medium text-ink">
              {stats.liveSessions} check-in{stats.liveSessions === 1 ? "" : "s"} open now
            </p>
            <Badge variant="success" className="ml-auto">
              live
            </Badge>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Course health table */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-sky">
                <BookOpen className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Course health</h2>
                <p className="mt-0.5 text-[12px] text-ink-faint">
                  Attendance and open questions.
                </p>
              </div>
            </div>
            <Link href="/department" className="text-[12.5px] font-medium text-accent hover:underline">
              Full table
            </Link>
          </div>
          <div className="mt-3 divide-y divide-line border-t border-line">
            {courseRows.map(({ c, lastPct, openQ }) => (
              <Link
                key={c.id}
                href={`/courses/${c.id}`}
                className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-sunken/60"
              >
                <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded-xl border border-sky/20 bg-sky-soft text-[11px] font-bold text-sky">
                  {c.code.split(" ")[1]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-ink">{c.title}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-ink-faint">
                    {person(c.lecturerId)?.name} · {c.enrolledCount} enrolled
                  </span>
                </span>
                {lastPct !== null ? (
                  <Badge variant={lastPct >= 75 ? "success" : lastPct >= 40 ? "warn" : "danger"} className="hidden shrink-0 sm:inline-flex">
                    <ClipboardCheck className="size-3" /> last {lastPct}%
                  </Badge>
                ) : (
                  <Badge variant="neutral" className="hidden shrink-0 sm:inline-flex">
                    no register yet
                  </Badge>
                )}
                {openQ > 0 ? (
                  <Badge variant="accent" className="shrink-0">
                    {openQ} open
                  </Badge>
                ) : (
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                )}
                <ArrowRight className="size-3.5 shrink-0 text-line-strong" />
              </Link>
            ))}
          </div>
        </Card>

        {/* Department notices */}
        <Card>
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-clay">
                <Megaphone className="size-4" />
              </span>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Dept. announcements</h2>
            </div>
            <Link href="/announcements" className="text-[12.5px] font-medium text-accent hover:underline">
              Post
            </Link>
          </div>
          <div className="mt-3 divide-y divide-line border-t border-line">
            {deptNotices.map((a) => (
              <div key={a.id} className="px-5 py-3">
                <div className="flex items-center gap-2">
                  {a.importance === "important" ? <Badge variant="danger">Important</Badge> : null}
                  <span className="text-[11px] text-ink-faint">{timeAgo(a.createdAt, now)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[12.5px] font-medium leading-snug text-ink">
                  {a.title}
                </p>
                <p className="mt-0.5 truncate text-[11.5px] text-ink-faint">
                  {person(a.authorId)?.name ?? "Staff"}
                </p>
              </div>
            ))}
            {deptNotices.length === 0 ? (
              <EmptyState
                className="m-5 border-0 bg-sunken/40"
                title="No department notices"
                description="Post one from Announcements."
              />
            ) : null}
          </div>
        </Card>
      </div>

      {/* Staff load strip */}
      <Card>
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-butter-soft text-butter">
              <Users className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Teaching load</h2>
            </div>
          </div>
          <Link href="/lecturers" className="text-[12.5px] font-medium text-accent hover:underline">
            Open roster
          </Link>
        </div>
        <div className="mt-3 divide-y divide-line border-t border-line">
          {staff.map(({ p, theirCourses, openQ }) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">{p.name}</p>
                <p className="text-[11.5px] text-ink-faint">{p.title}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {theirCourses.map((c) => (
                  <Badge key={c.id} variant="neutral">
                    {c.code}
                  </Badge>
                ))}
              </div>
              {openQ > 0 ? (
                <Badge variant="warn" className="shrink-0">
                  {openQ} open question{openQ === 1 ? "" : "s"}
                </Badge>
              ) : (
                <Badge variant="success" className="shrink-0">
                  all clear
                </Badge>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ---------- Bits ---------- */

interface CourseRow {
  id: string;
  code: string;
  title: string;
  lecturerId: string;
  enrolledCount: number;
}

function rosterFor(courseId: string, extra: { studentId: string; courseId: string }[]): number {
  const ids = new Set<string>();
  for (const e of seed.enrollments) if (e.courseId === courseId) ids.add(e.studentId);
  for (const e of extra) if (e.courseId === courseId) ids.add(e.studentId);
  return ids.size;
}

function Stat({
  icon: Icon,
  label,
  value,
  href,
  tone = "neutral",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  href: string;
  tone?: "neutral" | "warn";
}) {
  return (
    <Link
      href={href}
      className="rounded-[18px] border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(32_30_26/0.04)] transition-colors hover:border-line-strong hover:shadow-[0_12px_32px_-18px_rgb(32_30_26/0.18)]"
    >
      <span
        className={cn(
          "flex size-8 items-center justify-center rounded-lg",
          tone === "warn" ? "bg-clay-soft text-clay" : "bg-butter-soft text-butter",
        )}
      >
        <Icon className="size-4" />
      </span>
      <p className="mt-3 text-[24px] font-semibold tabular-nums leading-none text-ink">{value}</p>
      <p className="mt-1.5 text-[11.5px] leading-snug text-ink-faint">{label}</p>
    </Link>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  primary,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors",
        primary
          ? "border-transparent bg-accent text-[color:var(--on-accent)] hover:bg-accent-hover"
          : "border-line-strong bg-surface text-ink-soft hover:bg-sunken hover:text-ink",
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </Link>
  );
}
