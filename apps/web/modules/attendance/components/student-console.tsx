"use client";

import React from "react";
import {
  CircleAlert,
  CircleCheck,
  Clock3,
  Copy,
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  ScanLine,
  Smartphone,
  UserX,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card, Input, Label } from "@/components/ui/core";
import { cn } from "@/lib/utils";
import {
  formatCheckCode,
  formatRoomCode,
  geoBand,
  makeGeoEvidence,
  normalizeCheckCode,
  normalizeRoomCode,
  shortHash,
  type GeoEvidence,
  type MotionEvidence,
} from "@/modules/attendance/lib/classpulse-live";
import {
  useClassPulseGuest,
  useGeolocation,
  useMotionEvidence,
  useNow,
} from "@/modules/attendance/lib/use-classpulse";
import {
  InfoPill,
  LinkBadge,
  StudentStatusBadge,
  copyText,
  fmtWindow,
  liveIdentityFor,
} from "./live-shared";
import { ClosedSummary, RosterTable } from "./live-session";
import { StudyCircleHost } from "./study-circle";

/** A scanned QR opens /locator?room=ABC123; older links may include &code. */
function readJoinParams(): { room: string; code: string } {
  if (typeof window === "undefined") return { room: "", code: "" };
  const params = new URLSearchParams(window.location.search);
  return {
    room: formatRoomCode(params.get("room") ?? ""),
    code: formatCheckCode(params.get("code") ?? ""),
  };
}

export function StudentConsole() {
  const { viewer } = useAgora();
  const searchParams = useSearchParams();
  const guest = useClassPulseGuest();
  const geo = useGeolocation();
  const motion = useMotionEvidence();
  const now = useNow(1000);

  // `useSearchParams` updates on client-side transitions, which is how the
  // student returns here after setup. The window fallback keeps a direct
  // scan working during the first render.
  const roomParam = formatRoomCode(
    searchParams.get("room") ?? readJoinParams().room,
  );
  const codeParam = formatCheckCode(
    searchParams.get("code") ?? readJoinParams().code,
  );
  const [roomDraft, setRoomDraft] = React.useState<string | null>(null);
  const [codeDraft, setCodeDraft] = React.useState<string | null>(null);
  const [checkCodeDraft, setCheckCodeDraft] = React.useState<string | null>(
    null,
  );
  const room = roomDraft ?? roomParam;
  const code = codeDraft ?? codeParam;
  const checkCode = checkCodeDraft ?? codeParam;
  const [shareRange, setShareRange] = React.useState(true);
  const [busy, setBusy] = React.useState(false);

  // Scanning a QR opens /locator?room=... and should connect immediately.
  // The ref keeps React Strict Mode from opening two transports.
  const joinGuest = guest.join;
  const autoJoinRef = React.useRef(false);
  React.useEffect(() => {
    if (autoJoinRef.current || !roomParam) return;
    autoJoinRef.current = true;
    joinGuest(roomParam, codeParam, liveIdentityFor(viewer, "student"));
  }, [roomParam, codeParam, joinGuest, viewer]);

  const join = () => {
    const ok = joinGuest(room, code, liveIdentityFor(viewer, "student"));
    if (ok && normalizeCheckCode(code).length === 6) {
      setCheckCodeDraft(formatCheckCode(code));
    }
  };

  const checkIn = async () => {
    const session = guest.session;
    if (!session || guest.status !== "joined") return;
    if (now > session.checkinClosesAt) {
      toast.error("Check-in window closed", {
        description: "Ask the host to extend it.",
      });
      return;
    }
    if (normalizeCheckCode(checkCode).length !== 6) {
      toast.error("Enter the current 6-digit code");
      return;
    }

    setBusy(true);
    try {
      let geoEvidence: GeoEvidence | null = null;
      let motionEvidence: MotionEvidence | null = null;

      if (session.requireGeofence || shareRange) {
        const fix = await geo.request();
        if (fix) {
          geoEvidence = makeGeoEvidence(fix, session.fence);
        } else if (session.requireGeofence) {
          toast.error("Location is required for this class", {
            description: "Allow location access and try again.",
          });
          return;
        }
      }

      if (session.requireMotion) {
        motionEvidence = await motion.start();
      }

      guest.checkIn(checkCode, geoEvidence, motionEvidence);
    } finally {
      setBusy(false);
    }
  };

  if (guest.status === "joined" && guest.session) {
    return (
      <div className="flex flex-col gap-5">
        <JoinedSession
          session={guest.session}
          guest={guest}
          now={now}
          geo={geo}
          motion={motion}
          checkCode={checkCode}
          setCheckCode={setCheckCodeDraft}
          shareRange={shareRange}
          setShareRange={setShareRange}
          busy={busy}
          onCheckIn={checkIn}
        />
        <StudyCircleHost viewer={viewer} />
      </div>
    );
  }

  if (guest.status === "closed" && guest.session) {
    return (
      <div className="flex flex-col gap-5">
        <ClosedSummary
          session={guest.session}
          students={guest.roster}
          ledger={[]}
          root={guest.ledgerRoot || "genesis"}
          now={now}
          onReset={guest.leave}
          resetLabel="Join another session"
        />
        <StudyCircleHost viewer={viewer} />
      </div>
    );
  }

  if (guest.status === "connecting") {
    return (
      <div className="flex flex-col gap-5">
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <RefreshCw className="size-5 animate-spin" />
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">
                Connecting to {formatRoomCode(room)}…
              </h2>
              <p className="mt-1 text-[12.5px] text-ink-soft">
                Retrying the peer link automatically. Keep the host&apos;s page
                open. If the public peer link stays blocked, try two tabs in
                this browser.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={join}>
              <RefreshCw className="size-4" /> Try again
            </Button>
            <Button variant="ghost" onClick={guest.leave}>
              Cancel
            </Button>
          </div>
        </Card>
        <StudyCircleHost viewer={viewer} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <ScanLine className="size-4 text-accent" />
              Join a live session
            </h2>
            <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
              Enter the room code to join. The 6-digit check-in code stays the
              same for the whole class. Your location and motion are collected
              only when you check in.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="cp-room">Room code</Label>
            <Input
              id="cp-room"
              value={room}
              onChange={(e) => {
                const match = e.target.value.match(/[?&]room=([a-z0-9]+)/i);
                setRoomDraft(formatRoomCode(match ? match[1] : e.target.value));
              }}
              placeholder="ABC-123"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="font-mono tracking-[0.15em]"
            />
          </div>
          <div>
            <Label htmlFor="cp-join-code">
              6-digit check-in code (optional)
            </Label>
            <Input
              id="cp-join-code"
              value={code}
              onChange={(e) => setCodeDraft(formatCheckCode(e.target.value))}
              placeholder="123 456"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="font-mono tracking-[0.2em]"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            onClick={join}
            disabled={normalizeRoomCode(room).length !== 6}
          >
            <Navigation className="size-4" /> Join session
          </Button>
          <p className="text-[11.5px] text-ink-faint">
            The room code connects you. The host&apos;s screen shows the fixed
            6-digit code for check-in.
          </p>
        </div>

        {guest.error ? (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/40 px-3 py-2 text-[12px] text-danger">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
            <p>{guest.error}</p>
          </div>
        ) : null}

        <p className="mt-3 text-[11.5px] leading-relaxed text-ink-faint">
          No lecturer? Host a study circle below to see nearby classmates
          without a class session.
        </p>
      </Card>

      <StudyCircleHost viewer={viewer} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Joined session                                                      */
/* ------------------------------------------------------------------ */

function JoinedSession({
  session,
  guest,
  now,
  geo,
  motion,
  checkCode,
  setCheckCode,
  shareRange,
  setShareRange,
  busy,
  onCheckIn,
}: {
  session: NonNullable<ReturnType<typeof useClassPulseGuest>["session"]>;
  guest: ReturnType<typeof useClassPulseGuest>;
  now: number;
  geo: ReturnType<typeof useGeolocation>;
  motion: ReturnType<typeof useMotionEvidence>;
  checkCode: string;
  setCheckCode: (value: string) => void;
  shareRange: boolean;
  setShareRange: (value: boolean) => void;
  busy: boolean;
  onCheckIn: () => Promise<void>;
}) {
  const windowLeft = Math.max(0, session.checkinClosesAt - now);
  const receipt = guest.result?.receipt ?? guest.me?.receipt;
  const codeReady = normalizeCheckCode(checkCode).length === 6;
  const canCheckIn =
    session.status === "open" &&
    windowLeft > 0 &&
    guest.status === "joined" &&
    codeReady;
  const classmates = guest.roster.filter((s) => s.status !== "left");

  return (
    <>
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-success" />
                </span>
                Live
              </Badge>
              <LinkBadge mode={guest.linkMode} />
            </div>
            <h2 className="mt-2 text-[17px] font-semibold tracking-[-0.01em] text-ink">
              {session.courseCode} · {session.courseTitle}
            </h2>
            <p className="mt-1 text-[12.5px] text-ink-soft">
              Hosted by {session.hostName} · room {formatRoomCode(session.id)}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={guest.leave}>
            <UserX className="size-3.5" /> Leave
          </Button>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <InfoPill
            icon={Clock3}
            label="Check-in window"
            value={
              windowLeft > 0 ? `${fmtWindow(windowLeft)} left` : "Closed"
            }
          />
          <InfoPill
            icon={MapPin}
            label="Geofence"
            value={
              session.requireGeofence
                ? session.fence
                  ? `${session.fence.radiusM} m · required`
                  : "Required"
                : session.fence
                  ? `${session.fence.radiusM} m · optional`
                  : "Not set"
            }
          />
          <InfoPill
            icon={Smartphone}
            label="Motion evidence"
            value={session.requireMotion ? "Required" : "Optional"}
          />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">
                Your check-in
              </h2>
              <p className="mt-1 text-[11.5px] text-ink-faint">
                The host records the verified result on their device.
              </p>
            </div>
            <StudentStatusBadge status={guest.me?.status ?? "joined"} />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{geoBand(guest.me?.geo ?? null)}</Badge>
            {guest.me?.manual ? (
              <Badge variant="accent">manual review</Badge>
            ) : null}
          </div>

          {windowLeft <= 0 ? (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-warn-ink/20 bg-warn-soft/50 px-3 py-2 text-[12px] text-warn-ink">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <p>
                The check-in window is closed. Ask the host to extend it before
                you can check in.
              </p>
            </div>
          ) : null}

          <div className="mt-3">
            <Label htmlFor="cp-check-code">Check-in code</Label>
            <Input
              id="cp-check-code"
              value={checkCode}
              onChange={(e) => setCheckCode(formatCheckCode(e.target.value))}
              placeholder="123 456"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="font-mono tracking-[0.2em]"
            />
            <p className="mt-1 text-[10.5px] text-ink-faint">
              This code stays the same until the class ends.
            </p>
            {guest.me && !guest.me.codeOk ? (
              <p className="mt-1 text-[11px] font-medium text-warn-ink">
                You are in the session. Enter the code from the host screen to
                check in.
              </p>
            ) : null}
            {!codeReady ? (
              <p className="mt-1 text-[10.5px] text-ink-faint">
                Enter the 6-digit code to enable check-in.
              </p>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Badge
              variant={
                normalizeCheckCode(checkCode).length === 6
                  ? "success"
                  : "neutral"
              }
            >
              code
            </Badge>
            <Badge
              variant={
                geo.fix
                  ? "success"
                  : session.requireGeofence
                    ? "warn"
                    : "neutral"
              }
            >
              location
            </Badge>
            <Badge
              variant={
                session.requireMotion
                  ? motion.supported
                    ? "success"
                    : "warn"
                  : "neutral"
              }
            >
              motion
            </Badge>
            {guest.me?.flags.length ? (
              <Badge variant="danger">{guest.me.flags.join(" · ")}</Badge>
            ) : null}
          </div>

          {!session.requireGeofence ? (
            <label className="mt-3 flex items-start gap-2 text-[11.5px] text-ink-soft">
              <input
                type="checkbox"
                checked={shareRange}
                onChange={(e) => setShareRange(e.target.checked)}
                className="mt-0.5 size-4"
                style={{ accentColor: "var(--color-accent)" }}
              />
              <span>
                Share a coarse range with classmates. Exact coordinates are
                never shown.
              </span>
            </label>
          ) : (
            <p className="mt-3 flex items-start gap-1.5 text-[11.5px] text-ink-soft">
              <LocateFixed className="mt-0.5 size-3.5 shrink-0 text-accent" />
              Location is required for this session.{" "}
              {session.fence
                ? `Stay within ${session.fence.radiusM} m of ${session.fence.name}.`
                : "The host has not set a fence yet."}
            </p>
          )}

          {geo.error ? (
            <p className="mt-2 text-[11px] text-danger">{geo.error}</p>
          ) : null}
          {session.requireMotion ? (
            <p className="mt-1 text-[10.5px] text-ink-faint">
              Motion sensor:{" "}
              {motion.permission === "denied"
                ? "denied"
                : motion.supported
                  ? "ready"
                  : "starts when you check in"}
            </p>
          ) : null}

          <Button
            className="mt-3 w-full sm:w-auto"
            onClick={() => void onCheckIn()}
            disabled={!canCheckIn || guest.pending || busy}
          >
            {guest.pending || busy ? (
              <RefreshCw className="size-4 animate-spin" />
            ) : (
              <Navigation className="size-4" />
            )}
            {guest.pending
              ? "Waiting for the host…"
              : busy
                ? "Collecting evidence…"
                : "Check in with evidence"}
          </Button>

          {guest.error ? (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-danger/20 bg-danger-soft/40 px-3 py-2 text-[12px] text-danger">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <p>{guest.error}</p>
            </div>
          ) : null}

          {guest.result ? (
            <div
              className={cn(
                "mt-3 rounded-2xl border px-3 py-2 text-[12.5px]",
                guest.result.ok
                  ? "border-success/25 bg-success-soft/40 text-success"
                  : "border-warn-ink/20 bg-warn-soft/50 text-warn-ink",
              )}
            >
              <p className="flex items-start gap-1.5 font-medium">
                {guest.result.ok ? (
                  <CircleCheck className="mt-0.5 size-3.5 shrink-0" />
                ) : (
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
                )}
                {guest.result.message}
              </p>
            </div>
          ) : null}

          {receipt ? (
            <div className="mt-3 rounded-2xl border border-line bg-sunken/30 p-3">
              <p className="text-[10px] font-medium uppercase tracking-wide text-ink-faint">
                Check-in receipt
              </p>
              <p className="mt-1 font-mono text-[12px] font-semibold text-ink">
                {shortHash(receipt)}
              </p>
              <details className="mt-1">
                <summary className="cursor-pointer text-[10.5px] text-ink-faint">
                  Full hash
                </summary>
                <code className="mt-1 block break-all font-mono text-[10px] text-ink-soft">
                  {receipt}
                </code>
              </details>
              <Button
                size="sm"
                variant="ghost"
                className="mt-1 px-0"
                onClick={() => void copyText(receipt, "Receipt")}
              >
                <Copy className="size-3.5" /> Copy receipt
              </Button>
            </div>
          ) : null}
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">
                Classmates
              </h2>
              <p className="mt-1 text-[11.5px] text-ink-faint">
                Coarse range only · exact coordinates stay private.
              </p>
            </div>
            <Badge variant="outline">{classmates.length} in session</Badge>
          </div>
          {session.shareRoster ? (
            <RosterTable
              students={guest.roster}
              now={now}
              anonymous
              detailed={false}
              selfId={guest.me?.id}
              emptyText="No classmates yet"
              emptyDescription="Students appear here as they join the session."
            />
          ) : (
            <>
              <p className="mt-3 rounded-2xl border border-dashed border-line-strong bg-sunken/30 px-3 py-2 text-[12px] text-ink-faint">
                The host turned off roster sharing. You still appear here, so
                you can confirm your own presence.
              </p>
              {guest.me ? (
                <RosterTable
                  students={[guest.me]}
                  now={now}
                  anonymous
                  detailed={false}
                  selfId={guest.me.id}
                  emptyText="You are in this session"
                  emptyDescription="Your own check-in is always visible."
                />
              ) : null}
            </>
          )}
        </Card>
      </div>
    </>
  );
}
