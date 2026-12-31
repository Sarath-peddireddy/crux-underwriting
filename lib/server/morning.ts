// How every visitor starts: a private set of 8 files that came in before they arrived.
// Four values are already confirmed and one file is already quoted. These are sample actions, and the record says so.
import { randomUUID } from "node:crypto";
import { CASES, SEEDED_POLICY_RECORD } from "../cases/files.ts";
import { confirmation, decisionOn } from "./acts.ts";
import { db } from "./db.ts";
import { loadAll, Refused, toLoaded, type LoadedFile } from "./files.ts";
import { rememberSandbox, sandboxId, toSandbox, type Sandbox, type StoredDocument, type Submission } from "./visit.ts";

/** Minutes between a file coming in and the first saved run. They come in one after the other. */
const CAME_IN: Record<string, number> = { lakefront: 67, tolland: 55, delmar: 52, kessler: 45, ridgeway: 36, benning: 24, orrin: 17, bexley: 10 };
/** Minutes after the last saved run. */
const CONFIRMED_BY_PRIYA: Record<string, number> = { lakefront: 4, ridgeway: 6, benning: 9, bexley: 12 };
const QUOTED_BY_MARCUS = {
  file: "ridgeway", after: 20,
  reason: "Inside the guide and under my limit. One small slip claim. The year built is missing, but the wiring, plumbing and roof were all replaced in 2018, so it changes nothing.",
};

/** Every time comes from the real saved runs, so a file never arrives after it was read, and nobody acts before it was. */
export function morningTimes(runs: { started_at: unknown; finished_at: unknown }[], now = Date.now()) {
  const time = (t: unknown) => new Date(t as string).getTime();
  const first = Math.min(now, ...runs.map((r) => time(r.started_at)));
  const last = Math.max(first, ...runs.map((r) => time(r.finished_at)));
  return {
    cameIn: (id: string) => new Date(first - (CAME_IN[id] ?? 5) * 60_000).toISOString(),
    after: (minutes: number) => new Date(Math.min(now, last + minutes * 60_000)).toISOString(),
  };
}

/** A fresh private set of files. The visitor id carries over, so starting over does not reset the limits. */
export async function newSandbox(visitorId: string): Promise<Sandbox> {
  const sql = db();
  const [originals, everySaved] = await sql.transaction([sql`select file_id, name, sha256 from originals order by name`, sql`select * from runs where is_saved`], { readOnly: true });
  const sandbox: Sandbox = { id: randomUUID(), visitorId, role: "assistant" };
  const files = CASES.map(({ id }) => {
    const submission: Submission = { id: randomUUID(), fileId: id, version: 1, receivedAt: "", confirmed: null, confirmedRun: null, decision: null, cleared: null, question: null, extra: {} };
    return toLoaded(sandbox, submission, originals.filter((o) => o.file_id === id) as unknown as StoredDocument[], [], everySaved, []);
  });
  const shown = everySaved.filter((r) => files.some((f) => f.run?.id === r.id));
  const { cameIn, after } = morningTimes(shown as never);

  const seed = SEEDED_POLICY_RECORD;
  await sql.transaction([
    sql`insert into sandboxes (id, visitor_id) values (${sandbox.id}, ${visitorId})`,
    sql`insert into policy_records (sandbox_id, name, address, broker, created_by, created_at)
        values (${sandbox.id}, ${seed.name}, ${seed.address}, ${seed.broker}, 'already there', ${seed.createdOn})`,
    ...files.flatMap(({ submission: { id, fileId }, documents, broker }) => [
      sql`insert into submissions (id, sandbox_id, file_id, received_at) values (${id}, ${sandbox.id}, ${fileId}, ${cameIn(fileId)})`,
      sql`insert into events (at, sandbox_id, submission_id, kind, who, what) values (${cameIn(fileId)}, ${sandbox.id}, ${id}, 'received', ${broker}, ${`Sent ${documents.length} documents.`})`,
    ]),
    ...files.flatMap((f) => sampleActions(f, after)),
  ]);
  await rememberSandbox(sandbox.id);
  return sandbox;
}

/** The same checks and the same statements as for a visitor. An action that is not allowed is left out. */
function sampleActions(file: LoadedFile, after: (minutes: number) => string) {
  const { fileId } = file.submission;
  const minutes = CONFIRMED_BY_PRIYA[fileId];
  if (minutes === undefined || !file.outcome) return [];
  try {
    const { confirmed, query } = confirmation(file, file.outcome.value, "", { at: after(minutes), sample: true });
    if (fileId !== QUOTED_BY_MARCUS.file) return [query];
    const facts = { ...file.facts!, confirmed };
    const ready: LoadedFile = { ...file, facts, sandbox: { ...file.sandbox, role: "underwriter" }, submission: { ...file.submission, confirmed } };
    return [query, decisionOn(ready, "quote", QUOTED_BY_MARCUS.reason, { at: after(QUOTED_BY_MARCUS.after), sample: true }).query];
  } catch (e) {
    if (e instanceof Refused) return [];
    throw e;
  }
}

/** The visitor's sandbox, or a new one on a first visit. Only API routes may call this, because it sets a cookie. */
export async function currentSandbox(): Promise<Sandbox> {
  const id = await sandboxId();
  const [row] = id ? await db()`select id, visitor_id, role from sandboxes where id = ${id}` : [];
  return row ? toSandbox(row) : newSandbox(randomUUID());
}

/** One trip to the database for a returning visitor. */
export async function openFiles(fileIds: string[]): Promise<{ sandbox: Sandbox; files: LoadedFile[] }> {
  const id = await sandboxId();
  const loaded = (id && await loadAll(id, fileIds)) || await loadAll((await newSandbox(randomUUID())).id, fileIds);
  if (!loaded) throw new Error("The sandbox could not be opened.");
  return loaded;
}
