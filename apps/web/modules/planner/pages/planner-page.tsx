"use client";

import React, { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, Circle, Plus, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { MonthCalendar, type CalendarTask } from "@/modules/planner/components/calendar";
import { AIAssistant } from "@/modules/ai/components/study-assistant";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Label,
  PageHeading,
} from "@/components/ui/core";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay";
import { cn, formatDate } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <PlannerView />
    </Ready>
  );
}

function PlannerView() {
  const { state, viewer, now, course, addStudyTask, toggleStudyTask, enrolledCoursesOf } =
    useAgora();

  const nowDate = new Date(now);
  const [cursorKey, setCursorKey] = useState(() =>
    `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}`,
  );
  const [selectedKey, setSelectedKey] = useState(() => nowDate.toISOString().slice(0, 10));
  const [addOpen, setAddOpen] = useState(false);
  const [addDefaultDate, setAddDefaultDate] = useState(selectedKey);
  const [generated, setGenerated] = useState<Suggestion[] | null>(null);

  const myCourseIds = useMemo(() => enrolledCoursesOf(viewer.id).map((c) => c.id), [
    enrolledCoursesOf,
    viewer.id,
  ]);

  const myTasks = state.studyTasks
    .filter((t) => t.studentId === viewer.id)
    .sort((a, b) => a.due.localeCompare(b.due));

  /* Assignment deadlines as calendar markers */
  const deadlines = useMemo(
    () =>
      state.assignments
        .filter(
          (a) =>
            myCourseIds.includes(a.courseId) &&
            new Date(a.deadline).getTime() > now - 86400000 * 60 &&
            new Date(a.deadline).getTime() < now + 86400000 * 90,
        )
        .sort((x, y) => x.deadline.localeCompare(y.deadline))
        .map((a) => ({
          date: a.deadline.slice(0, 10),
          label: `Due: ${a.title}`,
        })),
    [state.assignments, myCourseIds, now],
  );

  const openAssignments = state.assignments
    .filter((a) => myCourseIds.includes(a.courseId))
    .filter((a) => {
      const st = state.assignmentStatuses.find(
        (x) => x.assignmentId === a.id && x.studentId === viewer.id,
      );
      return (st?.progress ?? "not_started") !== "done";
    })
    .sort((x, y) => x.deadline.localeCompare(y.deadline));

  /* ---- deterministic study plan ---- */
  const generatePlan = () => {
    const out: Suggestion[] = [];
    // 1. work sessions two days before each open deadline
    for (const a of openAssignments.slice(0, 5)) {
      const due = new Date(a.deadline);
      const c = course(a.courseId);
      out.push({
        key: `plan_${a.id}_work`,
        title: `Work on ${a.title} (${c?.code})`,
        date: new Date(due.getTime() - 86400000 * 2).toISOString().slice(0, 10),
        courseId: a.courseId,
      });
      out.push({
        key: `plan_${a.id}_final`,
        title: `Final check & submit ${a.title}`,
        date: new Date(due.getTime() - 86400000).toISOString().slice(0, 10),
        courseId: a.courseId,
      });
    }
    setGenerated(out);
    toast.success("Draft plan ready — add what fits");
  };

  const addGenerated = (s: Suggestion) => {
    addStudyTask({
      studentId: viewer.id,
      title: s.title,
      courseId: s.courseId,
      due: s.date,
      done: false,
    });
    setGenerated((g) => (g ?? []).filter((x) => x.key !== s.key));
    toast.success("Task added — see it on the calendar");
  };

  const aiContext = useMemo(() => {
    const lines = [
      "The student is planning a study week with this calendar helper.",
      `Open assignments: ${
        openAssignments.length
          ? openAssignments
              .slice(0, 5)
              .map((a) => `${a.title} (due ${a.deadline.slice(0, 10)})`)
              .join("; ")
          : "none right now"
      }.`,
      "Give a realistic plan of 3–5 study blocks. Reply as a plain list, one line per block:",
      "day (YYYY-MM-DD) — task title.",
    ];
    return lines.join("\n");
  }, [openAssignments]);

  return (
    <div>
      <PageHeading
        title="Study Planner"
        description="Plan revision around your deadlines. The AI companion keeps you honest — ask it to draft a week, then adjust on the calendar."
        actions={
          <>
            <Button variant="secondary" onClick={generatePlan}>
              <Wand2 className="size-4" /> Draft a plan
            </Button>
            <Button
              onClick={() => {
                setAddDefaultDate(selectedKey);
                setAddOpen(true);
              }}
            >
              <Plus className="size-4" /> Add task
            </Button>
          </>
        }
      />

      {/* Draft plan card */}
      {generated && generated.length > 0 ? (
        <Card className="mb-4 border-accent-border bg-accent-soft/40 p-4">
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-accent">
            <Sparkles className="size-3.5" /> Draft plan from your open deadlines
          </p>
          <ul className="mt-2 space-y-1.5">
            {generated.map((s) => (
              <li
                key={s.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface px-3 py-2"
              >
                <span className="min-w-0 text-[12.5px] text-ink">
                  <strong className="font-medium">{formatDate(s.date, { day: "numeric", month: "short", weekday: "short" })}</strong>
                  {" — "}
                  {s.title}
                </span>
                <Button size="sm" variant="secondary" onClick={() => addGenerated(s)}>
                  Add to calendar
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <MonthCalendar
          tasks={myTasks as CalendarTask[]}
          deadlines={deadlines}
          nowMs={now}
          cursorKey={cursorKey}
          onStep={(d) => {
            const [y, m] = cursorKey.split("-").map(Number);
            const next = new Date(y, m - 1 + d, 1);
            setCursorKey(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`);
          }}
          onJumpToToday={() => {
            setCursorKey(`${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}`);
            setSelectedKey(nowDate.toISOString().slice(0, 10));
          }}
          selectedKey={selectedKey}
          onSelect={setSelectedKey}
          onToggleTask={toggleStudyTask}
          onAddTask={(dateKey) => {
            setAddDefaultDate(dateKey);
            setAddOpen(true);
          }}
        />

        {/* Right rail */}
        <div className="space-y-4">
          <AIAssistant
            title="Planning companion"
            subtitle="Say what you need to cover — it drafts blocks"
            context={aiContext}
            placeholder="e.g. plan my week around the thermodynamics test"
            compact
          />

          {/* Upcoming tasks */}
          <Card>
            <div className="flex items-center justify-between px-4 pt-4">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Upcoming tasks</h2>
              <Badge variant="neutral">{myTasks.filter((t) => !t.done).length} open</Badge>
            </div>
            <div className="mt-3 divide-y divide-line border-t border-line">
              {myTasks.length === 0 ? (
                <EmptyState
                  className="m-4 border-0 bg-sunken/40"
                  icon={CalendarClock}
                  title="No study tasks yet"
                  description="Add a task or ask the planner to draft one from your deadlines."
                />
              ) : (
                myTasks
                  .filter((t) => new Date(t.due).getTime() >= now - 86400000 * 2)
                  .slice(0, 8)
                  .map((t) => (
                    <div key={t.id} className="flex items-center gap-2.5 px-4 py-2.5">
                      <button
                        onClick={() => toggleStudyTask(t.id)}
                        aria-label={t.done ? "Mark as not done" : "Mark as done"}
                        className="text-ink-faint hover:text-accent"
                      >
                        {t.done ? (
                          <CheckCircle2 className="size-4 text-success" />
                        ) : (
                          <Circle className="size-4" />
                        )}
                      </button>
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[12.5px] text-ink",
                          t.done && "text-ink-faint line-through",
                        )}
                      >
                        {t.title}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-ink-faint">
                        {formatDate(t.due, { day: "numeric", month: "short" })}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <AddTaskDialog
        key={addOpen ? addDefaultDate : "closed"}
        open={addOpen}
        onClose={() => setAddOpen(false)}
        defaultDate={addDefaultDate}
        courses={enrolledCoursesOf(viewer.id).map((c) => ({ id: c.id, code: c.code }))}
        onSave={(title, courseId, due) => {
          addStudyTask({ studentId: viewer.id, title, courseId: courseId || undefined, due, done: false });
          setAddOpen(false);
          toast.success("Task added");
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface Suggestion {
  key: string;
  title: string;
  date: string;
  courseId?: string;
}

function AddTaskDialog({
  open,
  onClose,
  defaultDate,
  courses,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  courses: { id: string; code: string }[];
  onSave: (title: string, courseId: string, due: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [due, setDue] = useState(defaultDate);

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? undefined : onClose())}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add a study task</DialogTitle>
          <DialogDescription>One focused block is enough to start.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-3">
          <div>
            <Label htmlFor="task-title">What will you work on?</Label>
            <input
              id="task-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Steam tables practice set"
              className="h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="task-course">Course (optional)</Label>
              <select
                id="task-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">— General —</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="task-due">Date</Label>
              <input
                id="task-due"
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
                className="h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!title.trim()}
            onClick={() => onSave(title.trim(), courseId, due)}
          >
            Add task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
