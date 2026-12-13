/**
 * Tiny client-side Excel writer.
 *
 * Produces an XML Spreadsheet 2003 workbook (.xls) that Excel, LibreOffice
 * and Google Sheets all open natively — no dependency, no server round-trip.
 */

type Cell = string | number;

function esc(v: Cell): string {
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cell(v: Cell): string {
  const isNum = typeof v === "number" && Number.isFinite(v);
  return `<Cell><Data ss:Type="${isNum ? "Number" : "String"}">${esc(v)}</Data></Cell>`;
}

export function buildXmlSpreadsheet(
  sheetName: string,
  headers: string[],
  rows: Cell[][],
  title?: string,
): string {
  const safeSheet = sheetName.replace(/[\[\]:*?/\\]/g, " ").slice(0, 31) || "Sheet1";
  const headerRow = `<Row ss:StyleID="header">${headers.map(cell).join("")}</Row>`;
  const bodyRows = rows.map((r) => `<Row>${r.map(cell).join("")}</Row>`).join("");
  const titleRow = title
    ? `<Row ss:StyleID="title"><Cell ss:MergeAcross="${Math.max(0, headers.length - 1)}"><Data ss:Type="String">${esc(
        title,
      )}</Data></Cell></Row>`
    : "";

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="title"><Font ss:Bold="1" ss:Size="14" ss:Color="#26261F"/></Style>
  <Style ss:ID="header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#26261F" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${esc(safeSheet)}">
  <Table>
   ${titleRow}
   ${headerRow}
   ${bodyRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Cell[][],
  title?: string,
) {
  const xml = buildXmlSpreadsheet(sheetName, headers, rows, title);
  const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
  triggerDownload(blob, filename.endsWith(".xls") ? filename : `${filename}.xls`);
}

export interface AttendanceExportRow {
  date: string;
  matric: string;
  name: string;
  status: string;
  pct: number;
}

/** Download the semester attendance register as an Excel workbook. */
export function downloadAttendanceExcel(
  courseCode: string,
  dateISO: string,
  rows: AttendanceExportRow[],
) {
  const date = new Date(dateISO);
  const dateLabel = Number.isNaN(date.getTime())
    ? dateISO
    : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  const headers = ["Date", "Matric Number", "Student", "Status", "Attendance %"];
  const body = rows.map<Cell[]>((r) => [
    dateLabel,
    r.matric,
    r.name,
    r.status,
    `${r.pct.toFixed(1)}%`,
  ]);
  const stamp = Number.isNaN(date.getTime())
    ? new Date().toISOString().slice(0, 10)
    : date.toISOString().slice(0, 10);
  downloadExcel(
    `${courseCode.replace(/\s+/g, "")}_attendance_${stamp}`,
    "Attendance",
    headers,
    body,
    `${courseCode} — Attendance (${dateLabel})`,
  );
}
