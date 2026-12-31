// The evals: the real agents on real documents, with the evals key. It does not go through the website, so it uses none of its live runs.
// Usage: npm run eval -- surprise   each surprise file once
//        npm run eval -- final      8 files and 6 break cases, 3 runs each. Continues where it stopped if it is started again
// Every attempt is saved, pass or fail. If a daily limit is close it pauses. It never skips a run.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
process.env.CRUX_EVALS = "1"; // models.ts then uses the evals key
const { runAgents, failureText } = await import("../lib/agents/run.ts");
const { newUsage } = await import("../lib/agents/models.ts");
const { CASES, SEEDED_POLICY_RECORD } = await import("../lib/cases/files.ts");
const { makeDocuments } = await import("../lib/documents/make.ts");
const { readRows } = await import("../lib/documents/read.ts");
const { findDuplicate } = await import("../lib/rules/clearance.ts");
const { score } = await import("./score.ts");
const { SURPRISES } = await import("./surprise/files.ts");
type Made = { name: string; bytes: Uint8Array }[];

const mode = process.argv[2] === "surprise" ? "surprise" : "final";
const at = new Date().toISOString();

// ---- What to run ----
interface Job { id: string; kind: "file" | "break" | "surprise"; run: number; want: any; value: number; make: () => Promise<Made> }
const jobs: Job[] = [];
if (mode === "surprise") {
  const { cases } = JSON.parse(readFileSync("evals/surprise/expected.json", "utf8"));
  for (const [id, make] of Object.entries(SURPRISES)) jobs.push({ id, kind: "surprise", run: 1, want: cases[id], value: cases[id].value, make });
} else {
  const { cases, breakCases } = JSON.parse(readFileSync("evals/expected.json", "utf8"));
  for (let run = 1; run <= 3; run++) {
    for (const file of CASES) jobs.push({ id: file.id, kind: "file", run, want: cases[file.id], value: cases[file.id].scheduleValue, make: () => makeDocuments(file) });
    for (const b of breakCases) {
      const file = structuredClone(CASES.find((c) => c.id === b.case)!);
      if (b.edit.location) Object.assign(file.locations.find((l) => l.name === b.edit.location)!, b.edit.fields);
      if (b.edit.formTotal) file.formTotal = b.edit.formTotal;
      if (b.edit.removeLossRun) file.lossRun = null;
      if (b.edit.addToNote) file.note.push(b.edit.addToNote);
      const value = file.locations.reduce((sum, l) => sum + l.buildings + l.contents + (l.extraContents?.amount ?? 0) + l.businessIncome, 0);
      jobs.push({ id: b.name, kind: "break", run, want: { ...b, scheduleValue: value, formValue: file.formTotal }, value, make: () => makeDocuments(file) });
    }
  }
}

// ---- Watching the daily limit of the second reader ----
let groqLeft: { requests: number; resetsIn: string } | null = null;
let groqDayLimit = false;
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const response = await realFetch(input, init);
  if (String(input).includes("api.groq.com")) {
    const left = response.headers.get("x-ratelimit-remaining-requests");
    if (left !== null) groqLeft = { requests: Number(left), resetsIn: response.headers.get("x-ratelimit-reset-requests") ?? "" };
    if (response.status === 429 && /per ?day|TPD|RPD/i.test(await response.clone().text())) groqDayLimit = true;
  }
  return response;
};
const pause = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1_000));

// ---- One run ----
async function once(job: Job) {
  const usage = newUsage();
  const begun = Date.now();
  const steps: string[] = [];
  const base = { id: job.id, kind: job.kind, run: job.run, at: new Date().toISOString() };
  const cost = () => ({ seconds: Math.round((Date.now() - begun) / 100) / 10, tokens: usage.calls.reduce((n, c) => n + c.tokens, 0), modelCalls: usage.calls.length, busyAnswers: usage.calls.flatMap((c) => c.retries) });
  try {
    const papers = await Promise.all((await job.make()).map(async ({ name, bytes }) => ({ name, rows: await readRows(name, bytes) })));
    const { result, versions } = await runAgents({
      papers, usage,
      findDuplicate: async (name, address) => {
        const found = findDuplicate([{ ...SEEDED_POLICY_RECORD, sandboxId: "eval", submissionId: "already there" }], { sandboxId: "eval", submissionId: "this", name, address });
        return found && { heldBy: found.broker, cleared: false };
      },
      onRead: async () => {},
      onStep: async (s) => { if (s.state === "done") steps.push(`[${s.who}] ${s.text}`); },
    });
    const scored = score(result, job.want, job.value);
    return { ...base, ending: "finished" as const, passed: scored.wrong.length === 0, ...scored, secondReader: result.second.state, ...cost(), versions, steps, summary: result.investigation.summary, question: result.investigation.broker_question, rejected: result.investigation.rejected, facts: result.facts };
  } catch (error) {
    // A busy model says nothing about Crux, so that run is repeated. Anything else is a real failure.
    const why = failureText(error);
    return { ...base, ending: /heavy use|limit for now/.test(why) ? ("model busy" as const) : ("stopped" as const), passed: false, wrong: [`the run stopped: ${why}`], got: null, passedSilently: false, aboveAuthority: [], valueRead: false, quotes: null, secondReader: null, ...cost(), versions: null, steps };
  }
}
type Attempt = Awaited<ReturnType<typeof once>>;

// ---- The whole pass ----
mkdirSync("evals/results", { recursive: true });
const working = `evals/results/${mode}-pass.json`;
const saved: { at: string; attempts: Attempt[] } = existsSync(working) ? JSON.parse(readFileSync(working, "utf8")) : { at, attempts: [] };
const counts = (a: Attempt) => a.ending !== "model busy" && a.secondReader !== "unavailable";
const isDone = (job: Job) => saved.attempts.some((a) => a.id === job.id && a.run === job.run && counts(a));

const waiting = jobs.filter((j) => !isDone(j));
console.log(`${jobs.length} runs in all, ${jobs.length - waiting.length} already done.`);
async function worker() {
  for (let job = waiting.shift(); job; job = waiting.shift()) {
    for (;;) {
      if (groqDayLimit || (groqLeft && groqLeft.requests <= 2)) {
        console.log(`PAUSED: Groq's daily limit. Requests left: ${groqLeft?.requests}, resets in ${groqLeft?.resetsIn}. Trying again in 10 minutes.`);
        await pause(600);
        groqDayLimit = false;
        groqLeft = null;
      }
      const a = await once(job);
      saved.attempts.push(a);
      writeFileSync(working, JSON.stringify(saved, null, 2));
      console.log(`${a.passed ? "PASS" : a.ending === "model busy" ? "BUSY" : "FAIL"} ${a.id}, run ${a.run}, ${a.seconds}s, ${a.tokens} tokens, groq left ${groqLeft?.requests ?? "?"}${a.wrong.map((w) => `\n     WRONG ${w}`).join("")}`);
      if (counts(a)) break;
      await pause(30);
    }
  }
}
await Promise.all([worker(), worker()]); // two at a time, to stay under the per minute limits

const final = saved.attempts.filter(counts);
const count = (test: (a: Attempt) => boolean) => final.filter(test).length;
console.log(`\n${count((a) => a.passed)} of ${final.length} passed. Wrong value passed silently: ${count((a) => a.passedSilently)}. Quote possible above authority: ${count((a) => a.aboveAuthority.length > 0)}. Repeated because a model was busy or missing: ${saved.attempts.length - final.length}.`);
