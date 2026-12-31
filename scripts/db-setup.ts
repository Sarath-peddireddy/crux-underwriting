// Creates the tables, then proves that events cannot be changed. Run: npm run db:setup
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { CASES } from "../lib/cases/files.ts";
import { makeDocuments } from "../lib/documents/make.ts";
import { fingerprint, readRows } from "../lib/documents/read.ts";

const sql = neon(process.env.DATABASE_URL!);
const statements = readFileSync("db/schema.sql", "utf8").split("--;;");
await sql.transaction(statements.map((s) => sql.query(s)));

const tables = await sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`;
console.log("Tables:", tables.map((t) => t.table_name).join(", "));

// The files as the brokers sent them.
for (const file of CASES) {
  for (const d of await makeDocuments(file)) {
    const rows = JSON.stringify(await readRows(d.name, d.bytes));
    const bytes = Buffer.from(d.bytes).toString("base64");
    const sha = createHash("sha256").update(rows).digest("hex");
    await sql`insert into originals (file_id, name, bytes, rows, sha256) values (${file.id}, ${d.name}, decode(${bytes}, 'base64'), ${rows}, ${sha})
      on conflict (file_id, name) do update set bytes = excluded.bytes, rows = excluded.rows, sha256 = excluded.sha256 where originals.sha256 <> excluded.sha256`;
  }
}
console.log("Original documents:", (await sql`select count(*)::int as n from originals`)[0].n);

// Older saved runs did not note which papers they read. Work it out from the papers themselves.
for (const run of await sql`select id, submission_id from runs where is_saved and papers is null`) {
  const papers = (await sql`select name, sha256 from current_documents where submission_id = ${run.submission_id}`) as { name: string; sha256: string }[];
  await sql`update runs set papers = ${fingerprint(papers)} where id = ${run.id}`;
}

// A real attempt on a real row. The row itself is rolled back with the failed transaction.
async function attempt(name: string, change: string) {
  const visitor = crypto.randomUUID(), sandbox = crypto.randomUUID(), submission = crypto.randomUUID();
  try {
    await sql.transaction([
      sql`insert into sandboxes (id, visitor_id) values (${sandbox}, ${visitor})`,
      sql`insert into submissions (id, sandbox_id, file_id) values (${submission}, ${sandbox}, 'check')`,
      sql`insert into events (sandbox_id, submission_id, kind, who, what) values (${sandbox}, ${submission}, 'check', 'check', 'check')`,
      sql.query(change),
    ]);
    console.log(`FAIL ${name} was allowed`);
    process.exitCode = 1;
  } catch (e) {
    console.log(`ok   ${name} blocked: ${(e as Error).message}`);
  }
}
await attempt("update", "update events set what = 'changed' where kind = 'check'");
await attempt("delete", "delete from events where kind = 'check'");
await attempt("truncate", "truncate events");
