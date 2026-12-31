// Loading a visitor's files. What people do to them is in acts.ts.
import { CASES } from "../cases/files.ts";
import { BROKERS } from "../documents/brokers.ts";
import { fingerprint } from "../documents/read.ts";
import type { PolicyRecord } from "../rules/clearance.ts";
import { applyRules } from "../rules/engine.ts";
import type { Facts, Outcome } from "../rules/types.ts";
import { valueSources } from "../rules/value.ts";
import type { Snapshot } from "./acts.ts";
import { db } from "./db.ts";
import { duplicateIn, toPolicyRecord, toRun, type Run } from "./runs.ts";
import { toSandbox, toSubmission, type Sandbox, type SavedDecision, type StoredDocument, type Submission } from "./visit.ts";

export interface LoadedFile {
  sandbox: Sandbox;
  submission: Submission; // what counts for the papers as they are now
  saved: Submission; // the same, exactly as stored
  hasPolicyRecord: boolean;
  name: string;
  broker: string;
  documents: StoredDocument[];
  papers: string; // fingerprint of those documents
  run: Run | null;
  runIsOwn: boolean;
  facts: Facts | null;
  outcome: Outcome | null;
}

/** A sentence the person should see, such as "A reason is required." */
export class Refused extends Error {}

/** "Kessler Machine Shop, Inc." becomes "Kessler Machine Shop". */
export const shortName = (name: string) => name.replace(/,?\s+(inc|llc|ltd|corp|company|co)\.?$/i, "");

/** This visitor's files, with everything the screens need, in one trip to the database. null if there is no such sandbox. */
export async function loadAll(id: string, fileIds: string[]): Promise<{ sandbox: Sandbox; files: LoadedFile[] } | null> {
  const sql = db();
  const [sandboxes, submissions, documents, ownRuns, savedRuns, records] = await sql.transaction([
    sql`select id, visitor_id, role from sandboxes where id = ${id}`,
    sql`select * from submissions where sandbox_id = ${id} and file_id = any(${fileIds})`,
    sql`select submission_id, name, rows, sha256 from current_documents where sandbox_id = ${id} and file_id = any(${fileIds}) order by name`,
    // The run a person confirmed, and this visitor's latest finished run on each set of papers.
    sql`select distinct on (s.id, r.papers, r.id = s.confirmed_run) s.id as for_submission, r.* from submissions s
        join runs r on r.id = s.confirmed_run or (r.submission_id = s.id and r.status = 'done')
        where s.sandbox_id = ${id} and s.file_id = any(${fileIds})
        order by s.id, r.papers, r.id = s.confirmed_run, r.started_at desc`,
    sql`select * from runs where is_saved and file_id = any(${fileIds})`,
    sql`select * from policy_records where sandbox_id = ${id}`,
  ], { readOnly: true });
  if (sandboxes.length === 0) return null;
  const sandbox = toSandbox(sandboxes[0]);
  const policyRecords = records.map(toPolicyRecord);

  const files = submissions.map((row): LoadedFile => {
    const papers = documents.filter((d) => d.submission_id === row.id) as unknown as StoredDocument[];
    return toLoaded(sandbox, toSubmission(row), papers, ownRuns.filter((r) => r.for_submission === row.id), savedRuns, policyRecords);
  });
  return { sandbox, files: fileIds.flatMap((f) => files.find((x) => x.submission.fileId === f) ?? []) };
}

/** Puts one file together: its papers, the run to show, and the facts that run found. */
export function toLoaded(sandbox: Sandbox, saved: Submission, documents: StoredDocument[], ownRuns: Record<string, any>[], savedRuns: Record<string, any>[], policyRecords: PolicyRecord[]): LoadedFile {
  const email = CASES.find((c) => c.id === saved.fileId)!; // who sent it, and about whom. Not the answers.
  const papers = fingerprint(documents);
  // A run counts only if it read exactly these papers. The visitor's own newest run comes first.
  const same = ownRuns.filter((r) => r.papers === papers);
  const mine = same.filter((r) => r.submission_id === saved.id).sort((a, b) => Number(new Date(b.started_at)) - Number(new Date(a.started_at)));
  const found = mine[0] ?? same.find((r) => r.id === saved.confirmedRun) ?? savedRuns.find((r) => r.file_id === saved.fileId && r.papers === papers);
  const run = found ? toRun(found) : null;

  // A confirmation holds only while the papers give the figures that person saw. A question counts only for the papers it was about.
  const read = run?.result.facts;
  const confirmed = saved.confirmed && read && figuresIn(read).join() === saved.confirmed.figures.join() ? saved.confirmed : null;
  const submission = { ...saved, confirmed, question: saved.question?.version === saved.version ? saved.question : null };
  const facts: Facts | null = read ? {
    ...read,
    confirmed,
    // Looked up now, in this sandbox. A saved run was made in another one.
    duplicate: duplicateIn(policyRecords, submission, sandbox, run!.result.reading.insuredName.value ?? "", run!.result.reading.address.value ?? ""),
  } : null;
  return {
    sandbox, submission, saved, name: shortName(email.insured.name), broker: BROKERS[email.broker].name, documents, papers,
    hasPolicyRecord: policyRecords.some((r) => r.submissionId === saved.id),
    run, runIsOwn: run?.submissionId === saved.id, facts, outcome: facts && applyRules(facts),
  };
}

/** Every different insured value the papers give, lowest first. */
export const figuresIn = (facts: Facts) => [...new Set(valueSources(facts).map((s) => s.value))].sort((a, b) => a - b);

export interface SavedEvent {
  id: string;
  at: string;
  kind: string;
  who: string;
  byPerson: boolean;
  what: string;
  sample: boolean; // done for the demonstration, before the visitor arrived
  data: (Snapshot & { decision: SavedDecision; recommendation: string }) | null;
}

export async function getEvents(submission: Submission): Promise<SavedEvent[]> {
  const rows = await db()`select id, at, kind, who, by_person, what, case when kind = 'decision' then data end as data, coalesce(data->>'sample', '') = 'true' as sample
    from events where submission_id = ${submission.id} order by id`;
  return rows.map((e) => ({ id: String(e.id), at: new Date(e.at).toISOString(), kind: e.kind, who: e.who, byPerson: e.by_person, what: e.what, sample: e.sample, data: e.data }));
}
