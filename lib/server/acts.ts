// What people do to a file: confirm the value, choose the broker, send the question, decide.
// Every check here runs again on the server, whatever the screen showed.
import { PEOPLE, personLabel } from "../people.ts";
import { applyRules } from "../rules/engine.ts";
import { DESK_NAMES, DESKS, GUIDE_VERSION } from "../rules/guide.ts";
import { longDate, money } from "../rules/helpers.ts";
import { isDesk, recommendation, whyNotAllowed } from "../rules/permissions.ts";
import type { Decision, Facts, Outcome } from "../rules/types.ts";
import { needsReason, valueConfirmed, valueSources } from "../rules/value.ts";
import { db } from "./db.ts";
import { figuresIn, Refused, type LoadedFile } from "./files.ts";
import type { Sandbox, SavedConfirmation, SavedDecision, Submission } from "./visit.ts";

/** What was known, kept with the decision. The record is drawn from this, never from today's values. */
function snapshot(file: LoadedFile, facts: Facts, outcome: Outcome) {
  return {
    name: file.name, broker: file.broker, facts, outcome, guideVersion: GUIDE_VERSION,
    fields: file.run!.result.fields, investigation: file.run!.result.investigation, second: file.run!.result.second,
    run: { id: file.run!.id, startedAt: file.run!.startedAt, versions: file.run!.versions, saved: !file.runIsOwn },
    documents: file.documents.map(({ name, sha256 }) => ({ name, sha256, version: file.submission.version })),
    confirmed: file.submission.confirmed, cleared: file.submission.cleared, question: file.submission.question, extra: file.submission.extra,
  };
}
export type Snapshot = ReturnType<typeof snapshot>;

/** When something was done. Sample actions happened before the visitor arrived, and always say so. */
export interface When {
  at: string;
  sample?: boolean;
}
const now = (): When => ({ at: new Date().toISOString() });

/** Checks a confirmation, and returns the one statement that saves it: confirmation, policy record and audit entries, or nothing. */
export function confirmation(file: LoadedFile, value: number, reason: string, when: When) {
  const { sandbox, submission, run, facts } = file;
  if (!run || !facts) throw new Refused("The agents have not read this file yet.");
  if (sandbox.role === "compliance") throw new Refused("Compliance can read everything, but cannot confirm a value.");
  if (isDecided(file)) throw new Refused("This file has already been decided.");
  if (submission.confirmed) throw new Refused("A person has already confirmed the value.");
  if (facts.duplicate && !facts.duplicate.cleared) throw new Refused("This business is already in the policy system. Decide which broker holds it first.");
  if (!valueSources(facts).some((s) => s.value === value)) throw new Refused("That value is not in the documents.");

  const confirmed: SavedConfirmation = { value, by: PEOPLE[sandbox.role].name, role: sandbox.role, reason: reason.trim(), figures: figuresIn(facts), version: submission.version, ...when };
  const after: Facts = { ...facts, confirmed };
  if (!valueConfirmed(after)) throw new Refused("A reason is required to confirm the lower value.");
  const outcome = applyRules(after);
  const { reading } = run.result;
  const record = file.hasPolicyRecord ? "The policy record already exists, so a person changes it there." : "";
  const what = `Confirmed ${money(value)}${record ? `. ${record}` : " and created the policy record."}${needsReason(facts, value) ? ` Reason: “${confirmed.reason}”` : ""}`;
  const mark = JSON.stringify({ sample: Boolean(when.sample) });

  const query = db()`
    with done as (
      update submissions set confirmed = ${JSON.stringify(confirmed)}, confirmed_run = ${run.id}
      where id = ${submission.id} and coalesce(confirmed->>'at', '') = ${file.saved.confirmed?.at ?? ""} returning id, sandbox_id
    ), policy as (
      insert into policy_records (sandbox_id, submission_id, name, address, broker, insured_value, created_by, created_at)
      select sandbox_id, id, ${reading.insuredName.value}, ${reading.address.value}, ${file.broker}, ${value}, ${confirmed.by}, ${when.at}::timestamptz from done where not ${file.hasPolicyRecord}
    )
    insert into events (at, sandbox_id, submission_id, run_id, kind, who, by_person, what, data)
    select ${when.at}::timestamptz, done.sandbox_id, done.id, ${run.id}::uuid, e.kind, e.who, e.by_person, e.what, e.data::jsonb from done, (values
      (1, 'basis', 'Crux', false, ${file.runIsOwn ? "Used the live run above." : `Used Crux’s reading of ${longDate(run.startedAt.slice(0, 10))}, on the same documents. ${run.steps.at(-1)?.text ?? ""}`}, ${mark}),
      (2, 'confirmed', ${personLabel(sandbox.role)}, true, ${what}, ${JSON.stringify({ confirmed, sources: valueSources(facts), sample: Boolean(when.sample) })}),
      (3, 'rule', 'Authority limits', false, ${outcome.desk ? `This file goes to: ${DESK_NAMES[outcome.desk]}.` : outcome.reasons.map((r) => r.text).join(" ")}, ${mark})
    ) as e(n, kind, who, by_person, what, data) order by e.n
    returning id`;
  return { confirmed, query };
}

export async function confirmValue(file: LoadedFile, runId: string, value: number, reason: string): Promise<void> {
  if (file.run && file.run.id !== runId) throw new Refused("A newer run has finished since you opened this page. Reload to see it.");
  if ((await confirmation(file, value, reason, now()).query).length === 0) throw new Refused("A person has already confirmed the value.");
}

export function mustBeOpen({ sandbox, submission }: LoadedFile) {
  if (sandbox.role === "compliance") throw new Refused("Compliance can read everything, but cannot change anything.");
  if (submission.decision && submission.decision.decision !== "refer") throw new Refused("This file has already been decided.");
}

/** D1: a person decides that this broker holds the business. */
export async function clearDuplicate(file: LoadedFile, reason: string): Promise<void> {
  mustBeOpen(file);
  const { sandbox, submission, facts } = file;
  if (!facts?.duplicate) throw new Refused("There is no possible duplicate to settle on this file.");
  if (submission.cleared) throw new Refused("Someone has already settled this.");
  if (reason.trim() === "") throw new Refused("A reason is required.");
  const cleared = { by: PEOPLE[sandbox.role].name, role: sandbox.role, reason: reason.trim(), at: new Date().toISOString() };
  await actOnce(file, "cleared", cleared, `Decided that ${file.broker} holds this business, not ${facts.duplicate.heldBy}. Reason: “${cleared.reason}”`);
}

/** A person sends the one question. Sending is simulated. */
export async function sendQuestion(file: LoadedFile, text: string): Promise<void> {
  mustBeOpen(file);
  if (file.submission.question) throw new Refused("The question has already been sent.");
  const { sandbox } = file;
  await actOnce(file, "question", { by: PEOPLE[sandbox.role].name, role: sandbox.role, text, version: file.submission.version, at: new Date().toISOString() }, `Sent one question to ${file.broker}: “${text}”`);
}

/** Saves something a person did and its audit entry together, and only if nobody did it a moment ago. */
async function actOnce({ sandbox, submission, saved }: LoadedFile, column: "cleared" | "question", value: object, what: string): Promise<void> {
  const rows = await db().query(`
    with done as (update submissions set ${column} = $1::jsonb where id = $2 and coalesce(${column}->>'at', '') = $6 returning id, sandbox_id)
    insert into events (sandbox_id, submission_id, kind, who, by_person, what) select sandbox_id, id, $3, $4, true, $5 from done returning id`,
    [JSON.stringify(value), submission.id, column, personLabel(sandbox.role), what, saved[column]?.at ?? ""]);
  if (rows.length === 0) throw new Refused("Someone else did this a moment ago.");
}

/** Quoted or declined. A referred file is not decided yet: it waits for a higher desk. */
export const isDecided = (file: { submission: Pick<Submission, "decision"> }) => Boolean(file.submission.decision && file.submission.decision.decision !== "refer");

export const NOT_READ_AGAIN = "This file is already decided, so the agents do not read it again. Open another file to run one live.";

/** A referred file is still open, but only for a higher desk. A quote or decline is final. */
export function isClosedFor(decision: SavedDecision | null, role: Sandbox["role"]): boolean {
  if (!decision) return false;
  if (decision.decision !== "refer") return true;
  return !(isDesk(role) && isDesk(decision.role) && DESKS.indexOf(role) > DESKS.indexOf(decision.role));
}

const PAST: Record<Decision, string> = { quote: "Quoted", decline: "Declined", refer: "Referred" };

/** Checks a decision, and returns the one statement that saves it with everything known at that moment. */
export function decisionOn(file: LoadedFile, decision: Decision, reason: string, when: When) {
  const { sandbox, submission, facts, outcome } = file;
  if (!facts || !outcome) throw new Refused("The agents have not read this file yet.");
  const refused = whyNotAllowed(sandbox.role, decision, reason, facts, outcome);
  if (refused) throw new Refused(refused);
  if (isClosedFor(submission.decision, sandbox.role)) throw new Refused("This file has already been decided.");

  const saved: SavedDecision = { decision, by: PEOPLE[sandbox.role].name, role: sandbox.role, reason: reason.trim(), ...when };
  const data = { ...snapshot(file, facts, outcome), decision: saved, recommendation: recommendation(sandbox.role, outcome), sample: Boolean(when.sample) };
  const query = db()`
    with done as (
      update submissions set decision = ${JSON.stringify(saved)}
      where id = ${submission.id} and coalesce(decision->>'at', '') = ${submission.decision?.at ?? ""} returning id, sandbox_id
    )
    insert into events (at, sandbox_id, submission_id, run_id, kind, who, by_person, what, data)
    select ${when.at}::timestamptz, sandbox_id, id, ${file.run!.id}::uuid, 'decision', ${personLabel(sandbox.role)}, true, ${`${PAST[decision]}, with a reason.`}, ${JSON.stringify(data)}::jsonb from done
    returning id`;
  return { saved, query };
}

export async function decide(file: LoadedFile, decision: Decision, reason: string): Promise<void> {
  if ((await decisionOn(file, decision, reason, now()).query).length === 0) throw new Refused("Someone else decided this file a moment ago.");
}
