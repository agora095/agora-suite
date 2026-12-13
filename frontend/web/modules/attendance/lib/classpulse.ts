/**
 * ClassPulse geolocator — TypeScript port of the BLE proximity engine.
 *
 * Faithful to https://github.com/emf187/classpulse :
 *   d = 10 ^ ((TxPower - RSSI) / (10 * n)), TxPower = -59 dBm @1 m, n = 2.0
 *   Exponential moving average (α = 0.35 moving, 0.12 still)
 *   Classification: NEAR (≤1 m) / IN_ROOM (≤8 m) / EDGE / OUT_OF_BOUNDS (>15 s unseen)
 *
 * Browsers cannot advertise/scan BLE the way the Android app does, so the UI
 * runs the engine against the repo's "simulate a classroom" feed. The same
 * functions accept real RSSI readings if a native/BLE bridge is added later.
 */

export const TX_POWER = -59;
export const PATH_LOSS_N = 2.0;
export const NEAR_RADIUS_M = 1.0;
export const ROOM_RADIUS_M = 8.0;
export const OUT_TIMEOUT_MS = 15_000;
/** Continuous in-room dwell required before a student counts as present. */
export const REQUIRED_DWELL_MS = 20 * 60 * 1000; // 20 minutes

export type PeerStatus = "NEAR" | "IN_ROOM" | "EDGE" | "OUT_OF_BOUNDS";

/** Raw distance in metres from an RSSI reading (clamped 0.1–20 m). */
export function rawDistance(rssi: number, txPower = TX_POWER, n = PATH_LOSS_N): number {
  const d = Math.pow(10, (txPower - rssi) / (10 * n));
  return Math.min(20, Math.max(0.1, d));
}

/** Classify a distance + staleness into a proximity status. */
export function classify(distanceM: number | null, lastSeenAgoMs: number): PeerStatus {
  if (distanceM == null || lastSeenAgoMs > OUT_TIMEOUT_MS) return "OUT_OF_BOUNDS";
  if (distanceM <= NEAR_RADIUS_M) return "NEAR";
  if (distanceM <= ROOM_RADIUS_M) return "IN_ROOM";
  return "EDGE";
}

/** True when a peer is in-room AND has dwelled long enough to count as present. */
export function presentEligible(status: PeerStatus, dwellMs: number): boolean {
  return (status === "NEAR" || status === "IN_ROOM") && dwellMs >= REQUIRED_DWELL_MS;
}

/** Mirror of DistanceEstimator.kt — EMA-smoothed distance. */
export class DistanceEstimator {
  private smoothed: number | null = null;
  constructor(
    private txPower = TX_POWER,
    private pathLossN = PATH_LOSS_N,
    private alpha = 0.35,
  ) {}

  update(rssi: number, isMoving: boolean): number {
    const raw = rawDistance(rssi, this.txPower, this.pathLossN);
    const a = isMoving ? this.alpha : 0.12;
    this.smoothed = this.smoothed == null ? raw : a * raw + (1 - a) * this.smoothed;
    return this.smoothed;
  }

  currentOrNull(): number | null {
    return this.smoothed;
  }

  reset(): void {
    this.smoothed = null;
  }
}

/** Mirror of StepDetector.kt — accelerometer magnitude peak detector. */
export class StepDetector {
  private gravity = [0, 0, 0];
  private lastStepTimeMs = 0;
  private stepTimes: number[] = [];
  stepCount = 0;

  constructor(
    private peakThreshold = 1.4,
    private minStepIntervalMs = 320,
    private movingWindowMs = 5000,
  ) {}

  onSample(x: number, y: number, z: number, nowMs = Date.now()): boolean {
    const alpha = 0.8;
    this.gravity[0] = alpha * this.gravity[0] + (1 - alpha) * x;
    this.gravity[1] = alpha * this.gravity[1] + (1 - alpha) * y;
    this.gravity[2] = alpha * this.gravity[2] + (1 - alpha) * z;
    const lx = x - this.gravity[0];
    const ly = y - this.gravity[1];
    const lz = z - this.gravity[2];
    const mag = Math.sqrt(lx * lx + ly * ly + lz * lz);

    let stepped = false;
    if (mag > this.peakThreshold && nowMs - this.lastStepTimeMs > this.minStepIntervalMs) {
      this.lastStepTimeMs = nowMs;
      this.stepCount += 1;
      this.stepTimes.push(nowMs);
      stepped = true;
    }
    this.stepTimes = this.stepTimes.filter((t) => nowMs - t <= this.movingWindowMs);
    return stepped;
  }

  isMoving(): boolean {
    return this.stepTimes.length >= 2;
  }
}

export interface Peer {
  id: string;
  name: string;
  self?: boolean;
  rssi: number;
  distanceM: number | null;
  steps: number;
  lastSeenMs: number;
  status: PeerStatus;
}

export const STATUS_META: Record<PeerStatus, { label: string; chip: string; dot: string }> = {
  NEAR: { label: "NEAR", chip: "success", dot: "bg-success" },
  IN_ROOM: { label: "IN ROOM", chip: "accent", dot: "bg-accent" },
  EDGE: { label: "EDGE", chip: "warn", dot: "bg-warn-ink" },
  OUT_OF_BOUNDS: { label: "OUT OF BOUNDS", chip: "danger", dot: "bg-danger" },
};

export function inRoomCount(peers: Peer[]): number {
  return peers.filter((p) => p.status !== "OUT_OF_BOUNDS").length;
}

export function nearCount(peers: Peer[]): number {
  return peers.filter((p) => !p.self && p.status === "NEAR").length;
}

export function outCount(peers: Peer[]): number {
  return peers.filter((p) => p.status === "OUT_OF_BOUNDS").length;
}

/* ------------------------------------------------------------------ */
/* Simulated classroom feed (mirrors web-demo/index.html)              */
/* ------------------------------------------------------------------ */

const SIM_NAMES = ["Ada", "Ben", "Cara", "Dan", "Efe", "Femi", "Grace", "Hauwa"];

export interface SimPeer extends Peer {
  estimator: DistanceEstimator;
  /** seconds after start at which this peer walks out (null = never). */
  walkOutAt: number | null;
}

export function createSimRoster(selfName: string, count = 6): SimPeer[] {
  const peers: SimPeer[] = [
    {
      id: "self",
      name: selfName || "You",
      self: true,
      rssi: -50,
      distanceM: 0,
      steps: 0,
      lastSeenMs: Date.now(),
      status: "NEAR",
      estimator: new DistanceEstimator(),
      walkOutAt: null,
    },
  ];
  for (let i = 0; i < count; i++) {
    peers.push({
      id: `sim_${i}`,
      name: SIM_NAMES[i % SIM_NAMES.length],
      rssi: -55 - i * 4,
      distanceM: null,
      steps: 0,
      lastSeenMs: Date.now(),
      status: "IN_ROOM",
      estimator: new DistanceEstimator(),
      // one peer walks out after ~25 s, as in the repo demo
      walkOutAt: i === Math.min(3, count - 1) ? 25 : null,
    });
  }
  return peers;
}

/** Advance the simulation one tick; returns a new array (immutably updated peers). */
export function tickSimRoster(peers: SimPeer[], elapsedSec: number, now = Date.now()): SimPeer[] {
  return peers.map((p) => {
    if (p.self) {
      return { ...p, distanceM: 0, lastSeenMs: now, status: "NEAR" as PeerStatus };
    }
    const walkedOut = p.walkOutAt != null && elapsedSec > p.walkOutAt;
    if (walkedOut) {
      return { ...p, status: classify(p.distanceM, now - p.lastSeenMs) };
    }
    const rssi = Math.max(-95, Math.min(-45, p.rssi + (Math.random() * 4 - 2)));
    const distanceM = p.estimator.update(rssi, true);
    return {
      ...p,
      rssi,
      distanceM,
      steps: p.steps + (Math.random() > 0.6 ? 1 : 0),
      lastSeenMs: now,
      status: classify(distanceM, 0),
    };
  });
}

/** A short, human-friendly room code like the Android "Create" button. */
export function makeRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}
