"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookMarked,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  MessagesSquare,
  Paperclip,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card, EmptyState, PageHeading, PROGRESS_LABELS, Progress } from "@/components/ui/core";
import { GroupChat } from "@/modules/messages/components/group-chat";
import { Uploader, type UploadResult } from "@/components/upload/uploader";
import { DocumentPreview } from "@/components/upload/document-preview";
import { cn, formatDeadline, formatDate } from "@/lib/utils";
import type { AssignmentProgress, CourseMaterial, MaterialCategory } from "@/lib/types";

const TABS = [
  { key: "overview", label: "Overview", icon: BookMarked },
  { key: "materials", label: "Materials", icon: Paperclip },
  { key: "chat", label: "Group chat", icon: MessagesSquare },
  { key: "assignments", label: "Assignments", icon: ClipboardList },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function Page({ params }: { params: Promise<{ courseId: string }> }) {
  return (
    <Suspense fallback={<CourseSkeleton />}>
      <Ready>
        <CoursePage params={params} />
      </Ready>
    </Suspense>
  );
}

function CoursePage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = React.use(params);
  return <CourseCourse courseId={courseId} />;
}

function CourseSkeleton() {
  return <div className="h-[60vh] rounded-3xl bg-sunken/40" />;
}

function CourseCourse({ courseId }: { courseId: string }) {
  const { state, course, person, role, viewer, now, addMaterial, setProgress, checkAttendance } =
    useAgora();
  const c = course(courseId.toLowerCase());
  const [tab, setTab] = useState<TabKey>("overview");
  const [showUpload, setShowUpload] = useState(false);
  const [previewOf, setPreviewOf] = useState<CourseMaterial | null>(null);

  /* Deep link support: /courses/mee203?tab=materials */
  useEffect(() => {
    const timer = setTimeout(() => {
      const requested = new URLSearchParams(window.location.search).get("tab");
      if (requested && TABS.some((t) => t.key === requested)) {
        setTab(requested as TabKey);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  /* Keep the address bar in sync (replaceState, no navigation) */
  useEffect(() => {
    if (c) window.history.replaceState(null, "", `/courses/${c.id}?tab=${tab}`);
  }, [tab, c]);

  if (!c) {
    return (
      <EmptyState
        icon={BookMarked}
        title="Course not found"
        description="This course code is not in the course catalogue. Open My Courses for the real list."
        action={
          <Link
            href="/courses"
            className="inline-flex h-8 items-center justify-center rounded-lg border border-line-strong bg-surface px-3 text-[12.5px] font-medium text-ink-soft hover:bg-sunken hover:text-ink"
          >
            Back to My Courses
          </Link>
        }
      />
    );
  }

  const materials = state.materials
    .filter((m) => m.courseId === c.id)
    .sort((x, y) => new Date(y.addedAt).getTime() - new Date(x.addedAt).getTime());
  const assignments = state.assignments
    .filter((a) => a.courseId === c.id)
    .sort((x, y) => new Date(x.deadline).getTime() - new Date(y.deadline).getTime());
  const isStaff = role === "lecturer" || role === "hod";
  const canUpload = role === "student" || isStaff;

  /* Live attendance check-in (student view of a lecturer-opened window). */
  const liveSession =
    role === "student"
      ? state.attendanceSessions.find((s) => s.courseId === c.id && s.status === "open")
      : undefined;
  const windowElapsed = liveSession
    ? Boolean(
        liveSession.openedAt &&
          now - new Date(liveSession.openedAt).getTime() >
            (liveSession.expiryMinutes ?? 10) * 60_000,
      )
    : false;
  const checkedIn = Boolean(liveSession && liveSession.presentIds.includes(viewer.id));

  const onUploaded = (f: UploadResult) => {
    addMaterial({
      courseId: c.id,
      title: f.title,
      description: f.description || undefined,
      category: f.category as MaterialCategory,
      addedById: viewer.id,
      fileId: f.fileId,
      fileName: f.fileName,
      mimeType: "application/pdf",
      previewPages: undefined,
      isLink: false,
    });
    setShowUpload(false);
    toast.success(`“${f.title}” added to ${c.code}`);
  };

  return (
    <div>
      <Link
        href="/courses"
        className="mb-1.5 inline-flex items-center gap-1 text-[12.5px] font-medium text-ink-faint hover:text-accent"
      >
        <ArrowLeft className="size-3.5" /> My Courses
      </Link>

      <PageHeading
        title={`${c.code} — ${c.title}`}
        description={c.description}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="accent">{c.credits} credit units</Badge>
            <Badge variant="outline">{c.session}</Badge>
          </div>
        }
      />

      {/* Course meta strip */}
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-3xl border border-line bg-surface px-4 py-3 text-[12.5px] text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5 text-ink-faint" /> {c.enrolledCount} students
        </span>
        <span className="inline-flex items-center gap-1.5">
          <FileText className="size-3.5 text-ink-faint" /> {materials.length} materials
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ClipboardList className="size-3.5 text-ink-faint" /> {assignments.length} assignments
        </span>
        {person(c.lecturerId) ? (
          <span>
            Lecturer: <strong className="font-medium text-ink">{person(c.lecturerId)!.name}</strong>
          </span>
        ) : null}
        {c.repId === viewer.id ? <Badge variant="accent">You are the course rep</Badge> : null}
      </div>

      {/* Tabs */}
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-[13px] font-medium transition-colors",
              tab === t.key
                ? "border-accent text-accent"
                : "border-transparent text-ink-faint hover:text-ink",
            )}
          >
            <t.icon className="size-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* ------------------------------ Overview ------------------------------ */}
      {tab === "overview" ? (
        <>
          {liveSession ? (
            <Card
              className={cn(
                "mb-4 p-4",
                checkedIn
                  ? "border-success/25 bg-success-soft/30"
                  : "border-accent-border bg-accent-soft/40",
              )}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="relative flex size-2 shrink-0">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-success" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-ink">
                    {checkedIn ? "You're marked present" : "Attendance check-in is live"}
                  </p>
                  <p className="text-[11.5px] leading-relaxed text-ink-faint">
                    {checkedIn
                      ? "Your presence is recorded for this class."
                      : windowElapsed
                        ? "The check-in window expired — ask your lecturer to reopen it."
                        : `${person(c.lecturerId)?.name ?? "Your lecturer"} opened a check-in window for ${c.code}. One tap confirms you're here.`}
                  </p>
                </div>
                {checkedIn ? (
                  <Badge variant="success">
                    <CheckCircle2 className="size-3" /> Present
                  </Badge>
                ) : !windowElapsed ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      if (checkAttendance(liveSession.id, viewer.id)) {
                        toast.success("Checked in", {
                          description: "You're marked present for this session.",
                        });
                      } else {
                        toast.error("Could not check in — try again");
                      }
                    }}
                  >
                    <CheckCircle2 className="size-4" /> I&apos;m here — check in
                  </Button>
                ) : null}
              </div>
            </Card>
          ) : null}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2 p-5">
            <h2 className="text-[15px] font-semibold text-ink">About this course</h2>
            <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">
              {c.description}
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Info kv="Lecturer" v={person(c.lecturerId)?.name ?? "—"} />
              <Info kv="Course rep" v={c.repId ? (person(c.repId)?.name ?? "—") : "—"} />
              <Info kv="Semester" v={c.semester} />
              <Info kv="Level" v="200 Level" />
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink">Shortcuts</h2>
            <div className="mt-3 space-y-2">
              <QuickTab target="materials" setTab={setTab} label="Browse materials" icon={Paperclip} />
              <QuickTab target="chat" setTab={setTab} label="Open group chat" icon={MessagesSquare} />
              <QuickTab target="assignments" setTab={setTab} label="Assignment tracker" icon={ClipboardList} />
              <Link
                href="/library"
                className="flex w-full items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-left text-[13px] font-medium text-ink-soft transition-colors hover:border-accent-border hover:text-accent"
              >
                <BookMarked className="size-4" /> My library & AI study chat
              </Link>
            </div>
          </Card>
          </div>
        </>
      ) : null}

      {/* ------------------------------ Materials ------------------------------ */}
      {tab === "materials" ? (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-[13px] text-ink-faint">
              {materials.length} item{materials.length === 1 ? "" : "s"} · PDFs open in the in-app reader
            </p>
            {canUpload ? (
              <Button size="sm" variant={showUpload ? "secondary" : "primary"} onClick={() => setShowUpload((v) => !v)}>
                <Upload className="size-3.5" /> {showUpload ? "Close upload" : "Add material"}
              </Button>
            ) : null}
          </div>

          {showUpload && canUpload ? (
            <Uploader
              className="mb-4"
              categories={["Lecture Notes", "Past Paper", "Reading List", "Slides"]}
              placeholderTitle="Lecture notes, past papers, reading lists — max 8 MB"
              onSaved={onUploaded}
              onCancel={() => setShowUpload(false)}
            />
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {materials.map((m) => (
              <MaterialCard key={m.id} m={m} onPreview={() => setPreviewOf(m)} />
            ))}
          </div>
          {materials.length === 0 ? (
            <EmptyState
              icon={Paperclip}
              title="No materials yet"
              description={
                canUpload
                  ? "Upload the first PDF for this course — it stays in your browser."
                  : "Material uploads from the course rep and lecturer will appear here."
              }
            />
          ) : null}
        </div>
      ) : null}

      {/* ------------------------------ Group chat ------------------------------ */}
      {tab === "chat" ? (
        <div className="h-[70vh] lg:h-[72vh]">
          <GroupChat
            groupId={c.id}
            groupName={`${c.code} group`}
            courseTitle={c.title}
            timeNow={now}
          />
        </div>
      ) : null}

      {/* ------------------------------ Assignments ------------------------------ */}
      {tab === "assignments" ? (
        <div className="space-y-3">
          {assignments.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No assignments posted"
              description="The lecturer will post course assignments here."
            />
          ) : (
            assignments.map((a) => {
              const st = state.assignmentStatuses.find(
                (x) => x.assignmentId === a.id && x.studentId === viewer.id,
              );
              const progress: AssignmentProgress = st?.progress ?? "not_started";
              const due = formatDeadline(a.deadline, now);
              return (
                <Card key={a.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[14px] font-semibold text-ink">{a.title}</h3>
                      <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-ink-faint">
                        {a.instructions}
                      </p>
                    </div>
                    <Badge variant={due.tone === "danger" ? "danger" : due.tone === "warn" ? "warn" : "neutral"}>
                      <CalendarDays className="size-3" /> {due.label}
                    </Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        "not_started",
                        "in_progress",
                        "almost_done",
                        "done",
                      ] as AssignmentProgress[]
                    ).map((p) => (
                      <button
                        key={p}
                        onClick={() => {
                          setProgress(a.id, viewer.id, p);
                          toast.success(
                            p === "done" ? "Marked as done" : `Progress saved: ${p.replace(/_/g, " ")}`,
                          );
                        }}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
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
                    <div className="ml-auto flex w-28 items-center gap-2">
                      <Progress
                        value={PROGRESS_LABELS[progress]}
                        tone={progress === "almost_done" ? "success" : "accent"}
                        className="flex-1"
                      />
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      ) : null}

      {/* Document preview */}
      {previewOf ? (
        <DocumentPreview
          title={previewOf.title}
          subtitle={
            previewOf.fileId
              ? `${previewOf.fileName ?? "PDF"} · uploaded in this workspace`
              : `${previewOf.category} · course document`
          }
          material={previewOf.previewPages ? previewOf : undefined}
          fileId={previewOf.fileId}
          fileName={previewOf.fileName}
          url={previewOf.isLink ? previewOf.url : undefined}
          onPageChange={() => setPreviewOf(null)}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Info({ kv, v }: { kv: string; v: string }) {
  return (
    <div className="rounded-lg border border-line bg-sunken/40 px-3 py-2">
      <p className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">{kv}</p>
      <p className="mt-0.5 text-[13px] font-medium text-ink">{v}</p>
    </div>
  );
}

function MaterialCard({ m, onPreview }: { m: CourseMaterial; onPreview: () => void }) {
  const { person, viewer, removeMaterial } = useAgora();
  const addedBy = person(m.addedById);
  const mine = m.addedById === viewer.id;

  const del = () => {
    removeMaterial(m.id);
    toast.success("Material removed");
  };

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-9 items-center justify-center rounded-md border border-line bg-sunken text-danger">
          <FileText className="size-4" />
        </span>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="secondary" onClick={onPreview}>
            <Eye className="size-3.5" /> Preview
          </Button>
          {mine ? (
            <button
              onClick={del}
              className="flex size-8 items-center justify-center rounded-lg border border-line text-ink-faint hover:border-danger/40 hover:text-danger"
              aria-label="Delete material"
            >
              <Trash2 className="size-3.5" />
            </button>
          ) : null}
        </div>
      </div>
      <h3 className="mt-2.5 text-[13.5px] font-semibold leading-snug text-ink">{m.title}</h3>
      {m.description ? (
        <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-ink-faint">{m.description}</p>
      ) : null}
      <div className="mt-auto flex items-center justify-between pt-3">
        <Badge variant="neutral">{m.category}</Badge>
        <span className="text-[11px] text-ink-faint">
          {m.fileId ? "Your upload" : addedBy?.name ?? "—"} ·{" "}
          {formatDate(m.addedAt, { day: "numeric", month: "short" })}
        </span>
      </div>
    </Card>
  );
}

function QuickTab({
  target,
  setTab,
  label,
  icon: Icon,
}: {
  target: TabKey;
  setTab: (t: TabKey) => void;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <button
      onClick={() => setTab(target)}
      className="flex w-full items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-left text-[13px] font-medium text-ink-soft transition-colors hover:border-accent-border hover:text-accent"
    >
      <Icon className="size-4" /> {label}
    </button>
  );
}
