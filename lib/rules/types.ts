// The facts the rules need, and the answer they give back.
// null always means "not found in the documents". It never means zero or "no".

export type Desk = "underwriter" | "senior" | "cuo";
export type Role = "assistant" | Desk | "compliance";
export type Status = "WITHIN" | "EXCEPTION" | "HOLD" | "OUTSIDE";
export type Decision = "quote" | "decline" | "refer";

/** The year something was last replaced, "never", or null if the documents do not say. */
export type Replaced = number | "never" | null;

export interface Location {
  name: string;
  state: string;
  buildings: number;
  contents: number;
  businessIncome: number;
  sqft: number;
  yearBuilt: number | null;
  wiring: Replaced;
  plumbing: Replaced;
  roof: Replaced;
  sprinklers: boolean | null;
  storeys: number | null;
}

export interface Claim {
  date: string; // "2024-02-11"
  kind: string; // "water damage", "slip", "equipment"
  location: string | null; // null if the loss run does not say where
  paid: number;
  reserved: number;
}

export interface LossRun {
  coversFrom: string; // first day the loss run covers
  claims: Claim[];
}

/** A total insured value as written in a document, such as the application form. */
export interface StatedTotal {
  source: string;
  value: number;
}

export interface Confirmation {
  value: number;
  by: string;
  reason: string;
}

export interface Facts {
  policyStart: string;
  businessClass: string;
  formedOn: string;
  locations: Location[];
  statedTotals: StatedTotal[];
  confirmed: Confirmation | null;
  lossRun: LossRun | null;
  formClaimCount: number | null;
  /** A loss record from an earlier business of the same owners. Only matters when the business is new. */
  priorRecord: { years: number; claims: Claim[] } | null;
  /** Set when the policy system already holds this business. cleared = a person settled it. */
  duplicate: { heldBy: string; cleared: boolean } | null;
}

export interface Reason {
  rule: string; // "B4"
  text: string;
}

/** One missing or doubtful fact, after testing every answer that matters. */
export interface OpenFact {
  id: string; // "Akron.yearBuilt"
  label: string; // "Year built, Akron"
  about: "value" | "claims" | "building" | "priorRecord";
  isCrux: boolean;
  changes: ("status" | "desk" | "price")[];
  answers: { answer: string; outcomes: string[] }[];
}

export interface Settled {
  status: "WITHIN" | "EXCEPTION";
  desk: Desk;
  reasons: Reason[];
}

export interface Outcome {
  status: Status;
  desk: Desk | null; // null on HOLD and OUTSIDE
  possibleDesks: Desk[]; // on HOLD: every desk the file could end at
  value: number; // the confirmed value, or the highest figure in the documents until then
  reasons: Reason[]; // what caused the status
  notes: Reason[]; // worth showing, but did not cause the status
  openFacts: OpenFact[]; // most important first
}
