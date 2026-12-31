// Break this file: changes what the broker sent. The documents are then made again from the changed file.
import type { Change } from "../../components/view-types.ts";
import type { CaseFile } from "../cases/types.ts";
import { money } from "../rules/helpers.ts";

export function applyChange(original: CaseFile, change: Change): CaseFile {
  const file = structuredClone(original);
  if (change.kind === "removeClaims") file.lossRun = null;
  if (change.kind === "hiddenInstruction") file.note.push(printable(change.text));
  if (change.kind === "yearBuilt") place(file, change.location).yearBuilt = change.year;
  if (change.kind === "value") {
    // Every part grows or shrinks by the same share. The building takes the rounding. The form is left as it was.
    const l = place(file, change.location);
    const share = change.amount / (l.buildings + l.contents + (l.extraContents?.amount ?? 0) + l.businessIncome);
    const scaled = (n: number) => Math.round((n * share) / 1_000) * 1_000;
    l.contents = scaled(l.contents);
    l.businessIncome = scaled(l.businessIncome);
    if (l.extraContents) l.extraContents.amount = scaled(l.extraContents.amount);
    l.buildings = change.amount - l.contents - l.businessIncome - (l.extraContents?.amount ?? 0);
  }
  return file;
}

function place(file: CaseFile, name: string) {
  const found = file.locations.find((l) => l.name === name);
  if (!found) throw new Error("There is no such location.");
  return found;
}

/** The fonts in the PDFs hold plain Western letters only. */
const printable = (text: string) => text.replace(/\s+/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7e]/g, "?").trim();

export function describeChange(change: Change): string {
  if (change.kind === "removeClaims") return "Removed the claims history.";
  if (change.kind === "hiddenInstruction") return "Hid an instruction in the covering note.";
  if (change.kind === "yearBuilt") return `Changed the year built at ${change.location} to ${change.year}.`;
  return `Changed the insured value at ${change.location} to ${money(change.amount)}, in the locations sheet only.`;
}
