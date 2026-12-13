"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Lightbulb, Send, Users } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { groupIsCourse } from "@/lib/store";
import { aiChat, aiReady, loadAIConfig, studySystemPrompt } from "@/modules/ai/lib/ai";
import { matchKnowledge } from "@/modules/ai/lib/knowledge";
import { Avatar, Button, EmptyState } from "@/components/ui/core";
import { cn, timeAgo } from "@/lib/utils";

export function GroupChat({
  groupId,
  groupName,
  courseTitle,
  memberCount,
  timeNow,
}: {
  groupId: string;
  groupName: string;
  courseTitle?: string;
  memberCount?: number;
  timeNow: number;
}) {
  const { state, sendChat, setChatRead, person, viewer, role } = useAgora();
  const messages = useMemo(
    () =>
      state.chatMessages
        .filter((m) => m.groupId === groupId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [state.chatMessages, groupId],
  );

  const [input, setInput] = useState("");
  const [hintOn, setHintOn] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Mark the group as read shortly after mount (deferred callback effect)
    const timer = setTimeout(() => setChatRead(groupId), 0);
    return () => clearTimeout(timer);
  }, [groupId, setChatRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, hint]);

  const isStaff = role === "lecturer" || role === "hod";

  const getHint = async () => {
    const q = input.trim();
    if (!q) return;
    setHintBusy(true);
    setHint(null);
    try {
      const cfg = loadAIConfig();
      if (aiReady(cfg)) {
        const answer = await aiChat(
          [
            {
              role: "system",
              content: studySystemPrompt(
                courseTitle ? `Course: ${groupName} — ${courseTitle}` : undefined,
              ),
            },
            {
              role: "user",
              content:
                "A student is about to post this in the course group. Draft a first-attempt explanation they could send, or a clarifying question if the post is vague. Under 120 words.\n\nPost:\n" +
                q,
            },
          ],
          cfg,
        );
        setHint(answer);
      } else {
        const match = matchKnowledge(q, groupIsCourse(groupId) ? groupId : "");
        setHint(
          match
            ? `${match.entry.answer}\n\n(from ${match.entry.sourceTitle})`
            : "No confident match in the knowledge base. Post the question to the group — your lecturer or coursemates will respond.",
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "AI hint failed");
    } finally {
      setHintBusy(false);
    }
  };

  const send = () => {
    const body = input.trim();
    if (!body) return;
    // "AI hint before sending" — intercept the first send to show a suggestion
    if (hintOn && !hint) {
      void getHint();
      return;
    }
    sendChat(groupId, body);
    setInput("");
    setHint(null);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface">
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
        <span className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Users className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-ink">{groupName}</p>
          <p className="truncate text-[11.5px] text-ink-faint">
            {memberCount
              ? `${memberCount} members`
              : groupIsCourse(groupId)
                ? "Everyone offering this course"
                : "Marine Engineering · 200 Level"}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <EmptyState
            className="border-0 bg-sunken/40"
            title="No messages yet"
            description={
              isStaff
                ? "Your students see this group. Post an update or answer open questions."
                : "Be the first to ask a question or share something course-related."
            }
          />
        ) : (
          messages.map((m) => {
            const author = person(m.senderId);
            const mine = m.senderId === viewer.id;
            const isLecturer = author?.role === "lecturer" || author?.role === "hod";
            return (
              <div key={m.id} className={cn("flex gap-2", mine && "flex-row-reverse")}>
                <Avatar name={author?.name ?? "?"} id={m.senderId} size={26} />
                <div className={cn("max-w-[78%]", mine && "flex flex-col items-end")}>
                  <p className={cn("mb-0.5 text-[10.5px] text-ink-faint", mine && "text-right")}>
                    {mine
                      ? "You"
                      : `${author?.name ?? "Unknown"}${isLecturer ? " · Staff" : ""}`}{" "}
                    · {timeAgo(m.createdAt, timeNow)}
                  </p>
                  <div
                    className={cn(
                      "rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed",
                      mine
                        ? "rounded-br-md bg-accent text-[color:var(--on-accent)]"
                        : isLecturer
                          ? "rounded-bl-md border border-success/25 bg-success-soft text-ink"
                          : "rounded-bl-md border border-line bg-sunken/60 text-ink",
                    )}
                  >
                    {m.body}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-line p-3">
        {hintBusy ? (
          <p className="mb-2 flex items-center gap-1.5 rounded-lg border border-accent-border bg-accent-soft/50 px-3 py-2 text-[12px] text-accent">
            <Lightbulb className="size-3.5" /> Getting an AI first-attempt…
          </p>
        ) : null}
        {hint !== null && !hintBusy ? (
          <div className="mb-2 rounded-lg border border-accent-border bg-accent-soft/50 p-3">
            <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-accent">
              AI first attempt (always double-check)
            </p>
            <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-ink">{hint}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setInput(hint)}>
                Edit into my message
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setHint(null)}>
                Discard
              </Button>
            </div>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) send();
            }}
            placeholder={
              isStaff ? "Reply to the group…" : "Ask the group a question…"
            }
            aria-label="Message"
            className="h-9 min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          />
          <Button size="icon" onClick={send} disabled={!input.trim()} aria-label="Send message">
            <Send className="size-4" />
          </Button>
        </div>
        <div className="mt-1.5 flex items-center justify-between px-0.5">
          <label className="flex cursor-pointer items-center gap-1.5 text-[10.5px] text-ink-faint">
            <input
              type="checkbox"
              checked={hintOn}
              onChange={(e) => {
                setHintOn(e.target.checked);
                setHint(null);
              }}
              className="size-3 accent-[var(--color-accent)]"
            />
            AI hint before sending
          </label>
          <span className="text-[10.5px] text-ink-faint">
            {aiReady(loadAIConfig())
              ? "AI connected"
              : "Study group · offline AI mode"}
          </span>
        </div>
      </div>
    </div>
  );
}
