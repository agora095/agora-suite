import { lazy } from "react";
import type { EditorComponent } from "../../core/gateway/types";
import { defineModule } from "../define";

/**
 * Documents module. It owns the Writer-style editor and nothing else; the shell
 * loads it only when a document is opened.
 */
export const documentsModule = defineModule({
  id: "documents",
  name: "Document",
  description: "Rich text, tables, images, page setup, import and PDF/DOCX export.",
  version: "1.0.0",
  status: "active",
  order: 10,
  fileKind: "doc",
  createLabel: "New document",
  createDescription: "Notes, handouts and reports.",
  tint: "var(--sky-soft)",
  tone: "var(--sky)",
  provides: ["office.documents"],
  requires: ["repository", "engine"],
  editor: lazy(() =>
    import("./components/DocEditor").then((module) => ({
      // Editor props are intentionally narrower per module; the registry
      // normalises them at this single boundary.
      default: module.DocEditor as unknown as EditorComponent,
    })),
  ),
});
