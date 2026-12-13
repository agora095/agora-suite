import { lazy } from "react";
import type { EditorComponent } from "../../core/gateway/types";
import { defineModule } from "../define";

/**
 * Slides module. Presentation mode, themes and PPTX import/export are owned
 * here, not by the dashboard shell.
 */
export const slidesModule = defineModule({
  id: "slides",
  name: "Presentation",
  description: "Slide decks, themes, presenter mode and PPTX/PDF export.",
  version: "1.0.0",
  status: "active",
  order: 30,
  fileKind: "slides",
  createLabel: "New presentation",
  createDescription: "Decks and full-screen presenting.",
  tint: "var(--gold-soft)",
  tone: "var(--gold)",
  provides: ["office.presentations"],
  requires: ["repository", "engine"],
  editor: lazy(() =>
    import("./components/SlidesEditor").then((module) => ({
      default: module.SlidesEditor as unknown as EditorComponent,
    })),
  ),
});
