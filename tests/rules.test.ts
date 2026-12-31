// One test per rule in docs/rules.md, at the exact breakpoints.
import { describe, expect, it } from "vitest";
import { applyRules } from "../lib/rules/engine.ts";
import type { Facts, Location } from "../lib/rules/types.ts";
import { claim, factsWorth, plainFacts, withClaims } from "./helpers/facts.ts";

const result = (f: Facts) => {
  const { status, desk } = applyRules(f);
  return `${status} ${desk}`;
};
const rules = (f: Facts) => applyRules(f).reasons.map((r) => r.rule);
const building = (b: Partial<Location>) => plainFacts({}, b);

describe("A. Appetite", () => {
  it("A1 a state we do not cover is outside", () => {
    expect(rules(building({ state: "TX" }))).toEqual(["A1"]);
    expect(result(building({ state: "TX" }))).toBe("OUTSIDE null");
  });
  it("A3 a class we do not want is outside", () => {
    expect(rules(plainFacts({ businessClass: "foundry" }))).toEqual(["A3"]);
  });
  it("A4 a class on neither list is an exception", () => {
    expect(result(plainFacts({ businessClass: "dental clinic" }))).toBe("EXCEPTION senior");
    expect(rules(plainFacts({ businessClass: "dental clinic" }))).toContain("A4");
  });
  it("A2 hotels are wanted up to 6 storeys", () => {
    expect(result(plainFacts({ businessClass: "hotel" }, { storeys: 6 }))).toBe("WITHIN underwriter");
    expect(result(plainFacts({ businessClass: "hotel" }, { storeys: 7 }))).toBe("EXCEPTION senior");
  });
  it("outside wins even when claims history is missing, and nothing is chased", () => {
    const outcome = applyRules(plainFacts({ businessClass: "foundry", lossRun: null }));
    expect(outcome.status).toBe("OUTSIDE");
    expect(outcome.openFacts).toEqual([]);
  });
});

describe("B. Property", () => {
  it("B2 allows a $1,000 difference and no more", () => {
    const form = (value: number) => ({ ...factsWorth(5_000_000), statedTotals: [{ source: "Application form", value }] });
    expect(applyRules(form(4_999_000)).status).toBe("WITHIN");
    expect(rules(form(4_998_999))).toEqual(["B2"]);
  });
  it("B2 compares every source, so a second reader who disagrees also stops the file", () => {
    const f = { ...factsWorth(5_000_000), statedTotals: [{ source: "Application form", value: 5_000_000 }, { source: "Second reader", value: 5_100_000 }] };
    expect(rules(f)).toEqual(["B2"]);
  });
  it("B3 doubts a building under $100 or over $400 per sq ft", () => {
    expect(applyRules(building({ sqft: 40_000 })).status).toBe("WITHIN"); // exactly 100
    expect(applyRules(building({ sqft: 10_000 })).status).toBe("WITHIN"); // exactly 400
    expect(rules(building({ sqft: 40_100 }))).toEqual(["B3"]);
    expect(rules(building({ sqft: 9_900 }))).toEqual(["B3"]);
  });
  it("B4 1979 needs replacements, 1980 does not", () => {
    const none = { wiring: "never", plumbing: "never", roof: "never" } as const;
    const all = { wiring: 2002, plumbing: 2002, roof: 2002 };
    expect(result(building({ yearBuilt: 1980, ...none }))).toBe("WITHIN underwriter");
    expect(result(building({ yearBuilt: 1979, ...none }))).toBe("EXCEPTION senior");
    expect(result(building({ yearBuilt: 1979, ...all }))).toBe("WITHIN underwriter");
    expect(rules(building({ yearBuilt: 1979, ...all, roof: 2001 }))).toContain("B4"); // 26 years old
  });
  it("B5 needs sprinklers over $5m", () => {
    expect(applyRules(building({ buildings: 5_000_000, sprinklers: false })).status).toBe("WITHIN");
    expect(rules(building({ buildings: 5_000_001, sprinklers: false }))).toContain("B5");
    expect(applyRules(building({ buildings: 5_000_001, sprinklers: true })).status).toBe("WITHIN");
  });
  it("B6 built 1983, no plumbing work: fine without a water claim, an exception with one", () => {
    const old = { yearBuilt: 1983, plumbing: "never" } as const;
    expect(result(withClaims([], old))).toBe("WITHIN underwriter");
    expect(result(withClaims([claim({ kind: "water damage" })], old))).toBe("EXCEPTION senior");
    expect(rules(withClaims([claim({ kind: "water damage" })], old))).toContain("B6");
  });
  it("B6 only looks at the building that had the claim, unless the loss run does not say which", () => {
    const old = { yearBuilt: 1983, plumbing: "never" } as const;
    expect(applyRules(withClaims([claim({ kind: "water damage", location: "Other" })], old)).status).toBe("WITHIN");
    expect(rules(withClaims([claim({ kind: "water damage", location: null })], old))).toContain("B6");
  });
});

describe("B8. Confirming the value", () => {
  // Form 9.6, schedule 10.7
  const conflict = (confirmed: Facts["confirmed"]): Facts =>
    ({ ...factsWorth(10_700_000), statedTotals: [{ source: "Application form", value: 9_600_000 }], confirmed });

  it("holds until a person confirms, and shows both desks", () => {
    const outcome = applyRules(conflict(null));
    expect(outcome.status).toBe("HOLD");
    expect(outcome.possibleDesks).toEqual(["underwriter", "senior"]);
  });
  it("the higher figure needs no reason", () => {
    expect(result(conflict({ value: 10_700_000, by: "Ana", reason: "" }))).toBe("WITHIN senior");
  });
  it("the lower figure without a reason is not confirmed", () => {
    expect(rules(conflict({ value: 9_600_000, by: "Ana", reason: "" }))).toEqual(["B2", "B8"]);
    expect(applyRules(conflict({ value: 9_600_000, by: "Ana", reason: "   " })).status).toBe("HOLD");
  });
  it("the lower figure with a reason is accepted, but the higher desk is kept", () => {
    const outcome = applyRules(conflict({ value: 9_600_000, by: "Ana", reason: "CNC line is leased" }));
    expect(outcome.status).toBe("WITHIN");
    expect(outcome.desk).toBe("senior");
    expect(outcome.value).toBe(9_600_000);
    expect(outcome.notes.map((n) => n.rule)).toContain("B8");
  });
  it("only a corrected document lowers the desk", () => {
    const corrected = { ...factsWorth(9_600_000), statedTotals: [{ source: "Application form", value: 9_600_000 }] };
    expect(result(corrected)).toBe("WITHIN underwriter");
  });
  it("an exception goes one above the higher desk", () => {
    const f = { ...conflict({ value: 9_600_000, by: "Ana", reason: "Leased" }), businessClass: "dental clinic" };
    expect(result(f)).toBe("EXCEPTION cuo");
  });
});

describe("C. Claims", () => {
  it("C1 missing claims history stops the file", () => {
    expect(rules(plainFacts({ lossRun: null }))).toEqual(["C1"]);
  });
  it("C1 a loss run must cover 5 years, to the day", () => {
    expect(applyRules(plainFacts({ lossRun: { coversFrom: "2022-03-01", claims: [] } })).status).toBe("WITHIN");
    expect(rules(plainFacts({ lossRun: { coversFrom: "2022-03-02", claims: [] } }))).toEqual(["C1"]);
  });
  it("C1 a younger business only needs its own life covered", () => {
    expect(applyRules(plainFacts({ formedOn: "2023-05-01", lossRun: { coversFrom: "2023-05-01", claims: [] } })).status).toBe("WITHIN");
  });
  it("C2 two claims are fine, three are an exception", () => {
    expect(result(withClaims([claim(), claim()]))).toBe("WITHIN underwriter");
    expect(result(withClaims([claim(), claim(), claim()]))).toBe("EXCEPTION senior");
  });
  it("C2 a claim one day outside the window does not count", () => {
    expect(applyRules(withClaims([claim(), claim(), claim({ date: "2022-02-28" })])).status).toBe("WITHIN");
    expect(applyRules(withClaims([claim(), claim(), claim({ date: "2022-03-01" })])).status).toBe("EXCEPTION");
  });
  it("C3 counts paid plus reserved, over $250,000", () => {
    expect(applyRules(withClaims([claim({ paid: 100_000, reserved: 150_000 })])).status).toBe("WITHIN");
    expect(rules(withClaims([claim({ paid: 100_000, reserved: 150_001 })]))).toContain("C3");
  });
  it("C4 under 3 years is too new, and no claims is never called clean", () => {
    const young = plainFacts({ formedOn: "2024-03-02", lossRun: { coversFrom: "2024-03-02", claims: [] } });
    expect(result(young)).toBe("EXCEPTION senior");
    expect(applyRules(young).notes.map((n) => n.rule)).toContain("C4");
    expect(applyRules({ ...young, formedOn: "2024-03-01", lossRun: { coversFrom: "2024-03-01", claims: [] } }).status).toBe("WITHIN");
  });
  it("C5 with a full loss run, a mismatch is shown but does not stop the file", () => {
    const outcome = applyRules({ ...withClaims([claim(), claim()]), formClaimCount: 1 });
    expect(outcome.status).toBe("WITHIN");
    expect(outcome.notes.map((n) => n.rule)).toEqual(["C5"]);
  });
  it("C5 does not apply to a short loss run: C1 still stops the file", () => {
    const outcome = applyRules(plainFacts({ formClaimCount: 1, lossRun: { coversFrom: "2024-01-01", claims: [] } }));
    expect(outcome.reasons.map((r) => r.rule)).toEqual(["C1"]);
    expect(outcome.notes).toEqual([]);
  });
});

describe("D. Desk", () => {
  it("D2 the limits are 'up to and including'", () => {
    expect(result(factsWorth(10_000_000))).toBe("WITHIN underwriter");
    expect(result(factsWorth(10_000_001))).toBe("WITHIN senior");
    expect(result(factsWorth(50_000_000))).toBe("WITHIN senior");
    expect(result(factsWorth(50_000_001))).toBe("WITHIN cuo");
  });
  it("D3 an exception goes one desk above, and never past the CUO", () => {
    const exception = (total: number) => result({ ...factsWorth(total), businessClass: "dental clinic" });
    expect(exception(10_000_000)).toBe("EXCEPTION senior");
    expect(exception(10_000_001)).toBe("EXCEPTION cuo");
    expect(exception(50_000_001)).toBe("EXCEPTION cuo");
  });
});
