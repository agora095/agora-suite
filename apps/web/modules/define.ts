import type { FeatureModule } from "@/core/gateway";

/**
 * Modules use this helper so every manifest is checked against the same
 * contract. Add a module by creating `src/modules/<id>/module.ts`, exporting a
 * manifest, and registering it in `src/modules/index.ts`.
 */
export function defineModule(module: FeatureModule): FeatureModule {
  return module;
}
