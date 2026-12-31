// Opens the finished documents in samples/ and checks the money against evals/expected.json.
// It reads the files themselves, not the data they were made from. Run: npm run docs:check
import { readdirSync, readFileSync } from "node:fs";
import { parseMoney, readRows, type Row } from "../lib/documents/read.ts";

const expected = JSON.parse(readFileSync("evals/expected.json", "utf8")).cases;
const SMALLEST_VALUE = 50_000; // smaller numbers in a schedule are square feet, years or storeys

function amounts(row: Row): number[] {
  return row.cells.map(parseMoney).filter((n) => n !== null && n >= SMALLEST_VALUE) as number[];
}

/** Adds up a schedule: checks each row's own total, then the total row, and returns the sum. */
function addUpSchedule(rows: Row[]): { sum: number; problems: string[] } {
  const problems: string[] = [];
  let sum = 0;
  for (const row of rows) {
    const found = amounts(row);
    if (found.length < 2) continue;
    const rowTotal = found[found.length - 1];
    const parts = found.slice(0, -1).reduce((a, b) => a + b, 0);
    if (parts !== rowTotal) problems.push(`${row.place} adds to ${parts}, not ${rowTotal}`);
    if (row.cells.includes("Total")) {
      if (rowTotal !== sum) problems.push(`total row says ${rowTotal}, rows add to ${sum}`);
    } else {
      sum += parts;
    }
  }
  return { sum, problems };
}

/** The value sits beside its label, or just under it when the form uses boxes. */
function formTotal(rows: Row[]): number | null {
  const label = rows.findIndex((r) => r.cells.some((c) => c.startsWith("Total insured value")));
  const nearby = [rows[label], rows[label + 1]].flatMap((r) => r?.cells ?? []);
  return nearby.map(parseMoney).find((n) => n !== null && n >= SMALLEST_VALUE) ?? null;
}

let failed = 0;
for (const [id, want] of Object.entries<{ scheduleValue: number; formValue: number }>(expected)) {
  const read = (name: string) => readRows(name, readFileSync(`samples/${id}/${name}`));
  const scheduleName = readdirSync(`samples/${id}`).find((n) => n.startsWith("schedule"))!;
  const { sum, problems } = addUpSchedule(await read(scheduleName));
  const form = formTotal(await read("application-form.pdf"));

  if (sum !== want.scheduleValue) problems.push(`schedule adds to ${sum}, expected ${want.scheduleValue}`);
  if (form !== want.formValue) problems.push(`form says ${form}, expected ${want.formValue}`);
  if (problems.length > 0) failed++;
  console.log(`${problems.length ? "FAIL" : "ok  "} ${id.padEnd(10)} schedule ${sum}  form ${form}  ${problems.join("; ")}`);
}
console.log(failed ? `${failed} files failed` : "All totals match.");
process.exit(failed ? 1 : 0);
