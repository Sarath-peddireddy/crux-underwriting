// Test helpers. Tests may use the case data directly. Agents never can.
import { CASES, SEEDED_POLICY_RECORD } from "../../lib/cases/files.ts";
import type { CaseFile } from "../../lib/cases/types.ts";
import { findDuplicate } from "../../lib/rules/clearance.ts";
import type { Claim, Facts, Location } from "../../lib/rules/types.ts";

export function getCase(id: string): CaseFile {
  return structuredClone(CASES.find((c) => c.id === id)!);
}

/** What a perfect reader would find in the documents. */
export function perfectFacts(file: CaseFile, businessClass: string): Facts {
  const seeded = { ...SEEDED_POLICY_RECORD, sandboxId: "test", submissionId: "seed" };
  const match = findDuplicate([seeded], { sandboxId: "test", submissionId: file.id, name: file.insured.name, address: file.insured.address });
  return {
    policyStart: file.policyStart,
    businessClass,
    formedOn: file.insured.formedOn,
    locations: file.locations.map((l) => ({ ...l, contents: l.contents + (l.extraContents?.amount ?? 0) })),
    statedTotals: [{ source: "Application form", value: file.formTotal }],
    confirmed: null,
    lossRun: file.lossRun && { coversFrom: file.lossRun.coversFrom, claims: file.lossRun.claims },
    formClaimCount: file.formClaimCount,
    priorRecord: null,
    duplicate: match && { heldBy: match.broker, cleared: false },
  };
}

/** A simple file that passes every rule: one building, $5m, no claims. Tests change one thing at a time. */
export function plainFacts(changes: Partial<Facts> = {}, building: Partial<Location> = {}): Facts {
  const location: Location = {
    name: "Main", state: "OH", buildings: 4_000_000, contents: 500_000, businessIncome: 500_000, sqft: 25_000,
    yearBuilt: 2010, wiring: null, plumbing: null, roof: null, sprinklers: true, storeys: 1, ...building,
  };
  return {
    policyStart: "2027-03-01", businessClass: "machine shop", formedOn: "2000-01-01", locations: [location], statedTotals: [],
    confirmed: null, lossRun: { coversFrom: "2021-03-01", claims: [] }, formClaimCount: null, priorRecord: null, duplicate: null,
    ...changes,
  };
}

/** The same plain file with an exact total insured value. */
export function factsWorth(total: number): Facts {
  return plainFacts({}, { buildings: 4_000_000, contents: total - 4_500_000 });
}

export function claim(changes: Partial<Claim> = {}): Claim {
  return { date: "2024-06-01", kind: "slip", location: "Main", paid: 10_000, reserved: 0, ...changes };
}

export function withClaims(claims: Claim[], building: Partial<Location> = {}): Facts {
  return plainFacts({ lossRun: { coversFrom: "2021-03-01", claims } }, building);
}
