// Reads text back out of finished documents, row by row. Plain code, no AI.
import { createHash } from "node:crypto";
import ExcelJS from "exceljs";
import { getDocumentProxy } from "unpdf";

export interface Row {
  place: string; // "page 1" or "row 6"
  cells: string[];
}

export async function readRows(name: string, bytes: Uint8Array): Promise<Row[]> {
  return name.endsWith(".xlsx") ? readSheet(bytes) : readPdf(bytes);
}

/** One short code for a whole set of papers. It changes if any word in any of them changes. */
export function fingerprint(papers: { name: string; sha256: string }[]): string {
  return createHash("sha256").update(papers.map((p) => `${p.name} ${p.sha256}`).sort().join("\n")).digest("hex");
}

async function readPdf(bytes: Uint8Array): Promise<Row[]> {
  const pdf = await getDocumentProxy(new Uint8Array(bytes)); // a copy, because the reader takes over the bytes
  const rows: Row[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    // Text pieces at the same height are one row. Then sort left to right.
    const byHeight = new Map<number, { x: number; text: string }[]>();
    for (const item of content.items) {
      if (!("str" in item) || item.str.trim() === "") continue;
      const height = Math.round(item.transform[5]);
      byHeight.set(height, [...(byHeight.get(height) ?? []), { x: item.transform[4], text: item.str.trim() }]);
    }
    for (const [, items] of [...byHeight].sort((a, b) => b[0] - a[0])) {
      rows.push({ place: `page ${n}`, cells: items.sort((a, b) => a.x - b.x).map((i) => i.text) });
    }
  }
  return rows;
}

async function readSheet(bytes: Uint8Array): Promise<Row[]> {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const rows: Row[] = [];
  for (const sheet of book.worksheets) {
    sheet.eachRow((row, number) => {
      const cells: string[] = [];
      // Blank cells are kept, so a missing year never shifts the columns after it.
      row.eachCell({ includeEmpty: true }, (cell) => {
        if (cell.isMerged && cell.master !== cell) return; // a merged title counts once
        const value = cell.formula ? cell.result : cell.value;
        cells.push(value === null || value === undefined ? "" : asShown(value, cell.numFmt));
      });
      while (cells.at(-1) === "") cells.pop();
      rows.push({ place: `row ${number}`, cells });
    });
  }
  return rows;
}

/** The text a person sees in Excel: $1,100,000, not 1100000. */
function asShown(value: unknown, format: string | undefined): string {
  if (typeof value !== "number" || !format?.includes("#,##0")) return String(value);
  return (format.includes("$") ? "$" : "") + value.toLocaleString("en-US");
}

/** "$9.6m", "9,600,000" and "USD 9.6 million" all become 9600000. null if it is not an amount. */
export function parseMoney(text: string): number | null {
  const match = text.trim().match(/^(?:USD\s*|\$)?([\d,]+(?:\.\d+)?)\s*(m|million)?$/i);
  if (!match) return null;
  const number = Number(match[1].replaceAll(",", ""));
  return Math.round(match[2] ? number * 1_000_000 : number);
}
