// What each screen needs to be told. Screens never fetch, never decide and never apply rules to a real file.
// The page above them loads the data, and the server checks every action again.
import type { Decision, Desk, Facts, Role } from "../lib/rules/types.ts";

export type Mood = "ready" | "ask" | "stopped" | "outside" | "decided";

/** The inbox group of each mood, in the order shown. "stopped" means a person here has something to do. */
export const GROUPS: { mood: Mood; title: string; count: string }[] = [
  { mood: "stopped", title: "Needs you", count: "Needs you" },
  { mood: "ask", title: "Waiting on the broker", count: "Waiting on the broker" },
  { mood: "ready", title: "Ready to decide", count: "Ready to decide" },
  { mood: "outside", title: "Outside appetite", count: "Outside appetite" },
  { mood: "decided", title: "Decided", count: "Decided" },
];

/** Offered when the current role cannot decide. instead: the choices are hidden, because this role has none. */
export interface SwitchTo {
  role: Role;
  label: string;
  why: string;
  instead: boolean;
}

/** Text with the crux marked: ["The locations add up to ", { mark: "$10.7m" }]. */
export type MarkedText = (string | { mark: string })[];

export interface Source {
  label: string; // "Form, page 1"
  href?: string; // opens the document at that place
}

export interface Clocks {
  firstReply: string; // "Not sent yet" or "Sent at 9:11"
  ready: string; // "No, waiting on us"
}

export interface Field {
  label: string;
  value: string;
  fromDocument: boolean; // true: copied words, shown in the typed font. false: our own sum
  source: Source;
}

/** Set when the visitor is looking at an earlier real run instead of their own. */
export interface SavedLabel {
  from: string; // "December 30 at 22:18"
  runHref: string | null; // runs it live. null once a person has acted on this result
}

// ---- Inbox ----
export interface FileRow {
  saved?: SavedLabel | null;
  id: string;
  name: string;
  broker: string;
  receivedAt: string;
  attachments: number;
  mood: Mood;
  label: string; // the same words as the chip in the file's header
  turnsOn: MarkedText;
  value: string;
  whoDecides: string;
  href: string;
}

// ---- The email ----
export interface Attachment {
  title: string; // "Locations sheet"
  detail: string; // "Excel. One year built is blank."
  missing: boolean; // it did not come with the email
  href?: string;
  preview?: { cells: string[]; blank: number | null }[]; // the first lines of the paper itself. blank: the empty cell to mark
}

export interface MissingData {
  title: MarkedText;
  text: string;
  turnsOn?: MarkedText; // when nothing is missing: what the file turns on instead
  sheet?: { matters: boolean; rows: { name: string; values: string[]; yearBuilt: number | null }[] };
}

export interface EmailData {
  from: string;
  to: string;
  subject: string;
  paragraphs: { text: MarkedText; noted: boolean }[];
  original: string | null;
  attachments: Attachment[];
  reply: { from: string; paragraphs: string[]; original: string } | null;
  read: boolean; // the agents have read the file
  missing: MissingData | null; // null when "Not attached" already says it
}

// ---- Agents working ----
export interface RunStep {
  id: string;
  text: string;
  who: string; // "Reader", "Second reader, a different AI", "Authority limits"
  state: "done" | "working" | "waiting";
}

export interface DocumentView {
  title: string;
  href?: string;
  lines: { label: string; value: string; state: "unread" | "read" | "missing" }[];
}

// ---- Assistant check ----
export interface ValuePart {
  label: string;
  value: number;
  isGap?: boolean; // the piece that explains the difference
}

export interface Evidence {
  title: string;
  lines: { text: MarkedText; amount?: string; marked?: boolean }[];
  source: Source;
}

export interface ValueOption {
  value: number;
  detail: string;
  needsReason: boolean; // from needsReason() in lib/rules/value.ts
}

export interface ValueCheckData {
  headline: string;
  explain: string;
  formValue: number | null; // null when the form states no total
  parts: ValuePart[]; // from the schedule
  limit: { value: number; below: string; above: string } | null;
  evidence: Evidence[];
  options: ValueOption[];
  /** Set while something else must be settled first. The value cannot be confirmed until then. */
  blocked?: string | null;
  switchTo?: SwitchTo | null;
  confirmed: { value: number; by: string; next: string } | null;
  brokerDraft: string | null;
  checks: string[]; // only things that happened in this run
  fields: Field[];
}

/** The business is already in the policy system. A person decides which broker holds it. */
export interface DuplicateData {
  heldBy: string;
  broker: string; // who sent this file
  cleared: { by: string; at: string; reason: string } | null;
}

/** The one question worth sending to the broker. */
export interface QuestionData {
  text: string;
  why: string;
  broker: string;
  sentAt: string | null;
  sampleReply: boolean; // demo only: a reply is ready to be added
}

// ---- Underwriter decision ----
export interface DecisionData {
  role: Role;
  mood: Mood;
  switchTo?: SwitchTo | null;
  crux: { title: MarkedText; why: string } | null;
  /** Lets the person try answers. Facts must have the insured value confirmed. */
  tryYear: { facts: Facts; location: string; startAt: number } | null;
  fields: Field[];
  /** null if allowed, otherwise the sentence from whyNotAllowed(). */
  blocked: Record<Decision, string | null>;
  recommendation: string;
  broker: { state: "waiting" | "replied"; title: string; text: string; meaning?: string } | null;
  decided: { decision: Decision; by: string; at: string; sample?: boolean } | null;
}

// ---- Audit record ----
export interface RecordEvent {
  id: string;
  at: string;
  who: string;
  what: string;
  byPerson: boolean;
  sample?: boolean;
}

export interface RecordData {
  title: string;
  asOf: string;
  decidedBy: { name: string; detail: string };
  reason: { text: string; detail: string };
  recommended: { text: string; detail: string };
  notChased?: { text: string; detail: string } | null; // something was missing, and nobody asked for it
  information: { text: string; detail: string; documents: Source[] };
  events: RecordEvent[];
  versions: string[];
  saved?: SavedLabel | null;
}

// ---- Break this file ----
export type Change =
  | { kind: "value"; location: string; amount: number }
  | { kind: "removeClaims" }
  | { kind: "yearBuilt"; location: string; year: number }
  | { kind: "hiddenInstruction"; text: string };

export interface Snapshot {
  status: string;
  mood: Mood;
  whoDecides: string;
  why: string[]; // every reason the rules gave
}

export interface BreakResult {
  changed: string; // "Removed the claims history"
  before: Snapshot;
  after: Snapshot;
  note?: string; // "The covering note contained an instruction. It was reported and ignored."
}

export const ROLE_NAMES: Record<Role, string> = {
  assistant: "Underwriting assistant",
  underwriter: "Underwriter, up to $10m",
  senior: "Senior underwriter, up to $50m",
  cuo: "Chief Underwriting Officer",
  compliance: "Compliance, read only",
};

export const DESK_SENTENCES: Record<Desk, string> = {
  underwriter: "An underwriter can quote",
  senior: "A senior underwriter can quote",
  cuo: "The Chief Underwriting Officer decides",
};
