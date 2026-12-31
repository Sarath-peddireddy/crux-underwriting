// A confirmation holds only while the papers give the figures the person saw. Otherwise a person must confirm again.
import { expect, it } from "vitest";
import { fingerprint } from "../lib/documents/read.ts";
import type { Facts } from "../lib/rules/types.ts";
import { figuresIn, toLoaded } from "../lib/server/files.ts";
import { stateOf } from "../lib/views/state.ts";
import { getCase, perfectFacts } from "./helpers/facts.ts";
import { CLASSES } from "./helpers/loaded.ts";

const documents = [{ name: "a.pdf", rows: [], sha256: "x" }];
const read = perfectFacts(getCase("lakefront"), CLASSES.lakefront);
const confirmed = { value: 7_600_000, by: "Priya Raman", role: "assistant", reason: "", at: "2026-12-30T10:00:00Z", figures: figuresIn(read), version: 1 };

function withRun(facts: Facts) {
  const run = {
    id: "r", submission_id: "1", file_id: "lakefront", papers: fingerprint(documents), started_at: "2026-12-30T10:00:00Z", finished_at: "2026-12-30T10:00:30Z", steps: [], versions: {},
    result: { facts, reading: { insuredName: { value: "x" }, address: { value: "y" } }, investigation: { broker_question: null } },
  };
  const saved = { id: "1", fileId: "lakefront", version: 1, receivedAt: "2026-12-30T09:00:00Z", confirmed, confirmedRun: "r", decision: null, cleared: null, question: null, extra: {} };
  return toLoaded({ id: "s", visitorId: "v", role: "assistant" }, saved as never, documents, [run], [], []);
}

it("holds when the papers are read again with the same figures", () => {
  expect(stateOf(withRun(read)).label).toBe("Ready to decide");
});
it("does not hold when a figure is different, higher or lower, so nothing passes silently", () => {
  for (const total of [13_200_000, 5_000_000]) {
    const file = withRun({ ...read, statedTotals: [{ source: "Application form", value: total }] });
    expect(file.submission.confirmed).toBeNull();
    expect(stateOf(file).label).toBe("Needs you: settle the insured value");
    expect(file.saved.confirmed).not.toBeNull(); // what the person did is still on record
  }
});
