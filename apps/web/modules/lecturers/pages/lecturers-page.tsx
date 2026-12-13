"use client";

import React from "react";
import Link from "next/link";
import { BadgeCheck, BookOpen, School, Users } from "lucide-react";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import { Badge, Card, EmptyState, PageHeading } from "@/components/ui/core";
import { cn } from "@/lib/utils";
import type { Course } from "@/lib/types";

export default function Page() {
  return (
    <Ready>
      <LecturersView />
    </Ready>
  );
}

function LecturersView() {
  const { state, people } = useAgora();

  /** Seed lecturers plus the visitor-built lecturer identity, if any. */
  const staff = React.useMemo(() => {
    return people
      .filter((p) => p.role === "lecturer")
      .map((p) => {
        const theirCourses =
          p.id === seed.PERSONAS.myself_lecturer
            ? (seed.courses as unknown as Course[]).filter((c) => state.teaching.includes(c.id))
            : (seed.courses as unknown as Course[]).filter((c) => c.lecturerId === p.id);
        const openQ = state.questions.filter(
          (q) => theirCourses.some((c) => c.id === q.courseId) && q.status !== "resolved",
        ).length;
        const live = state.attendanceSessions.some(
          (s) => s.status === "open" && theirCourses.some((c) => c.id === s.courseId),
        );
        const seats = theirCourses.reduce((n, c) => n + c.enrolledCount, 0);
        return { p, theirCourses, openQ, live, seats, custom: p.id === seed.PERSONAS.myself_lecturer };
      });
  }, [people, state.teaching, state.questions, state.attendanceSessions]);

  return (
    <div>
      <PageHeading
        title="Lecturers"
        description="The teaching roster of Marine Engineering — for the HOD. What each colleague carries this session, and their student question backlog."
      />

      {staff.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={School}
            title="No lecturers on record"
            description="Switch roles or reset the workspace to restore the sample staff roster."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {staff.map(({ p, theirCourses, openQ, live, seats, custom }) => (
            <Card key={p.id} className={cn("p-5", custom && "border-accent-border bg-accent-soft/20")}>
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <School className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14.5px] font-semibold text-ink">{p.name}</h3>
                    <Badge variant="neutral">{p.title ?? "Lecturer"}</Badge>
                    {custom ? <Badge variant="accent">you</Badge> : null}
                    {live ? (
                      <Badge variant="success">
                        <span className="relative mr-0.5 flex size-1.5">
                          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                          <span className="relative inline-flex size-1.5 rounded-full bg-success" />
                        </span>
                        live session
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[12px] text-ink-faint">
                    {theirCourses.length} course{theirCourses.length === 1 ? "" : "s"} · {seats} enrolled seats
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {theirCourses.length ? (
                  theirCourses.map((c) => (
                    <Link
                      key={c.id}
                      href={`/courses/${c.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-ink-soft transition-colors hover:border-accent-border hover:text-accent"
                    >
                      <BookOpen className="size-3" />
                      {c.code} · {c.title}
                    </Link>
                  ))
                ) : (
                  <p className="text-[12px] text-ink-faint">
                    No courses assigned this session — visit Profile to assign some.
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                <span className="text-[12px] text-ink-faint">
                  Student questions in their courses
                </span>
                {openQ > 0 ? (
                  <Badge variant="warn">
                    <BadgeCheck className="size-3" /> {openQ} to answer
                  </Badge>
                ) : (
                  <Badge variant="success">
                    <BadgeCheck className="size-3" /> all clear
                  </Badge>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card className="mt-4 p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Users className="size-4 text-ink-faint" />
          <p className="text-[12.5px] text-ink-soft">
            Allocation of new courses and course-repair review ship in the next build stage.
          </p>
        </div>
      </Card>
    </div>
  );
}
