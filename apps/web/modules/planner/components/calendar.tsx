"use client";

import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Badge } from "@/components/ui/core";
import { cn, formatDate } from "@/lib/utils";
import type { StudyTask } from "@/lib/types";

export interface CalendarTask extends StudyTask {
  fromDate?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Month-view study calendar — presentation only.
 * The page owns state: cursor month, selected day, task toggling, adding.
 */
export function MonthCalendar({
  tasks,
  deadlines = [],
  nowMs,
  cursorKey, // "YYYY-MM"
  onStep,
  onJumpToToday,
  selectedKey,
  onSelect,
  onToggleTask,
  onAddTask,
}: {
  tasks: CalendarTask[];
  deadlines?: { date: string; label: string }[];
  nowMs: number;
  cursorKey: string; // "YYYY-MM"
  onStep: (deltaMonths: number) => void;
  onJumpToToday: () => void;
  selectedKey: string; // "YYYY-MM-DD"
  onSelect: (dateKey: string) => void;
  onToggleTask: (id: string) => void;
  onAddTask: (dateKey: string) => void;
}) {
  const [y, m] = cursorKey.split("-").map(Number);

  const cells = useMemo(() => {
    const first = new Date(y, m - 1, 1);
    const startWeekday = (first.getDay() + 6) % 7; // Mon = 0
    const daysInMonth = new Date(y, m, 0).getDate();
    const out: (null | { date: string; day: number })[] = [];
    for (let i = 0; i < startWeekday; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      out.push({ day: d, date: `${y}-${pad2(m)}-${pad2(d)}` });
    }
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [y, m]);

  const todayKey = new Date(nowMs).toISOString().slice(0, 10);

  const byDate = useMemo(() => {
    const map = new Map<
      string,
      { tasks: CalendarTask[]; deadlines: { label: string }[] }
    >();
    const ensure = (k: string) => {
      if (!map.has(k)) map.set(k, { tasks: [], deadlines: [] });
      return map.get(k)!;
    };
    for (const t of tasks) ensure(t.due.slice(0, 10)).tasks.push(t);
    for (const d of deadlines) ensure(d.date.slice(0, 10)).deadlines.push(d);
    return map;
  }, [tasks, deadlines]);

  const selectedSlot = byDate.get(selectedKey) ?? { tasks: [], deadlines: [] };

  return (
    <div className="rounded-3xl border border-line bg-surface">
      {/* Month header */}
      <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
        <button
          onClick={() => onStep(-1)}
          className="flex size-7 items-center justify-center rounded-md text-ink-soft hover:bg-sunken"
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
          {formatDate(`${cursorKey}-15`, { month: "long", year: "numeric" })}
          {cursorKey !== todayKey.slice(0, 7) ? (
            <button
              onClick={onJumpToToday}
              className="rounded px-1.5 py-0.5 align-middle text-[10.5px] font-medium text-accent hover:bg-accent-soft"
            >
              Today
            </button>
          ) : null}
        </p>
        <button
          onClick={() => onStep(1)}
          className="flex size-7 items-center justify-center rounded-md text-ink-soft hover:bg-sunken"
          aria-label="Next month"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 border-b border-line text-center">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span
            key={d}
            className="py-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint"
          >
            {d}
          </span>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-7">
        {cells.map((cell, i) => {
          if (!cell) return <div key={`pad${i}`} className="min-h-16 border-b border-line bg-sunken/30" />;
          const slot = byDate.get(cell.date);
          const isToday = cell.date === todayKey;
          const isSelected = cell.date === selectedKey;
          const openTasks = (slot?.tasks ?? []).filter((t) => !t.done).length;
          const dueCount = slot?.deadlines.length ?? 0;
          return (
            <button
              key={cell.date}
              onClick={() => onSelect(cell.date)}
              className={cn(
                "relative min-h-16 border-b border-line px-1.5 pb-4 pt-1 text-left transition-colors outline-none hover:bg-sunken/70",
                isSelected && "bg-accent-soft/70",
              )}
              aria-label={`Open ${cell.date}`}
            >
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-0.5 text-[11px] font-medium tabular-nums",
                  isToday
                    ? "bg-accent text-[color:var(--on-accent)]"
                    : isSelected
                      ? "text-accent"
                      : "text-ink-soft",
                )}
              >
                {cell.day}
              </span>
              <span className="absolute inset-x-0 bottom-1 flex flex-wrap items-center justify-center gap-0.5">
                {dueCount > 0
                  ? Array.from({ length: Math.min(dueCount, 2) }).map((_, j) => (
                      <span key={`d${j}`} className="size-1.5 rounded-full bg-danger" title="Assignment due" />
                    ))
                  : null}
                {openTasks > 0 ? (
                  <span className="size-1.5 rounded-full bg-accent" title={`${openTasks} study tasks`} />
                ) : null}
                {openTasks === 0 && (slot?.tasks.length ?? 0) > 0 ? (
                  <span className="size-1.5 rounded-full bg-success" title="Done" />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected day detail */}
      <div className="px-4 py-3">
        <p className="mb-1.5 text-[12px] font-semibold text-ink">
          {formatDate(selectedKey, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        {selectedSlot.tasks.length === 0 && selectedSlot.deadlines.length === 0 ? (
          <p className="py-1 text-[12px] text-ink-faint">Nothing planned for this day yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {selectedSlot.deadlines.map((d, i) => (
              <li key={`dl${i}`} className="flex items-center gap-2 text-[12.5px]">
                <Badge variant="danger">Due</Badge>
                <span className="truncate text-ink">{d.label}</span>
              </li>
            ))}
            {selectedSlot.tasks.map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-[12.5px]">
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() => onToggleTask(t.id)}
                  className="size-3.5 accent-[var(--color-accent)]"
                  aria-label={`Toggle ${t.title}`}
                />
                <span className={cn("truncate text-ink", t.done && "text-ink-faint line-through")}>
                  {t.title}
                </span>
              </li>
            ))}
          </ul>
        )}
        <button
          onClick={() => onAddTask(selectedKey)}
          className="mt-2 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] font-medium text-accent hover:bg-accent-soft"
        >
          <Plus className="size-3" /> Add study task for this day
        </button>
      </div>
    </div>
  );
}
