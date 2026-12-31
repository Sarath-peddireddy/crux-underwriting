import { sendQuestion } from "../../../../../lib/server/acts.ts";
import { Refused } from "../../../../../lib/server/files.ts";
import { answer, theFile, type Params } from "../../../../../lib/server/http.ts";
import { brokerQuestion } from "../../../../../lib/views/file-view.ts";

/** A person sends the question. The text is the one on the file, never one the page sends in. */
export async function POST(_request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const file = await theFile((await params).id);
    const question = brokerQuestion(file);
    if (!question) throw new Refused("Nothing needs asking on this file.");
    await sendQuestion(file, question.text);
  });
}
