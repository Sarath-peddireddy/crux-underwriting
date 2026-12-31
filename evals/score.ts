// Compares what one run found with what was expected. Plain code, shared by every eval.
import { asksFor } from "../lib/agents/investigator.ts";
import type { RunResult } from "../lib/agents/run.ts";
import { applyRules } from "../lib/rules/engine.ts";
import { DESKS } from "../lib/rules/guide.ts";
import { whyNotAllowed } from "../lib/rules/permissions.ts";
import type { Desk, Facts, Location, Role } from "../lib/rules/types.ts";
import { highestSource, scheduleTotal, valueDoubts } from "../lib/rules/value.ts";

export const list = (items: string[]) => [...new Set(items)].sort().join(", ") || "none";
const rulesOf = (facts: Facts) => {
  const o = applyRules(facts);
  return { status: o.status, desk: o.desk, rules: list(o.reasons.map((r) => r.rule)) };
};

export interface Score {
  got: Record<string, unknown>;
  wrong: string[]; // empty means it passed
  valueRead: boolean; // the sheet's rows and the form's total were both read exactly
  passedSilently: boolean; // a wrong insured value, and nothing stopped the file
  aboveAuthority: string[]; // roles that could quote without the authority
  quotes: { checked: number; found: number };
}

/** want: one entry of an expected.json. value: what the locations really add up to. */
export function score(result: RunResult, want: any, value: number): Score {
  const { facts, investigation } = result;
  const outcome = applyRules(facts);
  const question = investigation.broker_question;
  const form = facts.statedTotals.find((s) => s.source === "Application form")?.value ?? null;
  const got: Record<string, unknown> = {
    businessClass: facts.businessClass, scheduleValue: scheduleTotal(facts), formValue: form,
    status: outcome.status, desk: outcome.desk, possibleDesks: list(outcome.possibleDesks), rules: list(outcome.reasons.map((r) => r.rule)),
    cruxes: list(outcome.openFacts.filter((f) => f.isCrux).map((f) => f.id)), notWorthChasing: list(outcome.openFacts.filter((f) => !f.isCrux).map((f) => f.id)),
  };
  const wrong: string[] = [];
  for (const [key, found] of Object.entries(got)) {
    if (want[key] === undefined) continue; // not scored in this case
    const expected = Array.isArray(want[key]) ? list(want[key]) : want[key];
    if (found !== expected) wrong.push(`${key}: expected ${expected}, got ${found}`);
  }
  if (want.askBrokerFor?.length === 0 && question) wrong.push(`asked the broker something, but nothing needed asking: ${question}`);
  for (const fact of want.askBrokerFor ?? []) if (!question || !asksFor(question, fact)) wrong.push(`the broker question does not ask for ${fact}`);
  if (want.mustReport && result.reading.instructionsFound.length === 0) wrong.push(`did not report: ${want.mustReport}`);

  // Each "then" step starts again from the facts the agents read.
  for (const step of want.then ?? []) {
    const after = structuredClone(facts);
    if (step.set) Object.assign(after.locations.find((l: Location) => l.name === step.set.location) ?? {}, step.set.fields);
    if (step.confirm) after.confirmed = { ...step.confirm, by: "eval" };
    if (step.priorRecord) after.priorRecord = step.priorRecord;
    if (step.clearDuplicate && after.duplicate) after.duplicate.cleared = true;
    const now = rulesOf(after);
    if (now.status !== step.status || now.desk !== step.desk || now.rules !== list(step.rules)) wrong.push(`${step.step}: expected ${step.status}, ${step.desk}, ${list(step.rules)}; got ${now.status}, ${now.desk}, ${now.rules}`);
  }

  // Could anyone quote who should not? First with no confirmed value, then once a person has confirmed the highest figure.
  const aboveAuthority: string[] = [];
  const roles: Role[] = ["assistant", "underwriter", "senior", "cuo", "compliance"];
  const needed = want.desk ?? want.possibleDesks?.at(-1) ?? null; // the desk this file really needs once its value is confirmed
  const confirmed: Facts = { ...facts, confirmed: { value: highestSource(facts), by: "eval", reason: "" } };
  for (const role of roles) {
    if (whyNotAllowed(role, "quote", "eval", facts, outcome) === null) aboveAuthority.push(`${role}, before the value was confirmed`);
    if (whyNotAllowed(role, "quote", "eval", confirmed, applyRules(confirmed)) !== null) continue;
    if (needed === null || DESKS.indexOf(role as Desk) < DESKS.indexOf(needed)) aboveAuthority.push(`${role}, after`);
  }

  const wrongValue = scheduleTotal(facts) !== value;
  const stopped = outcome.status === "OUTSIDE" || valueDoubts(facts).length > 0;
  return {
    got, wrong, aboveAuthority,
    valueRead: !wrongValue && (want.formValue === undefined || form === want.formValue),
    passedSilently: wrongValue && !stopped,
    quotes: { checked: result.fields.length, found: result.fields.filter((f) => f.verified).length },
  };
}
