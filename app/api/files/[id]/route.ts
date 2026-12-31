import { isDecided, NOT_READ_AGAIN } from "../../../../lib/server/acts.ts";
import { answer, theFile, zoneOf, type Params } from "../../../../lib/server/http.ts";
import { aboutLine, breakData, brokerQuestion, clocks, decisionData, documentViews, duplicateData, valueCheck } from "../../../../lib/views/file-view.ts";
import { emailData } from "../../../../lib/views/email-view.ts";
import { stateOf } from "../../../../lib/views/state.ts";
import { savedLabel } from "../../../../lib/views/file-view.ts";
import { dayAndTime } from "../../../../lib/views/times.ts";

/** Everything the three file screens show. */
export async function GET(request: Request, { params }: Params<"id">) {
  return answer(async () => {
    const { id } = await params;
    const zone = zoneOf(request);
    const file = await theFile(id);
    const { mood, label } = stateOf(file);
    return {
      role: file.sandbox.role,
      runId: file.run?.id ?? null,
      confirmed: file.submission.confirmed !== null,
      header: { name: file.name, about: aboutLine(file, zone), clocks: clocks(file, zone), mood, chip: label },
      email: emailData(file),
      working: {
        documents: documentViews(id, file.documents, file.run?.result.fields ?? null, file.run?.result ?? null),
        steps: file.run?.steps ?? [],
        ranAt: file.run && file.runIsOwn ? dayAndTime(file.run.startedAt, zone) : null,
        models: file.run?.versions.models ?? [],
        notReadAgain: isDecided(file) ? NOT_READ_AGAIN : null,
      },
      saved: savedLabel(file, zone),
      question: brokerQuestion(file, zone),
      duplicate: duplicateData(file, zone),
      breakFile: breakData(file),
      valueCheck: valueCheck(file),
      decision: decisionData(file, zone),
    };
  });
}
