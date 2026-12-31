import { answer, theFile, type Params } from "../../../../../lib/server/http.ts";
import { isDecided, NOT_READ_AGAIN } from "../../../../../lib/server/acts.ts";
import { Refused } from "../../../../../lib/server/files.ts";
import { startRun } from "../../../../../lib/server/runs.ts";
import { streamRun } from "../../../../../lib/server/stream.ts";

export const maxDuration = 300;

/** Reads the papers again, live. */
export async function POST(_request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const file = await theFile((await params).id);
    if (isDecided(file)) throw new Refused(NOT_READ_AGAIN);
    const started = await startRun(file.sandbox, file.submission, file.papers);
    return "limit" in started ? Response.json({ message: started.limit }, { status: 429 }) : streamRun(file, started.id);
  });
}
