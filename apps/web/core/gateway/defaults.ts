import type { AdapterGateway } from "./adapters";
import type {
  AiAdapter,
  ApiAdapter,
  FilesAdapter,
  OfficeAdapter,
  RealtimeAdapter,
  StorageAdapter,
} from "./types";

/**
 * Default adapters for the local-first PWA. A hosted deployment can register a
 * higher-priority adapter (for example, a FastAPI API or a hosted AI gateway)
 * without changing any feature module.
 */
export function registerDefaultAdapters(gateway: AdapterGateway) {
  gateway.register<ApiAdapter>({
    id: "fastapi",
    kind: "api",
    priority: 100,
    create: () => {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
      return { baseUrl, mode: baseUrl ? "fastapi" : "local" };
    },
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

  gateway.register<AiAdapter>({
    id: "openrouter",
    kind: "ai",
    priority: 100,
    create: () => ({
      provider: process.env.NEXT_PUBLIC_OPENROUTER_API_KEY
        ? "openrouter"
        : "offline",
      apiKey: process.env.NEXT_PUBLIC_OPENROUTER_API_KEY,
      model:
        process.env.NEXT_PUBLIC_OPENROUTER_MODEL ??
        "deepseek/deepseek-v4.1-flash",
    }),
  });

  gateway.register<OfficeAdapter>({
    id: "embedded-office",
    kind: "office",
    priority: 100,
    create: () => ({
      embedPath: process.env.NEXT_PUBLIC_OFFICE_EMBED_PATH ?? "/office-app/index.html",
      engineUrl: process.env.NEXT_PUBLIC_OFFICE_ENGINE_URL,
    }),
  });

  gateway.register<RealtimeAdapter>({
    id: "peerjs-broadcast",
    kind: "realtime",
    priority: 100,
    create: () => ({
      transport:
        typeof window !== "undefined" && "BroadcastChannel" in window
          ? "broadcast"
          : "peerjs",
    }),
  });

  gateway.register<FilesAdapter>({
    id: "indexeddb",
    kind: "files",
    priority: 100,
    create: () => ({ driver: "indexeddb" }),
  });
}
