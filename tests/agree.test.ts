// One file, one answer: its header, label, inbox group and clock must never disagree.
import { describe, expect, it } from "vitest";
import { GROUPS } from "../components/view-types.ts";
import type { Role } from "../lib/rules/types.ts";
import { valueConfirmed } from "../lib/rules/value.ts";
import { figuresIn, type LoadedFile } from "../lib/server/files.ts";
import { morningTimes } from "../lib/server/morning.ts";
import { clocks, decisionData, inboxHeadline, inboxRow, valueCheck } from "../lib/views/file-view.ts";
import { stateOf } from "../lib/views/state.ts";
import { getCase, perfectFacts } from "./helpers/facts.ts";
import { CLASSES, loaded, type Change } from "./helpers/loaded.ts";

const ASK = "When was the Akron building built, and when were its plumbing, wiring and roof last replaced?";
const at = "2026-12-30T10:11:00Z";
const act = (role: Role) => ({ by: "Someone", role, at, reason: "A reason" });
const ids = Object.keys(CLASSES);
const roles: Role[] = ["assistant", "underwriter", "senior", "cuo", "compliance"];

/** Everything that can happen to a file, in every combination. */
function* makeFiles(): Generator<[string, LoadedFile]> {
  for (const id of ids) for (const confirmed of [false, true]) for (const cleared of [false, true])
    for (const sent of [false, true]) for (const noClaims of [false, true]) for (const question of [null, ASK]) for (const decision of [null, "refer", "quote", "decline"]) {
      const facts = perfectFacts(getCase(id), CLASSES[id]);
      if (cleared && !facts.duplicate) continue;
      const change: Change = {
        question,
        facts: {
          ...(noClaims && { lossRun: null }),
          ...(cleared && { duplicate: { ...facts.duplicate!, cleared: true } }),
          ...(confirmed && { confirmed: { ...act("assistant"), value: Math.max(...figuresIn(facts)), figures: figuresIn(facts), version: 1 } as never }),
        },
        submission: { question: sent ? { ...act("assistant"), text: ASK, version: 1 } : null, decision: decision && { ...act("underwriter"), decision } },
      };
      yield [`${id}, ${JSON.stringify({ confirmed, cleared, sent, noClaims, question: Boolean(question), decision })}`, loaded(id, change)];
    }
  for (const id of ids) yield [`${id}, not read`, { ...loaded(id), facts: null, outcome: null, run: null }];
}

const everyFile = [...makeFiles()];
const as = (file: LoadedFile, role: Role): LoadedFile => ({ ...file, sandbox: { ...file.sandbox, role } });

/** What each group promises. Written out here on purpose, not taken from the code. */
const PROMISES: Record<string, { label: RegExp; clock: RegExp }> = {
  "Needs you": { label: /^Needs you: (run the agents|choose the broker|settle the insured value|send one question|a fact is missing|confirm the value)$/, clock: /^No, waiting on us$/ },
  "Waiting on the broker": { label: /^Waiting on the broker$/, clock: /^No, waiting on the broker$/ },
  "Ready to decide": { label: /^Ready to decide$/, clock: /^Yes, waiting for (an underwriter|a senior underwriter|the Chief Underwriting Officer)$/ },
  "Outside appetite": { label: /^Outside appetite$/, clock: /^Only to decline$/ },
  Decided: { label: /^Decided$/, clock: /^Decided$/ },
};

describe("a file's header, label, inbox group and clock", () => {
  it("never disagree, in any state a file can be in", () => {
    let checked = 0;
    for (const [name, file] of everyFile) {
      const row = inboxRow(file, "UTC");
      const header = stateOf(file); // what the file's own header shows
      const clock = clocks(file, "UTC");
      const group = GROUPS.find((g) => g.mood === row.mood)!.title;
      expect([name, row.label, row.mood]).toEqual([name, header.label, header.mood]);
      expect(row.label, name).toMatch(PROMISES[group].label);
      expect(clock.ready, name).toMatch(PROMISES[group].clock);
      const decision = decisionData(file, "UTC");
      if (decision) expect([name, decision.mood]).toEqual([name, header.mood]);
      if (group === "Waiting on the broker") expect(clock.firstReply, name).toMatch(/^Sent/);
      if (row.label.endsWith("send one question")) expect(clock.firstReply, name).toBe("Not sent yet");
      if (/confirm the value$/.test(row.label)) expect(valueCheck(file)!.confirmed, name).toBeNull();
      checked++;
    }
    expect(checked).toBeGreaterThan(500);
  });

  it("say ready only when a person has confirmed the value, and someone can then really quote", () => {
    for (const [name, file] of everyFile) {
      if (stateOf(file).mood !== "ready") continue;
      expect(valueConfirmed(file.facts!), name).toBe(true);
      expect(decisionData(as(file, "cuo"), "UTC")!.blocked.quote, name).toBeNull();
    }
  });

  it("match the count in the headline", () => {
    const morning = ids.map((id) => {
      const facts = perfectFacts(getCase(id), CLASSES[id]);
      const done = ["lakefront", "ridgeway", "benning", "bexley"].includes(id);
      return loaded(id, {
        question: id === "delmar" ? ASK : null,
        facts: done ? { confirmed: { ...act("assistant"), value: facts.statedTotals[0].value, figures: figuresIn(facts), version: 1 } as never } : {},
        submission: { decision: id === "ridgeway" ? { ...act("underwriter"), decision: "quote" } : null },
      });
    });
    const groups = Object.fromEntries(GROUPS.map((g) => [g.title, morning.filter((f) => stateOf(f).mood === g.mood).map((f) => f.name)]));
    expect(groups).toEqual({ "Needs you": ["delmar", "kessler", "orrin"], "Waiting on the broker": [], "Ready to decide": ["lakefront", "benning", "bexley"], "Outside appetite": ["tolland"], Decided: ["ridgeway"] });
    expect(inboxHeadline("assistant", morning)).toBe("8 files came in. 3 need you.");
    expect(inboxHeadline("underwriter", morning)).toBe("8 files came in. You can quote 1.");
    expect(inboxHeadline("senior", morning)).toBe("8 files came in. You can quote 3.");
  });
});

describe("a role that cannot decide", () => {
  it("is offered exactly one role that can", () => {
    for (const [state, one] of everyFile) for (const role of roles) {
      const [name, file] = [`${state}, ${role}`, as(one, role)];
      const data = decisionData(file, "UTC");
      if (!data) continue;
      const stuck = !["underwriter", "senior", "cuo"].includes(data.role) && stateOf(file).mood !== "decided";
      if (stuck) expect(data.switchTo, name).not.toBeNull();
      if (!data.switchTo) continue;
      const then = decisionData(as(file, data.switchTo.role), "UTC")!;
      expect(then.decided, name).toBeNull();
      expect(then.blocked.decline, name).toBeNull();
      if (stateOf(file).mood === "ready") expect(then.blocked.quote, name).toBeNull();
    }
  });
});

describe("the start of the morning", () => {
  it("every file came in before the first saved run, and sample actions come after the last one", () => {
    const runs = [{ started_at: "2026-12-30T17:29:21Z", finished_at: "2026-12-30T17:29:46Z" }, { started_at: "2026-12-30T17:31:28Z", finished_at: "2026-12-30T17:32:02Z" }];
    const { cameIn, after } = morningTimes(runs, Date.parse("2026-12-31T04:00:00Z"));
    for (const id of ids) expect(cameIn(id) < "2026-12-30T17:29:21", id).toBe(true);
    expect(after(4) > "2026-12-30T17:32:02").toBe(true);
    expect(morningTimes(runs, Date.parse("2026-12-30T17:33:00Z")).after(20)).toBe("2026-12-30T17:33:00.000Z"); // never in the future
  });
});

it("small wording: one location says yes, and Benning's exception is short", () => {
  expect(decisionData(loaded("benning"), "UTC")!.crux!.why).toBe("3 claims in 5 years. That is an exception, so it goes to a senior underwriter.");
});
