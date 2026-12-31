"use client";
import { useEffect, useRef, useState } from "react";
import { MainButton, PlainButton } from "../../../../components/bits.tsx";
import { BreakFile } from "../../../../components/break-file.tsx";
import { RunView } from "../../../../components/run-view.tsx";
import type { DocumentView, RunStep } from "../../../../components/view-types.ts";
import { Notice } from "../../../notice.tsx";
import { FileFrame, type FileData, type Tools } from "../frame.tsx";

export default function WorkingPage() {
  return <FileFrame>{(data, tools) => <Working data={data} tools={tools} />}</FileFrame>;
}

type Message =
  | { type: "documents"; documents: DocumentView[] }
  | { type: "step"; step: RunStep }
  | { type: "done" }
  | { type: "failed"; message: string; papersBack: boolean };

function Working({ data, tools }: { data: FileData; tools: Tools }) {
  const [running, setRunning] = useState(false);
  const [breaking, setBreaking] = useState(Boolean(data.breakFile?.result));
  const [live, setLive] = useState<{ documents: DocumentView[]; steps: RunStep[] } | null>(null);

  /** Shows each message from the server as it arrives. Nothing here is on a timer. newPapers: a change or a reply to add first. */
  async function run(newPapers?: object) {
    tools.say(null);
    setRunning(true);
    setLive({ documents: data.working.documents.map((d) => ({ ...d, lines: d.lines.map((l) => ({ ...l, state: "unread" })) })), steps: [] });
    let problem: string | null = null;
    let finished = false;
    let papersBack = false;
    try {
      const response = await fetch(`/api/files/${tools.id}/${newPapers ? "papers" : "run"}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(newPapers ?? {}) });
      if (!response.ok || !response.body) throw new Error((await response.json()).message);
      await readLines(response.body, (line) => {
        const message = JSON.parse(line) as Message;
        if (message.type === "documents") setLive((now) => ({ steps: now?.steps ?? [], documents: message.documents }));
        if (message.type === "step") setLive((now) => ({ documents: now?.documents ?? [], steps: withStep(now?.steps ?? [], message.step) }));
        if (message.type === "failed") [problem, papersBack] = [message.message, message.papersBack];
        if (message.type === "done") finished = true;
      });
      if (!finished && !problem) problem = "The connection was lost before the run finished.";
    } catch (e) {
      problem = e instanceof Error && e.message ? e.message : "The run could not start.";
    }
    await tools.reload();
    if (problem) tools.say(`${problem}${papersBack ? "" : data.saved || data.working.ranAt ? " So you still see the earlier result, with its date below." : ""}`);
    setLive(null);
    setRunning(false);
  }

  // "Run it live" and "Show a sample reply" on another screen lead here and start the run once.
  const started = useRef(false);
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search);
    if (started.current || !(asked.has("live") || asked.has("reply"))) return;
    started.current = true;
    window.history.replaceState(null, "", window.location.pathname);
    if (!data.working.notReadAgain) void run(asked.has("reply") ? { kind: "reply" } : undefined);
  });

  if (!live && !data.runId) {
    return <><Notice>The agents have not read this file yet.</Notice><MainButton onClick={() => run()}>Read it now, live</MainButton></>;
  }
  const { documents, steps } = live ?? data.working;
  const { question } = data;
  return (
    <>
    {data.breakFile && breaking && (
      <BreakFile {...data.breakFile} running={running} onClose={() => setBreaking(false)} onChange={(change) => run(change)} onPutBack={() => void tools.act("papers", { kind: "putBack" }).catch(() => {})} />
    )}
    <RunView
      documents={documents}
      steps={steps}
      running={running}
      readAt={data.saved?.from ?? data.working.ranAt ?? undefined}
      isOwn={!data.saved}
      next={nextFor(tools.id, data)}
      extra={data.breakFile && !breaking && <PlainButton onClick={() => setBreaking(true)} disabled={running}>Try to fool it</PlainButton>}
      models={data.working.models}
      notReadAgain={data.working.notReadAgain}
      onRun={() => run()}
      question={question ?? undefined}
      sent={Boolean(question?.sentAt)}
      onSendQuestion={() => void tools.act("ask").catch(() => {})}
      onSampleReply={question?.sampleReply ? () => run({ kind: "reply" }) : undefined}
    />
    </>
  );
}

/** Where a person goes once the agents are done. Nothing, if the one question to send is already on this page. */
function nextFor(id: string, { header, question, duplicate }: FileData): { href: string; label: string } | undefined {
  if (question && !question.sentAt) return undefined;
  if (header.mood === "stopped") return { href: `/files/${id}`, label: duplicate && !duplicate.cleared ? "Next: choose the broker" : "Next: check the insured value" };
  return { href: `/files/${id}/decision`, label: header.mood === "decided" ? "See the decision" : "Next: go to the decision" };
}

/** Adds a step, or updates it if it is already in the list. */
function withStep(steps: RunStep[], step: RunStep): RunStep[] {
  return steps.some((s) => s.id === step.id) ? steps.map((s) => (s.id === step.id ? step : s)) : [...steps, step];
}

async function readLines(body: ReadableStream<Uint8Array>, onLine: (line: string) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (rest + decoder.decode(value, { stream: true })).split("\n");
    rest = lines.pop()!;
    lines.filter(Boolean).forEach(onLine);
  }
}
