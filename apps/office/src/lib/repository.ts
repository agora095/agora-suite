import type { OfficeFile } from '../types'
import { loadFiles, saveFiles } from './storage'

/**
 * Storage seam for the office workspace.
 *
 * The app talks to this interface, never to localStorage or fetch directly.
 * That is what makes the move from a standalone browser build to the Agora
 * backend a one-line configuration change instead of a rewrite.
 *
 *   local build      -> LocalRepository (localStorage)
 *   Agora deployment -> ApiRepository   (VITE_API_URL + bearer token)
 */
export interface OfficeRepository {
  /** Load every document the current user can see. */
  load(): Promise<OfficeFile[]>
  /** Persist the full workspace (simple full-document write for now). */
  save(files: OfficeFile[]): Promise<void>
}

/** Browser-only repository. Backed by schema-versioned localStorage. */
export class LocalRepository implements OfficeRepository {
  async load(): Promise<OfficeFile[]> {
    return loadFiles()
  }

  async save(files: OfficeFile[]): Promise<void> {
    saveFiles(files)
  }
}

/**
 * Backend repository. Expects the Agora API to expose the office module at
 * `/api/v1/office/files`. Kept intentionally thin: the server contract is the
 * only thing that needs to be implemented when you are ready to sync.
 */
export class ApiRepository implements OfficeRepository {
  constructor(private baseUrl: string, private getToken: () => string | null) {}

  private headers(): HeadersInit {
    const token = this.getToken()
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
  }

  async load(): Promise<OfficeFile[]> {
    const res = await fetch(`${this.baseUrl}/api/v1/office/files`, { headers: this.headers() })
    if (!res.ok) throw new Error(`Office load failed (${res.status})`)
    const body = (await res.json()) as { files?: OfficeFile[] }
    return Array.isArray(body.files) ? body.files : []
  }

  async save(files: OfficeFile[]): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/v1/office/files`, {
      method: 'PUT',
      headers: this.headers(),
      body: JSON.stringify({ files }),
    })
    if (!res.ok) throw new Error(`Office save failed (${res.status})`)
  }
}

/** Where the current auth token lives. Overridden by the Agora shell later. */
let tokenProvider: () => string | null = () => null
export function setTokenProvider(fn: () => string | null): void {
  tokenProvider = fn
}

function resolveRepository(): OfficeRepository {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env ?? {}
  const apiUrl = env.VITE_API_URL
  if (apiUrl) return new ApiRepository(apiUrl, tokenProvider)
  return new LocalRepository()
}

let repository: OfficeRepository = resolveRepository()

/** Swap the repository (used by tests or by the Agora shell on login). */
export function setRepository(next: OfficeRepository): void {
  repository = next
}

export function getRepository(): OfficeRepository {
  return repository
}
