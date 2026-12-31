// Starting, saving and finding agent runs, and the daily limits.
import { randomUUID } from "node:crypto";
import { failureText, runAgents, type RunResult, type RunVersions, type Step } from "../agents/run.ts";
import { newUsage } from "../agents/models.ts";
import type { CheckedField } from "../agents/reading.ts";
import { findDuplicate, type PolicyRecord } from "../rules/clearance.ts";
import type { Facts } from "../rules/types.ts";
import { db } from "./db.ts";
import type { Sandbox, StoredDocument, Submission } from "./visit.ts";

export const RUNS_PER_VISITOR = 10;
export const RUNS_FOR_EVERYONE = 40;

export interface Run {
  id: string;
  submissionId: string;
  startedAt: string;
  finishedAt: string;
  steps: Step[];
  result: RunResult;
  versions: RunVersions;
}

// Laptop testing and the public site share one database, so they are counted apart.
const source = () => (process.env.VERCEL ? "public" : "laptop");

/** Returns a run id, or a sentence saying which limit was reached. papers is the fingerprint of what will be read. */
export async function startRun(sandbox: Sandbox, submission: Submission, papers: string): Promise<{ id: string } | { limit: string }> {
  const sql = db();
  const id = randomUUID();
  // The lock makes visitors queue for a moment, so two at once cannot both take the last run.
  const [, counts, started] = await sql.transaction([
    sql`select pg_advisory_xact_lock(7201)`,
    sql`select count(*)::int as everyone, (count(*) filter (where visitor_id = ${sandbox.visitorId}))::int as mine
        from runs where source = ${source()} and started_at > now() - interval '24 hours'`,
    sql`insert into runs (id, submission_id, visitor_id, source, file_id, version, papers)
        select ${id}, ${submission.id}, ${sandbox.visitorId}, ${source()}, ${submission.fileId}, ${submission.version}, ${papers}
        where (select count(*) from runs where source = ${source()} and started_at > now() - interval '24 hours') < ${RUNS_FOR_EVERYONE}
          and (select count(*) from runs where source = ${source()} and started_at > now() - interval '24 hours' and visitor_id = ${sandbox.visitorId}) < ${RUNS_PER_VISITOR}
        returning id`,
  ]);
  if (started.length > 0) return { id };
  return {
    limit: counts[0].mine >= RUNS_PER_VISITOR
      ? `You have used your ${RUNS_PER_VISITOR} live runs for the last 24 hours.`
      : `All ${RUNS_FOR_EVERYONE} live runs for the last 24 hours have been used, by everyone together.`,
  };
}

export function toPolicyRecord(r: Record<string, any>): PolicyRecord {
  return {
    sandboxId: r.sandbox_id, submissionId: r.submission_id ?? "already there", name: r.name, address: r.address, broker: r.broker,
    createdOn: new Date(r.created_at).toISOString().slice(0, 10),
  };
}

/** D1, inside one sandbox only. */
export function duplicateIn(records: PolicyRecord[], submission: Submission, sandbox: Sandbox, name: string, address: string): Facts["duplicate"] {
  const match = findDuplicate(records, { sandboxId: sandbox.id, submissionId: submission.id, name, address });
  return match && { heldBy: match.broker, cleared: submission.cleared !== null };
}

/** Runs the agents. Every finished step is saved before the next one starts, both on the run and in the record. */
export async function doRun(
  runId: string, sandbox: Sandbox, submission: Submission, documents: StoredDocument[],
  onStep: (step: Step) => void, onRead: (fields: CheckedField[]) => void,
): Promise<{ failed: string | null }> {
  const sql = db();
  const steps: Step[] = [];
  const usage = newUsage();
  const tokens = () => usage.calls.reduce((sum, c) => sum + c.tokens, 0);
  const log = (who: string, what: string) => sql`insert into events (sandbox_id, submission_id, run_id, kind, who, what)
    values (${sandbox.id}, ${submission.id}, ${runId}, 'step', ${who}, ${what})`;
  try {
    const { result, versions } = await runAgents({
      papers: documents.map(({ name, rows }) => ({ name, rows })),
      usage,
      findDuplicate: async (name, address) =>
        duplicateIn((await sql`select * from policy_records where sandbox_id = ${sandbox.id}`).map(toPolicyRecord), submission, sandbox, name, address),
      onRead: async (fields) => onRead(fields),
      onStep: async (step) => {
        if (step.state === "done") {
          steps.push(step);
          steps.sort((a, b) => Number(a.id) - Number(b.id)); // in the order they started
          await sql.transaction([sql`update runs set steps = ${JSON.stringify(steps)} where id = ${runId}`, log(step.who, step.text)]);
        }
        onStep(step);
      },
    });
    await sql`update runs set status = 'done', finished_at = now(), result = ${JSON.stringify(result)}, versions = ${JSON.stringify(versions)},
      tokens = ${tokens()}, model_calls = ${usage.calls.length} where id = ${runId}`;
    return { failed: null };
  } catch (error) {
    const failed = failureText(error);
    await sql.transaction([
      sql`update runs set status = 'failed', finished_at = now(), error = ${failed}, tokens = ${tokens()}, model_calls = ${usage.calls.length} where id = ${runId}`,
      log("Crux", `The run stopped before it finished. ${failed}`),
    ]);
    return { failed };
  }
}

export function toRun(r: Record<string, any>): Run {
  return {
    id: r.id, submissionId: r.submission_id, startedAt: new Date(r.started_at).toISOString(), finishedAt: new Date(r.finished_at).toISOString(),
    steps: r.steps, result: r.result, versions: r.versions,
  };
}
