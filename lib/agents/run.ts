// One run over one file: read, check, read again blind, apply the rules, investigate.
// onStep is called when something really starts and when it really ends. There are no timers here.
import { applyRules } from "../rules/engine.ts";
import { DESK_NAMES, GUIDE_VERSION, UNDERWRITER_LIMIT } from "../rules/guide.ts";
import { money } from "../rules/helpers.ts";
import type { Facts, Outcome, StatedTotal } from "../rules/types.ts";
import { INVESTIGATOR_PROMPT_VERSION, runInvestigator, type Investigation } from "./investigator.ts";
import { ModelError, onBackup, type ModelCall, type Usage } from "./models.ts";
import { AGENTS } from "./names.ts";
import { quoteIsThere, titleOf, type Paper } from "./papers.ts";
import { READER_PROMPT_VERSION, runReader, runSecondReader, SECOND_PROMPT_VERSION } from "./readers.ts";
import { checkReading, factsFrom, type CheckedField, type Reading } from "./reading.ts";

export interface Step {
  id: string;
  text: string;
  who: string;
  state: "working" | "done";
  isCheck: boolean; // listed under "How this was checked"
  time?: StepTime; // once it is done
}

/** Seconds. What is left after model and waiting is our own code and the database. */
export interface StepTime {
  total: number;
  model: number;
  waiting: number; // busy answers, limits, and the pauses before trying again
  retries: string[];
}

export interface SecondCheck {
  state: "agrees" | "disagrees" | "unavailable";
  model: string | null;
  formTotal: number | null;
  scheduleTotal: number | null;
}

export interface RunResult {
  reading: Reading;
  fields: CheckedField[];
  missing: string[];
  second: SecondCheck;
  facts: Facts;
  investigation: Investigation;
}

export interface RunVersions {
  models: string[];
  prompts: string[];
  guide: string;
}

export interface RunInput {
  papers: Paper[];
  usage: Usage;
  /** Reads the policy system for this business. No AI, scoped to one sandbox. */
  findDuplicate: (name: string, address: string) => Promise<Facts["duplicate"]>;
  onStep: (step: Step) => Promise<void>;
  /** Called once the reader is done, so the screen can light up what was read. */
  onRead: (fields: CheckedField[]) => Promise<void>;
}

/** The checks that are not AI, named the way an insurer would name them. "Quote" is avoided, because to them it means a price. */
const CHECKS = { source: "Source check", hidden: "Hidden instruction check", duplicate: "Duplicate check", limits: "Authority limits", backup: "Backup", guide: (rule: string) => `Underwriting guide, rule ${rule}` };

export async function runAgents({ papers, usage, findDuplicate, onStep, onRead }: RunInput): Promise<{ result: RunResult; versions: RunVersions }> {
  let count = 0;
  let toldAboutBackup = false;
  /** Shows a step as working, and returns the function that marks it done. */
  const begin = async (who: string, text: string) => {
    const id = String(++count);
    const begun = Date.now();
    const before = usage.calls.length;
    await onStep({ id, who, text, state: "working", isCheck: false });
    return async (doneText: string, isCheck = false) => {
      const time = timeOf(Date.now() - begun, usage.calls.slice(before).filter((c) => c.agent === who));
      await onStep({ id, who, text: doneText, state: "done", isCheck, time });
      if (onBackup(usage) && !toldAboutBackup) {
        toldAboutBackup = true;
        await onStep({ id: String(++count), who: CHECKS.backup, text: "The main AI was too busy, so a backup AI does the rest of this run.", state: "done", isCheck: true });
      }
    };
  };

  // 1 and 2. Both readers start together. Neither can see the other's answer.
  const readerDone = await begin(AGENTS.reader, `Reading all ${papers.length} documents.`);
  const secondDone = await begin(AGENTS.second, "Reading the insured value separately, without seeing the first answer.");
  const secondAnswer = runSecondReader(usage, papers).catch((e: unknown) => e as Error);

  const reading = await runReader(usage, papers);
  const { fields, missing } = checkReading(reading, papers);
  await onRead(fields);
  await readerDone(`Read all ${papers.length} documents and filled in ${fields.length} details.`, true);

  const quotesDone = await begin(CHECKS.source, "Checking every detail against the papers.");
  const bad = fields.filter((f) => !f.verified);
  await quotesDone(bad.length === 0
    ? `Checked ${fields.length} details against the papers. Each one is really there.`
    : `Checked ${fields.length} details against the papers. ${bad.length} could not be matched: ${bad.map((f) => f.label).join("; ")}.`, true);
  const badValues = bad.filter((f) => f.isValue);
  if (badValues.length > 0) {
    throw new Error(`An insured value figure could not be found where the reader said it was (${badValues.map((f) => f.label).join("; ")}), so this run was stopped.`);
  }

  // Text in a paper that tries to give orders is reported. Nothing acts on it: no agent has a tool that could.
  const orders = reading.instructionsFound.filter((i) => quoteIsThere(papers, i));
  if (orders.length > 0) {
    const done = await begin(CHECKS.hidden, "Checking for text that tries to give orders.");
    await done(`The ${[...new Set(orders.map((o) => titleOf(o.document).toLowerCase()))].join(" and the ")} contains text that tries to give orders. It was reported and ignored.`, true);
  }

  // Compare the two readings of the insured value.
  const firstSchedule = reading.locations.flatMap((l) => l.values).reduce((sum, v) => sum + v.amount, 0);
  const second = compare(await secondAnswer, reading.formTotal.value, firstSchedule);
  await secondDone(secondText(second, papers), true);

  const policyDone = await begin(CHECKS.duplicate, "Looking in the policy system.");
  const duplicate = await findDuplicate(reading.insuredName.value ?? "", reading.address.value ?? "");
  await policyDone(duplicate ? `This business is already in the policy system, sent by ${duplicate.heldBy}.` : "Looked in the policy system. This business is not there yet.", true);

  // 3. The rules decide the status. A second reader who disagrees counts as another source, so rule B2 stops the file.
  const extra: StatedTotal[] = [];
  if (second.state === "disagrees") {
    if (second.formTotal !== null) extra.push({ source: "Second reader, form", value: second.formTotal });
    if (second.scheduleTotal !== null) extra.push({ source: "Second reader, locations sheet", value: second.scheduleTotal });
  }
  const facts = factsFrom(reading, extra, duplicate);
  const outcome = applyRules(facts);
  for (const { rule, text } of outcome.status === "WITHIN" ? [] : oneStepPerRule(outcome)) {
    const done = await begin(CHECKS.guide(rule), "Applying the guide.");
    await done(outcome.status === "HOLD" ? `${text} Stopped until this is settled.` : text);
  }
  if (outcome.status !== "OUTSIDE") {
    const done = await begin(CHECKS.limits, "Checking who can decide.");
    const desks = outcome.possibleDesks.map((d) => DESK_NAMES[d]).join(" or ");
    await done(`${outcome.possibleDesks.length > 1 ? "Depending on the answer, this goes to" : "This goes to"}: ${desks}. An underwriter’s limit is ${money(UNDERWRITER_LIMIT)}.`);
  }

  // 4. The investigator chooses its own tools. Each tool it uses becomes one step.
  const choosing = () => begin(AGENTS.investigator, "Choosing what to check next.");
  let current = await choosing();
  const investigation = await runInvestigator({
    usage, papers, reading, facts, outcome,
    onTool: async (text) => {
      await current(text);
      current = await choosing();
    },
  });
  await current(investigationText(investigation, outcome), true);

  return {
    result: { reading, fields, missing, second, facts, investigation },
    versions: {
      models: [`Reader: ${modelsUsed(usage, AGENTS.reader)}`, `Second reader: ${second.model ?? "not available"}`, `Investigator: ${modelsUsed(usage, AGENTS.investigator)}`],
      prompts: [READER_PROMPT_VERSION, SECOND_PROMPT_VERSION, INVESTIGATOR_PROMPT_VERSION],
      guide: GUIDE_VERSION,
    },
  };
}

/** Four missing building details are one step on screen, not four that say almost the same. */
function oneStepPerRule({ reasons, openFacts }: Outcome): { rule: string; text: string }[] {
  return [...new Set(reasons.map((r) => r.rule))].map((rule) => {
    const same = reasons.filter((r) => r.rule === rule);
    const missing = openFacts.filter((f) => f.about === "building" && f.isCrux).map((f) => f.label);
    return { rule, text: rule === "B7" && same.length > 1 ? `Missing: ${missing.join("; ")}. The answers could change the outcome.` : same.map((r) => r.text).join(" ") };
  });
}

function modelsUsed(usage: Usage, agent: string): string {
  return [...new Set(usage.calls.filter((c) => c.agent === agent && c.used).map((c) => c.used))].join(", then ");
}

function timeOf(total: number, calls: ModelCall[]): StepTime {
  const seconds = (ms: number) => Math.round(ms / 100) / 10;
  const sum = (key: "model" | "waiting") => seconds(calls.reduce((all, c) => all + c[key], 0));
  return { total: seconds(total), model: sum("model"), waiting: sum("waiting"), retries: calls.flatMap((c) => c.retries) };
}

export function compare(answer: Awaited<ReturnType<typeof runSecondReader>> | Error, formTotal: number | null, firstSchedule: number): SecondCheck {
  if (answer instanceof Error) return { state: "unavailable", model: null, formTotal: null, scheduleTotal: null };
  const theirs = {
    formTotal: answer.reading.formTotal.amount,
    scheduleTotal: answer.reading.items.reduce((sum, i) => sum + i.amount, 0),
  };
  const agrees = theirs.formTotal === formTotal && theirs.scheduleTotal === firstSchedule;
  return { state: agrees ? "agrees" : "disagrees", model: answer.model, ...theirs };
}

function secondText(second: SecondCheck, papers: Paper[]): string {
  if (second.state === "unavailable") return "The second reader was not available, so the insured value has been read only once.";
  const sheet = titleOf(papers.find((p) => p.name.startsWith("schedule"))?.name ?? "").toLowerCase();
  const figures = `${second.formTotal === null ? "no total" : money(second.formTotal)} on the form, ${money(second.scheduleTotal ?? 0)} on the ${sheet}`;
  return second.state === "agrees"
    ? `Read the insured value separately, without seeing the first answer. Same result: ${figures}.`
    : `Read the insured value separately and got a different result: ${figures}.`;
}

function investigationText(i: Investigation, outcome: Outcome): string {
  if (i.gap) {
    const places = [...new Set(i.gap.evidence.map((e) => titleOf(e.document).toLowerCase()))].join(" and the ");
    return `Matched the ${money(i.gap.amount)} gap to “${i.gap.item}” at ${i.gap.location}, in the ${places}.`;
  }
  if (outcome.reasons.some((r) => ["B2", "B3"].includes(r.rule))) return "Could not explain the doubt about the insured value from the documents. A person needs to look.";
  if (i.broker_question) return "Wrote one question for the broker. Left everything else alone.";
  if (outcome.openFacts.some((f) => f.isCrux)) return "Could not write a question that asks for what is missing. A person needs to look.";
  return outcome.openFacts.length > 0 ? "Something is missing, but no answer would change the outcome. Not chased." : "Found nothing else in doubt.";
}

/** A plain sentence for the person looking. Never includes provider details. */
export function failureText(error: unknown): string {
  if (error instanceof ModelError) return error.message;
  if (error instanceof Error && !(error instanceof SyntaxError) && error.name !== "ZodError") return error.message;
  return "An agent’s answer could not be used.";
}
