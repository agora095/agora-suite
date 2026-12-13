"use client";

import React, { useState } from "react";
import { CalendarPlus, ChevronDown, ClipboardList, GraduationCap, Plus } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import type { AssignmentProgress } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  PageHeading,
  Progress,
  Textarea,
} from "@/components/ui/core";
import { cn, formatDeadline } from "@/lib/utils";

const PROGRESS_LABEL: Record<AssignmentProgress, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  almost_done: "Almost done",
  done: "Done",
};

export default function Page() {
  return (
    <Ready>
      <AssignmentsView />
    </Ready>
  );
}

function AssignmentsView() {
  const { viewer, state, course, person, addAssignment, addFeedback, lecturesCoursesOf, now } =
    useAgora();

  const mine = React.useMemo(
    () =>
      state.assignments
        .filter((a) => lecturesCoursesOf(viewer.id).some((c) => c.id === a.courseId))
        .sort((x, y) => new Date(x.deadline).getTime() - new Date(y.deadline).getTime()),
    [state.assignments, lecturesCoursesOf, viewer.id],
  );

  /* Deep link /assignments?new=1 — open the composer after hydration. */
  const [showForm, setShowForm] = useState(false);
  React.useEffect(() => {
    const t = setTimeout(() => {
      if (new URLSearchParams(window.location.search).get("new") === "1") setShowForm(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const [expended, setExpended] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null); // `${a.id}:${studentId}`
  const [fbDraft, setFbDraft] = useState<Record<string, string>>({});

  const selectStudent = (aId: string, sid: string, existingFb: string) => {
    const key = `${aId}:${sid}`;
    setSelectedKey((prev) => (prev === key ? null : key));
    setFbDraft((d) => (key in d ? d : { ...d, [key]: existingFb ?? "" }));
  };

  return (
    <div>
      <PageHeading
        title="Assignments"
        description="Publish work to your classes, watch progress come in live, and leave feedback the student sees instantly."
        actions={
          <Button onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Close" : <><Plus className="size-4" /> Publish assignment</>}
          </Button>
        }
      />

      {/* ---------------- Publish composer ---------------- */}
      {showForm ? (
        <Card className="mb-5 p-5">
          <PublishForm
            courses={lecturesCoursesOf(viewer.id).map((c) => ({ id: c.id, code: c.code }))}
            onPublish={(input) => {
              addAssignment({
                courseId: input.courseId,
                title: input.title,
                instructions: input.instructions,
                deadline: input.deadline,
                createdById: viewer.id,
              });
              toast.success("Assignment published — students were notified");
              setShowForm(false);
            }}
          />
        </Card>
      ) : null}

      {mine.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={ClipboardList}
            title="No assignments yet"
            description="Publish your first assignment for any of your courses using the button above."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {mine.map((a) => {
            const c = course(a.courseId);
            const due = formatDeadline(a.deadline, now);
            const roster = rosterIds(a.courseId, state);
            const open = expended === a.id;
            return (
              <Card key={a.id} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpended(open ? null : a.id)}
                  className="w-full px-5 py-4 text-left"
                  aria-expanded={open}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="accent">{c?.code}</Badge>
                        <h3 className="truncate text-[14px] font-semibold text-ink">{a.title}</h3>
                      </div>
                      <p className="mt-1.5 line-clamp-1 text-[12.5px] text-ink-faint">
                        {a.instructions}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant={
                          due.tone === "danger" ? "danger" : due.tone === "warn" ? "warn" : "neutral"
                        }
                      >
                        <CalendarPlus className="size-3" /> Due {due.label}
                      </Badge>
                      <ChevronDown
                        className={cn(
                          "size-4 text-ink-faint transition-transform",
                          open && "rotate-180",
                        )}
                      />
                    </div>
                  </div>
                  <ProgressTally a={a} />
                </button>

                {open ? (
                  <div className="border-t border-line bg-sunken/40 px-5 py-4">
                    <p className="text-[12px] leading-relaxed text-ink-soft">
                      <span className="font-medium text-ink">Instructions:</span> {a.instructions}
                    </p>
                    <div className="mt-3">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                        Class roster — tap a student to review &amp; give feedback
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {roster.map((sid) => {
                          const st = state.assignmentStatuses.find(
                            (x) => x.assignmentId === a.id && x.studentId === sid,
                          );
                          const p = (st?.progress ?? "not_started") as AssignmentProgress;
                          const key = `${a.id}:${sid}`;
                          const selected = selectedKey === key;
                          return (
                            <div key={sid} className={cn(
                              "rounded-lg border transition-colors",
                              selected ? "border-accent bg-accent-soft/60" : "border-line bg-surface",
                            )}>
                              <button
                                type="button"
                                onClick={() => selectStudent(a.id, sid, st?.feedback ?? "")}
                                className="w-full p-3 text-left"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <GraduationCap className="size-3.5 shrink-0 text-ink-faint" />
                                    <span className="truncate text-[12.5px] font-medium text-ink">
                                      {person(sid)?.name ?? sid}
                                    </span>
                                  </span>
                                  <Badge
                                    variant={p === "done" ? "success" : p === "not_started" ? "neutral" : "accent"}
                                    className="shrink-0"
                                  >
                                    {PROGRESS_LABEL[p]}
                                  </Badge>
                                </div>
                                {st?.feedback ? (
                                  <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-ink-soft">
                                    “{st.feedback}”
                                  </p>
                                ) : null}
                              </button>
                              {selected ? (
                                <div className="px-3 pb-3">
                                  <Label htmlFor={`fb-${key}`}>Feedback</Label>
                                  <Textarea
                                    id={`fb-${key}`}
                                    className="mt-1.5"
                                    rows={3}
                                    placeholder="Concrete, kind, specific — the student sees this instantly."
                                    value={fbDraft[key] ?? ""}
                                    onChange={(e) =>
                                      setFbDraft((d) => ({ ...d, [key]: e.target.value }))
                                    }
                                  />
                                  <div className="mt-2 flex gap-2">
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        const fb = (fbDraft[key] ?? "").trim();
                                        if (!fb) {
                                          toast.error("Write the feedback before sending");
                                          return;
                                        }
                                        addFeedback(a.id, sid, fb);
                                        toast.success("Feedback sent — the student was notified");
                                      }}
                                    >
                                      Send feedback
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setSelectedKey(null)}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                        {roster.length === 0 ? (
                          <p className="text-[12px] text-ink-faint">
                            {c?.code} has no enrolled students yet.
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---- Publish form -------------------------------------------------- */

function PublishForm({
  courses,
  onPublish,
}: {
  courses: { id: string; code: string }[];
  onPublish: (input: { courseId: string; title: string; instructions: string; deadline: string }) => void;
}) {
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [deadline, setDeadline] = useState("");
  const [err, setErr] = useState("");

  if (courses.length === 0) {
    return (
      <EmptyState
        className="border-0"
        title="No courses assigned"
        description="Assign yourself to a course in Profile before publishing work."
      />
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim().length < 4) return setErr("Give the assignment a clear title.");
        if (instructions.trim().length < 12)
          return setErr("Add instructions — at least a sentence or two.");
        if (!deadline) return setErr("Pick a deadline date.");
        setErr("");
        onPublish({
          courseId,
          title: title.trim(),
          instructions: instructions.trim(),
          deadline: new Date(`${deadline}T23:59:00`).toISOString(),
        });
      }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="pub-course">Course</Label>
          <select
            id="pub-course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="mt-1.5 h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-ink focus:border-accent focus:outline-none"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="pub-deadline">Deadline</Label>
          <Input
            id="pub-deadline"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="mt-1.5"
          />
        </div>
      </div>
      <div className="mt-4">
        <Label htmlFor="pub-title">Title</Label>
        <Input
          id="pub-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Second-Law Problem Set"
          className="mt-1.5"
        />
      </div>
      <div className="mt-4">
        <Label htmlFor="pub-instructions">Instructions</Label>
        <Textarea
          id="pub-instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="What to do, which materials, expected format, page limits…"
          rows={3}
          className="mt-1.5"
        />
      </div>
      {err ? <p className="mt-2 text-[12px] font-medium text-danger">{err}</p> : null}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[11.5px] text-ink-faint">
          Note: publishing notifies the course roster instantly — nothing is emailed.
        </p>
        <Button type="submit">
          <Plus className="size-4" /> Publish
        </Button>
      </div>
    </form>
  );
}

/* ---- Pieces -------------------------------------------------------- */

function rosterIds(courseId: string, state: { extraEnrollments: { studentId: string; courseId: string }[] }): string[] {
  const ids = new Set<string>();
  for (const e of seed.enrollments) if (e.courseId === courseId) ids.add(e.studentId);
  for (const e of state.extraEnrollments) if (e.courseId === courseId) ids.add(e.studentId);
  return [...ids];
}

function ProgressTally({ a }: { a: { id: string; courseId: string } }) {
  const { state } = useAgora();
  const roster = rosterIds(a.courseId, state);
  if (roster.length === 0) return null;
  let done = 0;
  let working = 0;
  for (const sid of roster) {
    const p = state.assignmentStatuses.find(
      (x) => x.assignmentId === a.id && x.studentId === sid,
    )?.progress;
    if (p === "done") done += 1;
    else if (p === "in_progress" || p === "almost_done") working += 1;
  }
  return (
    <div className="mt-3 flex items-center gap-2">
      <Progress
        value={Math.round((done / roster.length) * 100)}
        tone="success"
        className="flex-1"
      />
      <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">
        {done}/{roster.length} done · {working} working
      </span>
    </div>
  );
}
