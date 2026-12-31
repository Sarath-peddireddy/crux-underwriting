"use client";
// What a file shows in the moment before its data arrives. It needs no data, so it is there at once.
import { createContext, useContext, type ReactNode } from "react";
import { Panel } from "../../../components/bits.tsx";

interface Sent {
  name: string;
  broker: string;
  papers: string[];
}
export const SentBy = createContext<Sent>({ name: "", broker: "", papers: [] });
export const SentByProvider = ({ value, children }: { value: Sent; children: ReactNode }) => <SentBy value={value}>{children}</SentBy>;

const AGENTS = [
  ["Reader", "Reads every paper and notes where each figure came from."],
  ["Second reader, a different AI", "Reads the insured value again, without seeing the first answer."],
  ["Investigator", "Looks for what explains anything in doubt."],
];

export function Opening() {
  const { broker, papers } = useContext(SentBy);
  return (
    <div data-loading className="flex flex-wrap items-start gap-8">
      <div className="min-w-0 flex-[999_1_560px]">
        <p role="status" className="mb-5 text-[17px] text-soft">Opening the {papers.length} papers from {broker}.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {papers.map((p) => <Panel key={p} className="min-h-32 px-5 py-5"><h2 className="text-[17px]">{p}</h2></Panel>)}
        </div>
      </div>
      <aside className="min-w-0 flex-[1_1_380px]">
        <h2 className="mb-4 text-[22px] leading-7">Who reads this file</h2>
        <ol>
          {AGENTS.map(([who, what]) => (
            <li key={who} className="border-t border-line py-4"><span className="block text-[17px]">{what}</span><span className="block text-[15px] leading-5 text-soft">{who}</span></li>
          ))}
        </ol>
        <p className="border-t border-line pt-4 text-soft">Then Tarnfield’s guide is applied, and a person decides.</p>
      </aside>
    </div>
  );
}
