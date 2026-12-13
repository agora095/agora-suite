import type { ComponentType } from "react";
import type { Persona } from "@/lib/seed";

/**
 * The gateway is deliberately framework-agnostic. Modules describe what they
 * provide; adapters describe how the app talks to the outside world.
 */

export type AdapterKind =
  | "api"
  | "storage"
  | "ai"
  | "office"
  | "realtime"
  | "files"
  | "auth";

export interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Badge key for unread counts etc. */
  badge?: "notifications";
}

export type ModuleLabel =
  | string
  | ({ default: string } & Partial<Record<Persona, string>>);

export interface ModuleNav {
  href: string;
  label: ModuleLabel;
  icon: ComponentType<{ className?: string }>;
  personas: Persona[];
  /** Lower numbers appear first. */
  order: number;
  badge?: "notifications";
}

export type ModuleStatus = "active" | "beta" | "planned";

export interface FeatureModule {
  id: string;
  name: string;
  description: string;
  version: string;
  status: ModuleStatus;
  /** A module can contribute one or more navigation entries. */
  nav?: ModuleNav | ModuleNav[];
  /** Capabilities other modules can ask the gateway for. */
  provides?: string[];
  /** Adapter kinds this module expects to exist. */
  requires?: AdapterKind[];
  /** Deployments can disable a module without deleting its code. */
  enabledByDefault?: boolean;
}

export interface GatewayAdapter<T = unknown> {
  id: string;
  kind: AdapterKind;
  /** Higher priority wins when several adapters serve the same kind. */
  priority?: number;
  create: () => T;
}

export interface ApiAdapter {
  baseUrl: string;
  mode: "fastapi" | "local";
}

export interface StorageAdapter {
  get: (key: string) => string | null;
  set: (key: string, value: string) => void;
  remove: (key: string) => void;
}

export interface AiAdapter {
  provider: "openrouter" | "offline";
  apiKey?: string;
  model: string;
}

export interface OfficeAdapter {
  embedPath: string;
  engineUrl?: string;
}

export interface RealtimeAdapter {
  transport: "peerjs" | "broadcast";
}

export interface FilesAdapter {
  driver: "indexeddb";
}
