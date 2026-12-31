import { z } from "zod";
import { decide } from "../../../../../lib/server/acts.ts";
import { answer, theFile, type Params } from "../../../../../lib/server/http.ts";

// The role is not in here on purpose. The server uses the one it has stored.
const Body = z.object({ decision: z.enum(["quote", "decline", "refer"]), reason: z.string().max(2_000) });

export async function POST(request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const { decision, reason } = Body.parse(await request.json());
    await decide(await theFile((await params).id), decision, reason);
  });
}
