"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  MapPin,
  MessagesSquare,
} from "lucide-react";
import { useAgora } from "@/lib/store";
import {
  Badge,
  Card,
  EmptyState,
  Progress,
  PROGRESS_LABELS,
} from "@/components/ui/core";
import { cn, formatDeadline, greeting, timeAgo } from "@/lib/utils";
import type { AssignmentProgress, TimetableSlot } from "@/lib/types";
import { formatDate } from "@/lib/utils";

/* ------------------------------------------------------------------ */

export function StudentDashboard() {
  const { viewer, state, enrolledCoursesOf, person, course, now } = useAgora();

  const mine = enrolledCoursesOf(viewer.id);
  const mineIds = new Set(mine.map((c) => c.id));

  const nowDate = new Date(now);
  const dow = nowDate.getDay(); // 0 Sun .. 6 Sat
  const slots = state.timetable
    .filter((t) => t.day === dow)
    .sort((a, b) => a.start.localeCompare(b.start));

  /* --- deadlines ---------------------------------------------------- */

  const deadlines = state.assignments
    .filter((a) => mineIds.has(a.courseId))
    .map((a) => {
      const st = state.assignmentStatuses.find(
        (x) => x.assignmentId === a.id && x.studentId === viewer.id,
      );
      return { a, progress: (st?.progress ?? "not_started") as AssignmentProgress };
    })
    .filter((d) => d.progress !== "done")
    .sort(
      (x, y) => new Date(x.a.deadline).getTime() - new Date(y.a.deadline).getTime(),
    )
    .slice(0, 4);

  /* --- group updates -------------------------------------------------- */

  const myGroups = [...mineIds, "dept-mee-200l"];
  const groupUpdates = myGroups
    .map((gid) => ({
      gid,
      latest: state.chatMessages
        .filter((m) => m.groupId === gid)
        .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime())[0],
    }))
    .filter((g) => g.latest)
    .sort((x, y) => new Date(y.latest!.createdAt).getTime() - new Date(x.latest!.createdAt).getTime())
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-5">
      {/* Welcome */}
      <section className="rounded-[22px] border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(32_30_26/0.04)] sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.15em] text-ink-faint">{greeting(now)}</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-[30px]">
              {viewer.name.replace(/^(Dr\.|Engr\.|Prof\.)\s+/, "")}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-faint">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="size-3.5" />
                Marine Engineering · {viewer.level}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-3.5" />
                Session 2026/2027 · First Semester
              </span>
              {state.persona === "rep" ? <Badge variant="accent">Course Rep — MEE 203</Badge> : null}
            </div>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:flex-row">
            <QuickAction
              href="/messages?group=mee203"
              icon={MessagesSquare}
              label="Ask a question"
              primary
              className="col-span-2 sm:col-span-1"
            />
            <QuickAction href="/library" icon={ClipboardList} label="My Library" />
            <QuickAction href="/planner" icon={CalendarClock} label="Planner" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Today */}
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-sky">
                <CalendarClock className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
                  Today {dow >= 1 && dow <= 5 ? `· ${["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dow]}` : ""}
                </h2>
                <p className="mt-0.5 text-[12px] text-ink-faint">
                  {formatDate(nowDate.toISOString(), { weekday: "long", day: "numeric", month: "long" })}
                </p>
              </div>
            </div>
            <Link href="/timetable" className="text-[12.5px] font-medium text-accent hover:underline">
              Full timetable
            </Link>
          </div>
          <div className="mt-3 divide-y divide-line border-t border-line">
            {slots.length === 0 ? (
              <EmptyState
                className="m-5 border-0 bg-sunken/40"
                title="No classes scheduled today"
              />
            ) : (
              slots.map((slot) => <TodaySlot key={slot.id} slot={slot} nowMs={now} />)
            )}
          </div>
        </Card>

        {/* Deadlines */}
        <Card>
          <div className="flex items-center gap-3 px-5 pt-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-clay-soft text-clay">
              <ClipboardList className="size-4" />
            </span>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Upcoming deadlines</h2>
          </div>
          <div className="mt-3 divide-y divide-line border-t border-line">
            {deadlines.length === 0 ? (
              <EmptyState className="m-5 border-0 bg-sunken/40" title="Nothing due — well done" />
            ) : (
              deadlines.map(({ a, progress }) => {
                const c = course(a.courseId);
                const due = formatDeadline(a.deadline, now);
                return (
                  <Link
                    key={a.id}
                    href="/library"
                    className="block px-5 py-3 transition-colors hover:bg-sunken/60"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{a.title}</p>
                        <p className="mt-0.5 text-[12px] text-ink-faint">{c?.code}</p>
                      </div>
                      <Badge variant={due.tone === "danger" ? "danger" : due.tone === "warn" ? "warn" : "neutral"}>
                        {due.label}
                      </Badge>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <Progress value={PROGRESS_LABELS[progress]} tone={progress === "almost_done" ? "success" : "accent"} className="flex-1" />
                      <span className="shrink-0 text-[11px] text-ink-faint">
                        {progress === "not_started"
                          ? "Not started"
                          : progress === "in_progress"
                            ? "In progress"
                            : progress === "almost_done"
                              ? "Almost done"
                              : "Done"}
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* My courses */}
        <Card className="lg:col-span-2">
          <div className="flex items-center gap-3 px-5 pt-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-butter-soft text-butter">
              <GraduationCap className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">My courses</h2>
              <Link href="/courses" className="text-[12.5px] font-medium text-accent hover:underline">
                Open all
              </Link>
            </div>
          </div>
          <div className="mt-3 divide-y divide-line border-t border-line">
            {mine.map((c) => {
              const latest = state.materials
                .filter((m) => m.courseId === c.id)
                .sort((x, y) => new Date(y.addedAt).getTime() - new Date(x.addedAt).getTime())[0];
              const nextAsg = state.assignments
                .filter((a) => a.courseId === c.id && new Date(a.deadline).getTime() > nowDate.getTime())
                .sort((x, y) => new Date(x.deadline).getTime() - new Date(y.deadline).getTime())[0];
              return (
                <Link
                  key={c.id}
                  href={`/courses/${c.id}`}
                  className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-sunken/60"
                >
                  <span className="flex h-9 w-14 shrink-0 items-center justify-center rounded-xl border border-sky/20 bg-sky-soft text-[11px] font-bold text-sky">
                    {c.code.split(" ")[1]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink">
                      {c.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-ink-faint">
                      {person(c.lecturerId)?.name}
                      {latest
                        ? ` · New material ${timeAgo(latest.addedAt, now)}`
                        : ""}
                    </span>
                  </span>
                  {nextAsg ? (
                    <Badge variant="neutral" className="hidden shrink-0 sm:inline-flex">
                      {formatDeadline(nextAsg.deadline, now).label}
                    </Badge>
                  ) : null}
                  <ArrowRight className="size-3.5 shrink-0 text-line-strong" />
                </Link>
              );
            })}
          </div>
        </Card>

        {/* Group updates */}
        <Card>
          <div className="flex items-center gap-3 px-5 pt-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-soft text-sky">
              <MessagesSquare className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Group updates</h2>
              <Link href="/messages" className="text-[12.5px] font-medium text-accent hover:underline">
                Open messages
              </Link>
            </div>
          </div>
          <div className="mt-3 divide-y divide-line border-t border-line">
            {groupUpdates.length === 0 ? (
              <EmptyState
                className="m-5 border-0 bg-sunken/40"
                title="No group messages yet"
                description="Your course groups and the 200-Level channel appear here."
              />
            ) : (
              groupUpdates.map(({ gid, latest }) => {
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
                        author?.role === "lecturer" || author?.role === "hod" ? "bg-clay" : "bg-sky",
                      )}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-medium text-ink">
                        {latest!.body}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-snug text-ink-faint">
                        {c ? c.code : "200-Level channel"} · {author?.name ?? "Staff"} ·{" "}
                        {timeAgo(latest!.createdAt, now)}
                      </span>
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* Small helpers ------------------------------------------------------ */

function QuickAction({
  href,
  icon: Icon,
  label,
  primary,
  className,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  primary?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-[12.5px] font-medium transition-colors",
        primary
          ? "border-transparent bg-accent text-[color:var(--on-accent)] hover:bg-accent-hover"
          : "border-line-strong bg-surface text-ink-soft hover:bg-sunken hover:text-ink",
        className,
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </Link>
  );
}

function TodaySlot({ slot, nowMs }: { slot: TimetableSlot; nowMs: number }) {
  const { course, person } = useAgora();
  const c = course(slot.courseId);
  const now = new Date(nowMs);
  const [sh, sm] = slot.start.split(":").map(Number);
  const [eh, em] = slot.end.split(":").map(Number);
  const mins = now.getHours() * 60 + now.getMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  const status: "past" | "now" | "upcoming" = mins >= end ? "past" : mins >= start ? "now" : "upcoming";

  return (
    <Link
      href={`/courses/${slot.courseId}`}
      className="flex items-center gap-2 px-4 py-3 transition-colors hover:bg-sunken/60 sm:gap-3 sm:px-5"
    >
      <div className="w-14 shrink-0 sm:w-20">
        <p className="text-[13px] font-semibold tabular-nums text-ink">{slot.start}</p>
        <p className="text-[11px] tabular-nums text-ink-faint">{slot.end}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-ink">
          {c?.code} · {c?.title}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-faint">
          <span className="truncate">{person(c?.lecturerId ?? "")?.name}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3 shrink-0" />
            {slot.venue}
          </span>
        </p>
      </div>
      <Badge
        variant={status === "now" ? "accent" : status === "upcoming" ? "neutral" : "outline"}
        className="shrink-0"
      >
        {status === "now" ? "In progress" : status === "upcoming" ? "Upcoming" : "Completed"}
      </Badge>
    </Link>
  );
}
