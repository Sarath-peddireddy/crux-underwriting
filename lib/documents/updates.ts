import type { CaseLocation } from "../cases/types.ts";

/** "Wiring 2018, plumbing 2018, roof not replaced". Empty if the broker gave nothing. */
export function updatesText(l: CaseLocation): string {
  const parts = ([["Wiring", l.wiring], ["plumbing", l.plumbing], ["roof", l.roof]] as const)
    .filter(([, when]) => when !== null)
    .map(([part, when]) => `${part} ${when === "never" ? "not replaced" : when}`);
  return parts.join(", ");
}
