// New papers on a file: a broker's reply, or a change made to test it. The agents read them again from the start.
import { createHash } from "node:crypto";
import type { Change } from "../../components/view-types.ts";
import { CASES } from "../cases/files.ts";
import { applyChange, describeChange } from "../documents/change.ts";
import { makeDocuments, makeReply } from "../documents/make.ts";
import { fingerprint, readRows } from "../documents/read.ts";
import { personLabel } from "../people.ts";
import { breakSnapshot } from "../views/file-view.ts";
import { db } from "./db.ts";
import { mustBeOpen } from "./acts.ts";
import { Refused, type LoadedFile } from "./files.ts";
import { startRun } from "./runs.ts";
import type { Extra, StoredDocument } from "./visit.ts";

interface NewPapers {
  file: LoadedFile; // the same file, now with the new papers
  runId: string;
  undo: () => Promise<string>;
}

export async function addSampleReply(file: LoadedFile): Promise<NewPapers | { limit: string }> {
  mustBeOpen(file);
  const sent = CASES.find((c) => c.id === file.submission.fileId)!;
  if (!sent.sampleReply) throw new Refused("There is no sample reply for this file.");
  if (!file.submission.question) throw new Refused("Send the question first.");
  if (file.submission.extra.reply) throw new Refused("The reply is already here.");
  if (file.submission.extra.change) throw new Refused("Put the original papers back first.");
  return newPapers(file, { reply: true }, { who: file.broker, byPerson: false, what: "Replied. This sample reply was added as a new document, and the agents read everything again." });
}

export async function changePapers(file: LoadedFile, change: Change): Promise<NewPapers | { limit: string }> {
  mustBeOpen(file);
  const { submission, sandbox } = file;
  mayStillTest(file);
  if (!file.outcome) throw new Refused("The agents have not read this file yet.");
  const extra: Extra = {
    reply: submission.extra.reply, change,
    base: submission.extra.base ?? submission.version,
    before: submission.extra.before ?? breakSnapshot(file),
    question: submission.extra.change ? submission.extra.question : file.saved.question,
  };
  return newPapers(file, extra, { who: personLabel(sandbox.role), byPerson: true, what: `Test: ${describeChange(change)} The agents read the changed papers again.` });
}

/** Once a person has decided, or confirmed a value on changed papers, the test is over. */
export const testIsOver = ({ submission }: LoadedFile) =>
  submission.decision !== null || Boolean(submission.extra.change && submission.confirmed?.version === submission.version);
function mayStillTest(file: LoadedFile) {
  if (testIsOver(file)) throw new Refused("A person has already acted on these papers. Use “Start over” for a fresh copy.");
}

export async function putBack(file: LoadedFile): Promise<void> {
  mustBeOpen(file);
  const { extra, id, version } = file.submission;
  if (!extra.change || !extra.base) throw new Refused("These are the original papers.");
  mayStillTest(file);
  await db()`with done as (update submissions set version = ${extra.base}, extra = ${JSON.stringify({ reply: extra.reply })}, question = ${extra.question ? JSON.stringify(extra.question) : null}::jsonb where id = ${id} and version = ${version} returning id, sandbox_id)
    insert into events (sandbox_id, submission_id, kind, who, by_person, what)
    select sandbox_id, id, 'papers', ${personLabel(file.sandbox.role)}, true, 'Test ended: put the original papers back.' from done`;
}

/** The limit is checked first, so a file is never left with papers nobody read. */
async function newPapers(file: LoadedFile, extra: Extra, event: { who: string; byPerson: boolean; what: string }): Promise<NewPapers | { limit: string }> {
  const { submission, sandbox } = file;
  const sent = CASES.find((c) => c.id === submission.fileId)!;
  const made = await makeDocuments(extra.change ? applyChange(sent, extra.change) : sent);
  if (extra.reply) made.push(await makeReply(sent));
  const documents = (await Promise.all(made.map(async ({ name, bytes }) => {
    const rows = await readRows(name, bytes);
    return { name, bytes, rows, sha256: createHash("sha256").update(JSON.stringify(rows)).digest("hex") };
  }))).sort((a, b) => (a.name < b.name ? -1 : 1));
  const papers = fingerprint(documents);

  const sql = db();
  const [{ next }] = await sql`select greatest(max(version), ${submission.version}) + 1 as next from documents where submission_id = ${submission.id}`;
  const changed = { ...submission, version: next as number, extra };
  const started = await startRun(sandbox, changed, papers);
  if ("limit" in started) return started;

  await sql.transaction([
    ...documents.map((d) => sql`insert into documents (submission_id, version, name, bytes, rows, sha256)
      values (${submission.id}, ${next}, ${d.name}, decode(${Buffer.from(d.bytes).toString("base64")}, 'base64'), ${JSON.stringify(d.rows)}, ${d.sha256})`),
    sql`update submissions set version = ${next}, extra = ${JSON.stringify(extra)} where id = ${submission.id}`,
    sql`insert into events (sandbox_id, submission_id, kind, who, by_person, what) values (${sandbox.id}, ${submission.id}, 'papers', ${event.who}, ${event.byPerson}, ${event.what})`,
  ]);

  /** If the agents could not read the new papers, and no saved run did either, the file goes back to how it was. */
  const undo = async () => {
    const [saved] = await sql`select 1 as yes from runs where is_saved and file_id = ${submission.fileId} and papers = ${papers}`;
    if (saved) return "";
    await sql.transaction([
      sql`update submissions set version = ${submission.version}, extra = ${JSON.stringify(submission.extra)} where id = ${submission.id} and version = ${next}`,
      sql`insert into events (sandbox_id, submission_id, kind, who, what) values (${sandbox.id}, ${submission.id}, 'papers', 'Crux', 'The new papers could not be read, so the papers from before are back.')`,
    ]);
    return "The papers from before are back.";
  };
  const stored: StoredDocument[] = documents.map(({ name, rows, sha256 }) => ({ name, rows, sha256 }));
  return { file: { ...file, submission: changed, documents: stored, papers }, runId: started.id, undo };
}
