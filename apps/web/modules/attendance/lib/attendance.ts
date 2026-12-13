import * as seed from "@/lib/seed";
import type { AttendanceSession } from "@/lib/types";

/** Default attendance threshold (percent) below which a student is AT RISK. */
export const ATTENDANCE_THRESHOLD = 75;

/** All students in a demo class: the seeded cohort plus the personal personas. */
export function classRoster(): string[] {
  const set = new Set<string>([...seed.cohortRoster, "stu_cr7", "stu_dp58"]);
  return [...set];
}

/**
 * Live check-ins use `profileId_deviceSuffix` so two devices sharing a demo
 * profile do not collapse into one live-roster row. For the semester register,
 * map that back to the canonical profile when the profile is already on the
 * roster; otherwise keep the live id so a remote visitor still gets a row.
 */
export function canonicalRegisterId(liveId: string, roster: string[]): string {
  if (roster.includes(liveId)) return liveId;
  const cut = liveId.lastIndexOf("_");
  if (cut > 0) {
    const base = liveId.slice(0, cut);
    if (roster.includes(base)) return base;
  }
  return liveId;
}

export interface RegisterRow {
  studentId: string;
  classes: number;
  present: number;
  pct: number;
  atRisk: boolean;
}

/**
 * Build a per-student register for a course from its closed attendance sessions.
 * Present = number of closed sessions the student appears in.
 */
export function buildRegister(
  roster: string[],
  sessions: AttendanceSession[],
  courseId: string,
  threshold = ATTENDANCE_THRESHOLD,
): RegisterRow[] {
  const courseSessions = sessions.filter((s) => s.courseId === courseId);
  const closed = courseSessions.filter((s) => s.status !== "open");
  const classes = closed.length;
  // Seed roster first, then any student who checked in from another device.
  const ids = new Set(roster);
  for (const s of courseSessions) {
    for (const id of s.presentIds) ids.add(id);
  }
  return [...ids].map((studentId) => {
    const present = closed.reduce(
      (n, s) => n + (s.presentIds.includes(studentId) ? 1 : 0),
      0,
    );
    const pct = classes ? (present / classes) * 100 : 0;
    return {
      studentId,
      classes,
      present,
      pct,
      atRisk: classes > 0 && pct < threshold,
    };
  });
}

/**
 * Name/matric captured from a live check-in when the student is not in this
 * browser's seed directory. Most recent session wins.
 */
export function liveStudentMeta(
  sessions: AttendanceSession[],
  courseId: string,
  studentId: string,
): { name: string; matric?: string } | undefined {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    if (s.courseId !== courseId) continue;
    const meta = s.presentMeta?.[studentId];
    if (meta) return meta;
  }
  return undefined;
}

export function averageAttendance(rows: RegisterRow[]): number {
  if (rows.length === 0) return 0;
  return rows.reduce((n, r) => n + r.pct, 0) / rows.length;
}

/* ------------------------------------------------------------------ */
/* Geofence + geolocation                                              */
/* ------------------------------------------------------------------ */

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Geofence {
  name: string;
  center: GeoPoint;
  radiusM: number;
}

/**
 * Demo campus geofence for the lecture hall. Replace these coordinates with
 * the real campus/hall centre when deploying. The demo also offers a
 * "simulate inside" toggle so the flow is testable away from campus.
 */
export const DEMO_HALL: Geofence = {
  name: "Engineering Hall B",
  center: { lat: 6.5244, lng: 3.3792 },
  radiusM: 120,
};

/** Great-circle distance in metres between two points (Haversine). */
export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface GeoVerification {
  ok: boolean;
  distance: number;
  fence: Geofence;
  message: string;
}

/** Check whether a position is inside the geofence. */
export function verifyInsideFence(
  pos: GeoPoint,
  fence: Geofence = DEMO_HALL,
): GeoVerification {
  const distance = Math.round(haversineMeters(pos, fence.center));
  const ok = distance <= fence.radiusM;
  return {
    ok,
    distance,
    fence,
    message: ok
      ? `Verified — ${distance} m from ${fence.name} (within ${fence.radiusM} m).`
      : `Outside the geofence — you are ${distance} m from ${fence.name} (limit ${fence.radiusM} m).`,
  };
}

/** Promisified browser geolocation with a timeout. */
export function getCurrentPosition(timeoutMs = 8000): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Geolocation is not available in this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new Error(e.message || "Could not get your location.")),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
    );
  });
}

/** Deterministic "simulated" position just inside the fence (for demos/testing). */
export function simulatedInside(fence: Geofence = DEMO_HALL): GeoPoint {
  // ~15 m north of the centre — comfortably inside the radius.
  return { lat: fence.center.lat + 0.00014, lng: fence.center.lng + 0.0001 };
}
