import {
  downloadBlob,
  convertDocument,
  ENGINE_URL,
  engineLabel,
  exportPresentation,
  exportSheetAsOds,
  exportWorkbook,
  fetchEngineHealth,
  htmlFileTo,
  importDocumentToHtml,
  importPresentation,
  importSpreadsheetCsv,
  importWorkbook,
} from "../../lib/engine";
import { ApiRepository, LocalRepository } from "../../lib/repository";
import type { AdapterGateway } from "./adapters";
import type {
  ApiAdapter,
  EngineAdapter,
  RepositoryAdapter,
  StorageAdapter,
} from "./types";

function env(): Record<string, string> {
  return (import.meta as unknown as { env?: Record<string, string> }).env ?? {};
}

/**
 * Default adapters for the standalone browser build. A deployment can register
 * a higher-priority adapter (for example a hosted document repository) without
 * touching any feature module.
 */
export function registerDefaultAdapters(gateway: AdapterGateway) {
  const apiUrl = env().VITE_API_URL ?? "";

  gateway.register<ApiAdapter>({
    id: "fastapi",
    kind: "api",
    priority: 100,
    create: () => ({
      baseUrl: apiUrl,
      mode: apiUrl ? "fastapi" : "local",
    }),
  });

  gateway.register<RepositoryAdapter>({
    id: "local-repository",
    kind: "repository",
    priority: 100,
    create: () => new LocalRepository(),
  });

  if (apiUrl) {
    gateway.register<RepositoryAdapter>({
      id: "api-repository",
      kind: "repository",
      priority: 200,
      create: () =>
        new ApiRepository(apiUrl, () =>
          typeof window === "undefined"
            ? null
            : window.localStorage.getItem("agora-office-token"),
        ),
    });
  }

  gateway.register<EngineAdapter>({
    id: "http-engine",
    kind: "engine",
    priority: 100,
    create: () => ({
      url: ENGINE_URL,
      health: fetchEngineHealth,
      label: engineLabel,
      convert: convertDocument,
      htmlFile: htmlFileTo,
      importDocumentToHtml,
      importWorkbook,
      exportWorkbook,
      importSpreadsheetCsv,
      exportSheetAsOds,
      importPresentation,
      exportPresentation,
      download: downloadBlob,
    }),
  });

  gateway.register<StorageAdapter>({
    id: "browser-storage",
    kind: "storage",
    priority: 100,
    create: () => ({
      get: (key) =>
        typeof window === "undefined" ? null : window.localStorage.getItem(key),
      set: (key, value) => {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(key, value);
        }
      },
      remove: (key) => {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(key);
        }
      },
    }),
  });
}
