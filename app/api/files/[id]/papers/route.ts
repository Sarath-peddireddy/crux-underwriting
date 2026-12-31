import { z } from "zod";
import { answer, theFile, type Params } from "../../../../../lib/server/http.ts";
import { Refused } from "../../../../../lib/server/files.ts";
import { addSampleReply, changePapers, putBack } from "../../../../../lib/server/papers.ts";
import { streamRun } from "../../../../../lib/server/stream.ts";

export const maxDuration = 300;

const Body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("reply") }),
  z.object({ kind: z.literal("putBack") }),
  z.object({ kind: z.literal("value"), location: z.string(), amount: z.number().int().min(10_000).max(1_000_000_000) }),
  z.object({ kind: z.literal("removeClaims") }),
  z.object({ kind: z.literal("yearBuilt"), location: z.string(), year: z.number().int().min(1800).max(2026) }),
  z.object({ kind: z.literal("hiddenInstruction"), text: z.string().trim().min(1).max(400) }),
]);

/** Adds the broker's sample reply, changes the papers for a test, or puts them back. New papers are read live. */
export async function POST(request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const body = Body.safeParse(await request.json());
    if (!body.success) throw new Refused("That change cannot be made. Check the value, the year, or shorten the text to 400 letters.");
    const file = await theFile((await params).id);
    const wanted = body.data;
    if (wanted.kind === "putBack") return putBack(file);
    if ("location" in wanted && !file.facts?.locations.some((l) => l.name === wanted.location)) throw new Refused("There is no such location in this file.");
    const made = wanted.kind === "reply" ? await addSampleReply(file) : await changePapers(file, wanted);
    return "limit" in made ? Response.json({ message: `${made.limit} The papers were not changed.` }, { status: 429 }) : streamRun(made.file, made.runId, made.undo);
  });
}
