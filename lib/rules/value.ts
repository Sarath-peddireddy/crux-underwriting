// The insured value: where it comes from, when it is in doubt, and when a person has settled it.
import { MAX_PER_SQFT, MIN_PER_SQFT, SENIOR_LIMIT, UNDERWRITER_LIMIT, VALUE_TOLERANCE } from "./guide.ts";
import { locationTotal, money } from "./helpers.ts";
import type { Desk, Facts, Location, Reason, StatedTotal } from "./types.ts";

/** B1: code adds up the schedule. */
export function scheduleTotal(facts: Facts): number {
  return facts.locations.reduce((sum, l) => sum + locationTotal(l), 0);
}

export function valueSources(facts: Facts): StatedTotal[] {
  return [{ source: "Locations sheet", value: scheduleTotal(facts) }, ...facts.statedTotals];
}

export function highestSource(facts: Facts): number {
  return Math.max(...valueSources(facts).map((s) => s.value));
}

/** D2 */
export function deskForValue(value: number): Desk {
  if (value <= UNDERWRITER_LIMIT) return "underwriter";
  if (value <= SENIOR_LIMIT) return "senior";
  return "cuo";
}

/** B2 and B3: every reason the documents give us to doubt the value. */
export function valueDoubts(facts: Facts): Reason[] {
  const doubts: Reason[] = [];
  const sources = valueSources(facts);
  const values = sources.map((s) => s.value);
  if (Math.max(...values) - Math.min(...values) > VALUE_TOLERANCE) {
    const list = sources.filter((s, i) => i === 0 || s.value !== values[0]).map((s) => `${s.source} ${money(s.value)}`).join(", ");
    doubts.push({ rule: "B2", text: `The insured value does not match: ${list}.` });
  }
  for (const l of doubtfulBuildings(facts)) {
    const perSqft = Math.round(l.buildings / l.sqft);
    doubts.push({
      rule: "B3",
      text: `${l.name} building value is $${perSqft} per sq ft. The usual range is $${MIN_PER_SQFT} to $${MAX_PER_SQFT}.`,
    });
  }
  return doubts;
}

function doubtfulBuildings(facts: Facts): Location[] {
  return facts.locations.filter((l) => {
    const perSqft = l.buildings / l.sqft;
    return perSqft < MIN_PER_SQFT || perSqft > MAX_PER_SQFT;
  });
}

/** Every value the file could turn out to have, while the value is in doubt. */
export function possibleValues(facts: Facts): StatedTotal[] {
  const values = valueSources(facts);
  const doubtful = doubtfulBuildings(facts);
  if (doubtful.length > 0) {
    // Swap each doubtful building value for the bottom, then the top, of the usual range.
    const rest = scheduleTotal(facts) - doubtful.reduce((sum, l) => sum + l.buildings, 0);
    const sqft = doubtful.reduce((sum, l) => sum + l.sqft, 0);
    values.push({ source: `At $${MIN_PER_SQFT} per sq ft`, value: rest + sqft * MIN_PER_SQFT });
    values.push({ source: `At $${MAX_PER_SQFT} per sq ft`, value: rest + sqft * MAX_PER_SQFT });
  }
  return values;
}

/** B8: a figure below the highest source needs a reason. */
export function needsReason(facts: Facts, value: number): boolean {
  return value < highestSource(facts) - VALUE_TOLERANCE;
}

export function valueConfirmed(facts: Facts): boolean {
  if (!facts.confirmed) return false;
  return !needsReason(facts, facts.confirmed.value) || facts.confirmed.reason.trim() !== "";
}

/** B8: the figure that sets the desk. Confirming a lower figure never lowers it. */
export function valueForDesk(facts: Facts): number {
  const confirmed = facts.confirmed && valueConfirmed(facts) ? facts.confirmed.value : 0;
  return Math.max(highestSource(facts), confirmed);
}
