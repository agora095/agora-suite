"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, Eye, FileText, LibraryBig, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeading,
  Progress,
  PROGRESS_LABELS,
} from "@/components/ui/core";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Uploader, type UploadResult } from "@/components/upload/uploader";
import { DocumentPreview } from "@/components/upload/document-preview";
import { AIAssistant } from "@/modules/ai/components/study-assistant";
import { cn, formatDeadline, formatDate, timeAgo } from "@/lib/utils";
import type { AssignmentProgress, LibraryItem } from "@/lib/types";
import { deleteFile } from "@/lib/filestore";

const PROGRESS_STEPS: AssignmentProgress[] = [
  "not_started",
  "in_progress",
  "almost_done",
  "done",
];

export default function Page() {
  return (
    <Ready>
      <LibraryView />
    </Ready>
  );
}

function LibraryView() {
  const { state, viewer, now, person, course, enrolledCoursesOf, addLibraryItem, removeLibraryItem, setProgress } =
    useAgora();
  const [showUpload, setShowUpload] = useState(false);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);

  const myCourseIds = useMemo(() => enrolledCoursesOf(viewer.id).map((c) => c.id), [
    enrolledCoursesOf,
    viewer.id,
  ]);

  const myItems = state.library
    .slice()
    .sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());

  const myAssignments = state.assignments
    .filter((a) => myCourseIds.includes(a.courseId))
    .sort((x, y) => new Date(x.deadline).getTime() - new Date(y.deadline).getTime());

  /* ---- AI assistant context (course + workload summary) ---- */
  const aiContext = useMemo(() => {
    const enrolled = enrolledCoursesOf(viewer.id);
    const lines = [
      "University of Maritime Studies · Marine Engineering · 200 Level · 2026/2027 First Semester.",
      "Current courses: " + enrolled.map((c) => `${c.code} ${c.title}`).join(", "),
    ];
    const upcoming = myAssignments
      .slice(0, 4)
      .map(
        (a) =>
          `• ${a.title} — due ${formatDate(a.deadline, { day: "numeric", month: "short" })}`,
      );
    if (upcoming.length) lines.push("Open assignments:\n" + upcoming.join("\n"));
    return lines.join("\n");
  }, [enrolledCoursesOf, viewer.id, myAssignments]);

  const onUploaded = (f: UploadResult) => {
    addLibraryItem({
      title: f.title,
      fileName: f.fileName,
      size: f.size,
      kind: "pdf",
      fileId: f.fileId,
      tags: [],
    });
    setShowUpload(false);
    toast.success(`“${f.title}” saved to your library`);
  };

  return (
    <div>
      <PageHeading
        title="My Library"
        description="Your personal files — notes, past papers, summaries you upload — plus every assignment on your desk this session. The study assistant is tuned to your courses."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Tabs defaultValue="files">
            <TabsList className="mb-4 border-b-0">
              <TabsTrigger value="files">My files ({myItems.length})</TabsTrigger>
              <TabsTrigger value="assignments">Assignments ({myAssignments.length})</TabsTrigger>
            </TabsList>

            {/* ---------------- Files ---------------- */}
            <TabsContent value="files" className="mt-0">
              <div className="mb-4 flex justify-end">
                <Button
                  size="sm"
                  variant={showUpload ? "secondary" : "primary"}
                  onClick={() => setShowUpload((v) => !v)}
                >
                  <Upload className="size-3.5" /> {showUpload ? "Close" : "Add PDF"}
                </Button>
              </div>

              {showUpload ? (
                <Uploader
                  className="mb-4"
                  categories={["Study Note", "Past Paper", "Summary", "Other"]}
                  placeholderTitle="Notes, past papers, scanned sheets — max 8 MB"
                  onSaved={onUploaded}
                  onCancel={() => setShowUpload(false)}
                />
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {myItems.map((item) => (
                  <LibraryItemCard
                    key={item.id}
                    item={item}
                    nowMs={now}
                    onPreview={() =>
                      setPreview(
                        item.fileId
                          ? {
                              type: "file",
                              id: item.fileId,
                              title: item.title,
                              fileName: item.fileName,
                            }
                          : item.materialRef
                            ? { type: "material", id: item.materialRef, title: item.title }
                            : null,
                      )
                    }
                    onDelete={() => {
                      if (item.fileId) void deleteFile(item.fileId);
                      removeLibraryItem(item.id);
                      toast.success("Removed from your library");
                    }}
                  />
                ))}
              </div>
              {myItems.length === 0 ? (
                <EmptyState
                  icon={LibraryBig}
                  title="Your library is empty"
                  description="Upload a PDF — lecture notes, past papers, anything you want in one place. Files stay in your browser."
                  action={
                    <Button size="sm" onClick={() => setShowUpload(true)}>
                      <Upload className="size-3.5" /> Add your first PDF
                    </Button>
                  }
                />
              ) : null}
            </TabsContent>

            {/* ---------------- Assignments ---------------- */}
            <TabsContent value="assignments" className="mt-0">
              <div className="space-y-3">
                {myAssignments.map((a) => {
                  const st = state.assignmentStatuses.find(
                    (x) => x.assignmentId === a.id && x.studentId === viewer.id,
                  );
                  const progress: AssignmentProgress = st?.progress ?? "not_started";
                  const due = formatDeadline(a.deadline, now);
                  const c = course(a.courseId);
                  return (
                    <Card key={a.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium text-ink">{a.title}</p>
                          <p className="mt-0.5 text-[11.5px] text-ink-faint">
                            {c?.code} · posted by {person(a.createdById)?.name ?? "staff"}
                          </p>
                        </div>
                        <Badge
                          variant={
                            due.tone === "danger" ? "danger" : due.tone === "warn" ? "warn" : "neutral"
                          }
                        >
                          <CalendarDays className="size-3" /> {due.label}
                        </Badge>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {PROGRESS_STEPS.map((p) => (
                          <button
                            key={p}
                            onClick={() => {
                              setProgress(a.id, viewer.id, p);
                              toast.success(
                                p === "done" ? "Marked as done" : `Progress: ${p.replace(/_/g, " ")}`,
                              );
                            }}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                              progress === p
                                ? "border-accent-border bg-accent-soft text-accent"
                                : "border-line bg-surface text-ink-faint hover:text-ink",
                            )}
                          >
                            {p === "not_started"
                              ? "Not started"
                              : p === "in_progress"
                                ? "In progress"
                                : p === "almost_done"
                                  ? "Almost done"
                                  : "Done"}
                          </button>
                        ))}
                        <Progress
                          value={PROGRESS_LABELS[progress]}
                          tone={progress === "almost_done" ? "success" : "accent"}
                          className="ml-auto w-24"
                        />
                      </div>
                      <div className="mt-2.5 border-t border-line pt-2.5">
                        <a
                          href={`/courses/${a.courseId}?tab=assignments`}
                          className="text-[12px] font-medium text-accent hover:underline"
                        >
                          Open in {c?.code} workspace
                        </a>
                      </div>
                    </Card>
                  );
                })}
                {myAssignments.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No assignments on your desk"
                    description="Assignments posted in your course workspaces will collect here."
                  />
                ) : null}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* ------- AI study chat ------- */}
        <div>
          <div className="lg:sticky lg:top-20">
            <AIAssistant
              title="Study assistant"
              subtitle={`Tuned for ${myCourseIds.length} courses`}
              context={aiContext}
              className="min-h-[62vh] lg:max-h-[78vh]"
            />
            <p className="mt-2 px-1 text-[11px] leading-relaxed text-ink-faint">
              <Sparkles className="mr-1 inline size-3" />
              Connect a free AI key via the ⚙ icon (OpenRouter or Groq). Keys are stored only on this
              device. Without a key, answers come from the built-in knowledge base.
            </p>
          </div>
        </div>
      </div>

      {/* Preview dialog (one-shot mount) */}
      {preview ? (
        preview.type === "file" ? (
          <DocumentPreview
            title={preview.title}
            fileId={preview.id}
            fileName={preview.fileName}
            onPageChange={() => setPreview(null)}
          />
        ) : (
          <MaterialPreviewById id={preview.id} title={preview.title} onClose={() => setPreview(null)} />
        )
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface PreviewTarget {
  type: "file" | "material";
  id: string;
  title: string;
  fileName?: string;
}

function MaterialPreviewById({
  id,
  title,
  onClose,
}: {
  id: string;
  title: string;
  onClose: () => void;
}) {
  const { state } = useAgora();
  const m = state.materials.find((x) => x.id === id);
  if (!m) return null;
  return (
    <DocumentPreview
      title={title}
      material={m.previewPages ? m : undefined}
      fileId={m.fileId}
      fileName={m.fileName}
      url={m.isLink ? m.url : undefined}
      onPageChange={onClose}
    />
  );
}

function LibraryItemCard({
  item,
  nowMs,
  onPreview,
  onDelete,
}: {
  item: LibraryItem;
  nowMs: number;
  onPreview: () => void;
  onDelete: () => void;
}) {
  const { course } = useAgora();
  const c = item.courseId ? course(item.courseId) : undefined;

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-9 items-center justify-center rounded-md border border-line bg-sunken text-accent">
          <LibraryBig className="size-4" />
        </span>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="secondary" onClick={onPreview}>
            <Eye className="size-3.5" /> Open
          </Button>
          <button
            onClick={onDelete}
            className="flex size-8 items-center justify-center rounded-lg border border-line text-ink-faint hover:border-danger/40 hover:text-danger"
            aria-label={`Delete ${item.title}`}
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
      <h3 className="mt-2.5 text-[13.5px] font-semibold leading-snug text-ink">{item.title}</h3>
      <p className="mt-1 text-[11.5px] text-ink-faint">
        {(item.size / 1024).toFixed(0)} KB · {item.fileName} · added {timeAgo(item.addedAt, nowMs)}
      </p>
      <div className="mt-auto flex items-center justify-between pt-3">
        <Badge variant="neutral">{c ? c.code : "Personal"}</Badge>
        <Badge variant={item.fileId ? "accent" : "neutral"}>
          {item.fileId ? "Uploaded" : "Seeded"}
        </Badge>
      </div>
    </Card>
  );
}
