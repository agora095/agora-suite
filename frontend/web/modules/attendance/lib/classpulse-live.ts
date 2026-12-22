/**
 * ClassPulse Live — PWA-safe presence sessions.
 *
 * What works in a browser today:
 *   - a room code and a check-in code fixed for the lifetime of the session
 *   - GPS geofence evidence with accuracy
 *   - device-motion evidence (steps / moving)
 *   - peer-to-peer session sync over WebRTC (PeerJS) + same-browser tabs
 *   - a SHA-256 hash-chained audit log
 *
 * What needs the native app later:
 *   - BLE advertising/scanning and real peer ranging
 *   - background push notifications
 *   - Play Integrity / App Attest device attestation
 */

export const CODE_DIGITS = 6;
export const ROOM_LENGTH = 6;
export const ROOM_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const DEVICE_KEY = "agora-device-id";
export const PEER_PREFIX = "agora-cp-";

export type LiveMode = "class" | "study";
export type LiveStudentStatus = "joined" | "verified" | "flagged" | "left";

export interface GeoFence {
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
}

export interface GeoEvidence {
  lat: number;
  lng: number;
  accuracyM: number | null;
  distanceM: number | null;
  ok: boolean | null;
}

export interface MotionEvidence {
  steps: number;
  moving: boolean;
  supported: boolean;
}

export interface LiveIdentity {
  id: string;
  name: string;
  matric?: string;
  role: "student" | "lecturer";
}

export interface LiveStudent {
  id: string;
  name: string;
  matric?: string;
  deviceId: string;
  joinedAt: number;
  lastSeenAt: number;
  status: LiveStudentStatus;
  codeOk: boolean;
  geo: GeoEvidence | null;
  motion: MotionEvidence | null;
  flags: string[];
  manual?: boolean;
  checkinAt?: number;
  receipt?: string;
}

export interface LiveSessionInfo {
  id: string;
  mode: LiveMode;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  hostId: string;
  hostName: string;
  openedAt: number;
  checkinClosesAt: number;
  status: "open" | "closed";
  fence: GeoFence | null;
  requireGeofence: boolean;
  requireMotion: boolean;
  shareRoster: boolean;
}

export type LiveMessage =
  | {
      type: "join";
      id: string;
      at: number;
      room: string;
      identity: LiveIdentity;
      deviceId: string;
      code: string;
    }
  | {
      type: "joined";
      id: string;
      at: number;
      target?: string;
      session: LiveSessionInfo;
      roster: LiveStudent[];
      you: string;
    }
  | {
      type: "checkin";
      id: string;
      at: number;
      room: string;
      studentId: string;
      deviceId: string;
      code: string;
      geo: GeoEvidence | null;
      motion: MotionEvidence | null;
      clientAt: number;
    }
  | {
      type: "checkin-result";
      id: string;
      at: number;
      target?: string;
      ok: boolean;
      status: LiveStudentStatus;
      message: string;
      student?: LiveStudent;
      receipt?: string;
    }
  | {
      type: "roster";
      id: string;
      at: number;
      roster: LiveStudent[];
      session: LiveSessionInfo;
    }
  | {
      type: "leave";
      id: string;
      at: number;
      room: string;
      studentId: string;
      deviceId: string;
    }
  | {
      type: "ping";
      id: string;
      at: number;
      room: string;
      studentId: string;
      deviceId: string;
    }
  | {
      type: "closed";
      id: string;
      at: number;
      session: LiveSessionInfo;
      roster: LiveStudent[];
      ledgerRoot: string;
    }
  | {
      type: "error";
      id: string;
      at: number;
      target?: string;
      message: string;
      reason?: "room" | "code" | "window" | "roster" | "network";
    };

export interface LedgerEntry {
  seq: number;
  at: number;
  type:
    | "session.open"
    | "student.join"
    | "student.checkin"
    | "student.manual"
    | "student.leave"
    | "session.close";
  actorId: string;
  studentId?: string;
  data: Record<string, unknown>;
  prevHash: string;
  hash: string;
}

/* ------------------------------------------------------------------ */
/* Codes                                                               */
/* ------------------------------------------------------------------ */

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  crypto.getRandomValues(out);
  return out;
}

function base64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function makeRoomCode(): string {
  const bytes = randomBytes(ROOM_LENGTH);
  let out = "";
  for (const b of bytes) out += ROOM_ALPHABET[b % ROOM_ALPHABET.length];
  return out;
}

export function makeSessionSecret(): string {
  return base64Url(randomBytes(24));
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ROOM_LENGTH);
}

export function formatRoomCode(raw: string): string {
  const clean = normalizeRoomCode(raw);
  return clean.length > 3 ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean;
}

export function peerIdForRoom(room: string): string {
  return `${PEER_PREFIX}${normalizeRoomCode(room).toLowerCase()}`;
}

export function normalizeCheckCode(raw: string): string {
  return raw.replace(/[^0-9]/g, "").slice(0, CODE_DIGITS);
}

export function formatCheckCode(raw: string): string {
  const clean = normalizeCheckCode(raw);
  return clean.length > 3 ? `${clean.slice(0, 3)} ${clean.slice(3)}` : clean;
}

async function hmac(secret: string, value: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(value));
  return new Uint8Array(sig);
}

/** Six-digit code derived from the session secret and the room, fixed for the class. */
export async function sessionCode(
  secret: string,
  room: string,
): Promise<string> {
  const bytes = await hmac(secret, `session:${normalizeRoomCode(room)}`);
  const value =
    ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
  return String(value % 1_000_000).padStart(CODE_DIGITS, "0");
}

/**
 * Accept the code printed on the host screen. The code no longer rotates, so
 * a student who reads it at the start of class can still check in later.
 */
export async function verifyCode(
  secret: string,
  room: string,
  code: string,
): Promise<boolean> {
  const clean = normalizeCheckCode(code);
  if (clean.length !== CODE_DIGITS) return false;
  return clean === (await sessionCode(secret, room));
}

/* ------------------------------------------------------------------ */
/* Device identity + display names                                     */
/* ------------------------------------------------------------------ */

export function getDeviceId(): string {
  if (typeof window === "undefined") return "server";
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id =
        typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `dev_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "device-unavailable";
  }
}

export function shortId(id: string): string {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

export function publicName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Student";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

/**
 * Privacy-filtered roster for classmates: keep presence, coarse range, status,
 * and last-seen; drop exact coordinates, matric, device ids, review flags, and
 * receipts. The guest's own row is returned untouched so their check-in panel
 * keeps its evidence and receipt.
 */
export function guestRoster(
  students: LiveStudent[],
  selfId: string,
): LiveStudent[] {
  return students.map((st) => {
    if (st.id === selfId) return st;
    return {
      ...st,
      matric: undefined,
      deviceId: "",
      flags: [],
      receipt: undefined,
      motion: null,
      geo: st.geo ? { ...st.geo, lat: 0, lng: 0 } : null,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Ledger                                                              */
/* ------------------------------------------------------------------ */

const encoder = new TextEncoder();

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function canonicalEntry(e: LedgerEntry): string {
  return JSON.stringify([
    e.seq,
    e.at,
    e.type,
    e.actorId,
    e.studentId ?? "",
    e.data,
  ]);
}

export async function appendLedger(
  ledger: LedgerEntry[],
  input: Pick<LedgerEntry, "type" | "actorId" | "studentId" | "data">,
  now = Date.now(),
): Promise<LedgerEntry> {
  const prev = ledger[ledger.length - 1];
  const entry: LedgerEntry = {
    seq: ledger.length + 1,
    at: now,
    type: input.type,
    actorId: input.actorId,
    studentId: input.studentId,
    data: input.data,
    prevHash: prev?.hash ?? "genesis",
    hash: "",
  };
  entry.hash = await sha256Hex(`${entry.prevHash}:${canonicalEntry(entry)}`);
  ledger.push(entry);
  return entry;
}

export async function verifyLedger(ledger: LedgerEntry[]): Promise<boolean> {
  let prev = "genesis";
  for (let i = 0; i < ledger.length; i++) {
    const e = ledger[i];
    if (e.seq !== i + 1 || e.prevHash !== prev) return false;
    const expected = await sha256Hex(`${e.prevHash}:${canonicalEntry(e)}`);
    if (expected !== e.hash) return false;
    prev = e.hash;
  }
  return true;
}

export function ledgerRoot(ledger: LedgerEntry[]): string {
  return ledger[ledger.length - 1]?.hash ?? "genesis";
}

export function shortHash(hash: string): string {
  if (hash === "genesis") return "GENESIS";
  return hash.slice(0, 8).toUpperCase();
}

/* ------------------------------------------------------------------ */
/* Geo helpers                                                         */
/* ------------------------------------------------------------------ */

export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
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

export interface GeoFix {
  lat: number;
  lng: number;
  accuracyM: number | null;
  at: number;
}

function locationErrorMessage(error: GeolocationPositionError): string {
  if (error.code === 1) {
    return "Location permission was denied. Allow location access for this site in your browser settings and try again.";
  }
  if (error.code === 2) {
    return "Your location is unavailable right now. Turn on location services and try again.";
  }
  if (error.code === 3) {
    return "Location request timed out. Move near a window or try again.";
  }
  return error.message || "Could not get your location.";
}

function readPosition(options: PositionOptions): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracyM: Number.isFinite(p.coords.accuracy)
            ? Math.round(p.coords.accuracy)
            : null,
          at: p.timestamp || Date.now(),
        }),
      (e) => reject(e),
      options,
    );
  });
}

/**
 * Read a GPS fix with a high-accuracy attempt followed by a network/cell
 * fallback. Phones indoors often time out on high accuracy even though a
 * coarse fix is available immediately.
 */
export async function getCurrentFix(timeoutMs = 12_000): Promise<GeoFix> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Geolocation is not available in this browser.");
  }
  if (typeof window !== "undefined" && window.isSecureContext === false) {
    throw new Error(
      "Location needs a secure connection (HTTPS or localhost). Open the app over HTTPS and try again.",
    );
  }
  try {
    return await readPosition({
      enableHighAccuracy: true,
      timeout: timeoutMs,
      maximumAge: 15_000,
    });
  } catch (first) {
    const error = first as GeolocationPositionError;
    // A denied permission cannot be fixed by retrying. Timeouts and
    // unavailable high-accuracy fixes can still succeed with a coarse fix.
    if (error.code === 2 || error.code === 3) {
      try {
        return await readPosition({
          enableHighAccuracy: false,
          timeout: 8_000,
          maximumAge: 60_000,
        });
      } catch (fallback) {
        throw new Error(
          locationErrorMessage(fallback as GeolocationPositionError),
        );
      }
    }
    throw new Error(locationErrorMessage(error));
  }
}

export function makeGeoEvidence(fix: GeoFix, fence: GeoFence | null): GeoEvidence {
  if (!fence) {
    return {
      lat: fix.lat,
      lng: fix.lng,
      accuracyM: fix.accuracyM,
      distanceM: null,
      ok: null,
    };
  }
  const distanceM = Math.round(distanceMeters(fix, fence));
  return {
    lat: fix.lat,
    lng: fix.lng,
    accuracyM: fix.accuracyM,
    distanceM,
    ok: distanceM <= fence.radiusM,
  };
}

/** Coarse, privacy-safe band for the classmate list. */
export function geoBand(geo: GeoEvidence | null): string {
  if (!geo || geo.distanceM == null) return "location not shared";
  if (geo.distanceM <= 30) return "in room";
  if (geo.distanceM <= 120) return "nearby";
  return "edge of range";
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */

export function messageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function makeStudySessionInfo(host: LiveIdentity): LiveSessionInfo {
  return {
    id: makeRoomCode(),
    mode: "study",
    courseId: "study",
    courseCode: "STUDY",
    courseTitle: "Nearby classmates",
    hostId: host.id,
    hostName: host.name,
    openedAt: Date.now(),
    checkinClosesAt: Date.now() + 60 * 60_000,
    status: "open",
    fence: null,
    requireGeofence: false,
    requireMotion: false,
    shareRoster: true,
  };
}
