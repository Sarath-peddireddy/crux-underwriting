import { answer, type Params } from "../../../../../lib/server/http.ts";
import { sandboxId } from "../../../../../lib/server/visit.ts";
import { Refused } from "../../../../../lib/server/files.ts";
import { db } from "../../../../../lib/server/db.ts";

/** The original document, from this visitor's own sandbox only. */
export async function GET(_request: Request, { params }: Params<"id" | "name">) {
  const { id, name } = await params;
  const [found] = await db()`select encode(bytes, 'base64') as bytes from current_documents where sandbox_id = ${await sandboxId()} and file_id = ${id} and name = ${name}`;
  if (!found) return answer(async () => { throw new Refused("There is no such document."); });
  const isPdf = name.endsWith(".pdf");
  return new Response(Buffer.from(found.bytes, "base64"), {
    headers: {
      "content-type": isPdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": isPdf ? "inline" : `attachment; filename="schedule-of-values.xlsx"`,
      "x-content-type-options": "nosniff",
      "cache-control": "no-store", // the same name holds new content after a change
    },
  });
}
