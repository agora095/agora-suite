import { moduleGateway } from "../core/gateway";
import { dashboardModule } from "./dashboard/module";
import { documentsModule } from "./documents/module";
import { sheetsModule } from "./sheets/module";
import { slidesModule } from "./slides/module";

/**
 * Registration is the only place the shell knows about Office features. Add a
 * module by creating its folder, exporting a manifest and adding one line
 * here. `VITE_OFFICE_MODULES` can whitelist modules per deployment.
 */
moduleGateway.register(
  dashboardModule,
  documentsModule,
  sheetsModule,
  slidesModule,
);
