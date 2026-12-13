"use client";

import React from "react";
import {
  CircleAlert,
  CircleCheck,
  Clock3,
  RefreshCw,
  UserCheck,
  UserX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/core";
import { cn } from "@/lib/utils";
import {
  getDeviceId,
  type LedgerEntry,
  type LiveIdentity,
  type LiveStudentStatus,
} from "@/modules/attendance/lib/classpulse-live";
import type { Person } from "@/lib/types";
import type { LinkMode } from "@/modules/attendance/lib/use-classpulse";

export type BadgeVariant =
  | "neutral"
  | "accent"
  | "success"
  | "warn"
  | "danger"
  | "outline";

/* ------------------------------------------------------------------ */
/* Identity + formatting                                               */
/* ------------------------------------------------------------------ */

/**
 * A live identity is stable per browser. Students share the demo profile id
 * across devices, so the device suffix keeps two students from collapsing
 * into one roster row. The attendance page matches these with `profileId_`.
 */
export function liveIdentityFor(
  viewer: Person,
  role: "student" | "lecturer",
): LiveIdentity {
  if (role === "lecturer") {
    return {
      id: viewer.id,
      name: viewer.name,
      matric: viewer.matric,
      role,
    };
  }
  const device = getDeviceId().replace(/[^a-z0-9]/gi, "").slice(0, 8);
  return {
    id: `${viewer.id}_${device}`,
    name: viewer.name,
    matric: viewer.matric,
    role,
  };
}

export function fmtWindow(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

export function timeAgo(now: number, at: number): string {
  const sec = Math.max(0, Math.round((now - at) / 1000));
  if (sec < 5) return "now";
  if (sec < 60) return `${sec}s ago`;
  return `${Math.floor(sec / 60)}m ago`;
}

/**
 * The page origin, read without a setState-in-effect. The server snapshot is
 * empty so hydration stays deterministic; the client snapshot is the origin.
 */
export function useOrigin(): string {
  return React.useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

export async function copyText(text: string, label: string) {
  try {
    if (!navigator.clipboard) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  } catch {
    toast.error("Could not copy", {
      description: "Select the text and copy it manually.",
    });
  }
}

/* ------------------------------------------------------------------ */
/* Small badges                                                        */
/* ------------------------------------------------------------------ */

export function LinkBadge({ mode }: { mode: LinkMode }) {
  const meta: {
    label: string;
    variant: BadgeVariant;
    icon: React.ComponentType<{ className?: string }>;
  } =
    mode === "live"
      ? { label: "Peer-to-peer live", variant: "success", icon: Wifi }
      : mode === "local"
        ? { label: "Same-browser link", variant: "warn", icon: WifiOff }
        : mode === "error"
          ? { label: "Link offline", variant: "danger", icon: WifiOff }
          : {
              label: "Connecting…",
              variant: "neutral",
              icon: RefreshCw,
            };
  const Icon = meta.icon;
  return (
    <Badge variant={meta.variant}>
      <Icon className={cn("size-3", mode === "connecting" && "animate-spin")} />
      {meta.label}
    </Badge>
  );
}

const STUDENT_STATUS: Record<
  LiveStudentStatus,
  { label: string; variant: BadgeVariant; icon: React.ComponentType<{ className?: string }> }
> = {
  joined: { label: "Joined", variant: "accent", icon: UserCheck },
  verified: { label: "Verified", variant: "success", icon: CircleCheck },
  flagged: { label: "Needs review", variant: "danger", icon: CircleAlert },
  left: { label: "Left", variant: "neutral", icon: UserX },
};

export function StudentStatusBadge({ status }: { status: LiveStudentStatus }) {
  const meta = STUDENT_STATUS[status];
  const Icon = meta.icon;
  return (
    <Badge variant={meta.variant}>
      <Icon className="size-3" />
      {meta.label}
    </Badge>
  );
}

export function Stat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number | string;
  tone?: "neutral" | "accent" | "success" | "warn" | "danger";
}) {
  const toneClass =
    tone === "accent"
      ? "text-accent"
      : tone === "success"
        ? "text-success"
        : tone === "warn"
          ? "text-warn-ink"
          : tone === "danger"
            ? "text-danger"
            : "text-ink";
  return (
    <div className="rounded-3xl border border-line bg-surface p-3">
      <p
        className={cn(
          "text-[20px] font-semibold tabular-nums leading-none",
          toneClass,
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-[11px] leading-snug text-ink-faint">{label}</p>
    </div>
  );
}

export function InfoPill({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-sunken/30 px-3 py-2">
      <p className="text-[10px] font-medium uppercase tracking-wide text-ink-faint">
        {label}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[12px] font-medium text-ink">
        <Icon className="size-3.5 text-ink-faint" />
        {value}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ledger verification hook                                            */
/* ------------------------------------------------------------------ */

export function useLedgerCheck(ledger: LedgerEntry[]) {
  const [verifying, setVerifying] = React.useState(false);
  const [result, setResult] = React.useState<boolean | null>(null);

  const verify = React.useCallback(async () => {
    setVerifying(true);
    try {
      const { verifyLedger } = await import("@/modules/attendance/lib/classpulse-live");
      const ok = await verifyLedger(ledger);
      setResult(ok);
      if (ok) {
        toast.success("Ledger verified", {
          description: `${ledger.length} entries chain back to genesis.`,
        });
      } else {
        toast.error("Ledger does not verify", {
          description: "An entry was altered or the chain is incomplete.",
        });
      }
    } finally {
      setVerifying(false);
    }
  }, [ledger]);

  const reset = React.useCallback(() => setResult(null), []);

  return { verifying, result, verify, reset };
}

/* ------------------------------------------------------------------ */
/* Shared timestamps                                                   */
/* ------------------------------------------------------------------ */

export function LastSeen({
  now,
  at,
  left,
}: {
  now: number;
  at: number;
  left?: boolean;
}) {
  if (left) return <span className="text-[11.5px] text-ink-faint">left</span>;
  const stale = now - at > 30_000;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11.5px] tabular-nums",
        stale ? "text-warn-ink" : "text-ink-soft",
      )}
    >
      <Clock3 className="size-3" />
      {timeAgo(now, at)}
    </span>
  );
}
