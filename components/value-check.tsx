"use client";
import { useId, useState, type CSSProperties } from "react";
import { money } from "../lib/rules/helpers.ts";
import { FieldTable, MainButton, Mark, Marked, Panel, PlainButton, SourceLink } from "./bits.tsx";
import type { Role } from "../lib/rules/types.ts";
import { SwitchRole } from "./decision.tsx";
import type { ValueCheckData } from "./view-types.ts";

interface Props {
  data: ValueCheckData;
  onConfirm: (value: number, reason: string) => Promise<void>; // the server checks it again, then creates the policy record
  onSwitchRole?: (role: Role) => void;
}

export function ValueCheck({ data, onConfirm, onSwitchRole }: Props) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <div className="flex min-w-0 flex-[999_1_600px] flex-col gap-6">
        <Panel className="px-5 py-7 sm:p-8">
          <h2 className="max-w-[760px] text-[26px] leading-8 tracking-[-0.018em] sm:text-[32px] sm:leading-10">{data.headline}</h2>
          <p className="mt-3 max-w-[720px] text-lg text-soft">{data.explain}</p>
          <ValueBars data={data} />
        </Panel>
        {data.evidence.length > 0 && (
          <div className="grid gap-4 md:grid-cols-3">
            {data.evidence.map((e) => (
              <Panel key={e.title} className="flex flex-col gap-3.5 p-5">
                <h3 className="text-[17px]">{e.title}</h3>
                <div className="grow font-doc text-sm leading-6">
                  {e.lines.map((l, i) => (
                    <div key={i} className={`-mx-1.5 flex justify-between gap-2 px-1.5 ${l.marked ? "bg-marker" : ""}`}>
                      <span><Marked text={l.text} /></span>
                      {l.amount && <span>{l.amount}</span>}
                    </div>
                  ))}
                </div>
                <SourceLink source={e.source} />
              </Panel>
            ))}
          </div>
        )}
        <FieldTable title="Everything else is filled in" fields={data.fields} />
      </div>
      <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
        {data.confirmed ? (
          <section className="rounded-panel bg-leaf p-7">
            <h2 className="text-[26px] leading-8 tracking-[-0.015em]">{data.confirmed.by} confirmed {money(data.confirmed.value)}</h2>
            <p className="mt-2.5">The policy record is created. {data.confirmed.next}</p>
          </section>
        ) : (
          <ChooseValue data={data} onConfirm={onConfirm} />
        )}
        {data.switchTo && !data.confirmed && (
          <Panel className="px-7 pt-2 pb-7"><SwitchRole to={data.switchTo} onSwitch={onSwitchRole} /></Panel>
        )}
        {data.brokerDraft && <BrokerDraft text={data.brokerDraft} />}
        <section className="px-1 sm:px-7">
          <h2 className="mb-3 text-xl">How this was checked</h2>
          <ul className="flex flex-col gap-3">{data.checks.map((c) => <li key={c}>{c}</li>)}</ul>
        </section>
      </aside>
    </div>
  );
}

/** The form and the schedule on one scale, with the authority limit drawn through both. */
function ValueBars({ data }: { data: ValueCheckData }) {
  const total = data.parts.reduce((sum, p) => sum + p.value, 0);
  const agrees = data.formValue === null || Math.abs(data.formValue - total) <= 1_000;
  // One item explains the whole difference: show it as the piece that sticks out past the form.
  const extra = data.parts.filter((p) => p.isGap);
  const explained = data.formValue !== null && extra.length === 1 && Math.abs(total - extra[0].value - data.formValue) <= 1_000 ? extra[0] : null;
  const scale = Math.max(total, data.formValue ?? 0, data.limit?.value ?? 0) * 1.12;
  const width = (n: number) => `${(n / scale) * 100}%`;
  const share = (p: { value: number }) => `${(p.value / total) * 100}%`;

  return (
    <div className="mt-8">
      <div className={`relative ${data.limit ? "pt-12 sm:pt-10" : ""}`}>
        {data.limit && (
          <>
            <div className="absolute top-0 left-0 pr-3 text-right text-[15px] leading-5 text-soft" style={{ width: width(data.limit.value) }}>{data.limit.below}</div>
            <div className="absolute top-0 pl-3 text-[15px] leading-5" style={{ left: width(data.limit.value) }}>{data.limit.above}</div>
            <div aria-hidden className="absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-rust" style={{ left: width(data.limit.value) }} />
          </>
        )}
        {!agrees && data.formValue !== null && (
          <>
            <div className="mb-2">Application form</div>
            <div className="mb-6 flex h-15 items-center rounded-[3px] bg-green px-4 font-doc text-xl text-white" style={{ width: width(data.formValue) }}>{money(data.formValue)}</div>
          </>
        )}
        <div className="mb-2 flex flex-wrap gap-x-3">
          <span>{agrees ? `Form and locations sheet agree: ${money(total)}` : `Locations sheet, added up: ${money(total)}`}</span>
        </div>
        {explained && data.formValue !== null ? (
          <div className="flex h-15">
            <div className="flex items-center rounded-l-[3px] bg-green px-4 font-doc text-xl text-white" style={{ width: width(data.formValue) }}>{money(data.formValue)}</div>
            <div className="rounded-r-[3px] bg-marker" style={{ width: width(explained.value) }} />
          </div>
        ) : (
        <div className="flex h-15 text-lg text-white" style={{ width: width(total) }}>
          {data.parts.map((p, i) => (
            <div key={i} className={`flex min-w-0 items-center border-r-2 border-white ${p.isGap ? "justify-end bg-marker pr-1.5 text-ink" : "bg-green pl-2 sm:pl-4"}`} style={{ width: share(p) }}>
              <span className={p.value / total < 0.15 ? "hidden text-base lg:inline" : ""}>{p.isGap ? money(p.value).slice(1) : money(p.value)}</span>
            </div>
          ))}
        </div>
        )}
      </div>
      {explained && data.formValue !== null ? (
        <>
          <div className="mt-2 flex justify-end lg:justify-start"><p className="lg:ml-(--from)" style={{ "--from": width(data.formValue) } as CSSProperties}><Mark>+ {money(explained.value)}, {explained.label}</Mark></p></div>
          <p className="mt-4 text-soft">Without it, both papers say {money(data.formValue)}: {data.parts.filter((p) => !p.isGap).map((p) => `${p.label} ${money(p.value)}`).join(", ")}.</p>
        </>
      ) : (
      <>
      {/* Wide screens: names under each piece. Small screens: a short list, because the pieces are too thin. */}
      <div className="mt-2 hidden text-[15px] leading-5 lg:flex" style={{ width: width(total) }}>
        {data.parts.map((p, i) => <div key={i} className={`min-w-0 pr-1 ${p.isGap ? "" : "text-soft"}`} style={{ width: share(p) }}>{p.label}</div>)}
      </div>
      <ul className="mt-3 lg:hidden">
        {data.parts.map((p, i) => <li key={i} className="flex justify-between gap-4 py-0.5"><span>{p.isGap ? <Mark>{p.label}</Mark> : p.label}</span><span>{money(p.value)}</span></li>)}
      </ul>
      </>
      )}
    </div>
  );
}

/** Nothing is preselected. A default would be a decision nobody made. */
function ChooseValue({ data, onConfirm }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const reasonId = useId();

  const option = data.options.find((o) => o.value === picked);
  const reasonMissing = Boolean(option?.needsReason) && reason.trim() === "";

  async function confirm() {
    if (picked === null) return;
    setSaving(true);
    setProblem(null);
    try {
      await onConfirm(picked, reason.trim());
    } catch {
      setProblem("This was not saved. Try again.");
    }
    setSaving(false);
  }

  return (
    <Panel className="p-7">
      <h2 className="mb-4 text-[26px] leading-8 tracking-[-0.015em]">{data.options.length > 1 ? "Which value is right?" : "Is this value right?"}</h2>
      {data.options.map((o) => (
        <label key={o.value} className="flex gap-3.5 border-t border-line py-4">
          <input type="radio" name="value" checked={picked === o.value} onChange={() => setPicked(o.value)} className="mt-1 size-5 shrink-0" />
          <span>
            <span className="block text-[22px] leading-7">{money(o.value)}</span>
            <span className="block text-soft">{o.detail}</span>
          </span>
        </label>
      ))}
      {option?.needsReason && (
        <div className="mb-4 rounded-md bg-quiet p-4">
          <label htmlFor={reasonId}>Why is the lower value right?</label>
          <textarea id={reasonId} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-2 w-full rounded-control border border-soft bg-white p-2.5" />
          <p className="mt-1 text-[15px] leading-[22px]">This does not lower who must decide. Only a corrected form from the broker can do that.</p>
        </div>
      )}
      <MainButton className="w-full" onClick={confirm} disabled={!option || reasonMissing || saving || Boolean(data.blocked)}>
        {data.blocked ? data.blocked : !option ? "Choose a value to confirm" : reasonMissing ? "Add a reason to confirm" : saving ? "Saving" : `Confirm ${money(option.value)} and create record`}
      </MainButton>
      {problem && <p role="alert" className="mt-3 text-rust">{problem}</p>}
      <p className="mt-3 text-[15px] leading-[22px] text-soft">This creates the record in the policy system. After that, changes are made there by a person.</p>
    </Panel>
  );
}

function BrokerDraft({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-panel border border-line p-7">
      <h2 className="text-xl">Ask the broker to correct the form</h2>
      <p className="mt-2 text-soft">You don’t have to wait for this.</p>
      {open && <p className="mt-3.5 rounded-md border border-line bg-white p-4">{text}</p>}
      <PlainButton className="mt-4" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide the message" : "See the message"}</PlainButton>
    </section>
  );
}
