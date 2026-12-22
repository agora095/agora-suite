"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  ClipboardCheck,
  ClipboardList,
  HelpCircle,
  Megaphone,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import type { Assignment } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Progress } from "@/components/ui/core";
import { cn, formatDeadline, greeting, timeAgo } from "@/lib/utils";

/* ---- Shared helpers ------------------------------------------------ */

/** Student ids enrolled in a course (seed roster + demo additions). */
function rosterIds(courseId: string, extra: { studentId: string; courseId: string }[]): string[] {
  const ids = new Set<string>();
  for (const e of seed.enrollments) if (e.courseId === courseId) ids.add(e.studentId);
  for (const e of extra) if (e.courseId === courseId) ids.add(e.studentId);
  return [...ids];
}

/** Stat pillar used across the lecturer overview. */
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
  tone?: "neutral" | "accent" | "warn";
}) {
  return (
    <Link
      href={href}
      className="group rounded-lg border border-line bg-surface p-4 transition-colors hover:border-accent/60"
    >
      <span
        className={cn(
          "flex size-7 items-center justify-center rounded-md border transition-colors",
          tone === "warn"
            ? "border-line bg-butter-soft text-butter"
            : tone === "accent"
              ? "border-accent-border bg-accent-soft text-accent"
              : "border-line bg-ivory text-ink-soft group-hover:border-accent-border group-hover:text-accent",
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <p className="mt-4 font-display text-[26px] font-semibold tabular-nums leading-none tracking-[-0.03em] text-ink">{value}</p>
      <p className="mt-1.5 text-[11.5px] leading-snug text-ink-faint">{label}</p>
    </Link>
  );
}

/** Buttons that look like the student dashboard's quick actions. */
function ShellAction({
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

export function LecturerDashboard() {
  const { viewer, state, now, person, course, lecturesCoursesOf, reviewMeeting, closeAttendance } =
    useAgora();

  const myCourses = lecturesCoursesOf(viewer.id);
  const myIds = React.useMemo(() => new Set(myCourses.map((c) => c.id)), [myCourses]);

  /* ---- Roster: everyone (seeded + demo additions) enrolled in my courses ---- */
  const roster = React.useMemo(() => {
    const set = new Set<string>();
    for (const cId of myIds) {
      for (const id of rosterIds(cId, state.extraEnrollments)) set.add(id);
    }
    return set;
  }, [myIds, state.extraEnrollments]);

  /* ---- Pending open questions in my courses ---- */
  const openQuestions = React.useMemo(
    () =>
      state.questions
        .filter((q) => myIds.has(q.courseId) && q.status !== "resolved")
        .sort((a, b) => b.upvotes - a.upvotes),
    [state.questions, myIds],
  );

  /* ---- Meeting requests addressed to me ---- */
  const pendingMeetings = React.useMemo(
    () =>
      state.meetingRequests
        .filter((m) => m.lecturerId === viewer.id && m.status === "pending")
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [state.meetingRequests, viewer.id],
  );

  /* ---- Open attendance sessions ---- */
  const openSessions = React.useMemo(
    () => state.attendanceSessions.filter((s) => s.status === "open" && myIds.has(s.courseId)),
    [state.attendanceSessions, myIds],
  );

  /* ---- Assignments across my courses ---- */
  const assignments = React.useMemo(
    () =>
      state.assignments
        .filter((a) => myIds.has(a.courseId))
        .sort((x, y) => new Date(x.deadline).getTime() - new Date(y.deadline).getTime()),
    [state.assignments, myIds],
  );

  /* ---- Latest group chatter ---- */
  const groupLatest = React.useMemo(() => {
    return [...myIds]
      .map((gid) => ({
        gid,
        latest: state.chatMessages
          .filter((m) => m.groupId === gid)
          .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime())[0],
      }))
      .filter((a) => a.latest)
      .sort(
        (a, b) =>
          new Date(b.latest!.createdAt).getTime() - new Date(a.latest!.createdAt).getTime(),
      )
      .slice(0, 4);
  }, [myIds, state.chatMessages]);

  return (
    <div className="flex flex-col gap-5">
      {/* Welcome */}
      <section className="rounded-[22px] border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(32_30_26/0.04)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] font-medium text-ink-faint">{greeting(now)}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[30px]">
              {viewer.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-faint">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="size-3.5" />
                Marine Engineering
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-3.5" />
                Session 2026/2027 · First Semester
              </span>
              {myCourses.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" />
                  {roster.size} students across your courses
                </span>
              ) : null}
            </div>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:flex-row">
            <ShellAction href="/attendance" icon={ClipboardCheck} label="Attendance" primary />
            <ShellAction href="/office" icon={BookOpen} label="Office Suite" />
            <ShellAction href="/assignments?new=1" icon={ClipboardList} label="Assignment" />
            <ShellAction href="/questions" icon={HelpCircle} label="Questions" />
            <ShellAction href="/announcements" icon={Megaphone} label="Announce" />
          </div>
        </div>
      </section>

      {myCourses.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            title="No courses assigned yet"
            description="Switch to a lecturer role from the profile menu to explore the full lecturer suite, or update your assigned courses in Profile."
          />
        </Card>
      ) : (
        <>
          {/* Stat tiles */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat icon={BookOpen} label="Courses this session" value={myCourses.length} href="/courses" />
            <Stat
              icon={HelpCircle}
              label="Open questions"
              value={openQuestions.length}
              href="/questions"
              tone={openQuestions.length > 0 ? "warn" : "neutral"}
            />
            <Stat
              icon={Users}
              label="Pending meeting requests"
              value={pendingMeetings.length}
              href="/meetings"
              tone={pendingMeetings.length > 0 ? "warn" : "neutral"}
            />
            <Stat
              icon={ClipboardCheck}
              label="Live attendance sessions"
              value={openSessions.length}
              href="/attendance"
              tone={openSessions.length > 0 ? "accent" : "neutral"}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Assignment pipeline */}
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between gap-3 px-5 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-clay">
                    <ClipboardList className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Assignment tracker</h2>
                  </div>
                </div>
                <Link href="/assignments" className="text-[12.5px] font-medium text-accent hover:underline">
                  Open all
                </Link>
              </div>
              <div className="mt-3 divide-y divide-line border-t border-line">
                {assignments.slice(0, 4).map((a) => (
                  <AssignmentRow key={a.id} a={a} />
                ))}
                {assignments.length === 0 ? (
                  <EmptyState
                    className="m-5 border-0 bg-sunken/40"
                    title="No assignments yet"
                    description="Publish an assignment to get started."
                  />
                ) : null}
              </div>
            </Card>

            {/* Pending meetings */}
            <Card>
              <div className="flex items-center justify-between gap-3 px-5 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-sky">
                    <Users className="size-4" />
                  </span>
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Meeting requests</h2>
                </div>
                <Link href="/meetings" className="text-[12.5px] font-medium text-accent hover:underline">
                  All
                </Link>
              </div>
              <div className="mt-3 divide-y divide-line border-t border-line">
                {pendingMeetings.slice(0, 3).map((m) => {
                  const c = m.courseId ? course(m.courseId) : undefined;
                  return (
                    <div key={m.id} className="px-5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">
                          {person(m.studentId)?.name ?? "A student"}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-ink-faint">
                          {c?.code} · prefers {m.preferredTime}
                        </p>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-ink-soft">
                        {m.reason}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            reviewMeeting(m.id, "accepted");
                            toast.success("Meeting accepted — the student has been notified");
                          }}
                        >
                          <Check className="size-3.5" /> Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            reviewMeeting(m.id, "declined");
                            toast("Meeting declined", {
                              description: "The student is asked to propose another time.",
                            });
                          }}
                        >
                          <X className="size-3.5" /> Decline
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {pendingMeetings.length === 0 ? (
                  <EmptyState
                    className="m-5 border-0 bg-sunken/40"
                    title="No pending requests"
                    description="Student requests will appear here."
                  />
                ) : null}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Open questions */}
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between gap-3 px-5 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-butter-soft text-butter">
                    <HelpCircle className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
                      Questions waiting for you
                    </h2>
                  </div>
                </div>
                <Link href="/questions" className="text-[12.5px] font-medium text-accent hover:underline">
                  Answer them
                </Link>
              </div>
              <div className="mt-3 divide-y divide-line border-t border-line">
                {openQuestions.slice(0, 4).map((q) => {
                  const c = course(q.courseId);
                  return (
                    <Link
                      key={q.id}
                      href="/questions"
                      className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-sunken/60"
                    >
                      <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded-xl border border-sky/20 bg-sky-soft text-[11px] font-bold text-sky">
                        {c?.code.split(" ")[1]}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-medium leading-snug text-ink">
                          {q.body}
                        </span>
                        <span className="mt-0.5 block text-[11.5px] text-ink-faint">
                          {person(q.askedById)?.name ?? "A student"} · ▲ {q.upvotes} upvotes ·{" "}
                          {q.answers.length ? `${q.answers.length} answer(s)` : "unanswered"}
                        </span>
                      </span>
                      <ArrowRight className="mt-2 size-3.5 shrink-0 text-line-strong" />
                    </Link>
                  );
                })}
                {openQuestions.length === 0 ? (
                  <EmptyState
                    className="m-5 border-0 bg-sunken/40"
                    title="Inbox zero on questions"
                    description="When students raise questions in your courses, they queue here."
                  />
                ) : null}
              </div>
            </Card>

            {/* Live attendance */}
            <Card>
              <div className="flex items-center justify-between gap-3 px-5 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-sky">
                    <ClipboardCheck className="size-4" />
                  </span>
                  <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Live check-ins</h2>
                </div>
                <Link href="/attendance" className="text-[12.5px] font-medium text-accent hover:underline">
                  Manage
                </Link>
              </div>
              <div className="mt-3 divide-y divide-line border-t border-line">
                {openSessions.map((s) => {
                  const c = course(s.courseId);
                  return (
                    <div key={s.id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-ink">{c?.code}</p>
                          <p className="mt-0.5 text-[11.5px] tabular-nums text-ink-faint">
                            {s.presentIds.length} of {rosterIds(s.courseId, state.extraEnrollments).length} checked in
                          </p>
                        </div>
                        <Badge variant="success" className="shrink-0">
                          open
                        </Badge>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-2 w-full"
                        onClick={() => {
                          closeAttendance(s.id);
                          toast.success("Check-in closed — attendance recorded");
                        }}
                      >
                        Close check-in
                      </Button>
                    </div>
                  );
                })}
                {openSessions.length === 0 ? (
                  <EmptyState
                    className="m-5 border-0 bg-sunken/40"
                    title="No live sessions"
                    description="Open a check-in from Attendance."
                  />
                ) : null}
              </div>
            </Card>
          </div>

          {/* Group chatter */}
          <Card>
            <div className="flex items-center justify-between gap-3 px-5 pt-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-clay">
                  <Megaphone className="size-4" />
                </span>
                <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Course group activity</h2>
              </div>
              <Link href="/messages" className="text-[12.5px] font-medium text-accent hover:underline">
                Open messages
              </Link>
            </div>
            <div className="mt-3 divide-y divide-line border-t border-line">
              {groupLatest.map(({ gid, latest }) => {
                const c = course(gid);
                const author = person(latest!.senderId);
                return (
                  <Link
                    key={gid}
                    href={`/messages?group=${gid}`}
                    className="flex gap-2.5 px-5 py-3 transition-colors hover:bg-sunken/60"
                  >
                    <span
                      className={cn(
                        "mt-1.5 size-1.5 shrink-0 rounded-full",
                        author?.role === "student" ? "bg-sky" : "bg-clay",
                      )}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-ink">
                        {latest!.body}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-ink-faint">
                        {c ? c.code : "200-Level channel"} · {author?.name ?? "Someone"} ·{" "}
                        {timeAgo(latest!.createdAt, now)}
                      </span>
                    </span>
                  </Link>
                );
              })}
              {groupLatest.length === 0 ? (
                <EmptyState
                  className="m-5 border-0 bg-sunken/40"
                  title="Quiet courses"
                  description="No messages in your course groups yet."
                />
              ) : null}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

/* One assignment with a done/working tally across the whole class roster. */
function AssignmentRow({ a }: { a: Assignment }) {
  const { state, course, now } = useAgora();
  const c = course(a.courseId);
  const roster = rosterIds(a.courseId, state.extraEnrollments);
  let done = 0;
  let working = 0;
  for (const stId of roster) {
    const p = state.assignmentStatuses.find(
      (x) => x.assignmentId === a.id && x.studentId === stId,
    )?.progress;
    if (p === "done") done += 1;
    else if (p === "in_progress" || p === "almost_done") working += 1;
  }
  const due = formatDeadline(a.deadline, now);
  return (
    <Link href="/assignments" className="block px-5 py-3 transition-colors hover:bg-sunken/60">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-ink">{a.title}</p>
          <p className="mt-0.5 text-[12px] text-ink-faint">
            {c?.code} · {roster.length} enrolled
          </p>
        </div>
        <Badge variant={due.tone === "danger" ? "danger" : due.tone === "warn" ? "warn" : "neutral"}>
          {due.label}
        </Badge>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Progress
          value={roster.length ? Math.round((done / roster.length) * 100) : 0}
          tone="success"
          className="flex-1"
        />
        <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">
          {done}/{roster.length} done · {working} working
        </span>
      </div>
    </Link>
  );
}
