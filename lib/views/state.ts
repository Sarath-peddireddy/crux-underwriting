// Where a file stands. The header, the label, the inbox group and the clock all come from this one answer.
import type { Mood } from "../../components/view-types.ts";
import type { Desk } from "../rules/types.ts";
import { valueConfirmed, valueDoubts } from "../rules/value.ts";
import { isDecided } from "../server/acts.ts";
import type { LoadedFile } from "../server/files.ts";

export const A_DESK: Record<Desk, string> = { underwriter: "an underwriter", senior: "a senior underwriter", cuo: "the Chief Underwriting Officer" };

export interface FileState {
  mood: Mood; // also the inbox group
  label: string;
  ready: string; // the "Ready to decide" clock
}

const needsYou = (what: string): FileState => ({ mood: "stopped", label: `Needs you: ${what}`, ready: "No, waiting on us" });

export function stateOf(file: Pick<LoadedFile, "facts" | "outcome" | "submission" | "run">): FileState {
  const { facts, outcome, submission, run } = file;
  if (isDecided(file)) return { mood: "decided", label: "Decided", ready: "Decided" };
  if (!facts || !outcome) return needsYou("run the agents");
  if (outcome.status === "OUTSIDE") return { mood: "outside", label: "Outside appetite", ready: "Only to decline" };

  // Things we must do come before things the broker must do.
  if (facts.duplicate && !facts.duplicate.cleared) return needsYou("choose the broker");
  if (!valueConfirmed(facts) && valueDoubts(facts).length > 0) return needsYou("settle the insured value");
  if (outcome.status === "HOLD") {
    if (submission.question) return { mood: "ask", label: "Waiting on the broker", ready: "No, waiting on the broker" };
    return needsYou(run?.result.investigation.broker_question ? "send one question" : "a fact is missing");
  }
  // A file is ready only when a person has confirmed its value.
  if (!valueConfirmed(facts)) return needsYou("confirm the value");
  return { mood: "ready", label: "Ready to decide", ready: `Yes, waiting for ${A_DESK[outcome.desk!]}` };
}
