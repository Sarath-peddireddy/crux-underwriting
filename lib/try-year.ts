// "What if it was built in...?" Asks the real rules engine about every year, so the break point is never typed in.
// Pure code, no AI. Safe to run in the browser because it only explores. The server decides on real files.
import { applyRules } from "./rules/engine.ts";
import { yearOf } from "./rules/helpers.ts";
import type { Desk, Facts, Outcome } from "./rules/types.ts";

export const FIRST_YEAR = 1940;
const RECENT_WORK = 2015;

export interface YearRange {
  from: number;
  to: number;
  desk: Desk | null;
  status: Outcome["status"];
}

export function outcomeIfBuilt(facts: Facts, location: string, year: number, allReplaced: boolean): Outcome {
  const work = allReplaced ? RECENT_WORK : "never";
  return applyRules({
    ...facts,
    locations: facts.locations.map((l) => (l.name === location ? { ...l, yearBuilt: year, wiring: work, plumbing: work, roof: work } : l)),
  });
}

/** Neighbouring years with the same outcome, joined into ranges. */
export function yearRanges(facts: Facts, location: string, allReplaced: boolean): YearRange[] {
  const lastYear = yearOf(facts.policyStart) - 1;
  const ranges: YearRange[] = [];
  for (let year = FIRST_YEAR; year <= lastYear; year++) {
    const { desk, status } = outcomeIfBuilt(facts, location, year, allReplaced);
    const last = ranges.at(-1);
    if (last && last.desk === desk && last.status === status) last.to = year;
    else ranges.push({ from: year, to: year, desk, status });
  }
  return ranges;
}
