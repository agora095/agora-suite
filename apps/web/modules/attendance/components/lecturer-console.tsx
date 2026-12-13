"use client";

import React from "react";
import {
  CircleAlert,
  Download,
  LocateFixed,
  MapPin,
  Play,
  Square,
  Timer,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { canonicalRegisterId, classRoster } from "@/modules/attendance/lib/attendance";
import { downloadExcel } from "@/lib/excel";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Select,
} from "@/components/ui/core";
import { cn, todayISO } from "@/lib/utils";
import { ledgerRoot, type GeoFence } from "@/modules/attendance/lib/classpulse-live";
import {
  useClassPulseHost,
  useGeolocation,
  useNow,
} from "@/modules/attendance/lib/use-classpulse";
import { fmtWindow, liveIdentityFor, useLedgerCheck, useOrigin } from "./live-shared";
import {
  ClosedSummary,
  LedgerPanel,
  RosterTable,
  SessionCodeCard,
  SessionStats,
} from "./live-session";

export function LecturerConsole() {
  const {
    viewer,
    state,
    course,
    lecturesCoursesOf,
    openAttendance,
    closeAttendance,
    checkAttendanceMany,
  } = useAgora();

  const myCourses = lecturesCoursesOf(viewer.id);
  const [courseId, setCourseId] = React.useState(myCourses[0]?.id ?? "");
  const [venue, setVenue] = React.useState("Lecture hall");
  const [radiusM, setRadiusM] = React.useState(120);
  const [enforceFence, setEnforceFence] = React.useState(true);
  const [requireMotion, setRequireMotion] = React.useState(false);
  const [shareRoster, setShareRoster] = React.useState(true);
  const [checkinMinutes, setCheckinMinutes] = React.useState(10);
  const [fence, setFence] = React.useState<GeoFence | null>(null);
  const [starting, setStarting] = React.useState(false);

  const geo = useGeolocation();
  const host = useClassPulseHost();
  const ledgerCheck = useLedgerCheck(host.ledger);
  const now = useNow(1000);
  const origin = useOrigin();

  const attendanceRef = React.useRef<string | null>(null);
  const syncedRef = React.useRef<Set<string>>(new Set());
  const closeAttendanceRef = React.useRef(closeAttendance);

  React.useEffect(() => {
    closeAttendanceRef.current = closeAttendance;
  }, [closeAttendance]);

  // Verified live check-ins become rows in the local semester register. The
  // batch write means "Verify all" lands as one register update, not one
  // notification per student.
  React.useEffect(() => {
    const id = attendanceRef.current;
    if (!id || host.students.length === 0) return;
    const pending = host.students.filter(
      (student) =>
        student.status === "verified" && !syncedRef.current.has(student.id),
    );
    if (pending.length === 0) return;
    checkAttendanceMany(
      id,
      pending.map((student) => ({
        studentId: canonicalRegisterId(student.id, classRoster()),
        meta: { name: student.name, matric: student.matric },
      })),
    );
    for (const student of pending) syncedRef.current.add(student.id);
  }, [host.students, checkAttendanceMany]);

  // End the register when the live session ends.
  React.useEffect(() => {
    if (host.status !== "closed") return;
    const id = attendanceRef.current;
    if (!id) return;
    closeAttendance(id);
    attendanceRef.current = null;
  }, [host.status, closeAttendance]);

  // Leaving the page ends the local register too. The hook already closes the
  // transport; this keeps the semester register from staying open forever.
  React.useEffect(
    () => () => {
      if (attendanceRef.current) {
        closeAttendanceRef.current(attendanceRef.current);
        attendanceRef.current = null;
      }
    },
    [],
  );

  const activeFence: GeoFence | null = fence
    ? {
        ...fence,
        name: venue.trim() || "Class location",
        radiusM,
      }
    : null;

  const setFenceFromLocation = async () => {
    const fix = await geo.request();
    if (!fix) {
      toast.error("Could not read your location", {
        description: "Allow location access, then try again.",
      });
      return;
    }
    setFence({
      name: venue.trim() || "Class location",
      lat: fix.lat,
      lng: fix.lng,
      radiusM,
    });
    toast.success("Class fence set", {
      description: `${radiusM} m around you · GPS ±${fix.accuracyM ?? "?"} m`,
    });
  };

  const start = async () => {
    if (!courseId) return;
    if (enforceFence && !activeFence) {
      toast.error("Set the class fence first", {
        description:
          "Use your current location, or turn off the fence requirement.",
      });
      return;
    }

    const c = course(courseId);
    const existing = state.attendanceSessions.find(
      (s) => s.courseId === courseId && s.status === "open",
    );
    const attendanceId = existing?.id ?? openAttendance(courseId, todayISO());
    const created = !existing;

    attendanceRef.current = attendanceId;
    syncedRef.current = new Set();
    ledgerCheck.reset();
    setStarting(true);

    const ok = await host.start({
      mode: "class",
      courseId,
      courseCode: c?.code ?? "CLASS",
      courseTitle: c?.title ?? "Live class",
      host: liveIdentityFor(viewer, "lecturer"),
      fence: activeFence,
      requireGeofence: enforceFence,
      requireMotion,
      checkinMinutes,
      shareRoster,
    });

    setStarting(false);
    if (!ok) {
      if (created) closeAttendance(attendanceId);
      attendanceRef.current = null;
      toast.error("Could not start the live session");
      return;
    }
    toast.success("Live class started", {
      description:
        "Share the room code and the current check-in code with your students.",
    });
  };

  const end = async () => {
    if (host.status !== "live") return;
    if (
      !window.confirm(
        "End the live class? Students will no longer be able to check in.",
      )
    ) {
      return;
    }
    await host.end();
    toast("Class ended", {
      description: "The register is finalised and the ledger root is ready.",
    });
  };

  const reset = () => {
    host.reset();
    ledgerCheck.reset();
    attendanceRef.current = null;
    syncedRef.current = new Set();
  };

  const verifyAll = async () => {
    const pending = host.students.filter(
      (student) => student.status !== "left" && student.status !== "verified",
    );
    if (pending.length === 0) return;
    const needsReview = pending.filter(
      (student) => student.status === "flagged",
    ).length;
    const reviewNote =
      needsReview > 0
        ? ` ${needsReview} of them ${needsReview === 1 ? "needs" : "need"} review.`
        : "";
    const ok = window.confirm(
      `Verify all ${pending.length} student${pending.length === 1 ? "" : "s"}?${reviewNote} This marks everyone currently in the session as present and adds them to the attendance register.`,
    );
    if (!ok) return;
    const count = await host.verifyAll();
    if (count > 0) {
      toast.success(`${count} student${count === 1 ? "" : "s"} verified`, {
        description:
          "The verified list was added to the attendance register automatically.",
      });
    }
  };

  const exportSheet = () => {
    const verifiedStudents = host.students.filter(
      (student) => student.status === "verified",
    );
    if (verifiedStudents.length === 0) {
      toast.error("No verified students yet");
      return;
    }
    const code = host.session?.courseCode ?? "Class";
    downloadExcel(
      `${code.replace(/\s+/g, "")}_verified_${new Date().toISOString().slice(0, 10)}`,
      "Verified roster",
      ["Student", "Matric", "Status", "Checked in", "Distance"],
      verifiedStudents.map((student) => [
        student.name,
        student.matric ?? "",
        student.status,
        student.checkinAt
          ? new Date(student.checkinAt).toLocaleString()
          : "Manual",
        student.geo?.distanceM != null ? `${student.geo.distanceM} m` : "",
      ]),
      `${code} — Verified live roster`,
    );
    toast.success("Sheet exported", {
      description: "Open the file in Excel or Google Sheets.",
    });
  };

  if (myCourses.length === 0) {
    return (
      <Card className="p-5">
        <EmptyState
          className="border-0 bg-sunken/40"
          icon={MapPin}
          title="No courses assigned"
          description="Assign yourself a course in Profile to open a live, geofenced class."
        />
      </Card>
    );
  }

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
          resetLabel="Start another class"
          onVerify={() => void ledgerCheck.verify()}
          verifying={ledgerCheck.verifying}
          ledgerOk={ledgerCheck.result}
          showRoster
          showRegisterLink
        />
      );
    }

    const session = host.session;
    const windowLeft = Math.max(0, session.checkinClosesAt - now);
    const verified = host.students.filter(
      (s) => s.status === "verified",
    ).length;
    const flagged = host.students.filter((s) => s.status === "flagged").length;
    const pendingVerify = host.students.filter(
      (s) => s.status !== "left" && s.status !== "verified",
    ).length;

    return (
      <div className="flex flex-col gap-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-success" />
                </span>
                <h2 className="text-[15px] font-semibold text-ink">
                  Live class
                </h2>
                <Badge variant="accent">{session.courseCode}</Badge>
                <Badge variant="outline">
                  <Users className="size-3" />
                  {session.shareRoster ? "Roster shared" : "Roster private"}
                </Badge>
              </div>
              <p className="mt-1 text-[12.5px] text-ink-soft">
                {session.courseTitle} · opened by {session.hostName}
              </p>
              <p className="mt-1 text-[11.5px] text-ink-faint">
                {session.requireGeofence
                  ? `Fence ${session.fence?.radiusM ?? radiusM} m · `
                  : "Fence not enforced · "}
                {session.requireMotion
                  ? "motion required"
                  : "motion optional"}
                {" · "}
                {windowLeft > 0
                  ? `${fmtWindow(windowLeft)} left to check in`
                  : "check-in window closed"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => host.extendCheckin(5)}
              >
                <Timer className="size-3.5" /> +5 min
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => host.extendCheckin(10)}
              >
                <Timer className="size-3.5" /> +10 min
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={end}
                disabled={host.status !== "live"}
              >
                <Square className="size-3.5" /> End class
              </Button>
            </div>
          </div>

          {windowLeft <= 0 ? (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-warn-ink/20 bg-warn-soft/50 px-3 py-2 text-[12px] text-warn-ink">
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
              <p>
                The check-in window is closed. Extend it to accept new
                check-ins, or verify students manually from the roster.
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
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                <Users className="size-4 text-accent" />
                Live roster
              </h2>
              <p className="mt-1 text-[11.5px] text-ink-faint">
                {verified} verified · {flagged} need review ·{" "}
                {host.students.length} joined
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void verifyAll()}
                disabled={pendingVerify === 0}
              >
                <UserCheck className="size-3.5" /> Verify all
                {pendingVerify ? ` (${pendingVerify})` : ""}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={exportSheet}
                disabled={verified === 0}
              >
                <Download className="size-3.5" /> Export sheet
              </Button>
            </div>
          </div>
          <RosterTable
            students={host.students}
            now={now}
            showActions
            onVerify={(id) => void host.manualVerify(id, "verified")}
            onFlag={(id) => void host.manualVerify(id, "flagged")}
            emptyText="Waiting for students to join"
            emptyDescription="Share the room code and the current 6-digit code. Students appear here as they join."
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
          <h2 className="text-[15px] font-semibold text-ink">
            Start a live class
          </h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
            Your device is the session authority. Students join with a room
            code and a fixed 6-digit check-in code; GPS, motion, and device
            evidence are reviewed live before a check-in reaches the register.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="cp-course">Course</Label>
          <Select
            id="cp-course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            {myCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.title}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="cp-window">Check-in window</Label>
          <Select
            id="cp-window"
            value={String(checkinMinutes)}
            onChange={(e) => setCheckinMinutes(Number(e.target.value))}
          >
            <option value="5">5 minutes</option>
            <option value="10">10 minutes</option>
            <option value="15">15 minutes</option>
            <option value="30">30 minutes</option>
            <option value="60">60 minutes</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="cp-venue">Venue name</Label>
          <Input
            id="cp-venue"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Lecture hall, room, or study spot"
          />
        </div>
        <div>
          <Label htmlFor="cp-radius">Fence radius</Label>
          <Select
            id="cp-radius"
            value={String(radiusM)}
            onChange={(e) => setRadiusM(Number(e.target.value))}
          >
            <option value="50">50 m · small room</option>
            <option value="80">80 m · seminar room</option>
            <option value="120">120 m · lecture hall</option>
            <option value="200">200 m · large hall</option>
            <option value="300">300 m · outdoor space</option>
          </Select>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-line bg-sunken/30 p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-accent" />
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-ink">
                {activeFence ? activeFence.name : "No class fence set"}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-ink-faint">
                {activeFence
                  ? `${activeFence.radiusM} m radius · ${activeFence.lat.toFixed(5)}, ${activeFence.lng.toFixed(5)}`
                  : "Capture your location so students can be checked against the room. Without a fence, range is not measured."}
              </p>
              {geo.fix?.accuracyM != null ? (
                <p
                  className={cn(
                    "mt-0.5 text-[10.5px]",
                    geo.fix.accuracyM > 150
                      ? "text-warn-ink"
                      : "text-ink-faint",
                  )}
                >
                  GPS accuracy ±{geo.fix.accuracyM} m
                  {geo.fix.accuracyM > 150
                    ? " · weak fix, students may be flagged"
                    : ""}
                </p>
              ) : null}
            </div>
          </div>
          <Button
            variant="secondary"
            onClick={setFenceFromLocation}
            disabled={geo.loading}
          >
            <LocateFixed className="size-4" />
            {geo.loading
              ? "Locating…"
              : activeFence
                ? "Recapture location"
                : "Use my current location"}
          </Button>
        </div>
        {geo.error ? (
          <p className="mt-2 text-[11.5px] text-danger">{geo.error}</p>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="flex items-start gap-2 rounded-2xl border border-line px-3 py-2 text-[12px] text-ink-soft">
          <input
            type="checkbox"
            checked={enforceFence}
            onChange={(e) => setEnforceFence(e.target.checked)}
            className="mt-0.5 size-4"
            style={{ accentColor: "var(--color-accent)" }}
          />
          <span>
            <strong className="font-medium text-ink">
              Require the class fence
            </strong>
            <br />
            <span className="text-[10.5px] text-ink-faint">
              Outside the radius is flagged, not silently rejected.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 rounded-2xl border border-line px-3 py-2 text-[12px] text-ink-soft">
          <input
            type="checkbox"
            checked={requireMotion}
            onChange={(e) => setRequireMotion(e.target.checked)}
            className="mt-0.5 size-4"
            style={{ accentColor: "var(--color-accent)" }}
          />
          <span>
            <strong className="font-medium text-ink">
              Require motion evidence
            </strong>
            <br />
            <span className="text-[10.5px] text-ink-faint">
              Desktop browsers may not expose motion; review those manually.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-2 rounded-2xl border border-line px-3 py-2 text-[12px] text-ink-soft">
          <input
            type="checkbox"
            checked={shareRoster}
            onChange={(e) => setShareRoster(e.target.checked)}
            className="mt-0.5 size-4"
            style={{ accentColor: "var(--color-accent)" }}
          />
          <span>
            <strong className="font-medium text-ink">
              Let students see classmates
            </strong>
            <br />
            <span className="text-[10.5px] text-ink-faint">
              First name + last initial and a coarse range band only.
            </span>
          </span>
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={start} disabled={starting || !courseId} size="lg">
          <Play className="size-4" />
          {starting ? "Starting…" : "Start live class"}
        </Button>
        <p className="text-[11.5px] text-ink-faint">
          Starting also posts an in-app alert to students in this workspace.
          Share the room code for other devices.
        </p>
      </div>
    </Card>
  );
}
