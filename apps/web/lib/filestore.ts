"use client";

/**
 * Tiny IndexedDB-backed file store for demo uploads.
 * Blobs survive reloads; falls back to an in-memory map if IDB is unavailable
 * (e.g. private browsing). Registered files are removed when demo data resets.
 */

const DB_NAME = "agora-demo-files";
const STORE = "files";
const VERSION = 1;

const memoryFallback = new Map<string, Blob>();

export interface FileRecord {
  id: string;
  name: string;
  type: string;
  blob: Blob;
  addedAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("blocked"));
  });
}

function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        request.onsuccess = () => resolve(request.result as T);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => db.close();
      }),
  );
}

export async function saveFile(file: FileRecord): Promise<void> {
  memoryFallback.set(file.id, file.blob);
  try {
    await tx<void>("readwrite", (s) => s.put(file));
  } catch {
    // memory only — demo stays functional for this session
  }
}

export async function getFile(id: string): Promise<FileRecord | undefined> {
  try {
    const rec = await tx<FileRecord>("readonly", (s) => s.get(id));
    if (rec) return rec;
  } catch {
    // fall through to memory
  }
  if (memoryFallback.has(id)) {
    // type/name are only used for hints — fine from memory copy
    return { id, name: id, type: "application/pdf", blob: memoryFallback.get(id)!, addedAt: 0 };
  }
  return undefined;
}

export async function deleteFile(id: string): Promise<void> {
  memoryFallback.delete(id);
  try {
    await tx<void>("readwrite", (s) => s.delete(id));
  } catch {
    // ignore
  }
}

export async function clearAllFiles(): Promise<void> {
  memoryFallback.clear();
  try {
    await tx<void>("readwrite", (s) => s.clear());
  } catch {
    // ignore
  }
}

export function fileUrl(rec: FileRecord): string {
  return URL.createObjectURL(rec.blob);
}
