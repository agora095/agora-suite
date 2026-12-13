"use client";

import React, { useState } from "react";
import { Megaphone, Send } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import type { Course } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  PageHeading,
  Textarea,
} from "@/components/ui/core";
import { cn, timeAgo } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <AnnouncementsView />
    </Ready>
  );
}

function AnnouncementsView() {
  const { viewer, state, person, addAnnouncement, lecturesCoursesOf, now } = useAgora();

  const myCourses = lecturesCoursesOf(viewer.id);
  const isStaff = viewer.role === "lecturer" || viewer.role === "hod";

  /** What this viewer can see: department-wide, plus their courses. */
  const visible = React.useMemo(() => {
    const myIds = new Set(myCourses.map((c) => c.id));
    return state.announcements
      .filter((a) => a.scope === "department" || myIds.has(a.courseId ?? ""))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.announcements, viewer.id]);

  return (
    <div>
      <PageHeading
        title="Announcements"
        description={
          isStaff
            ? "Post dated notices to one of your classes, or department-wide to every student at once."
            : "Course and department notices from staff."
        }
      />

      {isStaff ? (
        <Composer
          myCourses={myCourses}
          onPost={(input) => {
            addAnnouncement({
              scope: input.scope,
              courseId: input.scope === "course" ? input.courseId : undefined,
              authorId: viewer.id,
              title: input.title,
              body: input.body,
              importance: input.importance,
            });
            toast.success(
              input.scope === "department"
                ? "Announcement posted department-wide"
                : "Announcement posted to the class",
              { description: "Students see it on their dashboard instantly." },
            );
          }}
        />
      ) : null}

      {visible.length === 0 ? (
        <Card className="mt-5 p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={Megaphone}
            title="No notices yet"
            description={
              isStaff
                ? "Use the composer above — try a class reminder about a deadline first."
                : "Staff announcements for your courses will appear here."
            }
          />
        </Card>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3">
          {visible.map((a) => {
            const c = a.courseId ? seed.courses.find((x) => x.id === a.courseId) : undefined;
            const mine = a.authorId === viewer.id;
            return (
              <Card key={a.id} className={cn("p-5", mine && "border-accent-border bg-accent-soft/20")}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={a.scope === "department" ? "accent" : "neutral"}>
                    {a.scope === "department" ? "Department" : c?.code ?? "Course"}
                  </Badge>
                  {a.importance === "important" ? <Badge variant="danger">Important</Badge> : null}
                  {mine ? <Badge variant="success">yours</Badge> : null}
                  <span className="text-[11.5px] text-ink-faint">
                    {person(a.authorId)?.name ?? "Staff"} · {timeAgo(a.createdAt, now)}
                  </span>
                </div>
                <h3 className="mt-2 text-[14.5px] font-semibold leading-snug text-ink">{a.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{a.body}</p>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Staff composer ---------- */

function Composer({
  myCourses,
  onPost,
}: {
  myCourses: Course[];
  onPost: (input: {
    scope: "course" | "department";
    courseId: string;
    title: string;
    body: string;
    importance: "normal" | "important";
  }) => void;
}) {
  const [scope, setScope] = useState<"course" | "department">("course");
  const [courseId, setCourseId] = useState(myCourses[0]?.id ?? "");
  const [importance, setImportance] = useState<"normal" | "important">("normal");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [err, setErr] = useState("");

  return (
    <Card className="p-5">
      <p className="text-[13.5px] font-semibold text-ink">Post an announcement</p>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {/* Scope */}
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["course", "Single class"],
              ["department", "Whole department"],
            ] as ["course" | "department", string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setScope(value)}
              className={cn(
                "rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors",
                scope === value
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line bg-surface text-ink-soft hover:bg-sunken",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {/* Course picker (only for class scope) */}
        {scope === "course" ? (
          <div>
            <Label htmlFor="ann-course">Class</Label>
            {myCourses.length ? (
              <select
                id="ann-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-ink focus:border-accent focus:outline-none"
              >
                {myCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </select>
            ) : (
              <p className="mt-1 text-[11.5px] text-warn-ink">
                No courses assigned yet — post department-wide or assign courses in Profile.
              </p>
            )}
          </div>
        ) : (
          <div className="flex items-end">
            <p className="text-[11.5px] leading-relaxed text-ink-faint">
              Everyone in Marine Engineering sees this — on dashboards and profiles.
            </p>
          </div>
        )}
      </div>

      {/* Importance */}
      <div className="mt-3 flex items-center gap-2">
        <span className="text-[12px] font-semibold text-ink-soft">Priority</span>
        {(
          [
            ["normal", "Normal"],
            ["important", "Important (red flag)"],
          ] as ["normal" | "important", string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setImportance(value)}
            className={cn(
              "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
              importance === value
                ? value === "important"
                  ? "border-danger/25 bg-danger-soft/60 text-danger"
                  : "border-accent bg-accent-soft text-accent"
                : "border-line bg-surface text-ink-soft hover:bg-sunken",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3">
        <Label htmlFor="ann-title">Title</Label>
        <Input
          id="ann-title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setErr("");
          }}
          placeholder="e.g. MEE 203 quiz moved to Friday"
          className="mt-1"
        />
      </div>
      <div className="mt-3">
        <Label htmlFor="ann-body">Details</Label>
        <Textarea
          id="ann-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="What changed, what it affects, what students should do."
          className="mt-1"
        />
      </div>

      {err ? <p className="mt-2 text-[12px] font-medium text-danger">{err}</p> : null}

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[11.5px] text-ink-faint">
          Notifications appear inside the app only — nothing is emailed or pushed.
        </p>
        <Button
          onClick={() => {
            if (title.trim().length < 6) {
              setErr("Give the announcement a clear title.");
              return;
            }
            if (body.trim().length < 10) {
              setErr("Add the details — one or two sentences.");
              return;
            }
            if (scope === "course" && !courseId) {
              setErr("Pick the class for this announcement.");
              return;
            }
            onPost({
              scope,
              courseId,
              title: title.trim(),
              body: body.trim(),
              importance,
            });
            setTitle("");
            setBody("");
            setErr("");
          }}
        >
          <Send className="size-4" /> Post
        </Button>
      </div>
    </Card>
  );
}
