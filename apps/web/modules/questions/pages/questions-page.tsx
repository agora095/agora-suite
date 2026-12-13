"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  HelpCircle,
  ListFilter,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { aiChat, aiReady, loadAIConfig, type AIConfig } from "@/modules/ai/lib/ai";
import { matchKnowledge } from "@/modules/ai/lib/knowledge";
import type { Question } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeading,
  Textarea,
} from "@/components/ui/core";
import { cn, timeAgo } from "@/lib/utils";

type Filter = "waiting" | "answered" | "resolved";

export default function Page() {
  return (
    <Ready>
      <QuestionsView />
    </Ready>
  );
}

function QuestionsView() {
  const { viewer, state, lecturesCoursesOf } = useAgora();
  const myCourses = lecturesCoursesOf(viewer.id);
  const isStaff =
    viewer.role === "lecturer" || viewer.role === "hod" || state.persona === "myself_lecturer";

  const [filter, setFilter] = useState<Filter>("waiting");

  const mine = React.useMemo(() => {
    const ids = new Set(myCourses.map((c) => c.id));
    return state.questions
      .filter((q) => ids.has(q.courseId))
      .sort(
        (a, b) =>
          b.upvotes - a.upvotes ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.questions, viewer.id]);

  const waiting = mine.filter((q) => q.status !== "resolved" && q.answers.length === 0);
  const answered = mine.filter((q) => q.status !== "resolved" && q.answers.length > 0);
  const resolved = mine.filter((q) => q.status === "resolved");
  const shown = filter === "waiting" ? waiting : filter === "answered" ? answered : resolved;

  if (!isStaff) {
    return (
      <div>
        <PageHeading
          title="Questions"
          description="The question board is managed by course staff. To get an answer yourself, post in your course group or ask the study assistant."
        />
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={HelpCircle}
            title="A staff workspace"
            description="Switch to a lecturer role from the profile menu to see how questions are triaged, drafted with AI, and resolved."
          />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeading
        title="Questions"
        description="Everything students are asking across your courses. Draft answers with the offline knowledge base or AI, verify, then publish to the board."
      />

      {/* Filter row */}
      <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
        <ListFilter className="mr-1 size-3.5 shrink-0 text-ink-faint" />
        {(
          [
            ["waiting", `Waiting (${waiting.length})`],
            ["answered", `Answered (${answered.length})`],
            ["resolved", `Resolved (${resolved.length})`],
          ] as [Filter, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors",
              filter === value
                ? "border-accent-border bg-accent-soft text-accent"
                : "border-line bg-surface text-ink-soft hover:bg-sunken",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={filter === "waiting" ? CheckCircle2 : HelpCircle}
            title={
              filter === "waiting"
                ? "Nothing waiting — all caught up"
                : filter === "answered"
                  ? "No drafted answers in play"
                  : "No resolved questions yet"
            }
            description={
              filter === "resolved"
                ? "Mark a question resolved once its answer satisfies the class — it stays visible with a green seal."
                : "Questions appear here the moment a student asks them in one of your courses."
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {shown.map((q) => (
            <QuestionCard key={q.id} q={q} />
          ))}
        </div>
      )}

      <p className="mt-5 text-[11.5px] leading-relaxed text-ink-faint">
        Note: the offline knowledge base drafts answers from your course materials; the AI option
        uses OpenRouter and needs a working key. Answers marked{" "}
        <span className="font-medium text-ink-soft">verified</span> carry your name as the lecturer
        of record.
      </p>
    </div>
  );
}

/* ---------- One question with answering surface ---------- */

function QuestionCard({ q }: { q: Question }) {
  const { course, person, answerQuestion, resolveQuestion, now, viewer, state } = useAgora();
  const c = course(q.courseId);
  const asker = person(q.askedById);
  const canResolve = q.status !== "resolved" && q.answers.length > 0;

  const [draft, setDraft] = useState("");
  const [draftSrc, setDraftSrc] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [config, setConfig] = useState<AIConfig | null>(null);

  React.useEffect(() => {
    const t = setTimeout(() => setConfig(loadAIConfig()), 0);
    return () => clearTimeout(t);
  }, []);

  const draftOffline = () => {
    const match = matchKnowledge(q.body, q.courseId);
    if (match) {
      setDraft(match.entry.answer);
      setDraftSrc(`Drafted from ${match.entry.sourceTitle} (offline knowledge base) — review, edit, then publish.`);
      toast.success("Drafted from course materials", { description: match.entry.sourceTitle });
      return true;
    }
    return false;
  };

  const draftWithAI = async () => {
    if (draftOffline()) return;
    if (!config || !aiReady(config)) {
      toast.error("No material match and no AI key", {
        description: "Add a key in Profile → AI settings, or write the answer yourself.",
      });
      return;
    }
    setDrafting(true);
    setDraftSrc("");
    try {
      const answer = await aiChat(
        [
          {
            role: "system",
            content:
              `You help a university lecturer draft concise, correct answers to student questions in ${c?.code ?? "a course"} (${c?.title ?? "Marine Engineering"}). ` +
              "Academic and technical only — decline anything else in one short sentence. Maximum 120 words, no bullet lists, no emoji.",
          },
          { role: "user", content: q.body },
        ],
        config,
      );
      setDraft(answer.trim());
      setDraftSrc(
        "AI draft (OpenRouter) — not yet verified. Read it critically, correct anything, then publish.",
      );
      toast.success("AI draft ready — review before publishing");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "AI request failed");
    } finally {
      setDrafting(false);
    }
  };

  const post = () => {
    const body = draft.trim();
    if (body.length < 8) {
      toast.error("Write the answer (or draft one) before publishing");
      return;
    }
    // The lecturer's own answer is the verified one — that is the point of the board.
    answerQuestion(q.id, body, state.persona !== "myself_lecturer" || viewer.role === "lecturer");
    toast.success("Answer published to the board", {
      description: "The student and everyone watching the question were notified.",
    });
    setDraft("");
    setDraftSrc("");
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="accent">{c?.code}</Badge>
        <Badge variant={q.status === "resolved" ? "success" : q.answers.length ? "warn" : "neutral"}>
          {q.status === "resolved" ? "resolved" : q.answers.length ? "partly answered" : "open"}
        </Badge>
        <span className="text-[11.5px] text-ink-faint">
          {asker?.name ?? "A student"} · ▲ {q.upvotes} · {timeAgo(q.createdAt, now)}
        </span>
      </div>
      <p className="mt-2.5 text-[14px] font-medium leading-relaxed text-ink">{q.body}</p>

      {/* Existing answers */}
      <div className="mt-3 grid grid-cols-1 gap-2">
        {q.answers.map((a) => (
          <div
            key={a.id}
            className={cn(
              "rounded-lg border px-3 py-2.5",
              a.verified ? "border-success/25 bg-success-soft/30" : "border-line bg-sunken/50",
            )}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
              {a.verified ? <BadgeCheck className="size-3.5 text-success" /> : <Sparkles className="size-3.5 text-accent" />}
              {a.verified ? "Verified answer" : "AI note"}
              <span className="font-normal text-ink-faint">
                · {person(a.answeredById)?.name ?? "Staff"} · {timeAgo(a.createdAt, now)}
              </span>
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{a.body}</p>
          </div>
        ))}
      </div>

      {q.status !== "resolved" ? (
        <div className="mt-4 border-t border-line pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={draftWithAI} disabled={drafting}>
              {drafting ? (
                <Sparkles className="size-3.5 animate-pulse" />
              ) : (
                <Sparkles className="size-3.5" />
              )}
              {drafting ? "Drafting…" : "Draft answer with AI"}
            </Button>
            {canResolve ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  resolveQuestion(q.id);
                  toast.success("Question resolved", {
                    description: "It moves to the resolved board and keeps its verified answer.",
                  });
                }}
              >
                <CheckCircle2 className="size-3.5" /> Mark resolved
              </Button>
            ) : null}
          </div>
          <Textarea
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (draftSrc) setDraftSrc("");
            }}
            rows={3}
            placeholder="Write the class answer, or start with a draft above…"
            className="mt-2.5"
          />
          {draftSrc ? (
            <p className="mt-1.5 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-ink-faint">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warn-ink" />
              {draftSrc}
            </p>
          ) : null}
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <p className="text-[11px] text-ink-faint">
              Posting as <span className="font-medium text-ink-soft">{viewer.name}</span> · marked
              verified
            </p>
            <Button size="sm" onClick={post}>
              <BadgeCheck className="size-3.5" /> Publish answer
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-3 border-t border-line pt-3 text-[11.5px] text-ink-faint">
          Resolved · the board keeps it as revision material.
        </p>
      )}
    </Card>
  );
}
