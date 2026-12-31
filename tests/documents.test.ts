// The finished documents really contain what the broker said, and the gaps are really gaps.
import { expect, it } from "vitest";
import { makeDocuments } from "../lib/documents/make.ts";
import { parseMoney, readRows } from "../lib/documents/read.ts";
import { getCase } from "./helpers/facts.ts";

async function textOf(id: string, change: (c: ReturnType<typeof getCase>) => void = () => {}): Promise<Record<string, string>> {
  const file = getCase(id);
  change(file);
  const texts: Record<string, string> = {};
  for (const d of await makeDocuments(file)) {
    texts[d.name] = (await readRows(d.name, d.bytes)).map((r) => r.cells.join(" | ")).join("\n");
  }
  return texts;
}

it("reads every way the brokers write money", () => {
  for (const text of ["$9.6m", "9,600,000", "$9,600,000", "USD 9.6 million"]) expect(parseMoney(text)).toBe(9_600_000);
  for (const text of ["Akron", "2004-01-01", ""]) expect(parseMoney(text)).toBeNull();
});

it("Kessler: form says 9.6, schedule totals 10.7, CNC line on its own row", async () => {
  const text = await textOf("kessler");
  expect(text["application-form.pdf"]).toContain("USD 9.6 million");
  expect(text["schedule-of-values.xlsx"]).toContain("New CNC line");
  expect(text["schedule-of-values.xlsx"]).toMatch(/Total \|  \| \$5,800,000 \| \$3,900,000 \| \$1,000,000 \| \$10,700,000/);
});

it("Delmar: Akron has no year built and nothing about replacements", async () => {
  const text = await textOf("delmar");
  const akron = text["schedule-of-values.xlsx"].split("\n").find((r) => r.includes("Akron"))!;
  expect(akron).toMatch(/21,500 \|  \| 1 \| Masonry/); // square feet, an empty year, then storeys
  expect(Object.values(text).join("\n")).not.toMatch(/plumbing|wiring/i);
});

it("Tolland has no loss run", async () => {
  expect(Object.keys(await textOf("tolland"))).toEqual(["covering-note.pdf", "application-form.pdf", "schedule-of-values.pdf"]);
});

it("an edit reaches the documents", async () => {
  const text = await textOf("delmar", (c) => Object.assign(c.locations[2], { yearBuilt: 1962, wiring: "never", plumbing: "never", roof: "never" }));
  expect(text["schedule-of-values.xlsx"]).toMatch(/Akron.*1962.*Wiring not replaced, plumbing not replaced, roof not replaced/);
});
