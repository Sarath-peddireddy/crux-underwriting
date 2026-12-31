import { z } from "zod";
import { answer } from "../../../lib/server/http.ts";
import { currentSandbox } from "../../../lib/server/morning.ts";
import { setRole } from "../../../lib/server/visit.ts";

const Body = z.object({ role: z.enum(["assistant", "underwriter", "senior", "cuo", "compliance"]) });

export async function POST(request: Request) {
  return answer(async () => setRole(await currentSandbox(), Body.parse(await request.json()).role));
}
