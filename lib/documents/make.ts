// Turns one case into the documents a broker would attach.
import type { CaseFile, CaseLocation } from "../cases/types.ts";
import { BROKERS } from "./brokers.ts";
import { PageWriter, type Column } from "./page-writer.ts";
import { makeScheduleSheet } from "./schedule-sheet.ts";
import { updatesText } from "./updates.ts";

export interface MadeDocument {
  name: string;
  bytes: Uint8Array;
}

const full = (n: number) => n.toLocaleString("en-US");
const yesNo = (b: boolean) => (b ? "Yes" : "No");
/** 2027-03-01 becomes 03/01/2027. */
const usDate = (d: string) => `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}`;

export async function makeDocuments(file: CaseFile): Promise<MadeDocument[]> {
  const schedule = BROKERS[file.broker].schedule === "xlsx"
    ? { name: "schedule-of-values.xlsx", bytes: await makeScheduleSheet(file) }
    : { name: "schedule-of-values.pdf", bytes: await makeSchedulePdf(file) };

  const documents = [
    { name: "covering-note.pdf", bytes: await makeNote(file) },
    { name: "application-form.pdf", bytes: await makeForm(file) },
    schedule,
  ];
  if (file.lossRun) documents.push({ name: "loss-run.pdf", bytes: await makeLossRun(file, file.lossRun) });
  return documents;
}

async function makeNote(file: CaseFile): Promise<Uint8Array> {
  const broker = BROKERS[file.broker];
  const w = await PageWriter.start(broker, "Covering note", file.receivedOn);
  w.letterhead("Covering note");
  w.lines([
    ["From", `${broker.contact}, ${broker.email}`],
    ["To", "submissions@tarnfield.example"],
    ["Date", usDate(file.receivedOn)],
    ["Subject", file.subject],
  ]);
  w.space(14);
  w.paragraph("Dear underwriting team,");
  for (const text of file.note) w.paragraph(text);
  w.space(6);
  w.paragraph("Kind regards,");
  w.paragraph(`${broker.contact}, ${broker.name}`);
  return w.finish();
}

/** The broker's answer to our question, as a new document. */
export async function makeReply(file: CaseFile): Promise<MadeDocument> {
  const broker = BROKERS[file.broker];
  const w = await PageWriter.start(broker, "Reply", file.receivedOn);
  w.letterhead("Reply to your question");
  w.lines([
    ["From", `${broker.contact}, ${broker.email}`],
    ["To", "submissions@tarnfield.example"],
    ["Subject", `Re: ${file.subject}`],
  ]);
  w.space(14);
  for (const text of file.sampleReply ?? []) w.paragraph(text);
  w.space(6);
  w.paragraph(`${broker.contact}, ${broker.name}`);
  return { name: "broker-reply.pdf", bytes: await w.finish() };
}

async function makeForm(file: CaseFile): Promise<Uint8Array> {
  const broker = BROKERS[file.broker];
  const { insured } = file;
  const states = [...new Set(file.locations.map((l) => l.state))].join(", ");
  const w = await PageWriter.start(broker, "Application form", file.receivedOn);
  w.letterhead("Commercial insurance application");

  const show = (rows: [string, string][]) => {
    if (broker.form === "table") w.table2(rows);
    else if (broker.form === "lines") w.lines(rows);
    else w.boxes(rows);
  };
  w.heading("The business");
  show([
    ["Named insured", insured.name],
    ["Mailing address", insured.address],
    ["Nature of business", insured.business],
    ["Date business started", usDate(insured.formedOn)],
    ["Annual sales", `$${full(insured.annualSales)}`],
    ["Employees", String(insured.employees)],
  ]);
  w.heading("Cover requested");
  show([
    ["Cover", "Commercial property and general liability"],
    ["Policy start date", usDate(file.policyStart)],
    ["General liability limit", "$1,000,000 each occurrence, $2,000,000 aggregate"],
    ["Number of locations", String(file.locations.length)],
    ["States", states],
    ["Total insured value", broker.formMoney(file.formTotal)],
  ]);
  w.heading("History");
  show([
    ["Claims in the last 5 years", String(file.formClaimCount)],
    ["Loss run attached", file.lossRun ? "Yes" : "To follow"],
  ]);
  w.space(8);
  w.paragraph(`Prepared by ${broker.contact}, ${broker.name}, for the applicant. Signature: on file with broker.`, 9);
  return w.finish();
}

async function makeSchedulePdf(file: CaseFile): Promise<Uint8Array> {
  const w = await PageWriter.start(BROKERS[file.broker], "Schedule of values", file.receivedOn, true);
  w.letterhead(`Schedule of locations and values: ${file.insured.name}`);

  const hasUpdates = file.updatesShownIn === "schedule" && file.locations.some((l) => updatesText(l) !== "");
  const columns: Column[] = [
    { title: "No", width: 24 },
    { title: "Location", width: 106 },
    { title: "Building", width: 72, right: true },
    { title: "Contents", width: 72, right: true },
    { title: "Bus. income", width: 72, right: true },
    { title: "Total", width: 76, right: true },
    { title: "Sq ft", width: 50, right: true },
    { title: "Built", width: 44, right: true },
    { title: "Storeys", width: 50, right: true },
    { title: "Constr.", width: 60 },
    { title: "Sprinklers", width: 66 },
  ];
  const total = (l: CaseLocation) => l.buildings + l.contents + (l.extraContents?.amount ?? 0) + l.businessIncome;
  const rows: string[][] = [];
  file.locations.forEach((l, i) => {
    rows.push([
      String(i + 1), l.name, full(l.buildings), full(l.contents), full(l.businessIncome),
      full(total(l) - (l.extraContents?.amount ?? 0)), full(l.sqft), l.yearBuilt ? String(l.yearBuilt) : "", String(l.storeys),
      l.construction, yesNo(l.sprinklers),
    ]);
    if (l.extraContents) rows.push(["", l.extraContents.label, "", full(l.extraContents.amount), "", full(l.extraContents.amount)]);
  });
  const add = (read: (l: CaseLocation) => number) => full(file.locations.reduce((sum, l) => sum + read(l), 0));
  rows.push(["", "Total", add((l) => l.buildings), add((l) => l.contents + (l.extraContents?.amount ?? 0)), add((l) => l.businessIncome), add(total)]);
  w.grid(columns, rows, true);

  w.heading("Addresses");
  file.locations.forEach((l, i) => w.paragraph(`${i + 1}. ${l.address}`, 9));
  if (hasUpdates) {
    w.heading("Building updates");
    file.locations.filter((l) => updatesText(l) !== "").forEach((l) => w.paragraph(`${l.name}: ${updatesText(l)}`, 9));
  }
  w.paragraph("All values in US dollars, replacement cost.", 9);
  return w.finish();
}

async function makeLossRun(file: CaseFile, lossRun: NonNullable<CaseFile["lossRun"]>): Promise<Uint8Array> {
  // A loss run comes from the past insurer, not the broker, so it has the insurer's name and a plain look.
  const style = { ...BROKERS.westmere, name: lossRun.insurer, colour: BROKERS.pike.colour };
  const w = await PageWriter.start(style, "Loss run", lossRun.valuedOn, true);
  w.letterhead("Loss run");
  w.lines([
    ["Insured", file.insured.name],
    ["Period covered", `${usDate(lossRun.coversFrom)} to ${usDate(lossRun.valuedOn)}`],
    ["Valued as of", usDate(lossRun.valuedOn)],
    ["Number of claims", String(lossRun.claims.length)],
  ]);
  w.space(12);
  if (lossRun.claims.length === 0) {
    w.paragraph("No claims reported in this period.");
  } else {
    w.grid(
      [
        { title: "Date of loss", width: 78 },
        { title: "Location", width: 110 },
        { title: "Description", width: 282 },
        { title: "Paid", width: 76, right: true },
        { title: "Reserved", width: 76, right: true },
        { title: "Status", width: 60 },
      ],
      lossRun.claims.map((c) => [usDate(c.date), c.location, c.description, `$${full(c.paid)}`, `$${full(c.reserved)}`, c.open ? "Open" : "Closed"]),
    );
  }
  return w.finish();
}
