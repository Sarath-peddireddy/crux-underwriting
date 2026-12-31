// The text of a sheet, with the cited row marked, so a figure can be checked without Excel.
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Row } from "../../../../../lib/documents/read.ts";
import { db } from "../../../../../lib/server/db.ts";
import { sandboxId } from "../../../../../lib/server/visit.ts";

interface Props {
  params: Promise<{ id: string; name: string }>;
  searchParams: Promise<{ row?: string }>;
}

export default async function SheetPage({ params, searchParams }: Props) {
  const { id, name } = await params;
  const { row: cited } = await searchParams;
  const [sheet] = await db()`select rows from current_documents where sandbox_id = ${await sandboxId()} and file_id = ${id} and name = ${name}`;
  if (!sheet) redirect("/");
  const rows: Row[] = sheet.rows;
  const width = Math.max(...rows.map((r) => r.cells.length));

  return (
    <main className="mx-auto max-w-[1440px] px-5 pt-9 pb-14 sm:px-12">
      <Link href={`/files/${id}`} className="text-green underline underline-offset-3">Back to the file</Link>
      <h1 className="mt-5 text-4xl leading-[42px] tracking-[-0.02em]">Locations sheet</h1>
      <p className="mt-1 mb-6 text-[17px] text-soft">
        Row numbers match the Excel file.{" "}
        <a href={`/api/documents/${id}/${name}`} className="text-green underline underline-offset-3">Download the original</a>
      </p>
      <div className="overflow-x-auto rounded-panel border border-line bg-white">
        <table className="w-full text-left font-doc text-sm">
          <tbody>
            {rows.map((r) => {
              const number = r.place.replace("row ", "");
              return (
                <tr key={r.place} id={`row-${number}`} className={`border-b border-line last:border-0 ${number === cited ? "bg-read" : ""}`}>
                  <th scope="row" className="py-3 pr-3 pl-5 font-normal text-soft">{number}</th>
                  {r.cells.length === 1
                    ? <td colSpan={width} className="p-3">{r.cells[0]}</td>
                    : Array.from({ length: width }, (_, i) => <td key={i} className="p-3 whitespace-nowrap">{r.cells[i]}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-10 text-[15px] text-soft">Sample data. The business and the figures are made up.</p>
    </main>
  );
}
