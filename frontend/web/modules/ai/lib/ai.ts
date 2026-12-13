"use client";

/**
 * Agora AI companion — OpenRouter integration.
 *
 * The demo defaults to the key supplied in `.env.local` (gitignored, stays on
 * this machine):
 *   NEXT_PUBLIC_OPENROUTER_API_KEY   — personal OpenRouter key
 *   NEXT_PUBLIC_OPENROUTER_MODEL     — default model (academic-tuned)
 *
 * Students can override with their own key in the UI (stored in localStorage
 * only). Without any key the UI falls back to the offline knowledge base.
 *
 * The system prompt restricts the assistant to academic & intellectual work:
 * studying, explanation, problem solving, writing support, analysis.
 */

import { adapterGateway, type AiAdapter } from "@/core/gateway";

export type AIProvider = "openrouter" | "groq" | "none";

export interface AIConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
}

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

const AI_ADAPTER = adapterGateway.resolve<AiAdapter>("ai");
const ENV_KEY =
  AI_ADAPTER?.provider === "openrouter" ? (AI_ADAPTER.apiKey ?? "") : "";
const ENV_MODEL = AI_ADAPTER?.model ?? "";

/** Chosen for reliable availability + negligible cost (≈$0.02 per 400 answers). */
export const DEFAULT_OPENROUTER_MODEL =
  ENV_MODEL || "deepseek/deepseek-v4.1-flash";

export const PROVIDERS: Record<
  Exclude<AIProvider, "none">,
  { label: string; baseUrl: string; models: string[]; keyUrl: string; keyNote: string }
> = {
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1/chat/completions",
    models: [
      ENV_MODEL || DEFAULT_OPENROUTER_MODEL,
      "openai/gpt-5-mini",
      "google/gemma-4-31b-it:free",
      "google/gemma-4-26b-a4b-it:free",
    ].filter((m, i, arr) => m && arr.indexOf(m) === i),
    keyUrl: "https://openrouter.ai/keys",
    keyNote: "Uses the built-in key unless you save your own. Free models at openrouter.ai are often rate-limited.",
  },
  groq: {
    label: "Groq (free tier)",
    baseUrl: "https://api.groq.com/openai/v1/chat/completions",
    models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
    keyUrl: "https://console.groq.com/keys",
    keyNote: "Create a free account at console.groq.com → API Keys → paste your key here.",
  },
};

/** The effective key: student's own if set, otherwise the design-built demo key. */
export function resolveApiKey(config: AIConfig): string {
  if (config.apiKey.trim()) return config.apiKey.trim();
  if (config.provider === "openrouter") return ENV_KEY;
  return "";
}

export function usingBuiltinKey(config: AIConfig): boolean {
  return !config.apiKey.trim() && Boolean(ENV_KEY) && config.provider === "openrouter";
}

const CONFIG_KEY = "agora-ai-config";

/** Default behavior with nothing saved: built-in demo key when the build provides one. */
export function defaultAIConfig(): AIConfig {
  return {
    provider: ENV_KEY ? "openrouter" : "none",
    apiKey: "",
    model: ENV_KEY ? ENV_MODEL || DEFAULT_OPENROUTER_MODEL : "",
  };
}

export function hasSavedAIConfig(): boolean {
  try {
    return Boolean(window.localStorage.getItem(CONFIG_KEY));
  } catch {
    return false;
  }
}

export function clearAIConfig(): void {
  try {
    window.localStorage.removeItem(CONFIG_KEY);
  } catch {
    // ignore
  }
}

export function loadAIConfig(): AIConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AIConfig;
      return parsed;
    }
  } catch {
    // ignore
  }
  return defaultAIConfig();
}

export function saveAIConfig(config: AIConfig): void {
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function aiReady(config: AIConfig): boolean {
  const providerOK = config.provider === "openrouter" || config.provider === "groq";
  return (
    providerOK &&
    resolveApiKey(config).length > 8 &&
    config.model.trim().length > 0
  );
}

/** System prompt: a rigorous academic tutor, strictly scholastic scope. */
export function studySystemPrompt(context?: string): string {
  return [
    "You are Agora, a rigorous academic tutor and intellectual companion inside a university course app.",
    "Scope: academic and intellectual work only — explanations, worked problems, scientific reasoning,",
    "external study structuring, essay and report guidance, scholarly analysis of any discipline.",
    "Method: reason step by step, define terms before using them, work through numbers with units shown,",
    "state assumptions explicitly, and flag uncertainty honestly. Never invent citations, datasets or",
    "course documents. If the user asks for something non-academic (gossip, dating, purchases, identity,",
    "politics advocacy), briefly decline and redirect to their studies.",
    "Style: clear, patient, encouraging; compact prose or numbered steps; no filler.",
    "Keep answers under 180 words unless the question clearly needs more.",
    context ? `Course context for this chat:\n${context}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function aiChat(turns: ChatTurn[], config: AIConfig): Promise<string> {
  const provider = config.provider === "none" ? undefined : PROVIDERS[config.provider];
  if (!provider) throw new Error("No provider configured");
  const apiKey = resolveApiKey(config);
  if (!apiKey) throw new Error("No API key configured");
  const res = await fetch(provider.baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      // OpenRouter app attribution for the free tier
      ...(config.provider === "openrouter" ? { "X-Title": "Agora" } : {}),
    },
    body: JSON.stringify({
      model: config.model,
      messages: turns,
      temperature: 0.4,
      max_tokens: 700,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403) {
      throw new Error("The provider rejected the API key. Check the key in AI settings.");
    }
    if (res.status === 429) {
      throw new Error(
        "Rate limited by the provider — wait a few seconds and try again, or pick another model in AI settings.",
      );
    }
    throw new Error(`Provider error${text ? ` (${text.slice(0, 140)})` : ""}`);
  }
  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("The provider returned an empty response.");
  return content;
}
