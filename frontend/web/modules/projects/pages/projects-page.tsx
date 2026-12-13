"use client";

import React, { useMemo, useState } from "react";
import { FileText, MessageSquarePlus, Network } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeading,
} from "@/components/ui/core";
import { AIAssistant } from "@/modules/ai/components/study-assistant";
import { cn, timeAgo } from "@/lib/utils";
import type { Project } from "@/lib/types";

export default function Page() {
  return (
    <Ready>
      <ProjectsView />
    </Ready>
  );
}

const STATUS_ORDER: Project["status"][] = ["planning", "in_progress", "review", "submitted"];

function ProjectsView() {
  const { state, viewer, role, now } = useAgora();

  const mine = useMemo(
    () =>
      state.projects.filter(
        (p) => p.memberIds.includes(viewer.id) || p.supervisorId === viewer.id,
      ),
    [state.projects, viewer.id],
  );

  const lecturerLinked =
    role === "lecturer" ? mine.filter((p) => p.supervisorId === viewer.id) : mine;

  return (
    <div>
      <PageHeading
        title="Projects"
        description="Your mini-project and final-year lab work — status, supervisor notes and your team in one board. The assistant is on hand for drafting and supervision prep."
      />

      {lecturerLinked.length === 0 ? (
        <EmptyState
          icon={Network}
          title="No projects linked to you yet"
          description="Project groups are formed during the semester."
        />
      ) : (
        lecturerLinked.map((p) => (
          <ProjectCard
            key={p.id}
            project={p}
            now={now}
          />
        ))
      )}
    </div>
  );
}

function ProjectCard({ project: p, now }: { project: Project; now: number }) {
  const { viewer, person, course, addProjectComment, updateProjectStatus, role } = useAgora();
  const [comment, setComment] = useState("");
  const supervisor = person(p.supervisorId);

  const canUpdate = role === "lecturer" || p.memberIds.includes(viewer.id);

  const post = () => {
    const body = comment.trim();
    if (!body) return;
    addProjectComment(p.id, viewer.id, body);
    setComment("");
    toast.success("Comment posted");
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{p.title}</h2>
              <p className="mt-0.5 text-[12px] text-ink-faint">
                {p.courseId ? `${course(p.courseId)?.code ?? ""} · ` : ""}
                Supervisor: {supervisor?.name}
              </p>
            </div>
            <StatusBadge status={p.status} />
          </div>

          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">{p.description}</p>

          {p.progressNote ? (
            <div className="mt-3 rounded-lg border border-line bg-sunken/50 px-3 py-2.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
                Latest progress note
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink">{p.progressNote}</p>
            </div>
          ) : null}

          {/* status stepper */}
          <div className="mt-4">
            <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
              Project stage {canUpdate ? "· tap to move" : ""}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_ORDER.map((s, i) => {
                const current = STATUS_ORDER.indexOf(p.status);
                const reached = i <= current;
                return (
                  <button
                    key={s}
                    disabled={!canUpdate}
                    onClick={() => {
                      updateProjectStatus(p.id, s);
                      toast.success(`Stage moved to ${s.replace(/_/g, " ")}`);
                    }}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                      reached
                        ? "border-accent-border bg-accent-soft text-accent"
                        : "border-line bg-surface text-ink-faint",
                      canUpdate && !reached && "hover:border-accent hover:text-accent",
                      canUpdate && "cursor-pointer",
                      !canUpdate && "cursor-default",
                    )}
                  >
                    {i + 1}. {s.replace(/_/g, " ")}
                  </button>
                );
              })}
            </div>
          </div>

          {/* files + team */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line p-3">
              <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
                Team
              </p>
              <div className="space-y-1.5">
                {p.memberIds.map((m) => (
                  <div key={m} className="flex items-center gap-2">
                    <Avatar name={person(m)?.name ?? "?"} id={m} size={22} />
                    <span className="text-[12.5px] text-ink">{person(m)?.name}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-line p-3">
              <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
                Deliverables on file
              </p>
              <div className="space-y-1.5">
                {p.files.map((f) => (
                  <p key={f.name} className="flex items-center gap-1.5 text-[12.5px] text-ink-soft">
                    <FileText className="size-3.5 text-ink-faint" /> {f.name}
                    <Badge variant="outline">{f.kind}</Badge>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Comments */}
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink">Supervision notes</h2>
          <div className="mt-3 space-y-3">
            {p.comments.length === 0 ? (
              <p className="text-[12.5px] text-ink-faint">
                No notes yet — your supervisor (or the team) can post here.
              </p>
            ) : (
              p.comments
                .slice()
                .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
                .map((c) => (
                  <div key={c.id} className="flex gap-2.5">
                    <Avatar name={person(c.authorId)?.name ?? "?"} id={c.authorId} size={26} />
                    <div className="min-w-0">
                      <p className="text-[11px] text-ink-faint">
                        {person(c.authorId)?.name} · {timeAgo(c.createdAt, now)}
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 rounded-lg px-3 py-2 text-[12.5px] leading-relaxed",
                          c.authorId === p.supervisorId
                            ? "border border-success/25 bg-success-soft text-ink"
                            : "border border-line bg-sunken/60 text-ink",
                        )}
                      >
                        {c.body}
                      </p>
                    </div>
                  </div>
                ))
            )}
          </div>
          <div className="mt-4 flex items-center gap-2">
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && post()}
              placeholder="Add a note for the supervision log…"
              className="h-9 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-ink-faint/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
            <Button size="icon" onClick={post} disabled={!comment.trim()} aria-label="Post note">
              <MessageSquarePlus className="size-4" />
            </Button>
          </div>
        </Card>
      </div>

      {/* AI supervision help */}
      <div>
        <div className="lg:sticky lg:top-20">
          <AIAssistant
            title="Project assistant"
            subtitle="Draft plans, interpret data, prep questions"
            context={[
              `Project: ${p.title}`,
              p.description,
              p.courseId ? `Course: ${course(p.courseId)?.code} — ${course(p.courseId)?.title}` : "",
              `Current stage: ${p.status.replace(/_/g, " ")}.`,
              "Help the student with experimental design, data interpretation and write-up structure.",
            ]
              .filter(Boolean)
              .join("\n")}
            className="min-h-[62vh] lg:max-h-[76vh]"
          />
          <p className="mt-2 px-1 text-[11px] text-ink-faint">
            Results and analysis from this assistant are drafts — always verify with your supervisor.
          </p>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Project["status"] }) {
  const map: Record<Project["status"], { variant: "neutral" | "accent" | "success" | "warn"; label: string }> = {
    planning: { variant: "neutral", label: "Planning" },
    in_progress: { variant: "accent", label: "In progress" },
    review: { variant: "warn", label: "In review" },
    submitted: { variant: "success", label: "Submitted" },
  };
  const s = map[status];
  return <Badge variant={s.variant}>{s.label}</Badge>;
}
