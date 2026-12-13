"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, Landmark, Sigma } from "lucide-react";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import { Badge, Card, PageHeading } from "@/components/ui/core";
import { cgpa, fmt2, gpaFor } from "@/lib/gpa";
import type { GradeRecord } from "@/lib/types";

export default function Page() {
  return (
    <Ready>
      <CoursesView />
    </Ready>
  );
}

function CoursesView() {
  const { viewer, role, enrolledCoursesOf, lecturesCoursesOf, person } = useAgora();
  const isStudentKind = role === "student";

  /* ---- GPA record (completed semesters, seeded demo data) ---- */
  const records: GradeRecord[] = seed.gradesSeed.filter((r) => r.studentId === viewer.id);
  const cg = cgpa(records);
  const last = gpaFor(records, "2025/2026 · First");

  const courses =
    role === "lecturer"
      ? lecturesCoursesOf(viewer.id)
      : role === "hod"
        ? [...seed.courses]
        : enrolledCoursesOf(viewer.id);

  return (
    <div>
      <PageHeading
        title={isStudentKind ? "My Courses" : "Courses"}
        description={
          isStudentKind
            ? "Everything you are offering this session — open a course for materials, group chat and assignment tracking."
            : role === "lecturer"
              ? "Courses you teach this session."
              : "All Marine Engineering courses in the current session."
        }
      />

      {/* Student record strip */}
      {isStudentKind ? (
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            icon={GraduationCap}
            label="Course level"
            value={viewer.level ?? "200 Level"}
            sub="Marine Engineering · University of Maritime Studies"
          />
          <StatCard
            icon={Sigma}
            label="Grade point average (CGPA)"
            value={records.length ? fmt2(cg.cgpa) : "—"}
            sub={
              records.length
                ? `Across ${cg.credits} earned credits · 5-point scale`
                : "No academic record yet"
            }
          />
          <StatCard
            icon={Landmark}
            label="Last completed semester"
            value={records.length ? fmt2(last.gpa) : "—"}
            sub={records.length ? "2025/2026 · First semester GPA" : "Switch to a student account to view a record"}
          />
        </div>
      ) : null}

      {/* Course cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {courses.map((c) => {
          const lect = person(c.lecturerId);
          const isRepHere = "repId" in c ? c.repId === viewer.id : false;
          const gradesForCode = records.filter((r) => r.code === c.code);
          const gradeNote = isStudentKind
            ? c.session === "2026/2027"
              ? "In progress"
              : gradesForCode.length
                ? `Grade ${gradesForCode[gradesForCode.length - 1].grade}`
                : null
            : null;
          return (
            <Card key={c.id} interactive>
              <Link href={`/courses/${c.id}`} className="block p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-16 items-center justify-center rounded-md border border-accent-border bg-accent-soft text-[12px] font-bold text-accent">
                    {c.code.split(" ")[1]}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isRepHere ? <Badge variant="accent">Course rep</Badge> : null}
                    {gradeNote ? (
                      gradeNote === "In progress" ? (
                        <Badge variant="neutral">In progress</Badge>
                      ) : (
                        <Badge variant="success">{gradeNote}</Badge>
                      )
                    ) : null}
                    <Badge variant="outline">{c.credits} CU</Badge>
                  </div>
                </div>
                <h3 className="mt-3 text-[14.5px] font-semibold leading-tight text-ink">
                  {c.code} — {c.title}
                </h3>
                <p className="mt-0.5 text-[12px] text-ink-faint">{lect?.name}</p>
                <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-ink-soft">
                  {c.description}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                  <span className="text-[11.5px] text-ink-faint">
                    {c.enrolledCount} enrolled · {c.semester}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-accent">
                    Open <ArrowRight className="size-3.5" />
                  </span>
                </div>
              </Link>
            </Card>
          );
        })}
      </div>

      {courses.length === 0 ? (
        <Card className="p-8 text-center">
          <BookOpen className="mx-auto size-6 text-ink-faint" />
          <p className="mt-2 text-[13.5px] font-medium text-ink">No courses listed yet</p>
          <p className="mt-1 text-[12.5px] text-ink-faint">
            {role === "lecturer"
              ? "You will see courses assigned to you here once the department posts the teaching load."
              : "Enrolment for the session opens soon."}
          </p>
        </Card>
      ) : null}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md bg-accent-soft text-accent">
          <Icon className="size-3.5" />
        </span>
        <p className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">{label}</p>
      </div>
      <p className="mt-2 text-xl font-semibold tabular-nums tracking-[-0.01em] text-ink">{value}</p>
      <p className="mt-0.5 text-[11.5px] leading-snug text-ink-faint">{sub}</p>
    </Card>
  );
}
