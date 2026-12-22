"use client";

import React from "react";
import type { DataConnection, Peer as PeerInstance } from "peerjs";
import {
  CODE_DIGITS,
  appendLedger,
  getCurrentFix,
  getDeviceId,
  guestRoster,
  ledgerRoot,
  makeRoomCode,
  makeSessionSecret,
  messageId,
  normalizeCheckCode,
  normalizeRoomCode,
  peerIdForRoom,
  sessionCode,
  shortId,
  verifyCode,
  type GeoEvidence,
  type GeoFence,
  type GeoFix,
  type LedgerEntry,
  type LiveIdentity,
  type LiveMessage,
  type LiveSessionInfo,
  type LiveStudent,
  type LiveStudentStatus,
  type MotionEvidence,
} from "./classpulse-live";
import { StepDetector } from "./classpulse";

export type LinkMode = "connecting" | "live" | "local" | "error";
export type HostStatus = "idle" | "starting" | "live" | "closed";
export type GuestStatus = "idle" | "connecting" | "joined" | "closed" | "error";

export interface HostStartOptions {
  mode: "class" | "study";
  courseId: string;
  courseCode: string;
  courseTitle: string;
  host: LiveIdentity;
  fence: GeoFence | null;
  requireGeofence: boolean;
  requireMotion: boolean;
  checkinMinutes: number;
  shareRoster?: boolean;
  onVerified?: (student: LiveStudent) => void;
  onClose?: (session: LiveSessionInfo, ledger: LedgerEntry[]) => void;
}

export interface GuestResult {
  ok: boolean;
  status: LiveStudentStatus;
  message: string;
  receipt?: string;
}

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

function isLiveMessage(data: unknown): data is LiveMessage {
  return (
    !!data &&
    typeof data === "object" &&
    typeof (data as { type?: unknown }).type === "string"
  );
}

/**
 * ICE servers for the peer link. STUN discovers a public address; TURN relays
 * the connection when both devices sit behind strict NAT or a campus firewall.
 * The PeerJS defaults plus Metered's public relay give the browser two paths.
 */
const PEER_CONFIG = {
  iceServers: [
    {
      urls: [
        "stun:stun.l.google.com:19302",
        "stun:stun1.l.google.com:19302",
        "stun:stun.cloudflare.com:3478",
      ],
    },
    {
      urls: [
        "turn:eu-0.turn.peerjs.com:3478",
        "turn:eu-0.turn.peerjs.com:3478?transport=tcp",
        "turn:us-0.turn.peerjs.com:3478",
        "turn:us-0.turn.peerjs.com:3478?transport=tcp",
      ],
      username: "peerjs",
      credential: "peerjsp",
    },
  ],
} satisfies RTCConfiguration;

class HostTransport {
  private channel: BroadcastChannel | null = null;
  private peer: PeerInstance | null = null;
  private connections = new Set<DataConnection>();
  private closed = false;
  private retryTimer: number | null = null;
  private attempts = 0;

  constructor(
    private room: string,
    private onMessage: (msg: LiveMessage) => void,
    private onMode: (mode: LinkMode) => void,
  ) {
    if (typeof window === "undefined") return;
    try {
      this.channel = new BroadcastChannel(`agora-cp-${normalizeRoomCode(room)}`);
      this.channel.onmessage = (event) => {
        if (isLiveMessage(event.data)) this.onMessage(event.data);
      };
    } catch {
      this.channel = null;
    }
    void this.openPeer();
  }

  private async openPeer() {
    if (this.closed) return;
    try {
      const { default: Peer } = await import("peerjs");
      const peer = new Peer(peerIdForRoom(this.room), {
        debug: 0,
        config: PEER_CONFIG,
      });
      this.peer = peer;
      peer.on("open", () => {
        if (this.closed) return;
        this.attempts = 0;
        this.onMode("live");
      });
      peer.on("connection", (conn) => {
        if (!this.closed) this.attach(conn);
      });
      peer.on("disconnected", () => {
        try {
          if (!peer.destroyed) peer.reconnect();
        } catch {
          /* reconnect is best-effort */
        }
      });
      peer.on("close", () => {
        if (this.closed) return;
        this.onMode("local");
        this.scheduleRetry();
      });
      peer.on("error", () => {
        // The same-browser BroadcastChannel still works when the public
        // signaling service is unavailable. Retry instead of stranding the
        // class on a slow or briefly unavailable signaling server.
        if (!this.closed && !peer.open) {
          this.onMode("local");
          this.scheduleRetry();
        }
      });
    } catch {
      if (this.closed) return;
      this.onMode("local");
      this.scheduleRetry();
    }
  }

  private scheduleRetry() {
    if (this.closed || this.retryTimer || this.attempts >= 12) return;
    this.attempts += 1;
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      if (this.closed) return;
      try {
        this.peer?.destroy();
      } catch {
        /* already destroyed */
      }
      this.peer = null;
      void this.openPeer();
    }, Math.min(6000, 1200 + this.attempts * 700));
  }

  private attach(conn: DataConnection) {
    this.connections.add(conn);
    conn.on("data", (data) => {
      if (isLiveMessage(data)) this.onMessage(data);
    });
    conn.on("close", () => this.connections.delete(conn));
    conn.on("error", () => this.connections.delete(conn));
  }

  send(msg: LiveMessage) {
    try {
      this.channel?.postMessage(msg);
    } catch {
      /* channel unavailable */
    }
    for (const conn of this.connections) {
      if (!conn.open) continue;
      try {
        conn.send(msg);
      } catch {
        /* connection closed between checks */
      }
    }
  }

  close() {
    this.closed = true;
    if (this.retryTimer) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    try {
      this.channel?.close();
    } catch {
      /* already closed */
    }
    this.channel = null;
    for (const conn of this.connections) {
      try {
        conn.close();
      } catch {
        /* already closed */
      }
    }
    this.connections.clear();
    try {
      this.peer?.destroy();
    } catch {
      /* already destroyed */
    }
    this.peer = null;
  }
}

class GuestTransport {
  private channel: BroadcastChannel | null = null;
  private peer: PeerInstance | null = null;
  private conn: DataConnection | null = null;
  private queue: LiveMessage[] = [];
  private closed = false;
  private retryTimer: number | null = null;
  private attempts = 0;

  constructor(
    private room: string,
    private onMessage: (msg: LiveMessage) => void,
    private onMode: (mode: LinkMode) => void,
  ) {
    if (typeof window === "undefined") return;
    try {
      this.channel = new BroadcastChannel(`agora-cp-${normalizeRoomCode(room)}`);
      this.channel.onmessage = (event) => {
        if (isLiveMessage(event.data)) this.onMessage(event.data);
      };
    } catch {
      this.channel = null;
    }
    void this.openPeer();
  }

  private async openPeer() {
    if (this.closed) return;
    try {
      const { default: Peer } = await import("peerjs");
      const peer = new Peer({ debug: 0, config: PEER_CONFIG });
      this.peer = peer;
      peer.on("open", () => {
        if (this.closed) return;
        this.connect(peer);
      });
      peer.on("disconnected", () => {
        try {
          if (!peer.destroyed) peer.reconnect();
        } catch {
          /* reconnect is best-effort */
        }
      });
      peer.on("close", () => {
        if (this.closed) return;
        this.onMode("local");
        this.scheduleRetry();
      });
      peer.on("error", () => {
        if (this.closed || this.conn?.open) return;
        this.onMode("local");
        this.scheduleRetry();
      });
    } catch {
      if (this.closed) return;
      this.onMode("local");
      this.scheduleRetry();
    }
  }

  private connect(peer: PeerInstance) {
    if (this.closed || this.conn?.open) return;
    const conn = peer.connect(peerIdForRoom(this.room), { reliable: true });
    this.conn = conn;
    conn.on("open", () => {
      if (this.closed) return;
      this.attempts = 0;
      this.onMode("live");
      this.flush();
    });
    conn.on("data", (data) => {
      if (isLiveMessage(data)) this.onMessage(data);
    });
    conn.on("close", () => {
      this.conn = null;
      if (this.closed) return;
      this.onMode("local");
      this.scheduleRetry();
    });
    conn.on("error", () => {
      if (this.closed) return;
      this.onMode("local");
      this.scheduleRetry();
    });
  }

  private scheduleRetry() {
    if (this.closed || this.retryTimer || this.attempts >= 12) return;
    this.attempts += 1;
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = null;
      if (this.closed) return;
      try {
        this.peer?.destroy();
      } catch {
        /* already destroyed */
      }
      this.peer = null;
      this.conn = null;
      void this.openPeer();
    }, Math.min(6000, 1200 + this.attempts * 700));
  }

  private flush() {
    if (!this.conn?.open) return;
    const queued = this.queue;
    this.queue = [];
    for (const msg of queued) {
      try {
        this.conn.send(msg);
      } catch {
        this.queue.push(msg);
      }
    }
  }

  send(msg: LiveMessage) {
    try {
      this.channel?.postMessage(msg);
    } catch {
      /* channel unavailable */
    }
    if (this.conn?.open) {
      try {
        this.conn.send(msg);
      } catch {
        this.queue.push(msg);
      }
    } else {
      this.queue.push(msg);
    }
  }

  close() {
    this.closed = true;
    if (this.retryTimer) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    try {
      this.channel?.close();
    } catch {
      /* already closed */
    }
    this.channel = null;
    try {
      this.conn?.close();
    } catch {
      /* already closed */
    }
    this.conn = null;
    try {
      this.peer?.destroy();
    } catch {
      /* already destroyed */
    }
    this.peer = null;
    this.queue = [];
  }
}

/* ------------------------------------------------------------------ */
/* Host hook                                                           */
/* ------------------------------------------------------------------ */

export function useClassPulseHost() {
  const [session, setSession] = React.useState<LiveSessionInfo | null>(null);
  const [students, setStudents] = React.useState<LiveStudent[]>([]);
  const [status, setStatus] = React.useState<HostStatus>("idle");
  const [linkMode, setLinkMode] = React.useState<LinkMode>("connecting");
  const [code, setCode] = React.useState("");
  const [ledger, setLedger] = React.useState<LedgerEntry[]>([]);
  const [ledgerRootState, setLedgerRootState] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const sessionRef = React.useRef<LiveSessionInfo | null>(null);
  const studentsRef = React.useRef<LiveStudent[]>([]);
  const ledgerRef = React.useRef<LedgerEntry[]>([]);
  const secretRef = React.useRef("");
  const transportRef = React.useRef<HostTransport | null>(null);
  const processedRef = React.useRef<Set<string>>(new Set());
  const onVerifiedRef = React.useRef<HostStartOptions["onVerified"]>(undefined);
  const onCloseRef = React.useRef<HostStartOptions["onClose"]>(undefined);
  const timersRef = React.useRef<number[]>([]);

  const clearTimers = React.useCallback(() => {
    for (const t of timersRef.current) window.clearInterval(t);
    timersRef.current = [];
  }, []);

  const append = React.useCallback(
    async (input: Pick<LedgerEntry, "type" | "actorId" | "studentId" | "data">) => {
      const entry = await appendLedger(ledgerRef.current, input);
      setLedger([...ledgerRef.current]);
      return entry;
    },
    [],
  );

  const broadcastRoster = React.useCallback(() => {
    const s = sessionRef.current;
    if (!s) return;
    transportRef.current?.send({
      type: "roster",
      id: messageId(),
      at: Date.now(),
      // When roster sharing is off, guests only get their own record (via
      // the join reply and check-in result), never the rest of the class.
      // When it is on, strip exact coordinates, matric, device ids, flags,
      // and receipts from everyone else before broadcasting.
      roster: s.shareRoster ? guestRoster(studentsRef.current, "") : [],
      session: s,
    });
  }, []);

  const refreshCode = React.useCallback(async () => {
    const s = sessionRef.current;
    const secret = secretRef.current;
    if (!s || !secret) return;
    // The code stays the same for the whole class. A student who reads it at
    // the start can still check in later, and a scanned link never expires.
    setCode(await sessionCode(secret, s.id));
  }, []);

  const commitStudents = React.useCallback((next: LiveStudent[]) => {
    studentsRef.current = next;
    setStudents(next);
  }, []);

  const handleMessage = React.useCallback(
    async (msg: LiveMessage) => {
      const s = sessionRef.current;
      if (!s) return;
      if (processedRef.current.has(msg.id)) return;
      processedRef.current.add(msg.id);
      if (processedRef.current.size > 800) {
        processedRef.current = new Set([...processedRef.current].slice(-400));
      }

      const reply = (message: LiveMessage) => transportRef.current?.send(message);
      const now = Date.now();

      if (msg.type === "join") {
        if (normalizeRoomCode(msg.room) !== s.id) {
          reply({
            type: "error",
            id: messageId(),
            at: now,
            target: msg.deviceId,
            message: "That room code does not match this session.",
            reason: "room",
          });
          return;
        }
        if (s.status !== "open") {
          reply({
            type: "error",
            id: messageId(),
            at: now,
            target: msg.deviceId,
            message: "This class session has ended.",
            reason: "window",
          });
          return;
        }
        // The room code is the session address; the check-in code is verified
        // at check-in. A scanned link must always be able to join, even if the
        // student types the code much later.
        const codeOk =
          msg.code.length === CODE_DIGITS
            ? await verifyCode(secretRef.current, s.id, msg.code)
            : false;

        const existing = studentsRef.current.find((st) => st.id === msg.identity.id);
        const deviceReused = studentsRef.current.find(
          (st) => st.id !== msg.identity.id && st.deviceId === msg.deviceId,
        );
        const matricReused =
          msg.identity.matric &&
          studentsRef.current.find(
            (st) =>
              st.id !== msg.identity.id &&
              st.matric &&
              st.matric.trim().toLowerCase() ===
                msg.identity.matric?.trim().toLowerCase(),
          );
        const flags = existing ? [...existing.flags] : [];
        if (existing && existing.deviceId !== msg.deviceId) {
          flags.push("device changed");
        }
        if (deviceReused) {
          flags.push(`device also used by ${deviceReused.name}`);
        }
        if (matricReused) {
          flags.push(`same matric on another device (${matricReused.name})`);
        }

        const student: LiveStudent = existing
          ? {
              ...existing,
              name: msg.identity.name,
              matric: msg.identity.matric,
              deviceId: msg.deviceId,
              lastSeenAt: now,
              codeOk: codeOk || Boolean(existing.codeOk),
              flags,
            }
          : {
              id: msg.identity.id,
              name: msg.identity.name,
              matric: msg.identity.matric,
              deviceId: msg.deviceId,
              joinedAt: now,
              lastSeenAt: now,
              status: "joined",
              codeOk,
              geo: null,
              motion: null,
              flags,
            };

        const next = existing
          ? studentsRef.current.map((st) => (st.id === student.id ? student : st))
          : [...studentsRef.current, student];
        commitStudents(next);

        if (!existing || flags.length > (existing.flags.length ?? 0)) {
          await append({
            type: "student.join",
            actorId: s.hostId,
            studentId: student.id,
            data: {
              name: student.name,
              device: shortId(student.deviceId),
              flags,
              codeOk,
            },
          });
        }

        reply({
          type: "joined",
          id: messageId(),
          at: now,
          target: msg.deviceId,
          session: s,
          roster: s.shareRoster
            ? guestRoster(next, student.id)
            : next.filter((st) => st.id === student.id),
          you: student.id,
        });
        broadcastRoster();
        return;
      }

      if (msg.type === "checkin") {
        const student = studentsRef.current.find((st) => st.id === msg.studentId);
        if (!student) {
          reply({
            type: "error",
            id: messageId(),
            at: now,
            target: msg.deviceId,
            message: "Join the session before checking in.",
            reason: "roster",
          });
          return;
        }
        if (s.status !== "open" || now > s.checkinClosesAt) {
          reply({
            type: "error",
            id: messageId(),
            at: now,
            target: msg.deviceId,
            message: "The check-in window has closed.",
            reason: "window",
          });
          return;
        }
        const codeOk = await verifyCode(secretRef.current, s.id, msg.code);
        if (!codeOk) {
          reply({
            type: "error",
            id: messageId(),
            at: now,
            target: msg.deviceId,
            message: "That check-in code is not correct. Use the code on the host screen.",
            reason: "code",
          });
          return;
        }

        const flags: string[] = [];
        let geoOk: boolean | null = null;
        if (s.requireGeofence) {
          if (!msg.geo || msg.geo.distanceM == null) {
            flags.push("location unavailable");
            geoOk = null;
          } else {
            geoOk = Boolean(
              s.fence &&
                msg.geo.ok === true &&
                msg.geo.distanceM <= s.fence.radiusM,
            );
            if (!geoOk) flags.push(`outside geofence (${msg.geo.distanceM} m)`);
            if (msg.geo.accuracyM != null && msg.geo.accuracyM > 150) {
              flags.push(`low GPS accuracy (±${msg.geo.accuracyM} m)`);
            }
          }
        } else {
          geoOk = msg.geo?.ok ?? null;
        }

        let motionOk = true;
        if (s.requireMotion) {
          motionOk = Boolean(msg.motion?.supported && msg.motion.steps >= 2);
          if (!msg.motion?.supported) flags.push("motion unavailable");
          else if (msg.motion.steps < 2) flags.push("no motion detected");
        }

        const blocked =
          (s.requireGeofence && geoOk !== true) ||
          (s.requireMotion && !motionOk);
        const nextStatus: LiveStudentStatus = blocked ? "flagged" : "verified";

        const entry = await append({
          type: "student.checkin",
          actorId: s.hostId,
          studentId: student.id,
          data: {
            name: student.name,
            status: nextStatus,
            geoDistanceM: msg.geo?.distanceM ?? null,
            accuracyM: msg.geo?.accuracyM ?? null,
            geoOk,
            motionSteps: msg.motion?.steps ?? 0,
            motionSupported: msg.motion?.supported ?? false,
            flags,
          },
        });

        const updated: LiveStudent = {
          ...student,
          status: nextStatus,
          codeOk: true,
          geo: msg.geo,
          motion: msg.motion,
          flags,
          checkinAt: now,
          lastSeenAt: now,
          manual: false,
          // Full hash, so the student can compare it with the host's ledger.
          receipt: entry.hash,
        };
        commitStudents(
          studentsRef.current.map((st) => (st.id === student.id ? updated : st)),
        );
        if (nextStatus === "verified") onVerifiedRef.current?.(updated);

        reply({
          type: "checkin-result",
          id: messageId(),
          at: now,
          target: msg.deviceId,
          ok: nextStatus === "verified",
          status: nextStatus,
          message:
            nextStatus === "verified"
              ? "Verified — you're marked in class."
              : `Needs review: ${flags.join(", ") || "lecturer confirmation"}.`,
          student: updated,
          receipt: updated.receipt,
        });
        broadcastRoster();
        return;
      }

      if (msg.type === "ping") {
        const next = studentsRef.current.map((st) =>
          st.id === msg.studentId ? { ...st, lastSeenAt: now } : st,
        );
        commitStudents(next);
        return;
      }

      if (msg.type === "leave") {
        const student = studentsRef.current.find((st) => st.id === msg.studentId);
        if (!student || student.status === "left") return;
        const updated: LiveStudent = { ...student, status: "left" };
        commitStudents(
          studentsRef.current.map((st) => (st.id === student.id ? updated : st)),
        );
        await append({
          type: "student.leave",
          actorId: s.hostId,
          studentId: student.id,
          data: { name: student.name },
        });
        broadcastRoster();
      }
    },
    [append, broadcastRoster, commitStudents],
  );

  const start = React.useCallback(
    async (options: HostStartOptions) => {
      if (sessionRef.current?.status === "open") return false;
      const room = makeRoomCode();
      const secret = makeSessionSecret();
      const now = Date.now();
      const nextSession: LiveSessionInfo = {
        id: room,
        mode: options.mode,
        courseId: options.courseId,
        courseCode: options.courseCode,
        courseTitle: options.courseTitle,
        hostId: options.host.id,
        hostName: options.host.name,
        openedAt: now,
        checkinClosesAt: now + options.checkinMinutes * 60_000,
        status: "open",
        fence: options.fence,
        requireGeofence: options.requireGeofence,
        requireMotion: options.requireMotion,
        shareRoster: options.shareRoster ?? true,
      };

      secretRef.current = secret;
      sessionRef.current = nextSession;
      studentsRef.current = [];
      ledgerRef.current = [];
      processedRef.current = new Set();
      onVerifiedRef.current = options.onVerified;
      onCloseRef.current = options.onClose;

      setSession(nextSession);
      setStudents([]);
      setLedger([]);
      setLedgerRootState("");
      setError(null);
      setLinkMode("connecting");
      setStatus("starting");

      await append({
        type: "session.open",
        actorId: options.host.id,
        data: {
          room,
          mode: options.mode,
          courseId: options.courseId,
          courseCode: options.courseCode,
          fence: options.fence,
          requireGeofence: options.requireGeofence,
          requireMotion: options.requireMotion,
          checkinMinutes: options.checkinMinutes,
        },
      });
      await refreshCode();

      transportRef.current = new HostTransport(
        room,
        (msg) => {
          void handleMessage(msg);
        },
        setLinkMode,
      );
      setStatus("live");

      clearTimers();
      return true;
    },
    [append, clearTimers, handleMessage, refreshCode],
  );

  const end = React.useCallback(async () => {
    const s = sessionRef.current;
    if (!s || s.status === "closed") return;
    const closed: LiveSessionInfo = { ...s, status: "closed" };
    sessionRef.current = closed;
    setSession(closed);

    const present = studentsRef.current.filter((st) => st.status === "verified").length;
    const flagged = studentsRef.current.filter((st) => st.status === "flagged").length;
    await append({
      type: "session.close",
      actorId: s.hostId,
      data: {
        present,
        flagged,
        total: studentsRef.current.length,
      },
    });
    const root = ledgerRoot(ledgerRef.current);
    setLedgerRootState(root);
    transportRef.current?.send({
      type: "closed",
      id: messageId(),
      at: Date.now(),
      session: closed,
      roster: closed.shareRoster ? guestRoster(studentsRef.current, "") : [],
      ledgerRoot: root,
    });
    const transport = transportRef.current;
    transportRef.current = null;
    window.setTimeout(() => transport?.close(), 400);
    clearTimers();
    setStatus("closed");
    onCloseRef.current?.(closed, [...ledgerRef.current]);
  }, [append, clearTimers]);

  const extendCheckin = React.useCallback(
    (minutes: number) => {
      const s = sessionRef.current;
      if (!s || s.status !== "open") return;
      const next: LiveSessionInfo = {
        ...s,
        checkinClosesAt:
          Math.max(Date.now(), s.checkinClosesAt) + minutes * 60_000,
      };
      sessionRef.current = next;
      setSession(next);
      broadcastRoster();
    },
    [broadcastRoster],
  );

  const manualVerify = React.useCallback(
    async (studentId: string, nextStatus: "verified" | "flagged") => {
      const s = sessionRef.current;
      if (!s || s.status === "closed") return;
      const student = studentsRef.current.find((st) => st.id === studentId);
      if (!student) return;
      const updated: LiveStudent = {
        ...student,
        status: nextStatus,
        manual: true,
        lastSeenAt: Date.now(),
      };
      commitStudents(
        studentsRef.current.map((st) => (st.id === studentId ? updated : st)),
      );
      await append({
        type: "student.manual",
        actorId: s.hostId,
        studentId,
        data: { name: student.name, status: nextStatus, previous: student.status },
      });
      if (nextStatus === "verified") onVerifiedRef.current?.(updated);
      broadcastRoster();
    },
    [append, broadcastRoster, commitStudents],
  );

  /**
   * Verify every student still in the session in one action. Each student gets
   * their own ledger entry, so the hash chain and per-student receipts stay
   * intact. The host's register sync effect then writes the whole batch.
   */
  const verifyAll = React.useCallback(async () => {
    const s = sessionRef.current;
    if (!s || s.status === "closed") return 0;
    const now = Date.now();
    const targets = studentsRef.current.filter(
      (st) => st.status !== "left" && st.status !== "verified",
    );
    if (targets.length === 0) return 0;

    const targetIds = new Set(targets.map((st) => st.id));
    const updated = studentsRef.current.map((st) =>
      targetIds.has(st.id)
        ? {
            ...st,
            status: "verified" as const,
            manual: true,
            lastSeenAt: now,
          }
        : st,
    );
    commitStudents(updated);

    for (const student of targets) {
      await append({
        type: "student.manual",
        actorId: s.hostId,
        studentId: student.id,
        data: {
          name: student.name,
          status: "verified",
          previous: student.status,
          bulk: true,
        },
      });
    }

    for (const student of updated) {
      if (targetIds.has(student.id)) onVerifiedRef.current?.(student);
    }
    broadcastRoster();
    return targets.length;
  }, [append, broadcastRoster, commitStudents]);

  const reset = React.useCallback(() => {
    transportRef.current?.close();
    transportRef.current = null;
    clearTimers();
    sessionRef.current = null;
    studentsRef.current = [];
    ledgerRef.current = [];
    secretRef.current = "";
    processedRef.current = new Set();
    setSession(null);
    setStudents([]);
    setStatus("idle");
    setLinkMode("connecting");
    setCode("");
    setLedger([]);
    setLedgerRootState("");
    setError(null);
  }, [clearTimers]);

  /** Rebuild the peer link without restarting the class or losing the roster. */
  const reconnect = React.useCallback(() => {
    const s = sessionRef.current;
    if (!s || s.status === "closed") return;
    transportRef.current?.close();
    transportRef.current = null;
    setLinkMode("connecting");
    transportRef.current = new HostTransport(
      s.id,
      (msg) => {
        void handleMessage(msg);
      },
      setLinkMode,
    );
  }, [handleMessage]);

  React.useEffect(() => {
    if (status !== "live") return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [status]);

  React.useEffect(
    () => () => {
      transportRef.current?.close();
      clearTimers();
    },
    [clearTimers],
  );

  return {
    session,
    students,
    status,
    linkMode,
    code,
    ledger,
    ledgerRoot: ledgerRootState,
    error,
    start,
    end,
    extendCheckin,
    manualVerify,
    verifyAll,
    reconnect,
    reset,
    setError,
  };
}

/* ------------------------------------------------------------------ */
/* Guest hook                                                          */
/* ------------------------------------------------------------------ */

export function useClassPulseGuest() {
  const [status, setStatus] = React.useState<GuestStatus>("idle");
  const [linkMode, setLinkMode] = React.useState<LinkMode>("connecting");
  const [session, setSession] = React.useState<LiveSessionInfo | null>(null);
  const [roster, setRoster] = React.useState<LiveStudent[]>([]);
  const [me, setMe] = React.useState<LiveStudent | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<GuestResult | null>(null);
  const [ledgerRootState, setLedgerRootState] = React.useState("");
  const [pending, setPending] = React.useState(false);

  const sessionRef = React.useRef<LiveSessionInfo | null>(null);
  const identityRef = React.useRef<LiveIdentity | null>(null);
  const deviceIdRef = React.useRef("");
  const transportRef = React.useRef<GuestTransport | null>(null);
  const processedRef = React.useRef<Set<string>>(new Set());
  const joinedRef = React.useRef(false);
  const joinTimeoutRef = React.useRef<number | null>(null);
  const pendingTimeoutRef = React.useRef<number | null>(null);
  const aliveRef = React.useRef(false);

  const clearJoinTimeout = React.useCallback(() => {
    if (joinTimeoutRef.current) {
      window.clearTimeout(joinTimeoutRef.current);
      joinTimeoutRef.current = null;
    }
  }, []);

  const clearPendingTimeout = React.useCallback(() => {
    if (pendingTimeoutRef.current) {
      window.clearTimeout(pendingTimeoutRef.current);
      pendingTimeoutRef.current = null;
    }
  }, []);

  const handleMessage = React.useCallback(
    (msg: LiveMessage) => {
      if (processedRef.current.has(msg.id)) return;
      processedRef.current.add(msg.id);
      if (processedRef.current.size > 800) {
        processedRef.current = new Set([...processedRef.current].slice(-400));
      }
      if (
        (msg.type === "joined" ||
          msg.type === "checkin-result" ||
          msg.type === "error") &&
        msg.target &&
        msg.target !== deviceIdRef.current
      ) {
        return;
      }

      if (msg.type === "joined") {
        clearJoinTimeout();
        joinedRef.current = true;
        sessionRef.current = msg.session;
        setSession(msg.session);
        setRoster(msg.roster);
        setMe(msg.roster.find((st) => st.id === msg.you) ?? null);
        setStatus("joined");
        setError(null);
        return;
      }

      if (msg.type === "roster") {
        sessionRef.current = msg.session;
        setSession(msg.session);
        setRoster(msg.roster);
        // The broadcast roster is privacy-filtered. Keep the guest's own full
        // record (receipt, exact geo, flags) from the directed replies.
        setMe((prev) => {
          const incoming =
            msg.roster.find(
              (st) => st.id === (identityRef.current?.id ?? prev?.id),
            ) ?? null;
          if (!incoming) return prev;
          if (!prev) return incoming;
          return {
            ...incoming,
            matric: prev.matric ?? incoming.matric,
            deviceId: prev.deviceId || incoming.deviceId,
            flags: prev.flags.length ? prev.flags : incoming.flags,
            receipt: prev.receipt ?? incoming.receipt,
            geo: prev.geo ?? incoming.geo,
            motion: prev.motion ?? incoming.motion,
          };
        });
        if (msg.session.status === "closed") setStatus("closed");
        return;
      }

      if (msg.type === "checkin-result") {
        clearPendingTimeout();
        setPending(false);
        setResult({
          ok: msg.ok,
          status: msg.status,
          message: msg.message,
          receipt: msg.receipt,
        });
        if (msg.student) setMe(msg.student);
        return;
      }

      if (msg.type === "closed") {
        clearJoinTimeout();
        clearPendingTimeout();
        sessionRef.current = msg.session;
        setSession(msg.session);
        setRoster(msg.roster);
        setLedgerRootState(msg.ledgerRoot);
        setStatus("closed");
        joinedRef.current = false;
        transportRef.current?.close();
        transportRef.current = null;
        return;
      }

      if (msg.type === "error") {
        setError(msg.message);
        if (!joinedRef.current) {
          setStatus("error");
          clearJoinTimeout();
          transportRef.current?.close();
          transportRef.current = null;
        }
      }
    },
    [clearJoinTimeout, clearPendingTimeout],
  );

  const join = React.useCallback(
    (roomRaw: string, codeRaw: string, identity: LiveIdentity) => {
      const room = normalizeRoomCode(roomRaw);
      const code = normalizeCheckCode(codeRaw);
      if (room.length !== 6) {
        setError("Enter the 6-character room code from the lecturer.");
        return false;
      }
      // The room code connects you. The check-in code is optional here and is
      // verified at check-in; the code stays fixed for the whole class.

      transportRef.current?.close();
      transportRef.current = null;
      clearJoinTimeout();
      clearPendingTimeout();
      processedRef.current = new Set();
      joinedRef.current = false;
      deviceIdRef.current = getDeviceId();
      identityRef.current = identity;
      setError(null);
      setResult(null);
      setSession(null);
      setRoster([]);
      setMe(null);
      setPending(false);
      setStatus("connecting");
      setLinkMode("connecting");

      transportRef.current = new GuestTransport(
        room,
        handleMessage,
        setLinkMode,
      );
      transportRef.current.send({
        type: "join",
        id: messageId(),
        at: Date.now(),
        room,
        identity,
        deviceId: deviceIdRef.current,
        code,
      });

      joinTimeoutRef.current = window.setTimeout(() => {
        if (joinedRef.current) return;
        setError(
          "No live session answered. Check the room code and keep the lecturer's page open.",
        );
        setStatus("error");
        transportRef.current?.close();
        transportRef.current = null;
      }, 25_000);
      return true;
    },
    [clearJoinTimeout, clearPendingTimeout, handleMessage],
  );

  const checkIn = React.useCallback(
    (
      codeRaw: string,
      geo: GeoEvidence | null,
      motion: MotionEvidence | null,
    ) => {
      const s = sessionRef.current;
      const identity = identityRef.current;
      if (!s || !identity) return;
      setPending(true);
      setError(null);
      transportRef.current?.send({
        type: "checkin",
        id: messageId(),
        at: Date.now(),
        room: s.id,
        studentId: identity.id,
        deviceId: deviceIdRef.current,
        code: normalizeCheckCode(codeRaw),
        geo,
        motion,
        clientAt: Date.now(),
      });
      clearPendingTimeout();
      pendingTimeoutRef.current = window.setTimeout(() => {
        setPending(false);
        setError("No response from the lecturer. Check your connection and retry.");
      }, 12_000);
    },
    [clearPendingTimeout],
  );

  const leave = React.useCallback(() => {
    const s = sessionRef.current;
    const identity = identityRef.current;
    if (s && identity) {
      transportRef.current?.send({
        type: "leave",
        id: messageId(),
        at: Date.now(),
        room: s.id,
        studentId: identity.id,
        deviceId: deviceIdRef.current,
      });
    }
    transportRef.current?.close();
    transportRef.current = null;
    clearJoinTimeout();
    clearPendingTimeout();
    joinedRef.current = false;
    sessionRef.current = null;
    identityRef.current = null;
    setStatus("idle");
    setLinkMode("connecting");
    setSession(null);
    setRoster([]);
    setMe(null);
    setResult(null);
    setError(null);
    setLedgerRootState("");
    setPending(false);
  }, [clearJoinTimeout, clearPendingTimeout]);

  React.useEffect(() => {
    if (status !== "joined") return;
    const timer = window.setInterval(() => {
      const s = sessionRef.current;
      const identity = identityRef.current;
      if (!s || !identity) return;
      transportRef.current?.send({
        type: "ping",
        id: messageId(),
        at: Date.now(),
        room: s.id,
        studentId: identity.id,
        deviceId: deviceIdRef.current,
      });
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [status]);

  React.useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      // React Strict Mode runs mount -> cleanup -> mount in development. The
      // auto-join effect creates the transport during the first mount, so a
      // synchronous cleanup here would kill it and leave the scanned QR link
      // stuck on "Connecting…". Defer disposal and skip it if we remounted.
      window.setTimeout(() => {
        if (aliveRef.current) return;
        transportRef.current?.close();
        transportRef.current = null;
        clearJoinTimeout();
        clearPendingTimeout();
      }, 0);
    };
  }, [clearJoinTimeout, clearPendingTimeout]);

  return {
    status,
    linkMode,
    session,
    roster,
    me,
    error,
    result,
    ledgerRoot: ledgerRootState,
    pending,
    join,
    checkIn,
    leave,
    setError,
  };
}

/* ------------------------------------------------------------------ */
/* Small browser hooks                                                 */
/* ------------------------------------------------------------------ */

export function useNow(intervalMs = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function useGeolocation() {
  const [fix, setFix] = React.useState<GeoFix | null>(null);
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const request = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const next = await getCurrentFix();
      setFix(next);
      return next;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not get your location.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { fix, error, loading, request, setError };
}

type MotionPermission = "unknown" | "granted" | "denied";

interface MotionEventConstructor {
  requestPermission?: () => Promise<"granted" | "denied">;
}

export function useMotionEvidence() {
  const detectorRef = React.useRef(new StepDetector());
  const listenerRef = React.useRef<((event: DeviceMotionEvent) => void) | null>(
    null,
  );
  const movingRef = React.useRef(false);
  const [steps, setSteps] = React.useState(0);
  const [moving, setMoving] = React.useState(false);
  const [supported, setSupported] = React.useState(false);
  const [permission, setPermission] = React.useState<MotionPermission>("unknown");

  const stop = React.useCallback(() => {
    if (listenerRef.current) {
      window.removeEventListener("devicemotion", listenerRef.current);
      listenerRef.current = null;
    }
  }, []);

  const start = React.useCallback(async () => {
    if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) {
      setPermission("denied");
      return { steps, moving, supported: false };
    }
    const ctor = window.DeviceMotionEvent as typeof DeviceMotionEvent &
      MotionEventConstructor;
    if (typeof ctor.requestPermission === "function") {
      try {
        const answer = await ctor.requestPermission();
        setPermission(answer);
        if (answer !== "granted") {
          return { steps, moving, supported: false };
        }
      } catch {
        setPermission("denied");
        return { steps, moving, supported: false };
      }
    } else {
      setPermission("granted");
    }

    if (!listenerRef.current) {
      const handler = (event: DeviceMotionEvent) => {
        const acc = event.accelerationIncludingGravity ?? event.acceleration;
        if (
          !acc ||
          acc.x == null ||
          acc.y == null ||
          acc.z == null
        ) {
          return;
        }
        const stepped = detectorRef.current.onSample(
          acc.x,
          acc.y,
          acc.z,
          Date.now(),
        );
        if (stepped) setSteps(detectorRef.current.stepCount);
        const isMoving = detectorRef.current.isMoving();
        if (isMoving !== movingRef.current) {
          movingRef.current = isMoving;
          setMoving(isMoving);
        }
      };
      window.addEventListener("devicemotion", handler);
      listenerRef.current = handler;
    }
    setSupported(true);
    return {
      steps: detectorRef.current.stepCount,
      moving: detectorRef.current.isMoving(),
      supported: true,
    };
  }, [moving, steps]);

  React.useEffect(() => stop, [stop]);

  return {
    steps,
    moving,
    supported,
    permission,
    start,
    stop,
    evidence: { steps, moving, supported } satisfies MotionEvidence,
  };
}
