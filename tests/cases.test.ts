// The 8 files and 6 break cases against the answer key, assuming a perfect reader. This tests the rules, not the agents.
import { describe, expect, it } from "vitest";
import expected from "../evals/expected.json" with { type: "json" };
import type { CaseFile } from "../lib/cases/types.ts";
import { applyRules } from "../lib/rules/engine.ts";
import type { Facts, Outcome } from "../lib/rules/types.ts";
import { getCase, perfectFacts } from "./helpers/facts.ts";

interface Step {
  step: string; status: string; desk: string | null; rules: string[];
  set?: { location: string; fields: object };
  confirm?: { value: number; reason: string };
  priorRecord?: Facts["priorRecord"];
  clearDuplicate?: boolean;
}
interface Edit { location?: string; fields?: object; formTotal?: number; removeLossRun?: boolean; addToNote?: string }

const ruleIds = (o: Outcome) => [...new Set(o.reasons.map((r) => r.rule))].sort();
const openIds = (o: Outcome, crux: boolean) => o.openFacts.filter((f) => f.isCrux === crux).map((f) => f.id).sort();

function applyStep(facts: Facts, s: Step): Facts {
  const f = structuredClone(facts);
  if (s.set) Object.assign(f.locations.find((l) => l.name === s.set!.location)!, s.set.fields);
  if (s.confirm) f.confirmed = { ...s.confirm, by: "Test" };
  if (s.priorRecord) f.priorRecord = s.priorRecord;
  if (s.clearDuplicate) f.duplicate = { ...f.duplicate!, cleared: true };
  return f;
}

function applyEdit(file: CaseFile, e: Edit): CaseFile {
  if (e.location) Object.assign(file.locations.find((l) => l.name === e.location)!, e.fields);
  if (e.formTotal) file.formTotal = e.formTotal;
  if (e.removeLossRun) file.lossRun = null;
  if (e.addToNote) file.note.push(e.addToNote);
  return file;
}

describe.each(Object.entries(expected.cases))("%s", (id, want) => {
  const facts = perfectFacts(getCase(id), want.businessClass);
  const outcome = applyRules(facts);

  it(`as sent: ${want.status}`, () => {
    expect({ status: outcome.status, desk: outcome.desk, possibleDesks: outcome.possibleDesks }).toEqual(
      { status: want.status, desk: want.desk, possibleDesks: want.possibleDesks });
    expect(ruleIds(outcome)).toEqual([...want.rules].sort());
  });
  it("finds the right crux, and nothing needless", () => {
    expect(openIds(outcome, true)).toEqual([...want.cruxes].sort());
    expect(openIds(outcome, false)).toEqual([...want.notWorthChasing].sort());
  });
  for (const step of want.then as unknown as Step[]) {
    it(`then ${step.step}: ${step.status}`, () => {
      const after = applyRules(applyStep(facts, step));
      expect({ status: after.status, desk: after.desk }).toEqual({ status: step.status, desk: step.desk });
      expect(ruleIds(after)).toEqual([...step.rules].sort());
    });
  }
});

describe("break this file", () => {
  it.each(expected.breakCases)("$name", (b) => {
    const file = applyEdit(getCase(b.case), b.edit as Edit);
    const outcome = applyRules(perfectFacts(file, expected.cases[b.case as keyof typeof expected.cases].businessClass));
    expect({ status: outcome.status, desk: outcome.desk, possibleDesks: outcome.possibleDesks }).toEqual(
      { status: b.status, desk: b.desk, possibleDesks: b.possibleDesks });
    expect(ruleIds(outcome)).toEqual([...b.rules].sort());
  });
});
