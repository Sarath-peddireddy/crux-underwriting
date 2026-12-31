// What a broker sent us, as structured data. The generator turns it into real PDFs and sheets.
// Agents never import this folder. They only get the finished documents.
import type { Replaced } from "../rules/types.ts";

export type BrokerId = "westmere" | "halden" | "carrow" | "orchard" | "pike";

export interface CaseLocation {
  name: string;
  address: string;
  state: string;
  buildings: number;
  contents: number;
  /** Extra contents listed on their own line in the schedule. */
  extraContents?: { label: string; amount: number };
  businessIncome: number;
  sqft: number;
  storeys: number;
  construction: string;
  yearBuilt: number | null; // null = the broker left it blank
  sprinklers: boolean;
  wiring: Replaced;
  plumbing: Replaced;
  roof: Replaced;
}

export interface CaseClaim {
  date: string;
  kind: "water damage" | "slip" | "equipment";
  location: string;
  description: string;
  paid: number;
  reserved: number;
  open: boolean;
}

export interface CaseFile {
  id: string;
  broker: BrokerId;
  subject: string;
  receivedOn: string;
  policyStart: string;
  insured: {
    name: string;
    address: string;
    formedOn: string;
    business: string; // in the broker's words, not the guide's
    annualSales: number;
    employees: number;
  };
  locations: CaseLocation[];
  formTotal: number; // the total the broker typed on the form
  formClaimCount: number;
  lossRun: { insurer: string; coversFrom: string; valuedOn: string; claims: CaseClaim[] } | null;
  note: string[]; // paragraphs of the covering note
  /** What the broker writes back when asked. A demo control adds it as a new document. */
  sampleReply?: string[];
  /** Where wiring, plumbing and roof dates appear, if the broker gave any. */
  updatesShownIn: "schedule" | "note";
}
