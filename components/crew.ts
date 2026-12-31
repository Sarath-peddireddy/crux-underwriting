// Who does what on a file, and who is working right now. It only looks at the steps that really happened.
import type { RunStep } from "./view-types.ts";

export interface Worker {
  name: string;
  job: string;
  state: "waiting" | "working" | "done" | "next";
}

const CREW = [
  { name: "Reader", job: "AI. Reads every paper and notes where each detail came from.", did: (who: string) => who.startsWith("Reader") },
  { name: "Second reader", job: "A different AI. Reads the insured value again, without seeing the first answer.", did: (who: string) => who.startsWith("Second reader") },
  { name: "Tarnfield’s guide", job: "Fixed rules, not AI. Checks sources, duplicates, appetite and limits.", did: isCheck },
  { name: "Investigator", job: "AI. Looks for what explains anything in doubt.", did: (who: string) => who.startsWith("Investigator") },
];

/** Everything that is not one of the three agents: the source check, the duplicate check, the guide and the limits. */
function isCheck(who: string): boolean {
  return !["Reader", "Second reader", "Investigator", "Backup"].some((agent) => who.startsWith(agent));
}

export function crewOf(steps: RunStep[], running: boolean, decided = false): Worker[] {
  const agents = CREW.map(({ name, job, did }, i): Worker => {
    const mine = steps.filter((s) => did(s.who));
    const laterStarted = CREW.slice(i + 1).some((c) => c.name === "Investigator" && steps.some((s) => c.did(s.who)));
    if (!running) return { name, job, state: "done" };
    if (mine.length === 0) return { name, job, state: "waiting" };
    // The guide and the investigator take several steps. Between two of them they are still at work.
    const severalSteps = name === "Investigator" || name === "Tarnfield’s guide";
    const working = mine.some((s) => s.state === "working") || (severalSteps && !laterStarted);
    return { name, job, state: working ? "working" : "done" };
  });
  return [...agents, { name: "A person", job: "Confirms the value, asks the broker, decides. Crux never does.", state: running ? "waiting" : decided ? "done" : "next" }];
}

/** The names for the heading: "Reader and Second reader". */
export const workingNow = (steps: RunStep[]): string[] => crewOf(steps, true).filter((w) => w.state === "working").map((w) => w.name);
