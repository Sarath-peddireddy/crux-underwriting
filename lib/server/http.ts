// Small helpers for the API routes.
import { safeZone } from "../views/times.ts";
import { Refused, type LoadedFile } from "./files.ts";
import { openFiles } from "./morning.ts";
import { OPEN_FILES } from "./visit.ts";

export type Params<K extends string> = { params: Promise<Record<K, string>> };

export const zoneOf = (request: Request) => safeZone(new URL(request.url).searchParams.get("tz"));

export async function theFile(id: string): Promise<LoadedFile> {
  const [file] = OPEN_FILES.includes(id) ? (await openFiles([id])).files : [];
  if (!file) throw new Refused("There is no such file.");
  return file;
}

/** Names and codes only, so no document text or secret can reach the log. */
function reasonFor(error: unknown): string[] {
  const found: string[] = [];
  for (let e = error as any; e && found.length < 5; e = e.cause ?? e.sourceError) found.push([e.name, e.code].filter(Boolean).join(" "));
  return found;
}

/** Refusals reach the person in plain words. Anything unexpected stays in the server log. */
export async function answer(work: () => Promise<unknown>): Promise<Response> {
  try {
    const result = await work();
    return result instanceof Response ? result : Response.json(result ?? { ok: true });
  } catch (error) {
    if (error instanceof Refused) return Response.json({ message: error.message }, { status: 400 });
    console.error("Request failed:", ...reasonFor(error));
    return Response.json({ message: "Something went wrong on our side. Try again." }, { status: 500 });
  }
}
