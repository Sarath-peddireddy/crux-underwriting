// The small pieces every screen shares.
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Clocks, Field, MarkedText, Mood, Source } from "./view-types.ts";

export function Mark({ children }: { children: ReactNode }) {
  return <mark className="bg-marker box-decoration-clone px-1.5 py-0.5 text-ink">{children}</mark>;
}

export function Marked({ text }: { text: MarkedText }) {
  return <>{text.map((t, i) => (typeof t === "string" ? <span key={i}>{t}</span> : <Mark key={i}>{t.mark}</Mark>))}</>;
}

const CHIP: Record<Mood, [box: string, dot: string]> = {
  ready: ["bg-leaf", "bg-green"],
  ask: ["bg-ask", "bg-[#8a6a00]"],
  stopped: ["bg-rust-tint text-rust", "bg-rust"],
  outside: ["bg-quiet", "bg-soft"],
  decided: ["bg-quiet", "bg-green"],
};

export function Chip({ mood, children }: { mood: Mood; children: ReactNode }) {
  const [box, dot] = CHIP[mood];
  return (
    <span className={`inline-flex items-center gap-2 rounded-control px-3 py-1.5 text-[15px] leading-5 ${box}`}>
      <span className={`size-2 shrink-0 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-panel border border-line bg-white ${className}`}>{children}</section>;
}

export function MainButton({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`min-h-12 rounded-control bg-green px-5 py-3 text-[17px] leading-6 text-white disabled:bg-quiet disabled:text-soft ${className}`}
    />
  );
}

export function PlainButton({ className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`min-h-11 rounded-control border border-edge bg-white px-4.5 py-2.5 text-ink disabled:text-soft ${className}`}
    />
  );
}

/** Where a figure came from. Always a link when the document can be opened. */
export function SourceLink({ source }: { source: Source }) {
  if (!source.href) return <span className="text-[15px]">{source.label}</span>;
  return <a href={source.href} className="text-[15px] text-green underline underline-offset-3 hover:text-ink">{source.label}</a>;
}

export function FileHeader({ name, about, clocks, chip }: { name: string; about: string; clocks: Clocks; chip: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pb-7">
      <div>
        <h1 className="text-4xl leading-[42px] tracking-[-0.02em]">{name}</h1>
        <p className="mt-1 text-[17px] text-soft">{about}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-9 gap-y-3">
        <Clock label="First reply" value={clocks.firstReply} />
        <Clock label="Ready to decide" value={clocks.ready} />
        {chip}
      </div>
    </div>
  );
}

function Clock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[15px] leading-5 text-soft">{label}</div>
      <div>{value}</div>
    </div>
  );
}

export function FieldTable({ title, fields }: { title: string; fields: Field[] }) {
  return (
    <Panel className="px-5 pt-6 pb-2 sm:px-8">
      <h2 className="mb-2 text-[22px] leading-7 tracking-[-0.01em]">{title}</h2>
      <div>
        <table className="w-full text-left max-sm:block">
          <tbody className="max-sm:block">
            {fields.map((f) => (
              <tr key={f.label} className="border-b border-line last:border-0 max-sm:block max-sm:py-3">
                <th scope="row" className="w-[26%] py-3 pr-3 font-normal text-soft max-sm:block max-sm:w-auto max-sm:p-0">{f.label}</th>
                <td className={`w-[42%] p-3 max-sm:block max-sm:w-auto max-sm:p-0 ${f.fromDocument ? "font-doc text-[15px]" : "text-[17px]"}`}>{f.value}</td>
                <td className="w-[32%] py-3 max-sm:block max-sm:w-auto max-sm:p-0"><SourceLink source={f.source} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
