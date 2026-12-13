import type { ComponentType, LazyExoticComponent } from "react";
import type { FileKind } from "../../types";
import type { DashboardProps, EditorComponent, FeatureModule } from "./types";

type EditorModule = LazyExoticComponent<EditorComponent>;
type HomeModule = LazyExoticComponent<ComponentType<DashboardProps>>;

function enabledModuleIds(): string[] | null {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env ?? {};
  const raw = env.VITE_OFFICE_MODULES;
  if (!raw) return null;
  const ids = raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return ids.length ? ids : null;
}

/**
 * Central module registry for the Office app. A feature is usable only after it
 * registers here, and the shell (dashboard, editors) reads from the same
 * registry instead of importing feature internals directly.
 */
export class ModuleGateway {
  private modules = new Map<string, FeatureModule>();

  register(...features: FeatureModule[]) {
    // Replacing is intentional: HMR can re-evaluate a manifest while the
    // singleton survives, and a duplicate id must not break the app.
    for (const feature of features) {
      this.modules.set(feature.id, feature);
    }
    return this;
  }

  get(id: string): FeatureModule | undefined {
    return this.modules.get(id);
  }

  list(): FeatureModule[] {
    return [...this.modules.values()].sort((a, b) => {
      const order = (a.order ?? 0) - (b.order ?? 0);
      return order !== 0 ? order : a.name.localeCompare(b.name);
    });
  }

  isEnabled(id: string): boolean {
    const feature = this.modules.get(id);
    if (!feature || feature.status === "planned") return false;

    const allowList = enabledModuleIds();
    if (allowList && !allowList.includes(id)) return false;

    return true;
  }

  forKind(kind: FileKind): FeatureModule | undefined {
    return this.list().find((feature) => feature.fileKind === kind);
  }

  editorFor(kind: FileKind): EditorModule | null {
    const feature = this.forKind(kind);
    return feature && this.isEnabled(feature.id) ? (feature.editor ?? null) : null;
  }

  creators(): FeatureModule[] {
    return this.list().filter(
      (feature) =>
        this.isEnabled(feature.id) &&
        feature.fileKind &&
        feature.createLabel &&
        feature.editor,
    );
  }

  home(): HomeModule | null {
    const feature = this.list().find(
      (candidate) => this.isEnabled(candidate.id) && candidate.home,
    );
    return feature?.home ?? null;
  }

  capabilities(): string[] {
    return this.list()
      .filter((feature) => this.isEnabled(feature.id))
      .flatMap((feature) => feature.provides ?? []);
  }

  hasCapability(capability: string): boolean {
    return this.capabilities().includes(capability);
  }

  requiredAdapters(): { moduleId: string; adapters: string[] }[] {
    return this.list()
      .filter(
        (feature) => this.isEnabled(feature.id) && feature.requires?.length,
      )
      .map((feature) => ({
        moduleId: feature.id,
        adapters: feature.requires ?? [],
      }));
  }
}
