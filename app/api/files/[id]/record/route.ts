import { getEvents } from "../../../../../lib/server/files.ts";
import { answer, theFile, zoneOf, type Params } from "../../../../../lib/server/http.ts";
import { recordData } from "../../../../../lib/views/record-view.ts";

export async function GET(request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const file = await theFile((await params).id);
    return { role: file.sandbox.role, record: recordData(file, await getEvents(file.submission), zoneOf(request)) };
  });
}
