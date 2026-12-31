"use client";
import { useId, useMemo, useState, type ReactNode } from "react";
import type { Decision, Facts, Role } from "../lib/rules/types.ts";
import { yearOf } from "../lib/rules/helpers.ts";
import { FIRST_YEAR, outcomeIfBuilt, yearRanges } from "../lib/try-year.ts";
import { FieldTable, MainButton, Marked, Panel, PlainButton } from "./bits.tsx";
import { DESK_SENTENCES, type DecisionData, type SwitchTo } from "./view-types.ts";

const CHOICES: { id: Decision; title: string; detail: string; button: string; past: string }[] = [
  { id: "quote", title: "Quote", detail: "Offer terms to the broker.", button: "Quote this file", past: "quoted" },
  { id: "refer", title: "Refer", detail: "Send to someone with higher authority.", button: "Refer this file", past: "referred" },
  { id: "decline", title: "Decline", detail: "Say no to the broker.", button: "Decline this file", past: "declined" },
];

interface Props {
  data: DecisionData;
  onDecide: (decision: Decision, reason: string) => Promise<void>; // the server calls whyNotAllowed() again before saving
  onSwitchRole?: (role: Role) => void;
  ask?: ReactNode; // the one question for the broker, right under the fact it is about
  onSampleReply?: () => void; // demo only: adds a broker reply as a new document and runs the agents again
}

export function DecisionView({ data, onDecide, onSwitchRole, ask, onSampleReply }: Props) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-6">
        <Panel className="px-5 py-7 sm:p-8">
          {data.crux ? (
            <>
              <h2 className="text-[26px] leading-9 tracking-[-0.018em] sm:text-[30px] sm:leading-[42px]"><Marked text={data.crux.title} /></h2>
              <p className="mt-2.5 max-w-[700px] text-[17px] text-soft">{data.crux.why}</p>
            </>
          ) : (
            <h2 className="text-[26px] leading-9 tracking-[-0.018em] sm:text-[30px] sm:leading-[42px]">Nothing is left open on this file.</h2>
          )}
          {data.tryYear && <TryYear key={data.tryYear.startAt} {...data.tryYear} />}
        </Panel>
        {ask}
        <FieldTable title="What we know" fields={data.fields} />
      </div>
      <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
        {data.broker && (
          <section className={`rounded-panel px-7 py-6 ${data.broker.state === "waiting" ? "bg-ask" : "bg-leaf"}`}>
            <h2 className="text-xl">{data.broker.title}</h2>
            <p className={`mt-2 ${data.broker.state === "replied" ? "font-doc text-sm leading-6" : ""}`}>{data.broker.text}</p>
            {data.broker.meaning && <p className="mt-3">{data.broker.meaning}</p>}
            {data.broker.state === "waiting" && onSampleReply && <PlainButton className="mt-4" onClick={onSampleReply}>Show a sample reply</PlainButton>}
          </section>
        )}
        {data.decided ? (
          <section className="rounded-panel bg-green p-7 text-white">
            <h2 className="text-[26px] leading-8">{data.decided.by} {CHOICES.find((c) => c.id === data.decided!.decision)!.past} this file</h2>
            <p className="mt-2.5">On {data.decided.at}. Saved with the reason and everything known at that moment.</p>
            {data.decided.sample && <p className="mt-2.5">This is a sample action, done before you arrived.</p>}
          </section>
        ) : data.switchTo?.instead ? (
          <Panel className="p-7">
            <h2 className="text-[26px] leading-8 tracking-[-0.015em]">Your role cannot decide</h2>
            <p className="mt-1.5 text-soft">The guide says: {data.recommendation}</p>
            <SwitchRole to={data.switchTo} onSwitch={onSwitchRole} />
          </Panel>
        ) : (
          <Decide data={data} onDecide={onDecide} />
        )}
        {data.switchTo && !data.switchTo.instead && <Panel className="px-7 pt-2 pb-7"><SwitchRole to={data.switchTo} onSwitch={onSwitchRole} /></Panel>}
        {data.decided && data.switchTo?.instead && <Panel className="px-7 pt-2 pb-7"><SwitchRole to={data.switchTo} onSwitch={onSwitchRole} /></Panel>}
      </aside>
    </div>
  );
}

/** One clear way on when this role cannot act. */
export function SwitchRole({ to, onSwitch }: { to: SwitchTo; onSwitch?: (role: Role) => void }) {
  return (
    <>
      <p className="mt-4 mb-4 text-[17px]">{to.why}</p>
      <MainButton className="w-full" onClick={() => onSwitch?.(to.role)}>{to.label}</MainButton>
    </>
  );
}

function TryYear({ facts, location, startAt }: { facts: Facts; location: string; startAt: number }) {
  const [year, setYear] = useState(startAt);
  const [replaced, setReplaced] = useState(false);
  const id = useId();
  const lastYear = yearOf(facts.policyStart) - 1;
  const ranges = useMemo(() => yearRanges(facts, location, replaced), [facts, location, replaced]);
  const now = outcomeIfBuilt(facts, location, year, replaced);
  const years = lastYear - FIRST_YEAR + 1;

  return (
    <div className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
        <label htmlFor={id} className="text-[17px]">Try a year: <span className="text-[22px]">{year}</span></label>
        <label className="flex items-center gap-2.5">
          <input type="checkbox" checked={replaced} onChange={(e) => setReplaced(e.target.checked)} className="size-5" />
          Pipes, wiring and roof replaced recently
        </label>
      </div>
      <input id={id} type="range" min={FIRST_YEAR} max={lastYear} value={year} onChange={(e) => setYear(Number(e.target.value))} className="h-8 w-full" />
      <div className="mt-1 flex gap-0.5 overflow-hidden rounded-control">
        {ranges.map((r) => {
          const here = year >= r.from && year <= r.to;
          return (
            <div key={r.from} className="min-w-0" style={{ width: `${((r.to - r.from + 1) / years) * 100}%` }}>
              <div className={`h-20 px-3 py-3 text-[17px] leading-[22px] transition-colors duration-200 sm:px-4.5 ${here ? "bg-green text-white" : "bg-read text-[#5c5850]"}`}>
                {r.desk ? DESK_SENTENCES[r.desk] : "On hold"}
              </div>
              <div className="mt-2 text-[15px] text-soft">{r.from}</div>
            </div>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-4 text-xl leading-7 tracking-[-0.01em]">
        Built in {year}, {replaced ? "all replaced recently" : "nothing replaced"}: {now.status === "EXCEPTION" ? "an exception to the guide. " : "inside the guide. "}
        {now.desk && `${DESK_SENTENCES[now.desk]}.`}
      </p>
    </div>
  );
}

/** Nothing is preselected, and no decision is saved without a reason. */
function Decide({ data, onDecide }: Pick<Props, "data" | "onDecide">) {
  const [picked, setPicked] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const id = useId();
  const choice = CHOICES.find((c) => c.id === picked && !data.blocked[c.id]);

  async function decide() {
    if (!choice) return;
    setSaving(true);
    setProblem(null);
    try {
      await onDecide(choice.id, reason.trim());
    } catch {
      setProblem("This was not saved. Try again.");
    }
    setSaving(false);
  }

  return (
    <Panel className="p-7">
      <h2 className="text-[26px] leading-8 tracking-[-0.015em]">Your decision</h2>
      <p className="mt-1.5 mb-4 text-soft">The guide says: {data.recommendation}</p>
      {CHOICES.map((c) => {
        const blocked = data.blocked[c.id];
        return (
          <label key={c.id} className={`flex gap-3.5 border-t border-line py-4 ${blocked ? "cursor-not-allowed text-soft" : ""}`}>
            <input type="radio" name="decision" disabled={Boolean(blocked)} checked={choice?.id === c.id} onChange={() => setPicked(c.id)} className="mt-1 size-5 shrink-0" />
            <span>
              <span className="block text-xl leading-7">{c.title}</span>
              <span className="block text-soft">{blocked ?? c.detail}</span>
            </span>
          </label>
        );
      })}
      <label htmlFor={id} className="block border-t border-line pt-3.5">Your reason, kept in the record</label>
      <textarea id={id} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-2 mb-3 w-full rounded-control border border-soft bg-white p-2.5" />
      <MainButton className="w-full" onClick={decide} disabled={!choice || reason.trim() === "" || saving}>
        {!choice ? "Choose, and give a reason" : reason.trim() === "" ? "Add a reason" : saving ? "Saving" : choice.button}
      </MainButton>
      {problem && <p role="alert" className="mt-3 text-rust">{problem}</p>}
    </Panel>
  );
}
