// Runs files live through the running app, one run each, and compares what came out with evals/expected.json.
// Usage: npm run try:files -- [address] [files, such as lakefront,orrin, or all] [label]. Saves every result, pass or fail.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import type { RunResult } from "../lib/agents/run.ts";
import { list, score } from "./score.ts";

const base = process.argv[2] ?? "http://localhost:3000";
const { cases } = JSON.parse(readFileSync("evals/expected.json", "utf8"));
const asked = process.argv[3] ?? "all";
const files = asked === "all" ? Object.keys(cases) : asked.split(",");
const sql = neon(process.env.DATABASE_URL!);

async function oneFile(id: string) {
  const want = cases[id];
  let cookie = "";
  const call = async (path: string, body?: object) => {
    const response = await fetch(base + path, { method: body ? "POST" : "GET", headers: { cookie, "content-type": "application/json" }, body: body && JSON.stringify(body) });
    cookie = response.headers.getSetCookie()[0]?.split(";")[0] ?? cookie;
    return response;
  };
  await call("/api/inbox"); // a new visitor
  // Ridgeway starts already quoted, as a sample action, and a decided file is not read again. Only in this test visitor's own private copy, that is cleared.
  const sandbox = cookie.split("=")[1];
  await sql`update submissions set decision = null where sandbox_id = ${sandbox} and file_id = ${id} and (decision->>'sample')::boolean`;
  const begun = Date.now();
  const stream = await call(`/api/files/${id}/run`, {});
  const text = await stream.text(); // the server keeps the stream open until the run ends
  const messages = stream.ok ? text.trim().split("\n").map((l) => JSON.parse(l)) : [];
  const seconds = Math.round((Date.now() - begun) / 100) / 10;
  const last = messages.at(-1);
  const steps = messages.filter((m) => m.type === "step" && m.step.state === "done").map((m) => `[${m.step.who}] ${m.step.text}`);
  if (last?.type !== "done") return { id, passed: false, seconds, runId: null, wrong: [`the run did not finish: ${last?.message ?? text.slice(0, 200)}`], got: null, want, steps, investigation: null, models: [] };

  // What the agents read, and what the same rules make of it.
  const [run] = await sql`select result, versions from runs where id = ${last.runId}`;
  const { investigation } = run.result as RunResult;
  const { got, wrong } = score(run.result as RunResult, want, want.scheduleValue);

  // The page must show this live run, not a saved one.
  const page = await (await call(`/api/files/${id}`)).json();
  if (page.runId !== last.runId || page.saved) wrong.push("the page does not show this live run");
  return { id, passed: wrong.length === 0, seconds, runId: last.runId as string, wrong, got, want, steps, investigation, models: run.versions.models as string[] };
}

const results: Awaited<ReturnType<typeof oneFile>>[] = [];
for (let i = 0; i < files.length; i += 2) {
  // Two at a time, to stay under the free limits of the models.
  for (const r of await Promise.all(files.slice(i, i + 2).map(oneFile))) {
    results.push(r);
    const line = (o: any) => (o ? `${o.status}, ${o.desk ?? "no desk"}, rules ${Array.isArray(o.rules) ? list(o.rules) : o.rules}` : "nothing");
    console.log(`\n${r.passed ? "PASS" : "FAIL"} ${r.id} in ${r.seconds}s, run ${r.runId}\n  expected ${line(r.want)}\n  got      ${line(r.got)}`);
    for (const w of r.wrong) console.log(`  WRONG ${w}`);
    console.log(`  ${r.models.join(". ")}`);
    if (r.investigation) console.log(`  summary: ${r.investigation.summary}\n  question: ${r.investigation.broker_question}\n  rejected: ${r.investigation.rejected.join(" | ") || "none"}`);
  }
}
const at = new Date().toISOString();
const where = base.includes("localhost") ? "laptop" : "public";
mkdirSync("evals/results", { recursive: true });
const path = `evals/results/files-${where}${process.argv[4] ? `-${process.argv[4]}` : ""}-${at.slice(0, 19).replaceAll(":", "-")}.json`;
writeFileSync(path, JSON.stringify({ at, where, results }, null, 2));
console.log(`\n${results.filter((r) => r.passed).length} of ${results.length} passed. Saved to ${path}`);
process.exitCode = results.every((r) => r.passed) ? 0 : 1;
