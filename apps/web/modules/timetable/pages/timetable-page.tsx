"use client";

import React, { useMemo, useState } from "react";
import { Clock, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import {
  Badge,
  Button,
  Card,
  Label,
  PageHeading,
  Select,
} from "@/components/ui/core";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/overlay";
import { timeToMins } from "@/lib/utils";
import type { TimetableSlot } from "@/lib/types";

const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] as const;

export default function Page() {
  return (
    <Ready>
      <TimetableView />
    </Ready>
  );
}

function TimetableView() {
  const { state, role, addSlot, removeSlot } = useAgora();

  const slotsByDay = useMemo(() => {
    const map = new Map<number, TimetableSlot[]>();
    for (let d = 1; d <= 5; d++) {
      map.set(
        d,
        state.timetable
          .filter((t) => t.day === d)
          .sort((a, b) => a.start.localeCompare(b.start)),
      );
    }
    return map;
  }, [state.timetable]);

  const weeklyHours = state.timetable.reduce(
    (n, s) => n + timeToMins(s.end) - timeToMins(s.start),
    0,
  ) / 60;

  const [editor, setEditor] = useState<
    { mode: "create" } | { mode: "edit"; slot: TimetableSlot } | null
  >(null);

  return (
    <div>
      <PageHeading
        title="Timetable"
        description="Your weekly class schedule. Add, move or remove classes — everything is saved on this device."
        actions={
          <Button onClick={() => setEditor({ mode: "create" })}>
            <Plus className="size-4" /> Add class
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-faint">
        <Badge variant="neutral">{state.timetable.length} classes</Badge>
        <Badge variant="neutral">{weeklyHours.toFixed(1)} contact hours / week</Badge>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3.5" /> Mon–Fri · 2026/2027 First Semester
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[1, 2, 3, 4, 5].map((d) => (
          <div key={d} className="flex flex-col">
            <p className="mb-2 px-1 text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">
              {DAYS[d]}
            </p>
            <div className="flex flex-1 flex-col gap-2 rounded-3xl bg-sunken/40 p-2">
              {(slotsByDay.get(d) ?? []).map((slot) => (
                <SlotCard
                  key={slot.id}
                  slot={slot}
                  onEdit={() => setEditor({ mode: "edit", slot })}
                  onDelete={() => {
                    removeSlot(slot.id);
                    toast.success("Class removed from your timetable");
                  }}
                />
              ))}
              {slotsByDay.get(d)?.length === 0 ? (
                <p className="py-4 text-center text-[11.5px] text-ink-faint">Free day</p>
              ) : null}
              <button
                onClick={() => setEditor({ mode: "create" })}
                className="mt-auto inline-flex items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong px-2 py-1.5 text-[11.5px] font-medium text-ink-faint transition-colors hover:border-accent-border hover:text-accent"
              >
                <Plus className="size-3" /> Add
              </button>
            </div>
          </div>
        ))}
      </div>

      {role === "lecturer" || role === "hod" ? (
        <p className="mt-4 text-[12px] text-ink-faint">
          As {role === "lecturer" ? "a lecturer" : "the HOD"} you can use this board to sketch your
          contact times. Teaching assignments are final from the department view.
        </p>
      ) : null}

      <SlotEditorDialog
        key={editor ? (editor.mode === "edit" ? editor.slot.id : "create") : "none"}
        editor={editor}
        onClose={() => setEditor(null)}
        onSave={(slot, replaceId, mode) => {
          addSlot(slot, replaceId);
          setEditor(null);
          toast.success(mode === "edit" ? "Class updated" : "Class added to timetable");
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function SlotCard({
  slot,
  onEdit,
  onDelete,
}: {
  slot: TimetableSlot;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { course } = useAgora();
  const c = course(slot.courseId);
  return (
    <Card className="p-2.5">
      <div className="flex items-center justify-between gap-1">
        <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-bold text-accent">
          {c?.code.split(" ")[1]}
        </span>
        <span className="text-[11px] tabular-nums text-ink-faint">
          {slot.start}–{slot.end}
        </span>
      </div>
      <p className="mt-1.5 line-clamp-2 min-h-8 text-[12.5px] font-medium leading-tight text-ink">
        {c?.title}
      </p>
      <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-faint">
        <MapPin className="size-3" /> {slot.venue}
      </p>
      <div className="mt-2 flex gap-1 border-t border-line pt-1.5">
        <button
          onClick={onEdit}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-ink-soft hover:bg-sunken hover:text-ink"
        >
          <Pencil className="size-3" /> Edit
        </button>
        <button
          onClick={onDelete}
          className="inline-flex items-center justify-center rounded-md px-1.5 py-1 text-[11px] font-medium text-ink-faint hover:bg-sunken hover:text-danger"
          aria-label={`Remove ${c?.code} class`}
        >
          <Trash2 className="size-3" />
        </button>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function SlotEditorDialog({
  editor,
  onClose,
  onSave,
}: {
  editor: { mode: "create" } | { mode: "edit"; slot: TimetableSlot } | null;
  onClose: () => void;
  onSave: (slot: Omit<TimetableSlot, "id">, replaceId?: string, mode?: "create" | "edit") => void;
}) {
  const { state, course, enrolledCoursesOf, lecturesCoursesOf, viewer, removeSlot } = useAgora();
  const isEdit = editor?.mode === "edit";
  const slot = isEdit ? editor.slot : null;

  const options = useMemo(() => {
    if (viewer.role === "student") return enrolledCoursesOf(viewer.id);
    if (viewer.role === "hod") return [...seed.courses];
    return lecturesCoursesOf(viewer.id);
  }, [viewer.id, viewer.role, enrolledCoursesOf, lecturesCoursesOf]);

  const [courseId, setCourseId] = useState(() => slot?.courseId ?? "");
  const [day, setDay] = useState<1 | 2 | 3 | 4 | 5>(() => slot?.day ?? 1);
  const [start, setStart] = useState(() => slot?.start ?? "09:00");
  const [end, setEnd] = useState(() => slot?.end ?? "11:00");
  const [venue, setVenue] = useState(() => slot?.venue ?? "");

  const effectiveCourse = courseId || slot?.courseId || options[0]?.id || "";

  // Overlap check against other slots on the same day
  const conflict = useMemo(() => {
    if (!effectiveCourse) return null;
    const others = state.timetable.filter((t) => t.id !== slot?.id && t.day === day);
    const s = timeToMins(start);
    const e = timeToMins(end);
    return others.find((t) => s < timeToMins(t.end) && e > timeToMins(t.start)) ?? null;
  }, [state.timetable, day, start, end, slot?.id, effectiveCourse]);

  const invalid = !effectiveCourse || !start || !end || end <= start;

  return (
    <Dialog open={editor !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit class" : "Add a class"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the day, time or venue — saved to your timetable."
              : "Pick the course, day, time and venue for the new class."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <Label htmlFor="tt-course">Course</Label>
            <Select
              id="tt-course"
              value={effectiveCourse}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} — {o.title}
                </option>
              ))}
              {slot && !options.some((o) => o.id === slot.courseId) ? (
                <option value={slot.courseId}>
                  {course(slot.courseId)?.code} — {course(slot.courseId)?.title}
                </option>
              ) : null}
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label htmlFor="tt-day">Day</Label>
              <Select
                id="tt-day"
                value={String(day)}
                onChange={(e) => setDay(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
              >
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    {DAYS[d]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="tt-start">Starts</Label>
              <input
                id="tt-start"
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>
            <div>
              <Label htmlFor="tt-end">Ends</Label>
              <input
                id="tt-end"
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="tt-venue">Venue</Label>
            <input
              id="tt-venue"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Thermo Lab 2"
              className="h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>
          {conflict ? (
            <p className="rounded-lg border border-warn-ink/25 bg-warn-soft px-3 py-2 text-[12px] text-warn-ink">
              Overlaps with {course(conflict.courseId)?.code} ({conflict.start}–{conflict.end}) on{" "}
              {DAYS[day]}. You can still save it, but double-check the clash.
            </p>
          ) : null}
        </div>

        <DialogFooter>
          {isEdit && slot ? (
            <Button
              variant="ghost"
              onClick={() => {
                removeSlot(slot.id);
                toast.success("Class removed from your timetable");
                onClose();
              }}
              className="text-danger"
            >
              <Trash2 className="size-3.5" /> Delete
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={invalid}
            onClick={() =>
              onSave(
                {
                  courseId: effectiveCourse,
                  day,
                  start,
                  end,
                  venue: venue.trim() || course(effectiveCourse)?.code || "TBA",
                },
                slot?.id,
                isEdit ? "edit" : "create",
              )
            }
          >
            {isEdit ? "Save changes" : "Add class"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
