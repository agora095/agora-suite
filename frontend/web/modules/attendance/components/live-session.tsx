"use client";

import React from "react";
import { useRouter } from "next/navigation";
import QRCode from "react-qr-code";
import {
  CircleCheck,
  ClipboardCheck,
  Copy,
  Hash,
  Link2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
} from "@/components/ui/core";
import { cn } from "@/lib/utils";
import {
  formatCheckCode,
  formatRoomCode,
  geoBand,
  publicName,
  shortHash,
  type LedgerEntry,
  type LiveSessionInfo,
  type LiveStudent,
} from "@/modules/attendance/lib/classpulse-live";
import type { LinkMode } from "@/modules/attendance/lib/use-classpulse";
import {
  LastSeen,
  LinkBadge,
  Stat,
  StudentStatusBadge,
  copyText,
  fmtWindow,
  type BadgeVariant,
} from "./live-shared";

/* ------------------------------------------------------------------ */
/* Session code + QR                                                   */
/* ------------------------------------------------------------------ */

export function SessionCodeCard({
  session,
  code,
  origin,
  linkMode,
  onRetry,
}: {
  session: LiveSessionInfo;
  code: string;
  origin: string;
  linkMode: LinkMode;
  onRetry?: () => void;
}) {
  // The check-in code is fixed for the whole class, so it can safely travel in
  // the join link. Scanning joins the session and fills in the code.
  const joinUrl =
    origin && session.id
      ? `${origin}/locator?room=${session.id}${code ? `&code=${code}` : ""}`
      : "";
  const roomCode = formatRoomCode(session.id);
  const checkCode = formatCheckCode(code) || "······";

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <QrCode className="size-4 text-accent" />
            Join this session
          </h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
            Share the room code or let students scan. The 6-digit check-in code
            stays the same until the class ends.
          </p>
        </div>
        <LinkBadge mode={linkMode} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-sunken/30 p-3">
            <p className="text-[10.5px] font-medium uppercase tracking-wide text-ink-faint">
              Room code
            </p>
            <p className="mt-1 font-mono text-[24px] font-semibold tracking-[0.2em] text-ink">
              {roomCode}
            </p>
            <Button
              size="sm"
              variant="ghost"
              className="mt-1 px-0"
              onClick={() => void copyText(roomCode, "Room code")}
            >
              <Copy className="size-3.5" /> Copy room code
            </Button>
          </div>

          <div className="rounded-2xl border border-accent-border bg-accent-soft/40 p-3">
            <p className="text-[10.5px] font-medium uppercase tracking-wide text-ink-faint">
              Check-in code (fixed)
            </p>
            <p className="mt-1 font-mono text-[30px] font-semibold tracking-[0.16em] text-accent">
              {checkCode}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-[10.5px] text-ink-faint">
                Valid until the class ends
              </span>
              <Button
                size="sm"
                variant="ghost"
                className="px-0"
                onClick={() => void copyText(code, "Check-in code")}
                disabled={!code}
              >
                <Copy className="size-3.5" /> Copy
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center gap-2">
          <div className="rounded-2xl border border-line bg-white p-3">
            {joinUrl ? (
              <QRCode
                value={joinUrl}
                size={148}
                bgColor="#ffffff"
                fgColor="#242520"
                title="Scan to join this session"
              />
            ) : (
              <div className="flex size-[148px] items-center justify-center text-center text-[11px] text-ink-faint">
                Preparing the join link…
              </div>
            )}
          </div>
          <p className="text-[10.5px] text-ink-faint">
            Scan to join · code fills in automatically
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-sunken/30 px-3 py-2">
        <Link2 className="size-3.5 shrink-0 text-ink-faint" />
        <code className="min-w-0 flex-1 break-all text-[10.5px] text-ink-soft">
          {joinUrl || "The join link appears once the code is ready."}
        </code>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void copyText(joinUrl, "Join link")}
          disabled={!joinUrl}
        >
          <Copy className="size-3.5" /> Copy link
        </Button>
      </div>

      {linkMode === "local" ? (
        <div className="mt-3 flex flex-wrap items-start gap-2 rounded-2xl border border-warn-ink/20 bg-warn-soft/50 px-3 py-2 text-[12px] text-warn-ink">
          <RefreshCw className="mt-0.5 size-3.5 shrink-0" />
          <p className="min-w-0 flex-1">
            The public peer link did not open, so this session currently works
            between tabs in this browser only. Cross-device joining needs
            WebRTC; retry or use the native app later.
          </p>
          {onRetry ? (
            <Button size="sm" variant="secondary" onClick={onRetry}>
              <RefreshCw className="size-3.5" /> Retry connection
            </Button>
          ) : null}
        </div>
      ) : null}
      {linkMode === "error" && onRetry ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-danger/20 bg-danger-soft/40 px-3 py-2 text-[12px] text-danger">
          <p className="min-w-0 flex-1">
            The peer link is offline. Retry without restarting the class.
          </p>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            <RefreshCw className="size-3.5" /> Retry connection
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Session counters                                                    */
/* ------------------------------------------------------------------ */

export function SessionStats({
  students,
  session,
  now,
}: {
  students: LiveStudent[];
  session: LiveSessionInfo;
  now: number;
}) {
  const joined = students.filter((s) => s.status !== "left").length;
  const verified = students.filter((s) => s.status === "verified").length;
  const flagged = students.filter((s) => s.status === "flagged").length;
  const windowLeft = Math.max(0, session.checkinClosesAt - now);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label="In session" value={joined} tone="accent" />
      <Stat label="Verified" value={verified} tone="success" />
      <Stat
        label="Needs review"
        value={flagged}
        tone={flagged ? "danger" : "neutral"}
      />
      <Stat
        label="Check-in window"
        value={windowLeft > 0 ? fmtWindow(windowLeft) : "Closed"}
        tone={windowLeft > 0 ? "neutral" : "warn"}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Roster                                                              */
/* ------------------------------------------------------------------ */

function statusRank(status: LiveStudent["status"]): number {
  return { flagged: 0, joined: 1, verified: 2, left: 3 }[status];
}

function Evidence({
  student,
  detailed,
}: {
  student: LiveStudent;
  detailed: boolean;
}) {
  const geo = student.geo;
  const geoVariant: BadgeVariant =
    geo?.ok === false ? "danger" : geo ? "accent" : "neutral";
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-1">
        <Badge variant={student.codeOk ? "success" : "neutral"}>
          {student.codeOk ? "code ✓" : "code —"}
        </Badge>
        <Badge variant={geoVariant}>
          {geo ? geoBand(geo) : "no location"}
        </Badge>
        {detailed && geo?.distanceM != null ? (
          <Badge variant="outline">{geo.distanceM} m</Badge>
        ) : null}
        {detailed && geo?.accuracyM != null ? (
          <Badge variant="outline">±{geo.accuracyM} m</Badge>
        ) : null}
        {detailed && student.motion?.supported ? (
          <Badge variant="outline">{student.motion.steps} steps</Badge>
        ) : null}
        {detailed && student.manual ? (
          <Badge variant="accent">manual</Badge>
        ) : null}
      </div>
      {detailed && student.flags.length ? (
        <p className="text-[10.5px] leading-snug text-danger">
          {student.flags.join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

export function RosterTable({
  students,
  now,
  showActions = false,
  onVerify,
  onFlag,
  anonymous = false,
  detailed = true,
  selfId,
  emptyText = "No one has joined yet.",
  emptyDescription,
}: {
  students: LiveStudent[];
  now: number;
  showActions?: boolean;
  onVerify?: (studentId: string) => void;
  onFlag?: (studentId: string) => void;
  anonymous?: boolean;
  detailed?: boolean;
  selfId?: string;
  emptyText?: string;
  emptyDescription?: string;
}) {
  if (students.length === 0) {
    return (
      <EmptyState
        className="mt-3 border-0 bg-sunken/40"
        icon={Users}
        title={emptyText}
        description={emptyDescription}
      />
    );
  }

  const sorted = [...students].sort(
    (a, b) =>
      statusRank(a.status) - statusRank(b.status) ||
      a.name.localeCompare(b.name),
  );

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[620px] text-left text-[12.5px]">
        <thead>
          <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-faint">
            <th className="py-2 pr-3 font-semibold">Student</th>
            <th className="py-2 pr-3 font-semibold">Evidence</th>
            <th className="py-2 pr-3 font-semibold">Last seen</th>
            <th className="py-2 pr-3 font-semibold">Status</th>
            {showActions ? (
              <th className="py-2 font-semibold">Review</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {sorted.map((student) => {
            const isSelf = student.id === selfId;
            return (
              <tr
                key={student.id}
                className={cn(
                  "border-b border-line/60",
                  student.status === "flagged" && "bg-danger-soft/30",
                  isSelf && "bg-accent-soft/30",
                )}
              >
                <td className="py-2 pr-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-ink">
                      {anonymous && !isSelf
                        ? publicName(student.name)
                        : student.name}
                    </span>
                    {isSelf ? <Badge variant="accent">You</Badge> : null}
                  </div>
                  {detailed && student.matric ? (
                    <p className="text-[10.5px] text-ink-faint">
                      {student.matric}
                    </p>
                  ) : null}
                </td>
                <td className="py-2 pr-3">
                  <Evidence student={student} detailed={detailed} />
                </td>
                <td className="py-2 pr-3">
                  <LastSeen
                    now={now}
                    at={student.lastSeenAt}
                    left={student.status === "left"}
                  />
                </td>
                <td className="py-2 pr-3">
                  <StudentStatusBadge status={student.status} />
                </td>
                {showActions ? (
                  <td className="py-2">
                    <div className="flex flex-wrap gap-1">
                      {student.status !== "verified" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onVerify?.(student.id)}
                          disabled={!onVerify}
                        >
                          <UserCheck className="size-3.5" /> Verify
                        </Button>
                      ) : null}
                      {student.status !== "flagged" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onFlag?.(student.id)}
                          disabled={!onFlag}
                        >
                          <UserX className="size-3.5" /> Flag
                        </Button>
                      ) : null}
                    </div>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ledger                                                              */
/* ------------------------------------------------------------------ */

const LEDGER_LABELS: Record<LedgerEntry["type"], string> = {
  "session.open": "Session opened",
  "student.join": "Student joined",
  "student.checkin": "Check-in",
  "student.manual": "Manual review",
  "student.leave": "Student left",
  "session.close": "Session closed",
};

function ledgerActor(entry: LedgerEntry): string {
  if (entry.type === "session.open" || entry.type === "session.close") {
    return "—";
  }
  if (typeof entry.data.name === "string") return entry.data.name;
  return entry.studentId ?? "Student";
}

export function LedgerPanel({
  ledger,
  root,
  onVerify,
  verifying,
  result,
}: {
  ledger: LedgerEntry[];
  root: string;
  onVerify?: () => void;
  verifying?: boolean;
  result?: boolean | null;
}) {
  const recent = [...ledger].slice(-6).reverse();
  const rootLabel = shortHash(root);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <ShieldCheck className="size-4 text-accent" />
            Tamper-evident log
          </h2>
          <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-ink-faint">
            Every event hashes the previous entry with SHA-256. Changing one
            entry breaks the chain, so the receipt and register can be checked
            later.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">
            <Hash className="size-3" /> {ledger.length} entries
          </Badge>
          <Badge
            variant={
              result === false
                ? "danger"
                : result === true
                  ? "success"
                  : "neutral"
            }
          >
            {result === true
              ? "Chain valid"
              : result === false
                ? "Chain broken"
                : `Root ${rootLabel}`}
          </Badge>
        </div>
      </div>

      {recent.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-faint">
                <th className="py-2 pr-3 font-semibold">#</th>
                <th className="py-2 pr-3 font-semibold">Event</th>
                <th className="py-2 pr-3 font-semibold">Who</th>
                <th className="py-2 font-semibold">Hash</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((entry) => (
                <tr key={entry.hash} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 tabular-nums text-ink-faint">
                    {entry.seq}
                  </td>
                  <td className="py-1.5 pr-3 text-ink-soft">
                    {LEDGER_LABELS[entry.type]}
                  </td>
                  <td className="py-1.5 pr-3 text-ink">
                    {ledgerActor(entry)}
                  </td>
                  <td className="py-1.5 font-mono text-[10.5px] text-ink-faint">
                    {shortHash(entry.hash)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 rounded-2xl border border-dashed border-line-strong bg-sunken/30 px-3 py-3 text-[11.5px] text-ink-faint">
          {root !== "genesis"
            ? "The full chain stays on the host device. The root is the final hash."
            : "No entries yet."}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void copyText(root, "Ledger root")}
        >
          <Copy className="size-3.5" /> Copy root
        </Button>
        {onVerify ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={onVerify}
            disabled={verifying || ledger.length === 0}
          >
            <ShieldCheck className="size-3.5" />
            {verifying ? "Verifying…" : "Verify chain"}
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Closed summary                                                      */
/* ------------------------------------------------------------------ */

export function ClosedSummary({
  session,
  students,
  ledger,
  root,
  now,
  onReset,
  resetLabel,
  onVerify,
  verifying,
  ledgerOk,
  showRoster = false,
  showRegisterLink = false,
}: {
  session: LiveSessionInfo;
  students: LiveStudent[];
  ledger: LedgerEntry[];
  root: string;
  now: number;
  onReset: () => void;
  resetLabel: string;
  onVerify?: () => void;
  verifying?: boolean;
  ledgerOk?: boolean | null;
  showRoster?: boolean;
  showRegisterLink?: boolean;
}) {
  const router = useRouter();
  const verified = students.filter((s) => s.status === "verified").length;
  const flagged = students.filter((s) => s.status === "flagged").length;

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CircleCheck className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold text-ink">
              {session.mode === "class" ? "Class ended" : "Study circle ended"}
            </h2>
            <p className="mt-1 text-[12.5px] text-ink-soft">
              {session.courseCode} · {session.courseTitle} · hosted by{" "}
              {session.hostName}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge variant="success">{verified} verified</Badge>
              <Badge variant={flagged ? "danger" : "neutral"}>
                {flagged} needs review
              </Badge>
              <Badge variant="neutral">{students.length} joined</Badge>
              <Badge variant="outline">
                <Hash className="size-3" /> {shortHash(root)}
              </Badge>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={onReset}>
            <RefreshCw className="size-4" /> {resetLabel}
          </Button>
          {showRegisterLink ? (
            <Button
              variant="secondary"
              onClick={() => router.push("/attendance")}
            >
              <ClipboardCheck className="size-4" /> Open register
            </Button>
          ) : null}
          <Button
            variant="ghost"
            onClick={() => void copyText(root, "Ledger root")}
          >
            <Copy className="size-4" /> Copy ledger root
          </Button>
        </div>
      </Card>

      {showRoster && students.length ? (
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink">Final roster</h2>
          <RosterTable students={students} now={now} />
        </Card>
      ) : null}

      <LedgerPanel
        ledger={ledger}
        root={root}
        onVerify={onVerify}
        verifying={verifying}
        result={ledgerOk}
      />
    </div>
  );
}
