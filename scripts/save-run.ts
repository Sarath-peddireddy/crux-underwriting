// Marks one real, finished run as the saved run that new visitors see, with its date.
// Usage: npm run run:save -- <run id>. It never creates or changes what a run contains.
import { neon } from "@neondatabase/serverless";

const id = process.argv[2] ?? "";
const sql = neon(process.env.DATABASE_URL!);
const [run] = await sql`select file_id, papers, status, started_at, jsonb_array_length(steps::jsonb) as steps from runs where id = ${id}`;
if (!run) throw new Error("There is no run with that id.");
if (!run.papers) throw new Error("That run did not note which papers it read.");
if (run.status !== "done") throw new Error(`That run is "${run.status}", so it cannot be shown as a saved run.`);

await sql.transaction([
  sql`update runs set is_saved = false where file_id = ${run.file_id} and papers = ${run.papers} and is_saved`,
  sql`update runs set is_saved = true where id = ${id}`,
]);
console.log(`Saved run for ${run.file_id} is now ${id}, a real run from ${new Date(run.started_at).toISOString()} with ${run.steps} steps.`);
