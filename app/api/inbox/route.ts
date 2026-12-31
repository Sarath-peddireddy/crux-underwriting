import { openFiles } from "../../../lib/server/morning.ts";
import { answer, zoneOf } from "../../../lib/server/http.ts";
import { OPEN_FILES } from "../../../lib/server/visit.ts";
import { inboxHeadline, inboxRow } from "../../../lib/views/file-view.ts";

export async function GET(request: Request) {
  return answer(async () => {
    const zone = zoneOf(request);
    const { sandbox, files } = await openFiles(OPEN_FILES);
    return { role: sandbox.role, headline: inboxHeadline(sandbox.role, files), files: files.map((f) => inboxRow(f, zone)) };
  });
}
