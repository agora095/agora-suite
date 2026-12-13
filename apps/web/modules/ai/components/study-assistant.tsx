"use client";

import React, { useEffect, useRef, useState } from "react";
import { KeyRound, LoaderCircle, Send, Sparkles, X, Zap } from "lucide-react";
import { toast } from "sonner";
import {
  AIConfig,
  aiChat,
  aiReady,
  loadAIConfig,
  PROVIDERS,
  resolveApiKey,
  saveAIConfig,
  studySystemPrompt,
  usingBuiltinKey,
  type ChatTurn,
} from "@/modules/ai/lib/ai";
import { Badge, Button, Input } from "@/components/ui/core";
import { Select } from "@/components/ui/core";
import { cn } from "@/lib/utils";
import { matchKnowledge } from "@/modules/ai/lib/knowledge";

export interface KnowledgeHit {
  answer: string;
  source: string;
  sourceType: string;
  page?: number;
}

export async function searchKnowledgeOffline(
  query: string,
  courseId: string,
): Promise<KnowledgeHit | null> {
  // Delegates to the deterministic knowledge matcher
  const match = matchKnowledge(query, courseId);
  if (!match) return null;
  const { entry } = match;
  return {
    answer: entry.answer,
    source: entry.sourceTitle,
    sourceType: entry.sourceType,
    page: entry.page,
  };
}

/* ------------------------------------------------------------------ */

export function AIAssistant({
  title = "Study assistant",
  subtitle,
  context,
  className,
  placeholder = "Ask anything about your course…",
  compact,
}: {
  title?: string;
  subtitle?: string;
  context?: string;
  className?: string;
  placeholder?: string;
  compact?: boolean;
}) {
  const [config, setConfig] = useState<AIConfig>({ provider: "none", apiKey: "", model: "" });
  const [turns, setTurns] = useState<{ role: "user" | "assistant"; content: string; hit?: KnowledgeHit }[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => setConfig(loadAIConfig()), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns, busy]);

  const send = async () => {
    const q = input.trim();
    if (!q || busy) return;
    setInput("");

    if (!aiReady(config)) {
      // Offline tutor: deterministic knowledge-base hit
      const hit = await searchKnowledgeOffline(q, courseIdFrom(context));
      setTurns((t) => [
        ...t,
        { role: "user", content: q },
        {
          role: "assistant",
          content: hit
            ? "Here's what your materials say:"
            : "The built-in AI key isn't available in this build, so I'm answering from the built-in knowledge base — here's the closest entry I can find:",
          hit: hit ?? undefined,
        },
      ]);
      return;
    }

    setBusy(true);
    setTurns((t) => [...t, { role: "user", content: q }]);
    try {
      const priorTurns: ChatTurn[] = turns.slice(-6).map((t) => ({
        role: t.role,
        content: t.content,
      }));
      const answer = await aiChat(
        [
          { role: "system", content: studySystemPrompt(context) },
          ...priorTurns,
          { role: "user", content: q },
        ],
        config,
      );
      setTurns((t) => [...t, { role: "assistant", content: answer }]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "AI request failed");
      setTurns((t) => t.slice(0, -1)); // remove the optimistic user turn
      setInput(q);
    } finally {
      setBusy(false);
    }
  };

  const ready = aiReady(config);

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-3xl border border-line bg-surface", className)}>
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
          <Sparkles className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink">{title}</p>
          {subtitle ? <p className="truncate text-[11px] text-ink-faint">{subtitle}</p> : null}
        </div>
        <Badge variant={ready ? "success" : "warn"}>
          {ready ? (usingBuiltinKey(config) ? "AI · built-in key" : "AI connected") : "Offline mode"}
        </Badge>
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="flex size-7 items-center justify-center rounded-md text-ink-faint hover:bg-sunken hover:text-ink"
          aria-label="AI settings"
        >
          {showSettings ? <X className="size-3.5" /> : <KeyRound className="size-3.5" />}
        </button>
      </div>

      {/* Settings drawer */}
      {showSettings ? (
        <AIConfigWidget
          initialConfig={config}
          onSave={(c) => {
            saveAIConfig(c);
            setConfig(c);
            setShowSettings(false);
            toast.success(c.provider === "none" ? "AI disconnected" : "AI settings saved on this device");
          }}
        />
      ) : null}

      {/* Messages */}
      <div
        ref={scrollRef}
        className={cn("flex-1 space-y-3 overflow-y-auto px-3.5 py-3", compact ? "min-h-32" : "min-h-56")}
      >
        {turns.length === 0 ? (
          <div className="py-6 text-center">
            <Sparkles className="mx-auto size-6 text-accent/40" />
            <p className="mt-3 text-[13px] font-medium text-ink">Your learning companion</p>
            <p className="mx-auto mt-1 max-w-xs text-[12px] leading-relaxed text-ink-faint">
              Ask about a topic, get an explanation, or paste a problem for step-by-step help.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {["Explain eigenvectors slowly", "How does Clausius inequality apply?", "Summarise manometry"].map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="rounded-full border border-line bg-sunken px-2.5 py-1 text-[11.5px] text-ink-soft hover:border-accent-border hover:text-accent"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((t, i) => (
            <div key={i} className={cn("flex gap-2", t.role === "user" && "flex-row-reverse")}>
              {t.role === "assistant" ? (
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <Sparkles className="size-3" />
                </span>
              ) : null}
              <div className={cn("max-w-[85%] space-y-1.5", t.role === "user" && "flex flex-col items-end")}>
                <p
                  className={cn(
                    "whitespace-pre-wrap rounded-lg px-3 py-2 text-[12.5px] leading-relaxed",
                    t.role === "user"
                      ? "bg-accent text-[color:var(--on-accent)]"
                      : "border border-line bg-sunken/60 text-ink",
                  )}
                >
                  {t.content}
                </p>
                {"hit" in t && t.hit ? (
                  <div className="rounded-lg border border-accent-border bg-accent-soft/60 px-3 py-2">
                    <p className="text-[12px] leading-relaxed text-ink">{t.hit.answer}</p>
                    <p className="mt-1.5 text-[10.5px] font-medium text-accent">
                      Source: {t.hit.source} · {t.hit.sourceType}
                      {t.hit.page ? ` · p.${t.hit.page}` : ""}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ))
        )}
        {busy ? (
          <div className="flex items-center gap-2 text-[12px] text-ink-faint">
            <LoaderCircle className="size-3.5 animate-spin" />
            Thinking…
          </div>
        ) : null}
      </div>

      {/* Input */}
      <div className="border-t border-line p-2.5">
        <div className="flex items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder={placeholder}
            aria-label={title}
            disabled={busy}
          />
          <Button size="icon" onClick={send} disabled={busy || !input.trim()} aria-label="Send">
            {busy ? <LoaderCircle className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </div>
        {!ready ? (
          <p className="mt-1.5 px-0.5 text-[10.5px] leading-relaxed text-ink-faint">
            Offline tutor mode — answers come only from your course materials. Attach a free API key (⚙) for full AI.
          </p>
        ) : usingBuiltinKey(config) ? (
          <p className="mt-1.5 px-0.5 text-[10.5px] text-ink-faint">
            Running on the built-in key (OpenRouter). You can swap in your own key under ⚙.
          </p>
        ) : (
          <p className="mt-1.5 px-0.5 text-[10.5px] text-ink-faint">
            {PROVIDERS[config.provider as "openrouter" | "groq"]?.label} · your key stays on this device only.
          </p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function AIConfigWidget({
  initialConfig,
  onSave,
}: {
  initialConfig: AIConfig;
  onSave: (c: AIConfig) => void;
}) {
  const [draft, setDraft] = useState<AIConfig>(initialConfig);
  const [testing, setTesting] = useState<"idle" | "busy" | "ok" | "fail">("idle");

  const keyPresent = resolveApiKey(draft).length > 8;
  const builtinHere = usingBuiltinKey({ provider: "openrouter", apiKey: "", model: "" });

  const test = async () => {
    if (draft.provider === "none") return;
    setTesting("busy");
    try {
      await aiChat([{ role: "user", content: "Reply with the single word: ready" }], draft);
      setTesting("ok");
    } catch {
      setTesting("fail");
    }
  };

  return (
    <div className="border-b border-line bg-sunken/50 px-3.5 py-3">
      <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-ink">
        <Zap className="size-3.5 text-accent" /> Connect a free AI provider
      </p>
      <div className="grid grid-cols-1 gap-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-ink-soft">Provider</label>
            <Select
              value={draft.provider === "none" ? "openrouter" : draft.provider}
              onChange={(e) => {
                const provider = e.target.value as "openrouter" | "groq";
                setDraft({ provider, apiKey: draft.apiKey, model: PROVIDERS[provider].models[0] });
              }}
            >
              <option value="openrouter">{PROVIDERS.openrouter.label}</option>
              <option value="groq">{PROVIDERS.groq.label}</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[11.5px] font-medium text-ink-soft">Model</label>
            <Select
              value={draft.model}
              onChange={(e) => setDraft({ ...draft, model: e.target.value })}
            >
              {(PROVIDERS[(draft.provider === "none" ? "openrouter" : draft.provider) as "openrouter" | "groq"]?.models ?? []).map((m) => (
                <option key={m} value={m}>
                  {m.split("/").pop()?.replace(":free", "") ?? m}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11.5px] font-medium text-ink-soft">API key</label>
          <Input
            type="password"
            value={draft.apiKey}
            onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
            placeholder={
              draft.provider === "openrouter" && builtinHere && !draft.apiKey
                ? "Built-in key is used — paste another to override"
                : "sk-or-… / gsk_…"
            }
            autoComplete="off"
          />
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-faint">
            {draft.provider === "openrouter" && builtinHere && !draft.apiKey
              ? "No key yet — the built-in OpenRouter key is active. Your own key replaces it."
              : PROVIDERS[(draft.provider === "none" ? "openrouter" : draft.provider) as "openrouter" | "groq"]?.keyNote}{" "}
            The key never leaves this device except to the provider you chose.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={test} disabled={testing === "busy" || !keyPresent}>
            {testing === "busy" ? "Testing…" : "Test connection"}
          </Button>
          <Button size="sm" onClick={() => onSave(draft)} disabled={!keyPresent || !draft.model.trim()}>
            Save
          </Button>
          {testing === "ok" ? <Badge variant="success">Works</Badge> : null}
          {testing === "fail" ? <Badge variant="danger">Failed — check key/model</Badge> : null}
        </div>
      </div>
    </div>
  );
}

/* Extract a rough course id from context text like "MEE 203 · Thermodynamics…" */
function courseIdFrom(context?: string): string {
  const m = /MEE 20(\d)/.exec(context ?? "");
  const codes = { "1": "mee201", "3": "mee203", "5": "mee205", "7": "mee207", "9": "mee209" };
  return m ? codes[m[1] as "1" | "3" | "5" | "7" | "9"] ?? "mee203" : "mee203";
}
