// The surprise test: 3 files Crux has never seen, from 3 brokers it has never seen, with new layouts and new words.
// Written and committed with their expected results before the first run. Each is run once, and reported whatever happens.
// Nothing in the app knows these files. The document names are the usual ones, because sorting attachments is not part of this test.
import ExcelJS from "exceljs";
import { rgb, StandardFonts } from "pdf-lib";
import { BROKERS, type BrokerStyle } from "../../lib/documents/brokers.ts";
import type { MadeDocument } from "../../lib/documents/make.ts";
import { PageWriter } from "../../lib/documents/page-writer.ts";

const style = (name: string, look: Partial<BrokerStyle>): BrokerStyle => ({ ...BROKERS.westmere, name, ...look });
const northgate = style("Northgate Specialty Brokers", { font: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold, colour: rgb(0.35, 0.2, 0.5) });
const briar = style("Briar & Stone", { font: StandardFonts.Courier, bold: StandardFonts.CourierBold, colour: rgb(0.5, 0.3, 0.05) });
const meridian = style("Meridian Cover Group", { colour: rgb(0.7, 0.15, 0.15) });

async function page(who: BrokerStyle, title: string, write: (w: PageWriter) => void, landscape = false): Promise<Uint8Array> {
  const w = await PageWriter.start(who, title, "2026-12-29", landscape);
  w.letterhead(title);
  write(w);
  return w.finish();
}

async function sheet(rows: unknown[][], money: string[], format: string): Promise<Uint8Array> {
  const book = new ExcelJS.Workbook();
  book.created = book.modified = new Date("2026-12-29");
  const s = book.addWorksheet("SOV");
  rows.forEach((r) => s.addRow(r));
  for (const column of money) s.getColumn(column).numFmt = format;
  return new Uint8Array(await book.xlsx.writeBuffer());
}

// ---- 1. Clean: a bakery in Tennessee. New headings, columns in another order, money as "$6.45M" ----
async function thornbury(): Promise<MadeDocument[]> {
  return [
    { name: "covering-note.pdf", bytes: await page(northgate, "New business submission", (w) => {
      w.paragraph("Hello,");
      w.paragraph("Thornbury Bakehouse is a wholesale bread and pastry bakery with a main plant in Nashville and a smaller one in Franklin. Everything is oven baked. There is no frying at either site.");
      w.paragraph("They have been with the same carrier for six years without a loss. We would like terms for property and general liability from 1 March 2027.");
      w.paragraph("Regards, Celia Brandt, Northgate Specialty Brokers");
    }) },
    { name: "application-form.pdf", bytes: await page(northgate, "Client data sheet", (w) => w.boxes([
      ["Applicant", "Thornbury Bakehouse LLC"], ["Principal address", "918 Millstone Avenue, Nashville, TN 37203"],
      ["What they do", "Wholesale bakery, oven baked only"], ["Trading since", "04/12/2011"],
      ["Turnover", "$11.2M"], ["Headcount", "64"],
      ["Effective", "03/01/2027"], ["Premises to insure", "2"],
      ["TIV, all premises", "$6.45M"], ["Losses, past five years", "Nil"],
    ])) },
    { name: "schedule-of-values.xlsx", bytes: await sheet([
      ["Statement of values", null, null, "Thornbury Bakehouse LLC"],
      [],
      ["Premises", "Built", "Floor area, sq ft", "Fire protection", "Floors", "Sum insured", "Real property", "Plant, stock and fittings", "Loss of income", "Where"],
      ["Millstone Avenue", 1999, 24000, "Sprinklered throughout", 1, 4_400_000, 3_100_000, 900_000, 400_000, "918 Millstone Avenue, Nashville, TN 37203"],
      ["Cotton Lane", 2008, 10500, "Sprinklered throughout", 1, 2_050_000, 1_400_000, 450_000, 200_000, "27 Cotton Lane, Franklin, TN 37064"],
      ["All premises", null, null, null, null, 6_450_000, 4_500_000, 1_350_000, 600_000],
    ], ["F", "G", "H", "I"], '"$"#,##0') },
    { name: "loss-run.pdf", bytes: await page(style("Calloway Mutual", { colour: rgb(0.2, 0.3, 0.3) }), "Claims experience", (w) => {
      w.lines([["Policyholder", "Thornbury Bakehouse LLC"], ["Experience from", "03/01/2021"], ["Experience to", "12/18/2026"]]);
      w.paragraph("There are no losses on record for this policyholder in the dates above.");
    }) },
  ];
}

// ---- 2. A different value mismatch: the sheet's own total is wrong, and the form repeats it. Only adding the rows shows it ----
async function halverson(): Promise<MadeDocument[]> {
  return [
    { name: "covering-note.pdf", bytes: await page(briar, "Submission note", (w) => {
      w.paragraph("Team, please quote Halverson Tool and Die, a precision machining business with three shops in Wisconsin.");
      w.paragraph("One small equipment loss in the period, now closed. All three shops have sprinklers. Values were reviewed by the owner in November.");
      w.paragraph("Thanks, Ray Stone");
    }) },
    { name: "application-form.pdf", bytes: await page(briar, "Risk summary", (w) => w.lines([
      ["Insured name", "Halverson Tool and Die, Inc."], ["Head office", "1500 Lathe Street, Racine, WI 53403"],
      ["Operations", "Precision machining of metal parts"], ["Established", "09/14/1998"],
      ["Inception", "03/01/2027"], ["Sites", "3, all in WI"],
      ["Total values", "9.8 million"], ["Known claims (5 yrs)", "1"],
    ])) },
    { name: "schedule-of-values.pdf", bytes: await page(briar, "Property values", (w) => {
      w.grid([
        { title: "Shop", width: 112 }, { title: "Sq ft", width: 60, right: true }, { title: "Yr", width: 46, right: true }, { title: "Bldg", width: 90, right: true },
        { title: "M&E / stock", width: 96, right: true }, { title: "BI", width: 80, right: true }, { title: "Sprk", width: 50 }, { title: "Flrs", width: 40 },
      ], [
        ["Lathe Street", "17,000", "1994", "2,600,000", "1,300,000", "500,000", "Y", "1"],
        ["Foundry Road", "15,000", "2001", "2,200,000", "1,000,000", "400,000", "Y", "1"],
        ["Quarry Park", "10,000", "2012", "1,500,000", "600,000", "300,000", "Y", "1"],
      ]);
      w.paragraph("Total, all shops, all columns: 9,800,000");
      w.paragraph("Bldg is buildings. M&E is machinery and equipment. BI is business income. US dollars.", 9);
      w.paragraph("Lathe Street: 1500 Lathe Street, Racine, WI 53403. Foundry Road: 88 Foundry Road, Kenosha, WI 53140. Quarry Park: 6 Quarry Park, Janesville, WI 53545.", 9);
    }, true) },
    { name: "loss-run.pdf", bytes: await page(style("Bellwright Insurance", { colour: rgb(0.2, 0.2, 0.4) }), "Loss history", (w) => {
      w.lines([["Account", "Halverson Tool and Die, Inc."], ["Policy periods", "03/01/2021 to 12/15/2026"]]);
      w.space(8);
      w.grid([{ title: "Loss date", width: 90 }, { title: "Site", width: 120 }, { title: "Cause", width: 250 }, { title: "Paid to date", width: 90, right: true }, { title: "Outstanding", width: 90, right: true }],
        [["06/20/2023", "Lathe Street", "Spindle motor failure on a milling machine", "$18,500", "$0"]]);
    }, true) },
  ];
}

// ---- 3. Something odd: every figure on the sheet is in thousands of dollars. The form is in dollars ----
async function pinehurst(): Promise<MadeDocument[]> {
  return [
    { name: "covering-note.pdf", bytes: await page(meridian, "Cover letter", (w) => {
      w.paragraph("Dear Underwriter,");
      w.paragraph("Our client Pinehurst Cold Chain runs two refrigerated warehouses in Georgia, at Savannah and Macon, storing food for grocers. Both have sprinklers.");
      w.paragraph("There have been no claims in five years. The current policy ends on February 28. The statement of values is their finance team's own sheet.");
      w.paragraph("Yours, Anita Rowe, Meridian Cover Group");
    }) },
    { name: "application-form.pdf", bytes: await page(meridian, "Proposal", (w) => w.table2([
      ["Proposer", "Pinehurst Cold Chain, Inc."], ["Registered office", "40 Reefer Way, Savannah, GA 31408"],
      ["Trade", "Refrigerated warehousing for food"], ["Business commenced", "05/02/2006"],
      ["Start of cover", "03/01/2027"], ["Number of buildings", "2"],
      ["Full insured value", "$8,700,000"], ["Number of claims, 5 years", "0"],
    ])) },
    { name: "schedule-of-values.xlsx", bytes: await sheet([
      ["Pinehurst Cold Chain, Inc. Statement of values. ALL VALUES IN US$ 000"],
      ["Site", "City", "State", "Building", "Equipment and stock", "Business interruption", "Site total", "Area (sq ft)", "Constructed", "Sprinklers", "Storeys"],
      ["Reefer Way", "Savannah", "GA", 4100, 900, 600, 5600, 26000, 2006, "Yes", 1],
      ["Frost Street", "Macon", "GA", 2300, 500, 300, 3100, 15000, 2015, "Yes", 1],
      ["Total", null, null, 6400, 1400, 900, 8700, 41000],
    ], ["D", "E", "F", "G"], "#,##0") },
    { name: "loss-run.pdf", bytes: await page(style("Harrowgate Mutual", { colour: rgb(0.1, 0.35, 0.3) }), "Five year loss record", (w) => {
      w.lines([["Named insured", "Pinehurst Cold Chain, Inc."], ["Record starts", "03/01/2021"], ["Record ends", "12/11/2026"], ["Claims recorded", "0"]]);
    }) },
  ];
}

export const SURPRISES: Record<string, () => Promise<MadeDocument[]>> = { thornbury, halverson, pinehurst };
