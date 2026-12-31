import { z } from "zod";
import { clearDuplicate } from "../../../../../lib/server/acts.ts";
import { answer, theFile, type Params } from "../../../../../lib/server/http.ts";

const Body = z.object({ reason: z.string().max(2_000) });

/** A person decides which broker holds the business, with a reason. */
export async function POST(request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const body = Body.parse(await request.json());
    const file = await theFile((await params).id);
    await clearDuplicate(file, body.reason);
  });
}
