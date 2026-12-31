// A file as the server would load it after a perfect reading, in any state a test needs.
import { applyRules } from "../../lib/rules/engine.ts";
import type { Facts, Outcome } from "../../lib/rules/types.ts";
import type { LoadedFile } from "../../lib/server/files.ts";
import { getCase, perfectFacts } from "./facts.ts";

export const CLASSES: Record<string, string> = {
  lakefront: "self storage", delmar: "commercial printing", ridgeway: "bakery or food processing without frying", kessler: "machine shop",
  benning: "hotel", tolland: "furniture making with spray finishing", bexley: "general warehouse", orrin: "cold storage",
};
const BROKER: Record<string, string> = { delmar: "Halden Brokerage", orrin: "Halden Brokerage" };

/** The rules are asked once for the same facts, because some tests load thousands of files. */
const known = new Map<string, Outcome>();
function outcomeOf(facts: Facts): Outcome {
  const key = JSON.stringify(facts);
  if (!known.has(key)) known.set(key, applyRules(facts));
  return known.get(key)!;
}

export interface Change {
  facts?: Partial<Facts>;
  submission?: object;
  question?: string | null;
  role?: string;
}

export function loaded(id: string, change: Change = {}): LoadedFile {
  const facts = { ...perfectFacts(getCase(id), CLASSES[id]), ...change.facts };
  const submission = { id: "1", fileId: id, version: 1, receivedAt: "2026-12-30T09:05:00Z", confirmed: facts.confirmed, confirmedRun: null, decision: null, cleared: null, question: null, extra: {}, ...change.submission };
  const empty = { value: null, document: "", place: "", quote: "" };
  return {
    sandbox: { id: "s", visitorId: "v", role: change.role ?? "assistant" }, name: id, broker: BROKER[id] ?? "A broker", documents: [], papers: "p", runIsOwn: true, facts, outcome: outcomeOf(facts),
    hasPolicyRecord: false,
    submission,
    saved: submission,
    run: {
      id: "r", submissionId: "1", startedAt: "2026-12-30T10:00:00Z", finishedAt: "", steps: [], versions: { models: [], prompts: [], guide: "1.0" },
      result: {
        fields: [], missing: [], second: { state: "agrees", model: "m", formTotal: null, scheduleTotal: null }, facts,
        investigation: { summary: "", gap: null, broker_question: change.question ?? null, unresolved: [], steps: 1, rejected: [] },
        reading: { instructionsFound: [], formTotal: empty, locations: facts.locations.map((l) => ({ name: l.name, values: [] })) },
      },
    },
  } as unknown as LoadedFile;
}
