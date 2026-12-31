// Who may click what, the duplicate check, and the wall between the app and the answer key.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findDuplicate, normaliseAddress, normaliseName } from "../lib/rules/clearance.ts";
import { applyRules } from "../lib/rules/engine.ts";
import { recommendation, whyNotAllowed } from "../lib/rules/permissions.ts";
import type { Decision, Facts, Role } from "../lib/rules/types.ts";
import { factsWorth, plainFacts } from "./helpers/facts.ts";

const confirmed = (f: Facts, value: number): Facts => ({ ...f, confirmed: { value, by: "Ana", reason: "" } });
const allowed = (role: Role, decision: Decision, f: Facts, reason = "Because") => whyNotAllowed(role, decision, reason, f, applyRules(f)) === null;

describe("quote", () => {
  it("needs a high enough desk", () => {
    const f = confirmed(factsWorth(10_000_001), 10_000_001);
    expect(allowed("underwriter", "quote", f)).toBe(false);
    expect(allowed("senior", "quote", f)).toBe(true);
    expect(allowed("cuo", "quote", f)).toBe(true);
  });
  it("needs a confirmed value, even when the file is within appetite", () => {
    expect(allowed("cuo", "quote", factsWorth(5_000_000))).toBe(false);
    expect(allowed("underwriter", "quote", confirmed(factsWorth(5_000_000), 5_000_000))).toBe(true);
  });
  it("an exception can be quoted only at the required desk", () => {
    const f = confirmed(plainFacts({ businessClass: "dental clinic" }), 5_000_000);
    expect(allowed("underwriter", "quote", f)).toBe(false);
    expect(allowed("senior", "quote", f)).toBe(true);
  });
  it("is never possible outside appetite", () => {
    expect(allowed("cuo", "quote", confirmed(plainFacts({ businessClass: "foundry" }), 5_000_000))).toBe(false);
  });
});

describe("hold blocks quote only", () => {
  const onHold = confirmed(plainFacts({ lossRun: null }), 5_000_000);
  it.each(["underwriter", "senior", "cuo"] as const)("%s can decline or refer, but not quote", (role) => {
    expect(allowed(role, "quote", onHold)).toBe(false);
    expect(allowed(role, "decline", onHold)).toBe(true);
    expect(allowed(role, "refer", onHold)).toBe(true);
  });
  it("still needs a reason", () => {
    expect(allowed("underwriter", "decline", onHold, "  ")).toBe(false);
  });
});

it("assistants and compliance can never decide", () => {
  const f = confirmed(factsWorth(5_000_000), 5_000_000);
  for (const role of ["assistant", "compliance"] as const) {
    for (const decision of ["quote", "decline", "refer"] as const) expect(allowed(role, decision, f)).toBe(false);
  }
});

it("the recommendation depends on who is looking", () => {
  const exception = applyRules(plainFacts({ businessClass: "dental clinic" }));
  expect(recommendation("underwriter", exception)).toBe("Refer to Senior underwriter");
  expect(recommendation("senior", exception)).toBe("Exception: your decision");
  expect(recommendation("underwriter", applyRules(plainFacts()))).toBe("Can be quoted");
  expect(recommendation("cuo", applyRules(plainFacts({ businessClass: "foundry" })))).toBe("Decline");
  expect(recommendation("cuo", applyRules(plainFacts({ lossRun: null })))).toBe(
    "No recommendation yet. Once this is settled, it goes to: Underwriter or Senior underwriter");
});

describe("D1 duplicate check", () => {
  const record = { sandboxId: "s1", submissionId: "seed", name: "Orrin Cold Storage, Inc.", address: "4410 Icehouse Road, Milwaukee, WI 53207", broker: "Carrow Partners", createdOn: "2026-12-20" };
  const file = { sandboxId: "s1", submissionId: "orrin", name: "Orrin Cold Storage Inc", address: "4410 Icehouse Rd, Milwaukee, WI 53207" };

  it("ignores punctuation, legal endings and street short forms", () => {
    expect(normaliseName("The Kessler Co., Inc.")).toBe("the kessler");
    expect(normaliseAddress("12 North Main Street")).toBe(normaliseAddress("12 N. Main St."));
    expect(findDuplicate([record], file)?.broker).toBe("Carrow Partners");
  });
  it("needs both name and address to match", () => {
    expect(findDuplicate([record], { ...file, address: "1 Other Road" })).toBeNull();
    expect(findDuplicate([record], { ...file, name: "Orrin Foods Inc" })).toBeNull();
  });
  it("a file never matches its own record", () => {
    expect(findDuplicate([{ ...record, submissionId: "orrin" }], file)).toBeNull();
  });
  it("one visitor never triggers another's duplicate check", () => {
    expect(findDuplicate([record], { ...file, sandboxId: "s2" })).toBeNull();
  });
});

it("app and lib code never touch the answer key", () => {
  const files = ["app", "lib"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.tsx?$/.test(f.name)).map((f) => `${f.parentPath}/${f.name}`));
  expect(files.length).toBeGreaterThan(5);
  for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/evals\/|docs\/cases|expected\.json/);
});

it("agents only ever see the documents, never the case data behind them", () => {
  for (const f of readdirSync("lib/agents")) expect(readFileSync(`lib/agents/${f}`, "utf8"), f).not.toMatch(/cases\/|server\/|SEEDED/);
});

it("no page or component uses made up sample data", () => {
  const files = ["app", "lib", "components"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !f.parentPath.includes("preview")).map((f) => `${f.parentPath}/${f.name}`));
  for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/sample-data|from ".*preview/);
});
