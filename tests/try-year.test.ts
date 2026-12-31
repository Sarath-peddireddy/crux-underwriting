import { expect, test } from "vitest";
import { outcomeIfBuilt, yearRanges } from "../lib/try-year.ts";
import { getCase, perfectFacts } from "./helpers/facts.ts";

function delmar() {
  const facts = perfectFacts(getCase("delmar"), "commercial printing");
  return { ...facts, confirmed: { value: 18_400_000, by: "assistant", reason: "" } };
}

test("Delmar: the desk changes at 1987 when nothing was replaced", () => {
  expect(yearRanges(delmar(), "Akron", false)).toEqual([
    { from: 1940, to: 1986, desk: "cuo", status: "EXCEPTION" },
    { from: 1987, to: 2026, desk: "senior", status: "WITHIN" },
  ]);
});

test("Delmar: with everything replaced, the year no longer matters", () => {
  expect(yearRanges(delmar(), "Akron", true)).toEqual([{ from: 1940, to: 2026, desk: "senior", status: "WITHIN" }]);
});

test("trying a year never changes the real facts", () => {
  const facts = delmar();
  outcomeIfBuilt(facts, "Akron", 1962, false);
  expect(facts.locations.find((l) => l.name === "Akron")!.yearBuilt).toBeNull();
});
