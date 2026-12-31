// Who may click what. The server calls this before saving any decision (phase 2). Hiding a button is not enough.
import { DESK_NAMES, DESKS } from "./guide.ts";
import type { Decision, Desk, Facts, Outcome, Role } from "./types.ts";
import { valueConfirmed } from "./value.ts";

export function isDesk(role: Role): role is Desk {
  return (DESKS as Role[]).includes(role);
}

function atOrAbove(desk: Desk, needed: Desk): boolean {
  return DESKS.indexOf(desk) >= DESKS.indexOf(needed);
}

/** Returns null if allowed, or a plain sentence saying why not. */
export function whyNotAllowed(role: Role, decision: Decision, reason: string, facts: Facts, outcome: Outcome): string | null {
  if (!isDesk(role)) return "Only an underwriter can decide.";
  if (reason.trim() === "") return "A reason is required.";
  if (decision !== "quote") return null; // decline and refer are open to every underwriter desk, in any status

  if (outcome.status === "HOLD") return "This file is on hold. Settle the open facts before quoting.";
  if (outcome.status === "OUTSIDE" || !outcome.desk) return "This file is outside appetite. Decline it, or refer it as an exception.";
  if (!valueConfirmed(facts)) return "A person must confirm the insured value before anyone can quote.";
  if (!atOrAbove(role, outcome.desk)) return outcome.desk === "cuo" ? "Only the Chief Underwriting Officer can quote this file." : `Only a ${DESK_NAMES[outcome.desk].toLowerCase()} or above can quote this file.`;
  return null;
}

/** What we suggest to the person looking. It always comes from the rules, never from an agent. */
export function recommendation(role: Role, outcome: Outcome): string {
  if (outcome.status === "OUTSIDE") return "Decline";
  if (outcome.status === "HOLD") {
    return `No recommendation yet. Once this is settled, it goes to: ${outcome.possibleDesks.map((d) => DESK_NAMES[d]).join(" or ")}`;
  }
  const canDecide = isDesk(role) && outcome.desk !== null && atOrAbove(role, outcome.desk);
  if (!canDecide) return `Refer to ${DESK_NAMES[outcome.desk!]}`;
  return outcome.status === "EXCEPTION" ? "Exception: your decision" : "Can be quoted";
}
