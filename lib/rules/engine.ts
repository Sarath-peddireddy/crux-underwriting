// The front door to the rules. Give it the facts, get the outcome. There is no AI anywhere in this folder.
import { claimsHistoryMissing, claimsNeededFrom, findCrux } from "./crux.ts";
import { longDate, money } from "./helpers.ts";
import { isNewBusiness, outsideReasons, recentClaims } from "./settled.ts";
import type { Facts, OpenFact, Outcome, Reason } from "./types.ts";
import { highestSource, needsReason, valueConfirmed, valueDoubts } from "./value.ts";

export function applyRules(facts: Facts): Outcome {
  const confirmed = facts.confirmed && valueConfirmed(facts) ? facts.confirmed.value : null;
  const value = confirmed ?? highestSource(facts);
  const notes = notesFor(facts);

  // 1. Outside appetite. Nothing else can rescue it, so nothing is chased.
  const outside = outsideReasons(facts);
  if (outside.length > 0) {
    return { status: "OUTSIDE", desk: null, possibleDesks: [], value, reasons: outside, notes, openFacts: [] };
  }

  // 2. Anything that must be settled first.
  const { openFacts, possibleDesks, ifNothingHolds } = findCrux(facts);
  const holds = holdReasons(facts, openFacts);
  if (holds.length > 0) {
    return { status: "HOLD", desk: null, possibleDesks, value, reasons: holds, notes, openFacts };
  }

  // 3. Ready. Any gap still open gives the same outcome whatever the answer.
  const { status, desk, reasons } = ifNothingHolds;
  return { status, desk, possibleDesks: [desk], value, reasons, notes, openFacts };
}

function holdReasons(facts: Facts, openFacts: OpenFact[]): Reason[] {
  const reasons: Reason[] = [];

  if (facts.duplicate && !facts.duplicate.cleared) {
    reasons.push({
      rule: "D1",
      text: `This business is already in the policy system, sent by ${facts.duplicate.heldBy}. A person decides which broker holds it.`,
    });
  }

  if (!valueConfirmed(facts)) {
    reasons.push(...valueDoubts(facts));
    if (facts.confirmed) {
      reasons.push({ rule: "B8", text: "The lower figure was chosen without a reason, so the value is not confirmed." });
    }
  }

  if (claimsHistoryMissing(facts)) {
    const have = facts.lossRun ? `The loss run only starts on ${longDate(facts.lossRun.coversFrom)}.` : "There is no loss run.";
    reasons.push({ rule: "C1", text: `Claims history is needed from ${longDate(claimsNeededFrom(facts))}. ${have}` });
  }

  // B7 holds the file only when crux logic shows the answer matters.
  for (const f of openFacts) {
    if (f.about === "building" && f.isCrux) {
      reasons.push({ rule: "B7", text: `${f.label}: missing, and the answer could change the outcome.` });
    }
  }
  return reasons;
}

/** Things a person should see that did not cause the status. */
function notesFor(facts: Facts): Reason[] {
  const notes: Reason[] = [];
  const claims = recentClaims(facts);

  if (!claimsHistoryMissing(facts) && facts.formClaimCount !== null && facts.formClaimCount !== claims.length) {
    notes.push({
      rule: "C5",
      text: `Claims do not match. Form: ${facts.formClaimCount}. Loss run: ${claims.length}. The loss run is used.`,
    });
  }
  if (isNewBusiness(facts) && claims.length === 0) {
    notes.push({ rule: "C4", text: `No claims, but the business only started on ${longDate(facts.formedOn)}. That is little history, not a clean record.` });
  }
  if (facts.confirmed && valueConfirmed(facts) && needsReason(facts, facts.confirmed.value)) {
    notes.push({
      rule: "B8",
      text: `${facts.confirmed.by} confirmed ${money(facts.confirmed.value)}, below the ${money(highestSource(facts))} in the documents. Who decides is still set by the higher figure until the broker sends a corrected document.`,
    });
  }
  return notes;
}
