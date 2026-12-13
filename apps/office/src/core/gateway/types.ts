import type { ComponentType, LazyExoticComponent } from "react";
import type { EngineHealth } from "../../lib/engine";
import type {
  DocData,
  FileKind,
  OfficeFile,
  SaveState,
  SheetData,
  SheetTab,
  Slide,
  SlidesData,
  Theme,
} from "../../types";

/**
 * The Office shell is deliberately framework-agnostic at this boundary. Modules
 * describe what they contribute; adapters describe how the app talks to the
 * outside world.
 */

export type AdapterKind = "repository" | "engine" | "api" | "storage";

export interface GatewayAdapter<T> {
  id: string;
  kind: AdapterKind;
  /** Higher priority wins when several adapters serve the same kind. */
  priority?: number;
  create: () => T;
}

export interface RepositoryAdapter {
  load: () => Promise<OfficeFile[]>;
  save: (files: OfficeFile[]) => Promise<void>;
}

export interface EngineAdapter {
  url: string;
  health: (timeoutMs?: number) => Promise<EngineHealth | null>;
  label: (health: EngineHealth | null) => string;
  convert: (file: File, target: string) => Promise<Blob>;
  htmlFile: (html: string, name: string, target: string) => Promise<Blob>;
  importDocumentToHtml: (file: File) => Promise<string>;
  importWorkbook: (file: File) => Promise<{ sheets: SheetTab[]; activeSheet: number }>;
  exportWorkbook: (data: SheetData, name: string) => Promise<Blob>;
  importSpreadsheetCsv: (file: File) => Promise<string>;
  exportSheetAsOds: (csv: string, name: string) => Promise<Blob>;
  importPresentation: (file: File) => Promise<{ slides: Slide[]; theme: Theme; name: string }>;
  exportPresentation: (data: SlidesData, name: string) => Promise<Blob>;
  download: (filename: string, blob: Blob) => void;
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

export interface EditorProps {
  file: OfficeFile;
  saveState: SaveState;
  engine: EngineHealth | null;
  onChange: (data: DocData | SheetData | SlidesData) => void;
  onBack: () => void;
  onRename: (name: string) => void;
  toast: (message: string) => void;
}

export type EditorComponent = ComponentType<EditorProps>;

export interface DashboardProps {
  files: OfficeFile[];
  viewerName: string;
  engine: EngineHealth | null;
  engineChecked: boolean;
  onRefreshEngine: () => Promise<EngineHealth | null>;
  onCreate: (kind: FileKind) => void;
  onCreateAttendance: () => void;
  onOpen: (id: string) => void;
  onStar: (id: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onImportFile: (file: File) => void;
  toast: (message: string) => void;
}

export type ModuleStatus = "active" | "beta" | "planned";

export interface FeatureModule {
  id: string;
  name: string;
  description: string;
  version: string;
  status: ModuleStatus;
  /** Lower numbers appear first. */
  order?: number;
  /** Editors register the file kind they own. */
  fileKind?: FileKind;
  createLabel?: string;
  createDescription?: string;
  /** CSS custom properties used by the dashboard quick cards. */
  tint?: string;
  tone?: string;
  editor?: LazyExoticComponent<EditorComponent>;
  home?: LazyExoticComponent<ComponentType<DashboardProps>>;
  /** Capabilities other modules can ask the gateway for. */
  provides?: string[];
  /** Adapter kinds this module expects to exist. */
  requires?: AdapterKind[];
}
