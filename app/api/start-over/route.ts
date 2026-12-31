import { answer } from "../../../lib/server/http.ts";
import { currentSandbox, newSandbox } from "../../../lib/server/morning.ts";

/** A new sandbox. The old one and its record stay in the database. */
export async function POST() {
  return answer(async () => void (await newSandbox((await currentSandbox()).visitorId)));
}
