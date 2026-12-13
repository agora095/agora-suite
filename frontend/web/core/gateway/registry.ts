import type { FeatureModule, ModuleLabel, NavItem } from "./types";
import type { Persona } from "@/lib/seed";

function enabledModuleIds(): string[] | null {
  const raw = process.env.NEXT_PUBLIC_AGORA_MODULES;
  if (!raw) return null;
  const ids = raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return ids.length ? ids : null;
}

function labelFor(label: ModuleLabel, persona: Persona): string {
  if (typeof label === "string") return label;
  return label[persona] ?? label.default;
}

/**
 * Central module registry. A feature is usable only after it registers here,
 * and every consumer (navigation, route guards, capability checks) reads from
 * the same registry instead of importing feature internals directly.
 */
export class ModuleGateway {
  private modules = new Map<string, FeatureModule>();

  register(...features: FeatureModule[]) {
    // Replacing is intentional: Fast Refresh can re-evaluate a manifest while
    // the gateway singleton survives, and a duplicate id must not break the app.
    for (const feature of features) {
      this.modules.set(feature.id, feature);
    }
    return this;
  }

  get(id: string): FeatureModule | undefined {
    return this.modules.get(id);
  }

  list(): FeatureModule[] {
    return [...this.modules.values()].sort((a, b) => a.id.localeCompare(b.id));
  }

  isEnabled(id: string): boolean {
    const feature = this.modules.get(id);
    if (!feature || feature.status === "planned") return false;

    const allowList = enabledModuleIds();
    if (allowList && !allowList.includes(id)) return false;

    return feature.enabledByDefault !== false;
  }

  navFor(persona: Persona): NavItem[] {
    return this.list()
      .filter((feature) => this.isEnabled(feature.id) && feature.nav)
      .flatMap((feature) => {
        const entries = Array.isArray(feature.nav)
          ? feature.nav
          : feature.nav
            ? [feature.nav]
            : [];
        return entries
          .filter((nav) => nav.personas.includes(persona))
          .map((nav) => ({
            order: nav.order,
            item: {
              href: nav.href,
              label: labelFor(nav.label, persona),
              icon: nav.icon,
              badge: nav.badge,
            } satisfies NavItem,
          }));
      })
      .sort((a, b) => a.order - b.order)
      .map((entry) => entry.item);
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
