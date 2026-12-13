import { lazy } from "react";
import type { EditorComponent } from "../../core/gateway/types";
import { defineModule } from "../define";

/**
 * Sheets module. The formula engine and workbook UI stay inside this feature.
 */
export const sheetsModule = defineModule({
  id: "sheets",
  name: "Spreadsheet",
  description: "Gradebooks, attendance and formulas with CSV/XLSX/ODS support.",
  version: "1.0.0",
  status: "active",
  order: 20,
  fileKind: "sheet",
  createLabel: "New spreadsheet",
  createDescription: "Grades, attendance and formulas.",
  tint: "var(--clay-soft)",
  tone: "var(--clay)",
  provides: ["office.spreadsheets"],
  requires: ["repository", "engine"],
  editor: lazy(() =>
    import("./components/SheetEditor").then((module) => ({
      default: module.SheetEditor as unknown as EditorComponent,
    })),
  ),
});
