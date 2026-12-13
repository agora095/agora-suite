import type { AdapterKind, GatewayAdapter } from "./types";

/**
 * Adapter gateway. Features never talk to a vendor directly; they ask for a
 * kind of adapter and receive the highest-priority implementation registered
 * for it. Swapping browser storage for the Agora API, or the local conversion
 * engine for a hosted one, becomes a registration change rather than a feature
 * rewrite.
 */
export class AdapterGateway {
  private adapters = new Map<string, GatewayAdapter>();

  register<T>(...adapters: GatewayAdapter<T>[]) {
    // Idempotent for the same reason as ModuleGateway.register: HMR must not
    // be able to crash the adapter layer with a duplicate id.
    for (const adapter of adapters) {
      this.adapters.set(adapter.id, adapter);
    }
    return this;
  }

  list(kind?: AdapterKind): GatewayAdapter[] {
    const all = [...this.adapters.values()];
    return (kind ? all.filter((adapter) => adapter.kind === kind) : all).sort(
      (a, b) => (b.priority ?? 0) - (a.priority ?? 0),
    );
  }

  resolve<T>(kind: AdapterKind, id?: string): T | null {
    const candidates = this.list(kind);
    const adapter = id
      ? candidates.find((candidate) => candidate.id === id)
      : candidates[0];
    return adapter ? (adapter.create() as T) : null;
  }

  require<T>(kind: AdapterKind, id?: string): T {
    const adapter = this.resolve<T>(kind, id);
    if (!adapter) {
      throw new Error(
        `No ${kind} adapter is registered${id ? ` with id "${id}"` : ""}`,
      );
    }
    return adapter;
  }
}
