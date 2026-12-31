// The broker's email, the files that came with it, and what is missing from them, with the proof.
// The text comes from the same source the documents are made from, so it follows a change or a reply too.
import type { Attachment, EmailData, MissingData } from "../../components/view-types.ts";
import { titleOf } from "../agents/papers.ts";
import { CASES } from "../cases/files.ts";
import { BROKERS } from "../documents/brokers.ts";
import { applyChange } from "../documents/change.ts";
import type { Facts, OpenFact, Outcome } from "../rules/types.ts";
import type { LoadedFile } from "../server/files.ts";
import type { StoredDocument } from "../server/visit.ts";
import { buildingCrux, documentHref, whatItTurnsOn } from "./file-view.ts";

const ATTACHED = ["application-form", "schedule-of-values", "loss-run"];

export const attachmentsOf = (documents: { name: string }[]) => documents.filter((d) => ATTACHED.some((start) => d.name.startsWith(start)));

export function emailData(file: LoadedFile): EmailData {
  const { submission, documents, facts, outcome, run } = file;
  const sent = CASES.find((c) => c.id === submission.fileId)!;
  const email = submission.extra.change ? applyChange(sent, submission.extra.change) : sent;
  const broker = BROKERS[sent.broker];
  const open = (name: string) => documentHref(submission.fileId, { document: name, place: name.endsWith(".pdf") ? "page 1" : "" });
  const find = (start: string) => documents.find((d) => d.name.startsWith(start));
  const [note, reply] = [find("covering-note"), find("broker-reply")];
  const claims = find("loss-run");
  const gap = run?.result.investigation.gap?.item.toLowerCase();

  const attachments = ATTACHED.map((start): Attachment => {
    const paper = find(start);
    if (!paper) {
      const why = willFollow(find("application-form")) ? "The form says it will follow." : "It did not come with the email.";
      return { title: titleOf(start), missing: true, detail: outcome?.status === "OUTSIDE" ? `${why} ${CHASE_NOTHING}` : why };
    }
    const blanks = start === "schedule-of-values" ? facts?.locations.filter((l) => l.yearBuilt === null).length ?? 0 : 0;
    return {
      title: titleOf(paper.name), missing: false, href: open(paper.name), preview: previewOf(paper),
      detail: `${paper.name.endsWith(".xlsx") ? "Excel" : "PDF"}${blanks > 0 ? `. ${blanks === 1 ? "One year built is" : `${blanks} years built are`} blank.` : ""}`,
    };
  });

  return {
    from: `${broker.contact}, ${broker.name}`, to: "submissions@tarnfield.example", subject: sent.subject,
    // Yellow: the item that explains a gap. Grey: what the broker says about a file that did not come.
    paragraphs: ["Dear underwriting team,", ...email.note, "Kind regards,", `${broker.contact}, ${broker.name}`].map((text) => {
      const at = gap ? text.toLowerCase().indexOf(gap) : -1;
      return { text: at < 0 ? [text] : [text.slice(0, at), { mark: text.slice(at, at + gap!.length) }, text.slice(at + gap!.length)], noted: !claims && /\bloss runs?\b/i.test(text) };
    }),
    original: note ? open(note.name) : null,
    attachments,
    reply: reply && sent.sampleReply ? { from: broker.name, paragraphs: sent.sampleReply, original: open(reply.name) } : null,
    read: facts !== null,
    missing: facts && outcome ? whatIsMissing(file, facts, outcome) : null,
  };
}

const willFollow = (form: StoredDocument | undefined) => Boolean(form?.rows.some((r) => r.cells[0]?.startsWith("Loss run attached") && /follow/i.test(r.cells.join(" "))));

/** The first lines of a paper, small. A blank year in a sheet is marked. */
function previewOf({ name, rows }: StoredDocument): Attachment["preview"] {
  const header = name.endsWith(".xlsx") ? rows.find((r) => r.cells.includes("Year built")) : undefined;
  const year = header?.cells.indexOf("Year built") ?? -1;
  return rows.slice(0, 16).map((r) => ({ cells: r.cells, blank: header && r !== header && /^\d+$/.test(r.cells[0] ?? "") && !r.cells[year] ? year : null }));
}

const CHASE_NOTHING = "Nobody needs to chase it.";
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function whatIsMissing(file: LoadedFile, facts: Facts, outcome: Outcome): MissingData | null {
  const building = outcome.openFacts.filter((f) => f.about === "building");
  if (building.length > 0) return missingBuilding(facts, outcome, building);

  if (!facts.lossRun) return null; // the list of files already shows it as not attached
  const prior = outcome.openFacts.find((f) => f.about === "priorRecord");
  if (prior) return { title: ["What would help: ", { mark: lower(prior.label).replace("'", "’") }], text: "The file is not waiting for it. A clean record would change who can decide." };

  return { title: [outcome.status === "WITHIN" ? "Nothing is missing" : "Nothing is missing, but look at this"], text: "", turnsOn: whatItTurnsOn(file, facts, outcome) };
}

const REPLACED: Record<string, string> = { plumbing: "plumbing", wiring: "wiring", roof: "roof" };

function missingBuilding(facts: Facts, outcome: Outcome, open: OpenFact[]): MissingData {
  const crux = buildingCrux(outcome);
  const first = crux?.location ?? open[0].id.slice(0, open[0].id.lastIndexOf("."));
  const fields = open.filter((f) => f.id.startsWith(`${first}.`)).map((f) => f.id.slice(first.length + 1));
  const never = fields.flatMap((f) => REPLACED[f] ?? []);
  const said = [
    fields.includes("yearBuilt") ? "The year built is blank in the broker’s own sheet." : "",
    never.length > 0 ? `No paper says when its ${never.length > 1 ? `${never.slice(0, -1).join(", ")} and ${never.at(-1)}` : never[0]} ${never.length > 1 || never[0] === "roof" ? "were" : "was"} last replaced.` : "",
  ].filter(Boolean).join(" ") || "It is not in any of the papers.";
  return {
    title: ["What is missing: ", crux ? { mark: crux.words } : `when ${first} was built`],
    text: crux ? said : `${said} ${CHASE_NOTHING} Every possible answer gives the same outcome.`,
    sheet: {
      matters: crux !== null,
      rows: facts.locations.map((l) => ({
        name: l.name,
        values: [l.buildings, l.contents, l.businessIncome].map((n) => `$${n.toLocaleString("en-US")}`),
        yearBuilt: l.yearBuilt,
      })),
    },
  };
}
