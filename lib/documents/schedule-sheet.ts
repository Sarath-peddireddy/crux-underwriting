// The schedule as an Excel file: merged title, a notes row, and live SUM formulas, like real ones.
import ExcelJS from "exceljs";
import type { CaseFile } from "../cases/types.ts";
import { BROKERS } from "./brokers.ts";
import { updatesText } from "./updates.ts";

const HEADINGS = ["No", "Location", "Address", "Building", "Contents", "Business income", "Total", "Sq ft", "Year built", "Storeys", "Construction", "Sprinklers"];
const WIDTHS = [6, 20, 42, 14, 14, 16, 14, 10, 11, 9, 14, 11];
const MONEY = '"$"#,##0';

export async function makeScheduleSheet(file: CaseFile): Promise<Uint8Array> {
  const book = new ExcelJS.Workbook();
  book.creator = BROKERS[file.broker].name;
  book.created = book.modified = new Date(file.receivedOn);
  const sheet = book.addWorksheet("Schedule of values");
  const hasUpdates = file.updatesShownIn === "schedule" && file.locations.some((l) => updatesText(l) !== "");
  const headings = hasUpdates ? [...HEADINGS, "Building updates"] : HEADINGS;
  headings.forEach((_, i) => (sheet.getColumn(i + 1).width = WIDTHS[i] ?? 48));

  sheet.addRow([`${file.insured.name}: schedule of locations and values`]);
  sheet.mergeCells(1, 1, 1, headings.length);
  sheet.getRow(1).font = { bold: true, size: 14 };
  sheet.addRow([`Prepared by ${BROKERS[file.broker].name}. US dollars, replacement cost. SAMPLE DATA, fictional business.`]);
  sheet.mergeCells(2, 1, 2, headings.length);
  sheet.getRow(2).font = { italic: true, color: { argb: "FF666666" } };
  sheet.addRow([]);
  const header = sheet.addRow(headings);
  header.font = { bold: true };
  header.eachCell((cell) => (cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8E6DF" } }));

  const first = sheet.rowCount + 1;
  const sums = { D: 0, E: 0, F: 0, G: 0 };
  const addValues = (cells: unknown[], building: number, contents: number, income: number, rest: unknown[]) => {
    const row = sheet.rowCount + 1;
    const total = building + contents + income;
    sheet.addRow([...cells, building || null, contents || null, income || null, { formula: `SUM(D${row}:F${row})`, result: total }, ...rest]);
    sums.D += building;
    sums.E += contents;
    sums.F += income;
    sums.G += total;
  };
  file.locations.forEach((l, i) => {
    addValues([i + 1, l.name, l.address], l.buildings, l.contents, l.businessIncome, [
      l.sqft, l.yearBuilt, l.storeys, l.construction, l.sprinklers ? "Yes" : "No", ...(hasUpdates ? [updatesText(l)] : []),
    ]);
    if (l.extraContents) addValues([null, l.extraContents.label, `At location ${i + 1}`], 0, l.extraContents.amount, 0, []);
  });

  const last = sheet.rowCount;
  const totals = (["D", "E", "F", "G"] as const).map((col) => ({ formula: `SUM(${col}${first}:${col}${last})`, result: sums[col] }));
  sheet.addRow([null, "Total", null, ...totals]).font = { bold: true };
  for (const col of ["D", "E", "F", "G"]) sheet.getColumn(col).numFmt = MONEY;
  sheet.getColumn("H").numFmt = "#,##0";

  return new Uint8Array(await book.xlsx.writeBuffer());
}
