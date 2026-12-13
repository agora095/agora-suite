import { lazy } from "react";
import { defineModule } from "../define";

/**
 * The dashboard is the Office home module. It owns file browsing and creation;
 * the editors are separate modules discovered through the same registry.
 */
export const dashboardModule = defineModule({
  id: "dashboard",
  name: "Dashboard",
  description: "Recent, starred and all files with create, import and search.",
  version: "1.0.0",
  status: "active",
  order: 0,
  home: lazy(() =>
    import("./components/Dashboard").then((module) => ({
      default: module.Dashboard,
    })),
  ),
});
