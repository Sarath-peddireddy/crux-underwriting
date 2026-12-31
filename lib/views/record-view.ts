// The audit record, drawn only from saved events. A decision event holds everything known at that moment.
import type { RecordData } from "../../components/view-types.ts";
import { titleOf } from "../agents/papers.ts";
import { personLabel } from "../people.ts";
import { SENIOR_LIMIT, UNDERWRITER_LIMIT } from "../rules/guide.ts";
import { money } from "../rules/helpers.ts";
import type { Outcome } from "../rules/types.ts";
import type { LoadedFile, SavedEvent } from "../server/files.ts";
import { documentHref, SAMPLE, savedLabel } from "./file-view.ts";
import { dayAndTime, shortTime } from "./times.ts";

const PAST = { quote: "quoted", decline: "declined", refer: "referred" };
const LIMITS: Record<string, string> = {
  underwriter: `An underwriter’s limit is ${money(UNDERWRITER_LIMIT)}`,
  senior: `A senior’s limit is ${money(SENIOR_LIMIT)}`,
  cuo: "The Chief Underwriting Officer has no limit",
};

export function recordData(file: LoadedFile, events: SavedEvent[], zone: string): RecordData {
  const { name } = file;
  const { fileId } = file.submission;
  const saved = savedLabel(file, zone);
  const timeline = events.map((e) => ({ id: e.id, at: shortTime(e.at, zone), who: e.who, what: e.what, byPerson: e.byPerson, sample: e.sample }));
  const last = events.findLast((e) => e.kind === "decision" && e.data);
  if (!last?.data) {
    return {
      title: `What has happened to ${name} so far?`,
      asOf: dayAndTime(events.at(-1)!.at, zone, true),
      decidedBy: { name: "Nobody yet", detail: "The answers here fill in when a person decides." },
      reason: { text: "No decision has been saved", detail: "A reason is required before one can be." },
      recommended: { text: "Shown once a decision is saved", detail: "It is kept as it was at that moment." },
      information: { text: "Shown once a decision is saved", detail: "", documents: [] },
      events: timeline,
      versions: ["Kept with the decision"],
      saved,
    };
  }

  const { decision, facts, outcome, confirmed, cleared, documents, run, recommendation, guideVersion } = last.data;
  const form = facts.statedTotals.find((s) => s.source === "Application form")?.value;
  return {
    title: `Why was ${last.data.name} ${PAST[decision.decision]}?`,
    asOf: dayAndTime(decision.at, zone, true),
    decidedBy: { name: personLabel(decision.role), detail: `On ${dayAndTime(decision.at, zone)}. ${LIMITS[decision.role] ?? ""}, and this file is ${money(outcome.value)}.${last.sample ? ` ${SAMPLE}` : ""}` },
    reason: { text: `“${decision.reason}”`, detail: last.sample ? "A sample reason, written for this demonstration. A real one is always required." : `${decision.by.split(" ")[0]}’s own words, required before a decision can be saved.` },
    recommended: { text: recommendation, detail: `From appetite guide version ${guideVersion}. ${outcome.reasons.map((r) => `${r.text} (${r.rule})`).join(" ")}` },
    notChased: notChased(outcome),
    information: {
      text: `${documents.length} documents, and ${confirmed ? `${money(confirmed.value)} confirmed by a person` : "no confirmed value"}`,
      detail: [
        form !== undefined && confirmed && form !== confirmed.value ? `The form said ${money(form)}.` : "",
        cleared ? `${cleared.by} decided which broker holds this business. Reason: “${cleared.reason}”` : "",
        confirmed ? `${confirmed.by} confirmed ${money(confirmed.value)} on ${dayAndTime(confirmed.at, zone)}.${confirmed.reason ? ` Reason: “${confirmed.reason}”` : ""}` : "",
      ].filter(Boolean).join(" "),
      documents: documents.map((d) => ({ label: titleOf(d.name), href: documentHref(fileId, { document: d.name, place: d.name.endsWith(".pdf") ? "page 1" : "row 1" }) })),
    },
    events: timeline,
    saved: run.saved ? { from: dayAndTime(run.startedAt, zone), runHref: null } : null,
    versions: [
      `Appetite guide ${guideVersion}`,
      ...run.versions.models,
      `Prompts: ${run.versions.prompts.join(", ")}`,
      `Agent run ${run.id}, ${dayAndTime(run.startedAt, zone, true)}${run.saved ? ", made before this visit" : ""}`,
      ...documents.map((d) => `${titleOf(d.name)}, version ${d.version}, fingerprint ${d.sha256.slice(0, 12)}`),
    ],
  };
}

/** Facts that were missing and did not matter. The answers were tried when the decision was made, and are kept with it. */
function notChased(outcome: Outcome): RecordData["notChased"] {
  const missing = outcome.openFacts.filter((f) => !f.isCrux);
  if (missing.length === 0 || outcome.status === "OUTSIDE") return null;
  return {
    text: "No answer would have changed the outcome",
    detail: missing.map((f) => `${f.label}: missing. Crux tried every answer that matters against the guide (${f.answers.map((a) => a.answer.toLowerCase()).join(", ")}) and the outcome was the same each time.`).join(" "),
  };
}
