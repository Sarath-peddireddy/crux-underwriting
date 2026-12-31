import { z } from "zod";
import { confirmValue } from "../../../../../lib/server/acts.ts";
import { answer, theFile, type Params } from "../../../../../lib/server/http.ts";

const Body = z.object({ runId: z.string(), value: z.number(), reason: z.string().max(2_000) });

export async function POST(request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const { runId, value, reason } = Body.parse(await request.json());
    await confirmValue(await theFile((await params).id), runId, value, reason);
  });
}
