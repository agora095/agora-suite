"use client";

/**
 * Demo "accounts" — per-browser, honest local persistence.
 *
 * Agora has no backend; the login page works by saving a full state snapshot
 * under the visitor's access code in localStorage. Signing in restores it.
 * Everything stays on this device and is labelled as demo behavior in the UI.
 */

export interface ProfileMeta {
  code: string;
  name: string;
  matric: string;
  level: string;
  savedAt: string;
}

const REGISTRY_KEY = "agora-profiles";
const SNAPSHOT_PREFIX = "agora-demo-state-code-";

export function generateAccessCode(): string {
  // unambiguous set (no 0/O/1/I) — 6 characters, e.g. "K7M-QF4"
  const set = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let raw = "";
  for (let i = 0; i < 8; i++) raw += set[Math.floor(Math.random() * set.length)];
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export function normalizeCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length < 8) return clean;
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
}

/** Local Storage may be unavailable (private mode); the demo still works in memory. */
function safeLS(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function snapshotKey(code: string): string {
  return `${SNAPSHOT_PREFIX}${normalizeCode(code)}`;
}

export function listProfiles(): ProfileMeta[] {
  const ls = safeLS();
  if (!ls) return [];
  try {
    const raw = ls.getItem(REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ProfileMeta[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function upsertProfile(meta: ProfileMeta): void {
  const ls = safeLS();
  if (!ls) return;
  try {
    const next = [...listProfiles().filter((p) => p.code !== meta.code), meta];
    ls.setItem(REGISTRY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function findProfile(code: string): ProfileMeta | undefined {
  return listProfiles().find((p) => p.code === normalizeCode(code));
}
