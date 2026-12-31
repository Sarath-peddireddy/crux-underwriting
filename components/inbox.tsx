"use client";
import Link from "next/link";
import { useState } from "react";
import { Chip, Marked, Panel } from "./bits.tsx";
import { GROUPS, type FileRow, type Mood } from "./view-types.ts";

const BLOCKS: Record<Mood, string> = { stopped: "bg-rust text-white", ask: "bg-marker", ready: "bg-green text-white", outside: "bg-edge", decided: "bg-edge" };

interface Props {
  headline: string; // depends on the role: "8 files came in today. 2 need you."
  files: FileRow[];
  guide?: { href: string; title: string; text: string }[]; // for a first visit
}

export function Inbox({ headline, files, guide }: Props) {
  const [guideOpen, setGuideOpen] = useState(true);
  const readOn = [...new Set(files.flatMap((f) => f.saved?.from.split(" at ")[0] ?? []))]; // the days of the runs made before this visit
  const groups = GROUPS.map((g) => ({ ...g, files: files.filter((f) => f.mood === g.mood) })).filter((g) => g.files.length > 0);

  return (
    <>
      <h1 className="text-[34px] leading-10 tracking-[-0.025em] sm:text-[44px] sm:leading-[50px]">{headline}</h1>
      <p className="mt-2.5 max-w-[820px] text-lg text-soft">
        Crux reads every submission and finds the fact its decision turns on. People make every decision.
      </p>
      {readOn.length > 0 && (
        <p className="mt-1.5 text-soft">
          Each file is a sample broker email with its attachments. The agents read them on {readOn.join(" and ")}. <Link href="/files/kessler/working" className="text-green underline underline-offset-3">Watch them read one live</Link>
        </p>
      )}

      {guide && guideOpen && (
        <section className="mt-7 rounded-panel bg-quiet px-5 py-5 sm:px-7">
          <div className="flex items-start justify-between gap-6">
            <h2 className="text-xl">New here? Open these three, in order.</h2>
            <button onClick={() => setGuideOpen(false)} className="min-h-6 text-[15px] underline underline-offset-3">Hide</button>
          </div>
          <ol className="mt-3 grid gap-x-8 gap-y-3 md:grid-cols-3">
            {guide.map((g) => (
              <li key={g.href}>
                <Link href={g.href} className="text-[17px] text-green underline underline-offset-3">{g.title}</Link>
                <p>{g.text}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="mt-7 flex flex-wrap gap-x-0.5 gap-y-4">
        {groups.map((g) => (
          <div key={g.mood} style={{ flexGrow: g.files.length, flexBasis: `${g.files.length * 90}px` }}>
            <div className="flex gap-0.5 overflow-hidden rounded-control">
              {g.files.map((f) => (
                <Link key={f.id} href={f.href} title={f.name} className={`flex h-16 min-w-0 flex-1 items-end px-3 py-2 text-[15px] leading-5 ${BLOCKS[g.mood]}`}>
                  <span className="truncate">{f.name.split(" ")[0]}</span>
                </Link>
              ))}
            </div>
            <div className="mt-2.5 text-[26px] leading-8">{g.files.length}</div>
            <div className="text-[15px] leading-5 text-soft">{g.count}</div>
          </div>
        ))}
      </div>

      {groups.map((g, i) => (
        <section key={g.mood} className="mt-7">
          <h2 className="mb-3 text-xl">{g.title}</h2>
          <Panel>
            {/* On a phone each row becomes a block, so nothing is cut off. */}
            <table className="w-full table-fixed text-left max-lg:block">
              <colgroup className="max-lg:hidden"><col className="w-[27%]" /><col className="w-[42%]" /><col className="w-[12%]" /><col className="w-[19%]" /></colgroup>
              <thead className="max-lg:sr-only">
                <tr className={i === 0 ? "border-b border-line text-[15px] text-soft" : "sr-only"}>
                  <th scope="col" className="py-3 pr-4 pl-6 font-normal">Business</th>
                  <th scope="col" className="p-3 px-4 font-normal">What it turns on</th>
                  <th scope="col" className="p-3 px-4 text-right font-normal">Insured value</th>
                  <th scope="col" className="py-3 pr-6 pl-4 font-normal">Who can decide</th>
                </tr>
              </thead>
              <tbody className="max-lg:block">
                {g.files.map((f) => (
                  <tr key={f.id} className="border-b border-line align-top last:border-0 max-lg:block max-lg:px-5 max-lg:py-4">
                    <th scope="row" className="py-4 pr-4 pl-6 font-normal max-lg:block max-lg:p-0">
                      <Link href={f.href} className="text-lg underline-offset-3 hover:underline">{f.name}</Link>
                      <div className="text-[15px] leading-5 text-soft">{f.broker}, {f.receivedAt}</div>
                      <Link href={`/files/${f.id}/email`} className="mt-1 inline-block text-[15px] leading-5 text-green underline underline-offset-3">Email and {f.attachments} files</Link>
                    </th>
                    <td className="p-4 text-[17px] max-lg:block max-lg:px-0 max-lg:py-3">
                      {f.label !== g.title && <div className="mb-2"><Chip mood={f.mood}>{f.label}</Chip></div>}
                      <Marked text={f.turnsOn} />
                    </td>
                    <td className="p-4 text-right text-[17px] max-lg:block max-lg:p-0 max-lg:text-left"><Small>Insured value: </Small>{f.value}</td>
                    <td className="py-4 pr-6 pl-4 max-lg:block max-lg:p-0"><Small>Who can decide: </Small>{f.whoDecides}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </section>
      ))}
    </>
  );
}

/** A label that is only needed when the column headings are not visible. */
const Small = ({ children }: { children: string }) => <span className="text-soft lg:hidden">{children}</span>;
