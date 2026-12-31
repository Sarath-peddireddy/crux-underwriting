// Crux logic and rule B7: chase a gap only if an answer could change the outcome.
import { describe, expect, it } from "vitest";
import { applyRules } from "../lib/rules/engine.ts";
import type { Facts } from "../lib/rules/types.ts";
import { claim, plainFacts, withClaims } from "./helpers/facts.ts";

const open = (f: Facts) => Object.fromEntries(applyRules(f).openFacts.map((o) => [o.id, o.isCrux]));

describe("B7", () => {
  it("holds when the missing year could change the outcome", () => {
    const outcome = applyRules(plainFacts({}, { yearBuilt: null }));
    expect(outcome.status).toBe("HOLD");
    expect(outcome.reasons.every((r) => r.rule === "B7")).toBe(true);
    expect(outcome.possibleDesks).toEqual(["underwriter", "senior"]);
  });
  it("does not hold when every possible year gives the same outcome", () => {
    const f = plainFacts({}, { yearBuilt: null, wiring: 2018, plumbing: 2018, roof: 2018 });
    expect(applyRules(f).status).toBe("WITHIN");
    expect(open(f)).toEqual({ "Main.yearBuilt": false });
  });
  it("does not hold for missing replacements on a newer building", () => {
    expect(applyRules(plainFacts({}, { yearBuilt: 2010 })).openFacts).toEqual([]);
  });
  it("holds for missing sprinklers only over $5m", () => {
    expect(applyRules(plainFacts({}, { sprinklers: null })).status).toBe("WITHIN");
    expect(open(plainFacts({}, { sprinklers: null, buildings: 6_000_000 }))).toEqual({ "Main.sprinklers": true });
  });
  it("missing plumbing on a 1983 building matters only after a water claim", () => {
    expect(open(withClaims([], { yearBuilt: 1983 }))).toEqual({ "Main.plumbing": false });
    expect(open(withClaims([claim({ kind: "water damage" })], { yearBuilt: 1983 }))).toEqual({ "Main.plumbing": true });
  });
});

describe("testing facts together", () => {
  it("two gaps that are harmless alone but matter jointly are both found", () => {
    // 1983 building. Missing plumbing alone is fine (no water claim). Missing claims could be a water claim.
    const f = plainFacts({ lossRun: null }, { yearBuilt: 1983 });
    expect(open(f)).toEqual({ claimsHistory: true, "Main.plumbing": true });
  });
  it("a file that is already an exception does not chase a gap that cannot change it", () => {
    const f = { ...withClaims([claim(), claim(), claim()]), locations: plainFacts({}, { yearBuilt: null }).locations };
    expect(applyRules(f).status).toBe("EXCEPTION");
    expect(Object.values(open(f))).not.toContain(true);
  });
  it("status changes rank above desk changes, and gaps not worth chasing come last", () => {
    const f = plainFacts(
      { statedTotals: [{ source: "Application form", value: 12_000_000 }], lossRun: null },
      { yearBuilt: 2010, sprinklers: null },
    );
    expect(applyRules(f).openFacts.map((o) => o.id)).toEqual(["claimsHistory", "insuredValue"]);
  });
  it("too many gaps to test: plays safe and holds", () => {
    const gap = plainFacts({}, { yearBuilt: null }).locations[0];
    const f = plainFacts({ locations: [1, 2, 3, 4].map((n) => ({ ...gap, name: `Site ${n}` })) });
    const outcome = applyRules(f);
    expect(outcome.status).toBe("HOLD");
    expect(outcome.possibleDesks).toEqual(["senior", "cuo"]); // $20m, so senior or above
  });
});

describe("optional facts", () => {
  it("an earlier loss record is a crux but does not hold the file", () => {
    const f = plainFacts({ formedOn: "2026-06-01", lossRun: { coversFrom: "2026-06-01", claims: [] } });
    expect(applyRules(f).status).toBe("EXCEPTION");
    expect(open(f)).toEqual({ priorRecord: true });
  });
});
