import type { ReactNode } from "react";
import { Panel, SourceLink } from "./bits.tsx";
import type { RecordData } from "./view-types.ts";

/** Everything here comes from the saved events, never from today's values. */
export function RecordView({ data }: { data: RecordData }) {
  return (
    <>
      <h1 className="text-[34px] leading-10 tracking-[-0.025em] sm:text-[44px] sm:leading-[50px]">{data.title}</h1>
      <p className="mt-1.5 mb-7 text-[17px] text-soft">Exactly what was known on {data.asOf}. Entries can be added, never changed.</p>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div className="min-w-0 flex-[1_1_440px]">
          <Answer question="Who decided?" answer={data.decidedBy.name}>{data.decidedBy.detail}</Answer>
          <Answer question="Why?" answer={data.reason.text}>{data.reason.detail}</Answer>
          <Answer question="What was recommended?" answer={data.recommended.text}>{data.recommended.detail}</Answer>
          {data.notChased && <Answer question="Why did nobody ask for what was missing?" answer={data.notChased.text}>{data.notChased.detail}</Answer>}
          <Answer question="What information was used?" answer={data.information.text}>
            {data.information.detail}
            <span className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">{data.information.documents.map((d) => <SourceLink key={d.label} source={d} />)}</span>
          </Answer>
        </div>
        <div className="min-w-0 flex-[1_1_480px]">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
            <h2 className="text-[22px] leading-7">Everything that happened</h2>
            <span className="flex items-center gap-2 text-[15px]"><span className="size-4 rounded-[3px] bg-leaf" />Done by a person</span>
          </div>
          <Panel className="overflow-hidden">
            <table className="w-full text-left max-sm:block">
              <tbody className="max-sm:block">
                {data.events.map((e) => (
                  <tr key={e.id} className={`border-b border-line align-top last:border-0 max-sm:block max-sm:px-5 max-sm:py-3 ${e.byPerson ? "bg-leaf" : ""}`}>
                    <th scope="row" className="w-[16%] py-3.5 pr-2 pl-5 text-[15px] font-normal max-sm:mr-3 max-sm:inline max-sm:p-0">{e.at}</th>
                    <td className="w-[33%] px-2 py-3.5 max-sm:inline max-sm:p-0">{e.who}</td>
                    <td className="py-3.5 pr-5 pl-2 max-sm:block max-sm:p-0">{e.what}{e.sample && <span className="block text-[15px] text-soft">Sample action, done before you arrived.</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <details className="mt-4">
            <summary className="py-2.5">For audit: versions used in this file</summary>
            <ul className="font-doc text-sm leading-6">{data.versions.map((v) => <li key={v}>{v}</li>)}</ul>
          </details>
        </div>
      </div>
    </>
  );
}

function Answer({ question, answer, children }: { question: string; answer: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-6">
      <h2 className="text-[17px] text-soft">{question}</h2>
      <p className="mt-1.5 text-[26px] leading-[35px] tracking-[-0.015em]">{answer}</p>
      <div className="mt-2.5 text-[17px]">{children}</div>
    </section>
  );
}
