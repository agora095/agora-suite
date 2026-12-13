import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Small unique id for demo records. */
export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** "09:30" → 570 (minutes since midnight). */
export function timeToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/** Resolve the seed shorthand "day+N" / "day-N" relative to today. */
export function resolveSeedDate(value: string): string {
  const m = /^day([+-]\d+)$/.exec(value);
  if (!m) return value;
  const offset = parseInt(m[1], 10);
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString();
}

const now_ = () => {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  return d;
};

export function todayISO(): string {
  return now_().toISOString();
}

export function daysUntil(iso: string, nowMs: number): number {
  if (!nowMs) return NaN;
  const target = new Date(iso);
  target.setHours(23, 59, 59, 999);
  const today = new Date(nowMs);
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function formatDate(iso: string, opts?: Intl.DateTimeFormatOptions, nowMs = 0): string {
  if (nowMs || iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-NG", opts ?? { day: "numeric", month: "short", year: "numeric" });
  }
  return "—";
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true });
}

export function formatDeadline(
  iso: string,
  nowMs: number,
): { label: string; tone: "danger" | "warn" | "muted" } {
  const days = daysUntil(iso, nowMs);
  if (isNaN(days)) return { label: "Due date set", tone: "muted" };
  if (days < 0) return { label: "Overdue", tone: "danger" };
  if (days === 0) return { label: "Due today", tone: "danger" };
  if (days === 1) return { label: "Due tomorrow", tone: "warn" };
  if (days <= 4) return { label: `Due in ${days} days`, tone: "warn" };
  return { label: `Due ${formatDate(iso, { day: "numeric", month: "short" })}`, tone: "muted" };
}

export function timeAgo(iso: string, nowMs: number): string {
  if (!nowMs || !iso) return "—";
  const diff = nowMs - new Date(iso).getTime();
  if (isNaN(diff)) return "—";
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.round(days / 7)}w ago`;
  return formatDate(iso, { day: "numeric", month: "short" });
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function dayName(n: number): string {
  return DAY_NAMES[n];
}

export function greeting(nowMs: number): string {
  if (!nowMs) return "Hello";
  const h = new Date(nowMs).getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/* ------------------------------------------------------------------ */
/* Question similarity (deterministic demo matching)                    */
/* ------------------------------------------------------------------ */

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "do", "does", "what", "why", "how", "when",
  "can", "i", "of", "in", "on", "to", "for", "and", "it", "with", "that",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9%\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** Jaccard similarity between two token sets, 0..1 */
export function tokenSimilarity(a: string, b: string): number {
  const ta = new Set(tokenize(a));
  const tb = new Set(tokenize(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / (ta.size + tb.size - inter);
}
