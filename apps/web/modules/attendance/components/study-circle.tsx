"use client";

import React from "react";
import {
  CircleAlert,
  LocateFixed,
  MapPin,
  Play,
  Radio,
  Square,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Card } from "@/components/ui/core";
import { ledgerRoot, type GeoFence } from "@/modules/attendance/lib/classpulse-live";
import {
  useClassPulseHost,
  useGeolocation,
  useNow,
} from "@/modules/attendance/lib/use-classpulse";
import type { Person } from "@/lib/types";
import { liveIdentityFor, useLedgerCheck, useOrigin } from "./live-shared";
import {
  ClosedSummary,
  LedgerPanel,
  RosterTable,
  SessionCodeCard,
  SessionStats,
} from "./live-session";

export function StudyCircleHost({ viewer }: { viewer: Person }) {
  const host = useClassPulseHost();
  const geo = useGeolocation();
  const ledgerCheck = useLedgerCheck(host.ledger);
  const now = useNow(1000);
  const origin = useOrigin();

  const [fence, setFence] = React.useState<GeoFence | null>(null);
  const [starting, setStarting] = React.useState(false);

  const setSpot = async () => {
    const fix = await geo.request();
    if (!fix) {
      toast.error("Could not read your location", {
        description: "Allow location access, then try again.",
      });
      return;
    }
    setFence({
      name: "Study spot",
      lat: fix.lat,
      lng: fix.lng,
      radiusM: 80,
    });
    toast.success("Study spot set", {
      description: `80 m radius · GPS ±${fix.accuracyM ?? "?"} m`,
    });
  };

  const start = async () => {
    setStarting(true);
    const ok = await host.start({
      mode: "study",
      courseId: "study",
      courseCode: "STUDY",
      courseTitle: "Nearby classmates",
      host: liveIdentityFor(viewer, "student"),
      fence,
      requireGeofence: false,
      requireMotion: false,
      checkinMinutes: 120,
      shareRoster: true,
    });
    setStarting(false);
    if (!ok) {
      toast.error("Could not start the study circle");
      return;
    }
    toast.success("Study circle live", {
      description:
        "Share the room code and current code with nearby classmates.",
    });
  };

  const end = async () => {
    if (host.status !== "live") return;
    if (!window.confirm("End this study circle?")) return;
    await host.end();
    toast("Study circle ended", {
      description: "The presence log is closed and ready to verify.",
    });
  };

  const reset = () => {
    host.reset();
    ledgerCheck.reset();
  };

  if (host.session) {
    if (host.status === "closed") {
      return (
        <ClosedSummary
          session={host.session}
          students={host.students}
          ledger={host.ledger}
          root={host.ledgerRoot || ledgerRoot(host.ledger)}
          now={now}
          onReset={reset}
          resetLabel="Start another study circle"
          onVerify={() => void ledgerCheck.verify()}
          verifying={ledgerCheck.verifying}
          ledgerOk={ledgerCheck.result}
          showRoster
        />
      );
    }

    const session = host.session;
    return (
      <div className="flex flex-col gap-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">
                  <Radio className="size-3" /> Live
                </Badge>
              </div>
              <h2 className="mt-2 text-[15px] font-semibold text-ink">
                Nearby classmates
              </h2>
              <p className="mt-1 text-[12.5px] text-ink-soft">
                Hosted by {session.hostName} · no lecturer required · coarse
                range only
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={end}
              disabled={host.status !== "live"}
            >
              <Square className="size-3.5" /> End circle
            </Button>
          </div>
          {!session.fence ? (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-warn-ink/20 bg-warn-soft/50 px-3 py-2 text-[12px] text-warn-ink">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <p>
                No study spot was set, so range bands will say &quot;location
                not shared&quot;. Exact coordinates are never shown either way.
              </p>
            </div>
          ) : null}
        </Card>

        <SessionCodeCard
          session={session}
          code={host.code}
          origin={origin}
          linkMode={host.linkMode}
          onRetry={host.reconnect}
        />

        <SessionStats students={host.students} session={session} now={now} />

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <Users className="size-4 text-accent" />
              Who is nearby
            </h2>
            <Badge variant="outline">{host.students.length} joined</Badge>
          </div>
          <RosterTable
            students={host.students}
            now={now}
            showActions
            onVerify={(id) => void host.manualVerify(id, "verified")}
            onFlag={(id) => void host.manualVerify(id, "flagged")}
            emptyText="No classmates yet"
            emptyDescription="Share the room code and current code. Students appear as they join."
          />
        </Card>

        <LedgerPanel
          ledger={host.ledger}
          root={host.ledgerRoot || ledgerRoot(host.ledger)}
          onVerify={() => void ledgerCheck.verify()}
          verifying={ledgerCheck.verifying}
          result={ledgerCheck.result}
        />
      </div>
    );
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <Users className="size-4 text-accent" />
            Host a study circle
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
            Student-only presence for a study group, lab bench, or project
            meeting. Share a room code; classmates join and see a coarse range
            band without a lecturer.
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-sunken/30 p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-accent" />
            <div>
              <p className="text-[12.5px] font-medium text-ink">
                {fence ? "Study spot set" : "No study spot set"}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-faint">
                {fence
                  ? `80 m radius · ${fence.lat.toFixed(5)}, ${fence.lng.toFixed(5)}`
                  : "Capture your location so classmates get a useful coarse range band. Without it, distance is not measured."}
              </p>
              {geo.fix?.accuracyM != null ? (
                <p className="mt-0.5 text-[10.5px] text-ink-faint">
                  GPS accuracy ±{geo.fix.accuracyM} m
                </p>
              ) : null}
            </div>
          </div>
          <Button
            variant="secondary"
            onClick={setSpot}
            disabled={geo.loading}
          >
            <LocateFixed className="size-4" />
            {geo.loading
              ? "Locating…"
              : fence
                ? "Recapture spot"
                : "Use my current location"}
          </Button>
        </div>
        {geo.error ? (
          <p className="mt-2 text-[11.5px] text-danger">{geo.error}</p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={start} disabled={starting} size="lg">
          <Play className="size-4" />
          {starting ? "Starting…" : "Start study circle"}
        </Button>
        <p className="text-[11.5px] text-ink-faint">
          The circle stays live for 120 minutes. Keep this page open.
        </p>
      </div>
    </Card>
  );
}
