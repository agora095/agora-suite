import { AdapterGateway } from "./adapters";
import { registerDefaultAdapters } from "./defaults";
import { ModuleGateway } from "./registry";

export * from "./types";
export { AdapterGateway, ModuleGateway };

/**
 * One registry and one adapter gateway for the whole portal. Feature modules
 * import these singletons; the shell never reaches into a feature's internals.
 */
export const moduleGateway = new ModuleGateway();
export const adapterGateway = new AdapterGateway();

registerDefaultAdapters(adapterGateway);
