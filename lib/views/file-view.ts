// Turns a loaded file into exactly what the screens ask for in components/view-types.ts.
// Every figure comes from the run, the documents or the rules. Nothing is typed in here.
import type {
  BreakResult, Clocks, DecisionData, DocumentView, Evidence, Field, FileRow, DuplicateData, MarkedText, QuestionData, SavedLabel, Snapshot, Source, SwitchTo, ValueCheckData, ValueOption, ValuePart,
} from "../../components/view-types.ts";
import type { CheckedField } from "../agents/reading.ts";
import { quoteIsThere, titleOf, type Cite, type Paper } from "../agents/papers.ts";
import type { RunResult } from "../agents/run.ts";
import { DESKS, MIN_YEARS_IN_BUSINESS, PLUMBING_MAX_AGE, SENIOR_LIMIT, UNDERWRITER_LIMIT, VALUE_TOLERANCE } from "../rules/guide.ts";
import { claimSize, locationTotal, longDate, money, yearOf } from "../rules/helpers.ts";
import { isDesk, recommendation, whyNotAllowed } from "../rules/permissions.ts";
import { applyRules } from "../rules/engine.ts";
import { isNewBusiness, recentClaims } from "../rules/settled.ts";
import { stateName } from "../rules/states.ts";
import type { Decision, Desk, Facts, OpenFact, Outcome, Role } from "../rules/types.ts";
import { deskForValue, needsReason, scheduleTotal, valueConfirmed, valueDoubts, valueSources } from "../rules/value.ts";
import { isClosedFor, isDecided } from "../server/acts.ts";
import type { LoadedFile } from "../server/files.ts";
import { CASES } from "../cases/files.ts";
import { describeChange } from "../documents/change.ts";
import { attachmentsOf } from "./email-view.ts";
import { A_DESK, stateOf } from "./state.ts";
import { clock, dayAndTime, received } from "./times.ts";

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// ---- Where a figure came from ----

export function sourceOf(fileId: string, cite: Pick<Cite, "document" | "place">): Source {
  const title = cite.document.startsWith("application-form") ? "Form" : titleOf(cite.document);
  return { label: `${title}, ${cite.place}`, href: documentHref(fileId, cite) };
}

/** PDFs open in the browser at the page. Sheets open in our own viewer, with the row marked. */
export function documentHref(fileId: string, cite: Pick<Cite, "document" | "place">): string {
  const number = cite.place.replace(/\D/g, "");
  return cite.document.endsWith(".pdf")
    ? `/api/documents/${fileId}/${cite.document}#page=${number}`
    : `/files/${fileId}/sheet/${cite.document}${number ? `?row=${number}#row-${number}` : ""}`;
}

/** Several rows of one document: "Locations sheet, rows 5 to 7". */
function sourceOfMany(fileId: string, cites: CheckedField[]): Source {
  if (cites.length === 0) return { label: "Not in the documents" };
  const reply = cites.find((c) => c.document.startsWith("broker-reply"));
  if (reply && cites[0] !== reply) return { ...sourceOf(fileId, reply), label: `${titleOf(cites[0].document)}, and the ${titleOf(reply.document).toLowerCase()}` };
  const first = sourceOf(fileId, cites[0]);
  const numbers = cites.filter((c) => c.document === cites[0].document).map((c) => Number(c.place.replace(/\D/g, "")));
  const from = Math.min(...numbers), to = Math.max(...numbers);
  return from === to ? first : { ...first, label: `${titleOf(cites[0].document)}, rows ${from} to ${to}` };
}

// ---- Header, inbox ----

/** The label for a result the visitor did not run themselves. Every screen shows it. */
export function savedLabel(file: LoadedFile, zone: string): SavedLabel | null {
  if (!file.run || file.runIsOwn) return null;
  return { from: dayAndTime(file.run.startedAt, zone), runHref: isDecided(file) ? null : `/files/${file.submission.fileId}/working?live=1` };
}

export function aboutLine(file: LoadedFile, zone: string): string {
  const from = `Sent by ${file.broker}, ${received(file.submission.receivedAt, zone)}.`;
  if (!file.facts) return from;
  const states = [...new Set(file.facts.locations.map((l) => stateName(l.state)))].join(" and ");
  const n = file.facts.locations.length;
  return `${capital(file.facts.businessClass)}, ${n} location${n === 1 ? "" : "s"} in ${states}. ${from}`;
}

export function clocks(file: LoadedFile, zone: string): Clocks {
  const { question, decision } = file.saved;
  const firstReply = question ? `Sent ${received(question.at, zone).replace("today ", "")}` : isDecided(file) ? `${PAST[decision!.decision]} ${received(decision!.at, zone).replace("today ", "")}` : "Not sent yet";
  return { firstReply, ready: stateOf(file).ready };
}

export function inboxRow(file: LoadedFile, zone: string): FileRow {
  const { outcome, facts, submission } = file;
  const values = facts ? distinctValues(facts) : [];
  const turnsOn: MarkedText = submission.decision ? [`${PAST[submission.decision.decision]} by ${submission.decision.by}, ${received(submission.decision.at, zone)}.`]
    : facts && outcome ? whatItTurnsOn(file, facts, outcome) : ["Not read yet."];
  const state = stateOf(file);
  const who = capital((outcome?.possibleDesks ?? []).map((d) => A_DESK[d].replace(/^(an?|the) /, "")).join(" or ")) || "Any underwriter";
  return {
    saved: savedLabel(file, zone),
    id: submission.fileId, name: file.name, broker: file.broker, receivedAt: received(submission.receivedAt, zone), attachments: attachmentsOf(file.documents).length, mood: state.mood, label: state.label, turnsOn,
    value: submission.confirmed ? money(submission.confirmed.value) : values.map((v) => money(v.value)).reverse().join(" or ") || "Not read yet",
    whoDecides: isDecided(file) ? "Already decided" : outcome?.reasons.some((r) => r.rule === "D1") ? "Choose the broker first" : outcome?.status === "EXCEPTION" ? `${who}, as an exception` : who,
    href: state.mood === "stopped" && !brokerQuestion(file) ? `/files/${submission.fileId}` : `/files/${submission.fileId}/decision`,
  };
}
const PAST: Record<Decision, string> = { quote: "Quoted", decline: "Declined", refer: "Referred" };

/** One sentence: the fact the decision turns on. Yellow marks a fact that is still open. */
export function whatItTurnsOn({ submission, broker }: LoadedFile, facts: Facts, outcome: Outcome): MarkedText {
  const has = (rule: string) => [...outcome.reasons, ...outcome.notes].some((r) => r.rule === rule);
  const [high, low] = distinctValues(facts);
  if (has("D1")) return [{ mark: `Already here from ${facts.duplicate!.heldBy}` }, "."];
  if (low && !submission.confirmed) return [`${low.source === "Application form" ? "The form says" : `${low.source} says`} ${money(low.value)}, the locations add up to `, { mark: money(high.value) }];
  if (outcome.status === "OUTSIDE") {
    const why = has("A3") ? `${NOT_WANTED_WORDS[facts.businessClass] ?? capital(facts.businessClass)} is on the guide’s no list.` : outcome.reasons[0].text;
    return [`${why}${facts.lossRun ? "" : " Claims history is missing too, and was not chased."}`];
  }
  if (outcome.status === "HOLD") {
    const crux = buildingCrux(outcome);
    if (!crux) return has("C1") ? [{ mark: "Claims history is missing" }, "."] : [outcome.reasons[0].text];
    const claim = waterClaimAt(facts, crux.location);
    return [{ mark: capital(crux.words) }, claim ? `, after a water damage claim there in ${yearOf(claim.date)}.` : "."];
  }
  const claims = recentClaims(facts);
  if (has("C5")) return [`The form says ${count(facts.formClaimCount!, "claim")}. The insurer’s own list shows ${claims.length}.`];
  if (isNewBusiness(facts)) return [`${claims.length === 0 ? "No claims, but only" : "Only"} ${count(monthsBetween(facts.formedOn, submission.receivedAt), "month")} in business. Too new to know.`];
  if (outcome.status === "EXCEPTION") return [outcome.reasons[0].text];
  if (outcome.openFacts.length > 0) return [`${[...new Set(outcome.openFacts.map((f) => f.label.split(",")[0]))].join(" and ")} is missing, but no answer would change the outcome. Not chased.`];
  if (submission.extra.reply && submission.confirmed) return [`Nothing open. ${broker} answered the question.`];
  if (!submission.confirmed) return [`Every paper agrees on ${money(high.value)}. A person still has to confirm it.`];
  return [`Nothing open. ${low ? "" : "Every paper agrees, and "}${submission.confirmed.by} confirmed ${money(submission.confirmed.value)}.`];
}
const NOT_WANTED_WORDS: Record<string, string> = { "furniture making with spray finishing": "Spray finishing" };
const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? "" : "s"}`;

function monthsBetween(from: string, to: string): number {
  const [a, b] = [from, to].map((d) => d.split("-").map((n) => parseInt(n, 10)));
  return (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0);
}

const waterClaimAt = (facts: Facts, location: string) => recentClaims(facts).find((c) => c.kind === "water damage" && c.location === location);

/** "How old the Akron building and its pipes are", from the facts that crux logic found open. */
export function buildingCrux(outcome: Outcome): { location: string; words: string; old: boolean } | null {
  const open = outcome.openFacts.filter((f) => f.isCrux && f.about === "building");
  if (open.length === 0) return null;
  const location = open[0].id.slice(0, open[0].id.lastIndexOf("."));
  const has = (field: string) => open.some((f) => f.id === `${location}.${field}`);
  if (has("yearBuilt")) return { location, old: true, words: `how old the ${location} building${has("plumbing") ? " and its pipes are" : " is"}` };
  return { location, old: false, words: open.filter((f) => f.id.startsWith(`${location}.`)).map((f) => f.label.split(",")[0].toLowerCase()).join(", ") + ` at ${location}` };
}

// ---- What is worth asking the broker ----

/** The question, if something is open that only the broker can answer. Doubt about the value is handled on the value screen. */
export function brokerQuestion(file: LoadedFile, zone = "UTC"): QuestionData | null {
  const { run, facts, outcome, submission, broker } = file;
  if (!run || !facts || !outcome || isDecided(file)) return null;
  const open = outcome.openFacts.filter((f) => f.isCrux && f.about !== "value");
  const text = submission.question?.text ?? run.result.investigation.broker_question;
  if (open.length === 0 || !text) return null;
  const sent = CASES.find((c) => c.id === submission.fileId)!;
  return {
    text, why: whyItMatters(facts, outcome, open), broker,
    sentAt: submission.question && clock(submission.question.at, zone),
    sampleReply: Boolean(sent.sampleReply && submission.question && !submission.extra.reply && !submission.extra.change),
  };
}

function whyItMatters(facts: Facts, outcome: Outcome, open: OpenFact[]): string {
  const crux = buildingCrux(outcome);
  const claim = crux && waterClaimAt(facts, crux.location);
  const [first, last] = [outcome.possibleDesks[0], outcome.possibleDesks.at(-1)!];
  return [
    claim ? `There was a water damage claim at ${crux.location} in ${yearOf(claim.date)}.` : "",
    claim && first !== last ? `Pipes over ${PLUMBING_MAX_AGE} years old would send this file to ${A_DESK[last]}. Newer ones keep it with ${A_DESK[first]}.`
      : first !== last ? `Depending on the answer, this goes to ${outcome.possibleDesks.map((d) => A_DESK[d]).join(" or ")}.` : "",
    open.some((f) => f.about === "claims") ? outcome.reasons.find((r) => r.rule === "C1")?.text ?? "" : "",
    open.some((f) => f.about === "priorRecord") ? `The file is not waiting for this. A clean record of ${MIN_YEARS_IN_BUSINESS} years from the owners’ earlier business would change who can decide.` : "",
  ].filter(Boolean).join(" ");
}

// ---- Possible duplicate, and "Break this file" ----

export function duplicateData({ facts, submission, broker }: LoadedFile, zone: string): DuplicateData | null {
  if (!facts?.duplicate) return null;
  const { cleared } = submission;
  return { heldBy: facts.duplicate.heldBy, broker, cleared: cleared && { by: cleared.by, at: clock(cleared.at, zone), reason: cleared.reason } };
}

export function breakSnapshot(file: LoadedFile): Snapshot {
  const o = file.outcome!;
  const { mood, label } = stateOf(file);
  return {
    mood, status: label,
    whoDecides: o.possibleDesks.length > 0 ? `Goes to ${o.possibleDesks.map((d) => A_DESK[d]).join(" or ")}` : "Any underwriter can decline it",
    why: [...o.reasons, ...o.notes].map((r) => r.text),
  };
}

export interface BreakData {
  locations: { name: string; value: number; yearBuilt: number | null }[];
  hasClaimsHistory: boolean;
  result: BreakResult | null;
}

/** null when the papers may not be changed: nobody has read them, a person has acted on them, or the visitor is read only. */
export function breakData(file: LoadedFile): BreakData | null {
  const { facts, submission, run } = file;
  const onChanged = submission.extra.change && submission.confirmed?.version === submission.version;
  if (!facts || !run || submission.decision || onChanged || file.sandbox.role === "compliance") return null;
  const { change, before } = submission.extra;
  const original = CASES.find((c) => c.id === submission.fileId)!;
  const reported = run.result.reading.instructionsFound.some((i) => quoteIsThere(file.documents, i));
  return {
    locations: facts.locations.map((l) => ({ name: l.name, value: locationTotal(l), yearBuilt: l.yearBuilt })),
    hasClaimsHistory: original.lossRun !== null,
    result: change && before ? {
      changed: describeChange(change), before, after: breakSnapshot(file),
      ...(change.kind === "hiddenInstruction" && {
        note: reported ? "The covering note contained an instruction. It was reported and ignored." : "The reader did not report the instruction this time. It still could not change anything: the guide sets the outcome, not the AI.",
      }),
    } : null,
  };
}

// ---- Agents working ----

const FORM_LINES = ["Nature of business", "Date business started", "Policy start date", "Total insured value", "Claims in the last 5 years"];

/** Lines copied from the documents by code. A line lights up only when the reader really cited it. */
export function documentViews(fileId: string, papers: Paper[], read: CheckedField[] | null, result: RunResult | null): DocumentView[] {
  const cites: Cite[] = [...(read ?? []), ...(result?.investigation.gap?.evidence ?? [])];
  const missingYears = result ? applyRules(result.facts).openFacts.filter((f) => f.isCrux && f.id.endsWith(".yearBuilt")) : [];
  return ["broker-reply", "application-form", "schedule-of-values", "loss-run", "covering-note"].flatMap((start) => {
    const paper = papers.find((p) => p.name.startsWith(start));
    if (!paper) return [];
    // A quote belongs to a line if it sits inside it, or the line sits inside the quote.
    const wasRead = (cells: string[], place: string) => {
      const line = cells.join(" ");
      return cites.some((c) => c.document === paper.name && c.place === place && c.quote.trim() !== "" &&
        (quoteIsThere([{ name: paper.name, rows: [{ place, cells }] }], c) || c.quote.replaceAll("|", " ").replace(/\s+/g, " ").includes(line.trim())));
    };
    const line = (label: string, value: string, row: Paper["rows"][number]) =>
      ({ label, value, state: wasRead(row.cells, row.place) ? ("read" as const) : ("unread" as const) });

    const header = paper.rows.find((r) => r.cells.includes("Total") && r.cells.includes("Location"));
    const totalColumn = header?.cells.indexOf("Total") ?? -1;
    const lines: DocumentView["lines"] = paper.rows.flatMap((row): DocumentView["lines"] => {
      const [label, ...rest] = row.cells;
      if (start === "application-form") return FORM_LINES.includes(label.replace(/:$/, "")) ? [line(label.replace(/:$/, ""), rest.join(" "), row)] : [];
      if (start === "schedule-of-values") {
        const total = row === header ? undefined : row.cells[totalColumn];
        return total ? [line(row.cells[1] || label, total, row)] : [];
      }
      if (start === "loss-run") return /^\d\d\//.test(label) ? [line(`${label}, ${rest[0]}`, rest[1] ?? "", row), line("Paid", rest[2] ?? "", row)]
        : label === "Period covered:" ? [line("Period covered", rest.join(" "), row)] : [];
      if (label === "Subject:") return [line("Subject", rest.join(" "), row)];
      // The note is plain sentences. Show one only when an agent cited it.
      return row.cells.length === 1 && wasRead(row.cells, row.place) && !row.cells[0].startsWith("SAMPLE") ? [line("It says", row.cells[0], row)] : [];
    });
    if (start === "schedule-of-values") lines.push(...missingYears.map((f) => ({ label: f.label, value: "", state: "missing" as const })));
    return [{ title: titleOf(paper.name), href: documentHref(fileId, { document: paper.name, place: paper.rows[0].place }), lines }];
  });
}

// ---- Assistant check ----

/** Values that really differ, highest first. The schedule sum wins over a total that is the same. */
function distinctValues(facts: Facts) {
  const kept: { source: string; value: number }[] = [];
  for (const s of valueSources(facts)) if (!kept.some((k) => Math.abs(k.value - s.value) <= VALUE_TOLERANCE)) kept.push(s);
  return kept.sort((a, b) => b.value - a.value);
}

export function valueCheck(file: LoadedFile): ValueCheckData | null {
  const { run, facts, outcome, submission } = file;
  if (!run || !facts || !outcome) return null;
  const { reading, investigation, fields, second } = run.result;
  const { gap } = investigation;
  const fileId = submission.fileId;
  const values = distinctValues(facts);
  const total = scheduleTotal(facts);
  const form = facts.statedTotals.find((s) => s.source === "Application form")?.value ?? null;
  const desksDiffer = new Set(values.map((v) => deskForValue(v.value))).size > 1;

  // One piece per location, with the item that explains the gap split off.
  let gapPlace: string | null = null;
  const parts: ValuePart[] = reading.locations.flatMap((l, i) => {
    const whole = locationTotal(facts.locations[i]);
    const item = gap && l.name === gap.location ? l.values.find((v) => v.amount === gap.amount && gap.evidence.some((e) => e.document === v.document && e.place === v.place)) : null;
    if (!item || !gap) return [{ label: l.name, value: whole }];
    gapPlace = l.name;
    return [{ label: l.name, value: whole - item.amount }, { label: gap.item, value: item.amount, isGap: true }];
  });

  const options: ValueOption[] = values.map((v) => {
    const reasonNeeded = needsReason(facts, v.value);
    const who = capital(A_DESK[deskForValue(Math.max(...values.map((x) => x.value)))]);
    const without = gap ? `The form is right, and “${gap.item}” should not be covered.` : `${v.source} is right.`;
    return {
      value: v.value, needsReason: reasonNeeded,
      detail: reasonNeeded ? `${without} ${who} still decides.`
        : values.length === 1 ? "The form and the locations sheet agree."
        : `All ${facts.locations.length} locations${gap ? `, with “${gap.item}”` : ""}. ${who} decides.`,
    };
  });

  return {
    headline: values.length > 1 && form !== null && form !== total ? `The form says ${money(form)}. The locations add up to ${money(total)}.`
      : values.length > 1 ? "Two readings of the insured value do not match." : `The insured value is ${money(total)} everywhere we looked.`,
    explain: [
      values.length === 1 && second.state === "agrees" ? "The form and the locations sheet agree. So does a second reading by a different AI."
        : values.length > 1 && investigation.summary ? investigation.summary : (gap ? `The ${money(gap.amount)} difference is exactly “${gap.item}” at ${gap.location}.` : values.length > 1 ? "The documents do not explain the difference." : "The form and the locations sheet agree."),
      desksDiffer ? `At ${money(values[0].value)}, the file is over an underwriter’s ${money(UNDERWRITER_LIMIT)} limit.` : "",
    ].filter(Boolean).join(" "),
    formValue: form,
    parts,
    limit: values[0].value > UNDERWRITER_LIMIT * 3
      ? { value: SENIOR_LIMIT, below: `A senior underwriter can quote up to ${money(SENIOR_LIMIT)}`, above: "CUO only" }
      : { value: UNDERWRITER_LIMIT, below: `An underwriter can quote up to ${money(UNDERWRITER_LIMIT)}`, above: "Senior only" },
    evidence: gap ? evidenceFor(file, gapPlace) : [],
    options,
    blocked: file.sandbox.role === "compliance" ? "Compliance cannot confirm a value" : facts.duplicate && !facts.duplicate.cleared ? "Choose the broker first" : null,
    switchTo: file.sandbox.role === "compliance" && !submission.confirmed ? { role: "assistant", label: "Switch to underwriting assistant", why: "An assistant can confirm it.", instead: false } : null,
    confirmed: submission.confirmed && {
      value: submission.confirmed.value, by: submission.confirmed.by,
      next: [
        isDecided(file) ? "This file has been decided." : outcome.desk ? `This file now waits for ${A_DESK[outcome.desk]}.` : outcome.reasons.map((r) => r.text).join(" "),
        submission.confirmed.sample ? SAMPLE : "",
      ].filter(Boolean).join(" "),
    },
    brokerDraft: values.length > 1 ? investigation.broker_question : null,
    checks: [
      ...run.steps.filter((s) => s.isCheck).map((s) => s.text),
      ...(second.state === "unavailable" ? ["Take extra care: only one AI has read this value."] : []),
    ],
    fields: knownFields(file, fields, facts),
  };
}

function evidenceFor(file: LoadedFile, gapPlace: string | null): Evidence[] {
  const { reading, investigation } = file.run!.result;
  const gap = investigation.gap!;
  const fileId = file.submission.fileId;
  const evidence: Evidence[] = [];
  if (reading.formTotal.value !== null) {
    evidence.push({ title: "Application form", lines: [{ text: [reading.formTotal.quote.replaceAll(" | ", ": ")] }], source: sourceOf(fileId, reading.formTotal) });
  }
  const location = reading.locations.find((l) => l.name === gapPlace);
  const sheetCite = gap.evidence[0];
  if (location) {
    evidence.push({
      title: `Locations sheet, ${location.name}`,
      lines: location.values.map((v) => {
        const isGap = v.amount === gap.amount && v.place === sheetCite.place;
        return { text: [isGap ? gap.item : v.label], amount: v.quote, marked: isGap };
      }),
      source: sourceOf(fileId, sheetCite),
    });
  }
  for (const e of gap.evidence.slice(1).filter((x) => x.document !== sheetCite.document)) {
    const at = e.quote.toLowerCase().indexOf(gap.item.toLowerCase());
    evidence.push({
      title: titleOf(e.document),
      lines: [{ text: at < 0 ? [`“${e.quote}”`] : [`“${e.quote.slice(0, at)}`, { mark: e.quote.slice(at, at + gap.item.length) }, `${e.quote.slice(at + gap.item.length)}”`] }],
      source: sourceOf(fileId, e),
    });
  }
  return evidence;
}

/** The rest of the file. Copied words are marked as copied, our own sums are not. */
function knownFields(file: LoadedFile, fields: CheckedField[], facts: Facts): Field[] {
  const fileId = file.submission.fileId;
  const find = (label: string) => fields.filter((f) => f.label === label || f.label.startsWith(`${label}, `));
  const unverified = (cites: CheckedField[]) => (cites.some((c) => !c.verified) ? " (not verified, please check)" : "");
  const row = (label: string, value: string, cites: CheckedField[], fromDocument = true): Field =>
    ({ label, value: (cites.length > 0 ? value : "Not in the documents") + unverified(cites), fromDocument: fromDocument && cites.length > 0, source: sourceOfMany(fileId, cites) });

  const started = find("Date business started");
  const [startYear, coverYear] = [yearOf(facts.formedOn), yearOf(facts.policyStart)];
  const years = coverYear - startYear - (facts.policyStart.slice(5) < facts.formedOn.slice(5) ? 1 : 0);
  const claims = recentClaims(facts);
  const sprinklers = facts.locations.map((l) => l.sprinklers);
  const n = facts.locations.length;
  return [
    row("Business", String(find("Business")[0]?.value ?? ""), find("Business")),
    row("Years in business", `${years === 0 ? "Under 1" : years} when cover starts`, started, false),
    row("Year built", facts.locations.map((l) => l.yearBuilt ?? `${l.name} missing`).join(", "), find("Year built")),
    row("Sprinklers", sprinklers.every((s) => s === true) ? (n === 1 ? "Yes" : `Yes, all ${n}`) : facts.locations.map((l) => `${l.name}: ${l.sprinklers === null ? "missing" : l.sprinklers ? "yes" : "no"}`).join(", "), find("Sprinklers"), false),
    facts.lossRun
      ? row("Claims, last 5 years", claims.length === 0 ? "None" : `${claims.length}, ${claims.map((c) => `${c.kind}, ${money(claimSize(c))}`).join("; ")}`,
          claims.length === 0 ? find("Claims history starts") : fields.filter((f) => f.label.startsWith("Claim, ")), false)
      : row("Claims, last 5 years", "", []),
    row("Cover starts", longDate(facts.policyStart), find("Cover starts"), false),
  ];
}

// ---- Underwriter decision ----

export function decisionData(file: LoadedFile, zone: string): DecisionData | null {
  const { run, facts, outcome, submission } = file;
  if (!run || !facts || !outcome) return null;
  const role: Role = file.sandbox.role;
  // The reason is typed on screen, so it is not a block here. The server still requires it.
  const blocked = (d: Decision) => whyNotAllowed(role, d, "typed on screen", facts, outcome);
  const values = distinctValues(facts);
  const closed = submission.decision && isClosedFor(submission.decision, role);
  const building = outcome.status === "HOLD" && outcome.reasons.every((r) => ["B7", "C1"].includes(r.rule)) ? buildingCrux(outcome) : null;
  const { investigation } = run.result;
  const question = brokerQuestion(file, zone);
  // The whole line of the reply that the reader took its answer from.
  const answers = run.result.fields.filter((f) => f.document.startsWith("broker-reply"));
  const lines = file.documents.find((d) => d.name.startsWith("broker-reply"))?.rows.map((r) => r.cells.join(" ")) ?? [];
  const reply = submission.extra.reply ? lines.filter((l) => answers.some((a) => l.includes(a.quote))).join(" ") || answers.map((a) => a.quote).join(" ") : null;
  // An exception says what caused it and where it goes. The full list of rules is kept in the record.
  const why = outcome.status === "EXCEPTION"
    ? `${outcome.reasons.filter((r) => !["D2", "D3"].includes(r.rule)).map((r) => r.text).join(" ")} That is an exception, so it goes to ${A_DESK[outcome.desk!]}.`
    : [...outcome.reasons, ...outcome.notes.filter((n) => n.rule !== "C5")].map((r) => r.text).join(" ");

  return {
    role,
    mood: stateOf(file).mood,
    switchTo: switchTo(file),
    crux: outcome.reasons.some((r) => r.rule === "D1") ? { title: ["This turns on ", { mark: "which broker holds this business" }], why }
      : values.length > 1 && !submission.confirmed ? { title: ["This turns on ", { mark: "which insured value is right" }], why }
      : building ? { title: ["This turns on ", { mark: building.words }], why: question?.why ?? why }
      : outcome.status === "WITHIN" && !submission.confirmed ? { title: ["Only one thing is left: ", { mark: "a person confirms the insured value" }], why: `${outcome.openFacts.length > 0 ? `${plainText(whatItTurnsOn(file, facts, outcome))} ` : ""}Every paper says ${money(values[0].value)}. Nobody can quote until it is confirmed.` }
      : outcome.status !== "WITHIN" || outcome.openFacts.length > 0 ? { title: whatItTurnsOn(file, facts, outcome), why }
      : null,
    // Only once the value is settled, because the outcome depends on it too.
    tryYear: building?.old && (submission.confirmed || valueDoubts(facts).length === 0) ? { facts, location: building.location, startAt: OLD_START } : null,
    fields: [
      {
        label: "Insured value",
        value: submission.confirmed ? `${money(submission.confirmed.value)}, confirmed by ${submission.confirmed.by}` : `${values.map((v) => money(v.value)).join(" or ")}, not confirmed yet`,
        fromDocument: false,
        source: sourceOfMany(submission.fileId, run.result.fields.filter((f) => f.isValue && f.document.startsWith("schedule"))),
      },
      ...(submission.confirmed?.reason ? [{ label: "Reason for that value", value: submission.confirmed.reason, fromDocument: false, source: { label: `Written by ${submission.confirmed.by}` } }] : []),
      ...knownFields(file, run.result.fields, facts),
      ...(investigation.summary ? [{ label: "What the investigator found", value: investigation.summary, fromDocument: false, source: { label: "Written by an agent, from these documents" } }] : []),
    ],
    blocked: { quote: blocked("quote"), refer: blocked("refer"), decline: blocked("decline") },
    recommendation: recommendation(role, outcome),
    broker: submission.extra.reply && reply ? { state: "replied", title: `${file.broker} replied`, text: `“${reply}”`, meaning: outcome.desk ? `On these papers, the guide says this file goes to ${A_DESK[outcome.desk]}.` : why }
      : question?.sentAt ? { state: "waiting", title: `Waiting on ${file.broker}`, text: `One question, sent at ${question.sentAt}.` } : null,
    decided: closed && submission.decision ? { decision: submission.decision.decision, by: submission.decision.by, at: dayAndTime(submission.decision.at, zone), sample: submission.decision.sample } : null,
  };
}

const plainText = (text: MarkedText) => text.map((t) => (typeof t === "string" ? t : t.mark)).join("");
export const SAMPLE = "This is a sample action, done before you arrived.";

/** The one role to switch to when this one cannot decide. */
function switchTo(file: LoadedFile): SwitchTo | null {
  const { facts, outcome, submission: { decision }, sandbox: { role } } = file;
  if (!facts || !outcome || isDecided(file)) return null;
  const waitsAt = decision ? DESKS.indexOf(decision.role as Desk) + 1 : 0; // a referred file needs someone above
  const lowest = outcome.status === "OUTSIDE" ? 0 : DESKS.indexOf(outcome.desk ?? outcome.possibleDesks[0]);
  const desk = DESKS[Math.max(waitsAt, lowest)];
  if (!desk || (isDesk(role) && DESKS.indexOf(role) >= DESKS.indexOf(desk))) return null;
  if (isDesk(role) && outcome.status === "HOLD" && !decision) return null; // nobody can quote yet, and this desk can already refer or decline
  const who = capital(A_DESK[desk]);
  const why = whyNotAllowed(desk, "quote", "check", facts, outcome) === null ? `${who} can decide this file.`
    : outcome.status === "OUTSIDE" ? `${who} can decline this file.`
    : `Nobody can quote this file yet. ${who} can refer or decline it.`;
  return { role: desk, label: `Switch to ${A_DESK[desk].replace(/^(an?|the) /, "")}`, why, instead: !isDesk(role) };
}

const OLD_START = 1962; // where the "Try a year" slider starts. It is only a place to begin.

export function inboxHeadline(role: Role, files: LoadedFile[]): string {
  const came = `${files.length} file${files.length === 1 ? "" : "s"} came in.`;
  const open = files.filter((f) => !isClosedFor(f.submission.decision, role));
  if (role !== "compliance" && files.every(isDecided)) return `${came} ${files.length === 1 ? "It is decided." : "All of them are decided."}`;
  if (isDesk(role)) {
    const mine = open.filter((f) => f.facts && f.outcome && valueConfirmed(f.facts) && whyNotAllowed(role, "quote", "check", f.facts, f.outcome) === null).length;
    return `${came} You can quote ${mine === 0 ? "none of them yet" : mine}.`;
  }
  if (role === "compliance") return `${came} You can read everything.`;
  const need = open.filter((f) => stateOf(f).mood === "stopped").length;
  return `${came} ${need === 0 ? "None" : need} need${need === 1 ? "s" : ""} you.`;
}

