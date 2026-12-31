"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MainButton, Mark, Panel, PlainButton } from "./bits.tsx";
import { crewOf, workingNow, type Worker } from "./crew.ts";
import type { DocumentView, QuestionData, RunStep } from "./view-types.ts";

interface Props {
  documents: DocumentView[];
  steps: RunStep[]; // in the order they happened, streamed from the run
  running: boolean;
  readAt?: string; // when the run shown was made, for example "December 31 at 9:12 AM"
  isOwn: boolean; // the visitor ran it, so it is not the one made before they came
  models?: string[]; // which model did what, in the run shown
  question?: Omit<QuestionData, "sentAt" | "sampleReply">;
  sent?: boolean;
  next?: { href: string; label: string }; // where a person goes from here
  onSampleReply?: () => void; // demo only
  onRun: () => void;
  notReadAgain: string | null; // why there is no live run: a person has decided this file
  onSendQuestion?: () => void;
  extra?: ReactNode; // "Break this file"
}

const LINE = { unread: "", read: "bg-read", missing: "bg-marker" };

export function RunView(props: Props) {
  const { documents, running, question, sent, onSendQuestion, onSampleReply } = props;
  return (
    <>
      <AgentsBox {...props} />
      {question && !running && <div className="mt-6"><AskBroker question={question} sent={sent} onSend={onSendQuestion} onSampleReply={onSampleReply} /></div>}
      <h2 className="mt-8 mb-3 text-xl">The broker’s papers <span className="text-[15px] text-soft">Grey lines have been read by an agent.</span></h2>
      <div className="grid items-start gap-4 md:grid-cols-2">
        {documents.map((d) => (
          <Panel key={d.title} className="px-5 py-5">
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h3 className="text-[17px]">{d.title}</h3>
              {d.href && <a href={d.href} className="text-[15px] text-green underline underline-offset-3 hover:text-ink">Open the original</a>}
            </div>
            <dl className="font-doc text-sm leading-7">
              {d.lines.map((l) => (
                <div key={l.label} className="flex justify-between gap-3">
                  <dt className="text-soft">{l.label}</dt>
                  <dd className={`-mr-1.5 min-w-8 px-1.5 text-right transition-colors duration-300 ${LINE[l.state]}`}>
                    {l.state === "missing" ? "missing" : l.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
        ))}
      </div>
    </>
  );
}

/** Who is working now, and every step so far. It keeps one size, and the newest step is always in view. */
function AgentsBox({ steps, running, readAt, isOwn, models, next, onRun, notReadAgain, extra }: Props) {
  const box = useRef<HTMLElement>(null);
  const seconds = useSeconds(running);
  const now = workingNow(steps);

  // Starting a run brings the box to the top of the screen, so nobody has to look for it.
  useEffect(() => {
    if (running) box.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [running]);

  return (
    <section ref={box} aria-label="What the agents did" className="scroll-mt-4 rounded-panel border border-edge bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-[22px] leading-7 tracking-[-0.01em]" aria-live="polite">
            {!running ? "What Crux did" : now.length === 0 ? "Crux is starting" : `${now.join(" and ")} ${now.length > 1 ? "are" : "is"} working now`}
          </h2>
          <p className="text-soft">
            {running ? `Running live, ${seconds} second${seconds === 1 ? "" : "s"} so far. It usually takes under a minute.` : `${isOwn ? "You ran this live" : "Read"} on ${readAt}.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {extra}
          {notReadAgain && !running ? <p className="max-w-[420px] text-soft">{notReadAgain}</p> : <MainButton className="min-h-11 py-2" onClick={onRun} disabled={running}>{running ? "Running" : isOwn ? "Run it live again" : "Run it live"}</MainButton>}
        </div>
      </div>
      <ol className="grid border-y border-line lg:grid-cols-5">
        {crewOf(steps, running, notReadAgain !== null).map((w) => <WorkerCard key={w.name} worker={w} />)}
      </ol>
      <Steps steps={steps} running={running} />
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-line px-5 py-2 sm:px-6">
        {running ? <p className="text-soft">A person decides when this is done.</p> : (
          <>
            {models && (
              <details className="text-[15px] text-soft">
                <summary className="py-1.5">Which AI models were used</summary>
                <ul className="pb-2 font-doc text-sm leading-6">{models.map((m) => <li key={m}>{m}</li>)}</ul>
              </details>
            )}
            {next && <Link href={next.href} className="py-2 text-[17px] text-green underline underline-offset-3 hover:text-ink">{next.label}</Link>}
          </>
        )}
      </div>
    </section>
  );
}

const STATE_WORDS = { waiting: "Waiting", working: "Working now", done: "Done", next: "Next" };

function WorkerCard({ worker: { name, job, state } }: { worker: Worker }) {
  const working = state === "working";
  return (
    <li className={`border-b border-line px-5 py-2.5 transition-colors duration-300 last:border-b-0 sm:px-6 lg:border-r lg:border-b-0 lg:py-4 lg:last:border-r-0 ${working ? "bg-green text-white" : ""}`}>
      <div className="flex items-baseline justify-between gap-3 lg:block">
        <span className={`flex items-center gap-2 text-[15px] leading-5 max-lg:order-2 ${working ? "" : "text-soft"}`}>
          <span className={`size-2.5 shrink-0 rounded-full ${working ? "animate-pulse bg-white" : state === "done" ? "bg-green" : "border-2 border-edge"}`} />
          {STATE_WORDS[state]}
        </span>
        <span className="text-lg lg:mt-1 lg:block">{name}</span>
      </div>
      <p className={`text-[15px] leading-5 lg:mt-1 ${working ? "" : "text-soft max-lg:hidden"}`}>{job}</p>
    </li>
  );
}

function Steps({ steps, running }: { steps: RunStep[]; running: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  const ran = useRef(false); // an earlier run opens at its first step, a live one follows its newest
  const follow = useRef(true); // off while the person has scrolled up to read something
  const last = steps.at(-1);
  useEffect(() => {
    if (running && steps.length <= 1) follow.current = true;
    if (running) ran.current = true;
    if (ran.current && follow.current) list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [running, steps.length, last?.text]);

  return (
    <div
      ref={list}
      tabIndex={0}
      role="region"
      aria-label={`${steps.length} steps`}
      onScroll={(e) => { const el = e.currentTarget; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
      className="h-[294px] overflow-y-auto overscroll-contain"
    >
      <ol>
        {steps.map((s) => (
          <li key={s.id} className="flex gap-4 border-b border-line px-5 py-3 sm:px-6">
            <span className={`mt-[7px] size-2.5 shrink-0 rounded-full ${s.state === "working" ? "animate-pulse border-2 border-green" : "bg-green"}`} />
            <span className="min-w-0 grow md:flex md:gap-6">
              <span className="block shrink-0 text-soft md:w-[220px]">{s.who}</span>
              <span className={`block text-[17px] ${s.state === "working" ? "text-soft" : ""}`}>{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Seconds since the run began, counted only while it is running. */
function useSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const begun = Date.now();
    setSeconds(0);
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - begun) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}

/** The one question worth asking. A person sends it. */
export function AskBroker({ question, sent, onSend, onSampleReply }: { question: { text: string; why: string; broker: string }; sent?: boolean; onSend?: () => void; onSampleReply?: () => void }) {
  return (
    <Panel className="px-5 py-7 sm:px-8">
      <p className="text-2xl leading-9 tracking-[-0.015em] sm:text-[26px] sm:leading-[38px]">Ask only this: <Mark>{question.text}</Mark></p>
      <p className="mt-3.5 mb-5 text-[17px] text-soft">{question.why}</p>
      {sent ? <p className="text-[17px]">Sent to {question.broker}.</p> : <MainButton onClick={onSend}>Send to {question.broker}</MainButton>}
      {sent && onSampleReply && <PlainButton className="mt-4" onClick={onSampleReply}>Show a sample reply</PlainButton>}
    </Panel>
  );
}
