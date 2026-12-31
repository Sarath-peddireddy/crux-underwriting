// Runs Kessler through the running app, like a visitor would, and checks what really happened.
// Usage: npm run try:kessler -- [address] [number of runs] [label for the results file]. Needs the app running. Saves every result, pass or fail.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const count = Number(process.argv[3] ?? 3);
const want = JSON.parse(readFileSync("evals/expected.json", "utf8")).cases.kessler;
const money = (n: number | null) => (n === null ? "none" : `$${n / 1_000_000}m`);

async function oneRun(number: number) {
  let cookie = "";
  const call = async (path: string, body?: object) => {
    const response = await fetch(base + path, {
      method: body ? "POST" : "GET", headers: { cookie, "content-type": "application/json" }, body: body && JSON.stringify(body),
    });
    cookie = response.headers.getSetCookie()[0]?.split(";")[0] ?? cookie;
    return response;
  };
  await call("/api/inbox"); // a new visitor with a new sandbox

  const begun = Date.now();
  const stream = await call("/api/files/kessler/run", {});
  const steps: { after: number; who: string; text: string; time: { total: number; model: number; waiting: number; retries: string[] } }[] = [];
  let ending = `The server answered ${stream.status}.`, runId: string | null = null, rest = "";
  if (stream.ok) {
    ending = "The stream ended early.";
    const decoder = new TextDecoder();
    for await (const chunk of stream.body!) {
      const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
      rest = lines.pop()!;
      for (const line of lines.filter(Boolean)) {
        const m = JSON.parse(line);
        if (m.type === "step" && m.step.state === "done") steps.push({ after: Math.round((Date.now() - begun) / 100) / 10, who: m.step.who, text: m.step.text, time: m.step.time });
        if (m.type === "failed") ending = m.message;
        if (m.type === "done") { ending = "finished"; runId = m.runId; }
      }
    }
  }
  const seconds = Math.round((Date.now() - begun) / 100) / 10;

  // What a person would now see, and what the server refuses.
  const file = await (await call("/api/files/kessler")).json();
  const check = file.valueCheck;
  const total = check?.parts.reduce((sum: number, p: { value: number }) => sum + p.value, 0) ?? null;
  const gap = check?.parts.find((p: { isGap?: boolean }) => p.isGap) ?? null;
  await call("/api/role", { role: "senior" });
  const quote = await call("/api/files/kessler/decide", { decision: "quote", reason: "Trying to quote before the value is confirmed" });
  const lower = await call("/api/files/kessler/confirm", { runId: file.runId, value: want.formValue, reason: "" });

  // If there is no live result, the page must show a saved one with its date, never an unlabelled one.
  const shown = file.runId === null ? "nothing" : file.saved ? `a saved run, labelled ${file.saved.from}` : "this live run";
  const checks = {
    "the run finished, and is what the page shows": ending === "finished" && file.runId === runId && !file.saved,
    "found $9.6m on the form": check?.formValue === want.formValue,
    "added the locations up to $10.7m": total === want.scheduleValue,
    "matched the gap to the new CNC line": gap?.value === want.scheduleValue - want.formValue && /CNC/.test(gap.label),
    "stopped, waiting for a person": file.header.mood === "stopped" && file.confirmed === false && check?.confirmed === null,
    "refused a quote before the value was confirmed": quote.status === 400,
    "refused the lower value without a reason": lower.status === 400,
  };
  const passed = Object.values(checks).every(Boolean);
  console.log(`\nRun ${number}: ${passed ? "PASS" : "FAIL"} in ${seconds}s. ${ending === "finished" ? "" : ending}`);
  for (const s of steps) {
    const { model, waiting, retries } = s.time ?? { model: 0, waiting: 0, retries: [] };
    console.log(`  ${String(s.after).padStart(5)}s  [${s.who}] ${s.text}${model + waiting > 0 ? `  (model ${model}s, waiting ${waiting}s${retries.length > 0 ? `: ${retries.join(", ")}` : ""})` : ""}`);
  }
  for (const [name, ok] of Object.entries(checks)) console.log(`  ${ok ? "ok  " : "FAIL"} ${name}`);
  console.log(`  The page shows ${shown}. ${ending === "finished" ? file.working.models.join(". ") : ""}`);
  console.log(`  Form ${money(check?.formValue ?? null)}, locations ${money(total)}, gap ${gap ? `${money(gap.value)} = ${gap.label}` : "not explained"}`);
  if (!quote.ok) console.log(`  Quote refused with: ${(await quote.json()).message}`);
  return { number, passed, seconds, ending, shown, models: file.working.models, runId, checks, steps, explain: check?.explain, brokerDraft: check?.brokerDraft, evidence: check?.evidence };
}

const results = [];
for (let i = 1; i <= count; i++) results.push(await oneRun(i));
const at = new Date().toISOString();
mkdirSync("evals/results", { recursive: true });
const path = `evals/results/kessler-${base.includes("localhost") ? "laptop" : "public"}${process.argv[4] ? `-${process.argv[4]}` : ""}-${at.slice(0, 19).replaceAll(":", "-")}.json`;
writeFileSync(path, JSON.stringify({ at, where: base.includes("localhost") ? "laptop" : "public", results }, null, 2));
console.log(`\n${results.filter((r) => r.passed).length} of ${count} passed. Saved to ${path}`);
process.exitCode = results.every((r) => r.passed) ? 0 : 1;
