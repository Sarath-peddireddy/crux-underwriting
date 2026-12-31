// The rules applied to one file, assuming every fact that matters has an answer.
// engine.ts decides whether a file is ready for this. crux.ts calls it once per possible answer.
import {
  CLAIMS_YEARS, DESKS, HOTEL_MAX_STOREYS, LARGE_CLAIM_OVER, MIN_YEARS_IN_BUSINESS, NOT_WANTED,
  OLD_BUILDING_BEFORE, PLUMBING_MAX_AGE, REPLACED_WITHIN_YEARS, SPRINKLERS_OVER, STATES,
  TOO_MANY_CLAIMS, WANTED,
} from "./guide.ts";
import { claimSize, money, yearOf, yearsBefore } from "./helpers.ts";
import type { Claim, Desk, Facts, Location, Reason, Replaced, Settled } from "./types.ts";
import { stateName } from "./states.ts";
import { deskForValue } from "./value.ts";

/** A1 and A3. Nothing else can rescue these, so they are checked first. */
export function outsideReasons(facts: Facts): Reason[] {
  const reasons: Reason[] = [];
  for (const l of facts.locations) {
    if (!STATES.includes(l.state)) {
      reasons.push({ rule: "A1", text: `${l.name} is in ${stateName(l.state)}, which is not a state we cover.` });
    }
  }
  if (NOT_WANTED.includes(facts.businessClass)) {
    reasons.push({ rule: "A3", text: `We do not take this kind of business: ${facts.businessClass}.` });
  }
  return reasons;
}

/** Claims inside the 5 year window, from the loss run and any earlier business. */
export function recentClaims(facts: Facts): Claim[] {
  const from = yearsBefore(facts.policyStart, CLAIMS_YEARS);
  const all = [...(facts.lossRun?.claims ?? []), ...(facts.priorRecord?.claims ?? [])];
  return all.filter((c) => c.date >= from);
}

/** C4 */
export function isNewBusiness(facts: Facts): boolean {
  return facts.formedOn > yearsBefore(facts.policyStart, MIN_YEARS_IN_BUSINESS);
}

function age(facts: Facts, year: number): number {
  return yearOf(facts.policyStart) - year;
}

function replacedRecently(facts: Facts, when: Replaced): boolean {
  return typeof when === "number" && age(facts, when) <= REPLACED_WITHIN_YEARS;
}

/** B6: plumbing age counts from the later of year built and last replacement. */
function plumbingAge(facts: Facts, l: Location): number {
  const replaced = typeof l.plumbing === "number" ? l.plumbing : 0;
  return age(facts, Math.max(l.yearBuilt ?? 0, replaced));
}

// If a gap ever reaches these checks it counts against the file, never for it.
function buildingReasons(facts: Facts, l: Location, claims: Claim[]): Reason[] {
  const reasons: Reason[] = [];

  if (facts.businessClass === "hotel" && (l.storeys ?? Infinity) > HOTEL_MAX_STOREYS) {
    reasons.push({ rule: "A4", text: `${l.name} has more than ${HOTEL_MAX_STOREYS} storeys.` });
  }

  if ((l.yearBuilt ?? 0) < OLD_BUILDING_BEFORE) {
    const parts = ["wiring", "plumbing", "roof"] as const;
    const old = parts.filter((part) => !replacedRecently(facts, l[part]));
    if (old.length > 0) {
      reasons.push({
        rule: "B4",
        text: `${l.name} was built before ${OLD_BUILDING_BEFORE}. Not replaced in the last ${REPLACED_WITHIN_YEARS} years: ${old.join(", ")}.`,
      });
    }
  }

  if (l.buildings > SPRINKLERS_OVER && !l.sprinklers) {
    reasons.push({ rule: "B5", text: `${l.name} is worth over ${money(SPRINKLERS_OVER)} and has no sprinklers.` });
  }

  // A water claim with no location could be at any building, so it counts for all of them.
  const hadWaterClaim = claims.some((c) => c.kind === "water damage" && (c.location === null || c.location === l.name));
  if (hadWaterClaim && plumbingAge(facts, l) > PLUMBING_MAX_AGE) {
    reasons.push({ rule: "B6", text: `${l.name} had a water damage claim and its plumbing is over ${PLUMBING_MAX_AGE} years old.` });
  }
  return reasons;
}

function claimReasons(facts: Facts, claims: Claim[]): Reason[] {
  const reasons: Reason[] = [];
  if (claims.length >= TOO_MANY_CLAIMS) {
    reasons.push({ rule: "C2", text: `${claims.length} claims in ${CLAIMS_YEARS} years.` });
  }
  for (const c of claims) {
    if (claimSize(c) > LARGE_CLAIM_OVER) {
      reasons.push({ rule: "C3", text: `One claim of ${money(claimSize(c))}, over ${money(LARGE_CLAIM_OVER)}.` });
    }
  }
  if (isNewBusiness(facts) && (facts.priorRecord?.years ?? 0) < MIN_YEARS_IN_BUSINESS) {
    reasons.push({ rule: "C4", text: `Under ${MIN_YEARS_IN_BUSINESS} years in business. Too new to know.` });
  }
  return reasons;
}

const WITHIN_LIMIT: Record<Desk, string> = { underwriter: "within an underwriter’s limit", senior: "over an underwriter’s limit and within a senior’s", cuo: "over a senior’s limit" };

/** WITHIN or EXCEPTION, and the desk. deskValue is the insured value that sets authority. */
export function settledOutcome(facts: Facts, deskValue: number): Settled {
  const claims = recentClaims(facts);
  const exceptions: Reason[] = [];
  if (!WANTED.includes(facts.businessClass)) {
    exceptions.push({ rule: "A4", text: `The guide does not cover this kind of business: ${facts.businessClass}.` });
  }
  for (const l of facts.locations) exceptions.push(...buildingReasons(facts, l, claims));
  exceptions.push(...claimReasons(facts, claims));

  const valueDesk = deskForValue(deskValue);
  const valueReason = { rule: "D2", text: `At ${money(deskValue)}, this is ${WITHIN_LIMIT[valueDesk]}.` };
  if (exceptions.length === 0) return { status: "WITHIN", desk: valueDesk, reasons: [valueReason] };

  // D3: one desk above, but there is nothing above the last one.
  const oneAbove = DESKS[Math.min(DESKS.indexOf(valueDesk) + 1, DESKS.length - 1)];
  const exceptionReason = { rule: "D3", text: "An exception goes one level above that, up to the Chief Underwriting Officer." };
  return { status: "EXCEPTION", desk: oneAbove, reasons: [...exceptions, valueReason, exceptionReason] };
}
