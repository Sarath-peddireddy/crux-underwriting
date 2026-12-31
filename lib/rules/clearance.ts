// D1: has this business already come in, through this broker or another one?

export interface PolicyRecord {
  sandboxId: string;
  submissionId: string;
  name: string;
  address: string;
  broker: string;
  createdOn: string;
}

const LEGAL_ENDINGS = ["inc", "incorporated", "llc", "ltd", "limited", "corp", "corporation", "co", "company", "lp", "llp"];
const ADDRESS_WORDS: Record<string, string> = {
  street: "st", avenue: "ave", road: "rd", drive: "dr", boulevard: "blvd", lane: "ln", parkway: "pkwy", highway: "hwy",
  north: "n", south: "s", east: "e", west: "w", suite: "ste",
};

function words(text: string): string[] {
  return text.toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ");
}

/** "Orrin Cold Storage, Inc." and "Orrin Cold Storage Inc" both become "orrin cold storage". */
export function normaliseName(name: string): string {
  const parts = words(name);
  while (parts.length > 1 && LEGAL_ENDINGS.includes(parts[parts.length - 1])) parts.pop();
  return parts.join(" ");
}

/** "410 Harbor Road, Milwaukee" and "410 Harbor Rd Milwaukee" become the same text. */
export function normaliseAddress(address: string): string {
  return words(address).map((w) => ADDRESS_WORDS[w] ?? w).join(" ");
}

/** Same name and same address. Never looks in another sandbox, and never matches the file's own record. */
export function findDuplicate(
  records: PolicyRecord[],
  file: { sandboxId: string; submissionId: string; name: string; address: string },
): PolicyRecord | null {
  return records.find((r) =>
    r.sandboxId === file.sandboxId &&
    r.submissionId !== file.submissionId &&
    normaliseName(r.name) === normaliseName(file.name) &&
    normaliseAddress(r.address) === normaliseAddress(file.address)) ?? null;
}
