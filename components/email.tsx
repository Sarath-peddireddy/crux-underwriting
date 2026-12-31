import Link from "next/link";
import { Marked, Panel } from "./bits.tsx";
import type { Attachment, EmailData, MissingData } from "./view-types.ts";

const LINK = "text-green underline underline-offset-3 hover:text-ink";

/** What the broker sent, before anyone or anything read it. Then what is missing, with the proof. */
export function EmailView({ data, id }: { data: EmailData; id: string }) {
  const came = data.attachments.filter((a) => !a.missing).length;
  return (
    <>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="grid min-w-0 gap-6">
          <Panel>
            <dl className="grid grid-cols-[72px_1fr] gap-y-1 border-b border-line px-5 py-5 sm:px-7">
              {([["From", data.from], ["To", data.to], ["Subject", data.subject]] as const).map(([label, value]) => (
                <div key={label} className="contents"><dt className="text-soft">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>
              ))}
            </dl>
            <div className="flex flex-col gap-3 px-5 py-5 text-[17px] leading-[27px] sm:px-7">
              {data.paragraphs.map((p, i) => <p key={i}>{p.noted ? <span className="bg-read box-decoration-clone px-1 py-0.5"><Marked text={p.text} /></span> : <Marked text={p.text} />}</p>)}
            </div>
            {data.original && <p className="border-t border-line px-5 py-3 text-[15px] text-soft sm:px-7">The agents call this the covering note. <a href={data.original} className={LINK}>Open the original</a></p>}
          </Panel>
          {data.reply && (
            <section className="rounded-panel bg-leaf px-5 py-5 sm:px-7">
              <h2 className="text-[22px] leading-7">{data.reply.from} replied later</h2>
              {data.reply.paragraphs.map((p) => <p key={p} className="mt-2 text-[17px]">{p}</p>)}
              <a href={data.reply.original} className={`mt-3 inline-block text-[15px] ${LINK}`}>Open the original</a>
            </section>
          )}
        </div>
        <section className="min-w-0">
          <h2 className="mb-3 text-[22px] leading-7">{came} files came with it</h2>
          <Panel><ul>{data.attachments.map((a) => <AttachmentRow key={a.title} attachment={a} />)}</ul></Panel>
        </section>
      </div>
      {data.missing ? <Missing data={data.missing} id={id} /> : data.read ? <Next id={id} /> : <Panel className="mt-6 px-5 py-6 sm:px-7"><p className="text-[17px]">The agents have not read this file yet. <Link href={`/files/${id}/working`} className={LINK}>Run them now</Link></p></Panel>}
    </>
  );
}

function AttachmentRow({ attachment: a }: { attachment: Attachment }) {
  return (
    <li className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-0">
      {a.missing
        ? <div className="grid h-[104px] w-[112px] shrink-0 place-items-center rounded-control border border-dashed border-rust text-[15px] text-rust sm:w-[196px]">Not attached</div>
        : <a href={a.href} tabIndex={-1} aria-hidden className="block shrink-0"><Preview rows={a.preview ?? []} /></a>}
      <div className="min-w-0 grow">
        <h3 className="text-lg">{a.title}</h3>
        <p className="text-[15px] leading-5 text-soft">{a.detail}</p>
      </div>
      {a.href && <a href={a.href} aria-label={`Open the ${a.title.toLowerCase()}`} className={LINK}>Open</a>}
    </li>
  );
}

/** A small picture of the paper, drawn from its own words, so it is right even after the paper is changed. */
function Preview({ rows }: { rows: NonNullable<Attachment["preview"]> }) {
  return (
    <div className="h-[104px] w-[112px] overflow-hidden rounded-control border border-edge bg-white sm:w-[196px]">
      <div className="w-[560px] origin-top-left scale-[0.35] px-7 py-6 text-[15px] leading-[21px]">
        {rows.map((r, i) => (
          <div key={i} className={`flex gap-3 ${r.cells.length > 2 ? "border-b border-line" : ""} ${i < 2 ? "font-medium" : ""}`}>
            {Array.from({ length: Math.max(r.cells.length, r.blank === null ? 0 : r.blank + 1) }, (_, c) => (
              <span key={c} className={`truncate ${r.cells.length === 2 && c === 0 ? "w-[190px] shrink-0 text-soft" : "min-w-0 flex-1"} ${c === r.blank ? "bg-marker" : ""}`}>{r.cells[c] || "\u00a0"}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Missing({ data, id }: { data: MissingData; id: string }) {
  return (
    <Panel className="mt-6 px-5 py-6 sm:px-7">
      <h2 className="text-[22px] leading-8"><Marked text={data.title} /></h2>
      {data.text && <p className="mt-2 text-[17px] text-soft">{data.text}</p>}
      {data.turnsOn && <p className="mt-2 text-[17px]"><Marked text={data.turnsOn} /></p>}
      {data.sheet && (
        <div className="mt-4 overflow-x-auto">
          <table className="font-doc text-sm">
            <thead><tr>{["Location", "Building", "Contents", "Business income", "Year built"].map((h, i) => <th key={h} scope="col" className={`border border-line px-4 py-2 font-normal whitespace-nowrap text-soft ${i === 0 ? "text-left" : "text-right"} ${i > 0 && i < 4 ? "max-sm:hidden" : ""}`}>{h}</th>)}</tr></thead>
            <tbody>
              {data.sheet.rows.map((r) => (
                <tr key={r.name}>
                  <th scope="row" className="border border-line px-4 py-2 text-left font-normal whitespace-nowrap">{r.name}</th>
                  {r.values.map((v, i) => <td key={i} className="border border-line px-4 py-2 text-right max-sm:hidden">{v}</td>)}
                  <td className={`border border-line px-4 py-2 text-right ${r.yearBuilt === null ? (data.sheet!.matters ? "bg-marker" : "bg-read") : ""}`}>{r.yearBuilt ?? "blank"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Next id={id} />
    </Panel>
  );
}

const Next = ({ id }: { id: string }) => <Link href={`/files/${id}/working`} className={`mt-4 inline-block text-[17px] ${LINK}`}>Next: see how the agents read it</Link>;
