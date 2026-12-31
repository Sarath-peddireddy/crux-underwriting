// There are no logins, so each role is one made-up person. Sample data, and the screens say so.
import type { Role } from "./rules/types.ts";

export const PEOPLE: Record<Role, { name: string; job: string }> = {
  assistant: { name: "Priya Raman", job: "assistant" },
  underwriter: { name: "Marcus Bell", job: "underwriter" },
  senior: { name: "Tom Adler", job: "senior underwriter" },
  cuo: { name: "Elena Voss", job: "Chief Underwriting Officer" },
  compliance: { name: "Grace Okafor", job: "compliance" },
};

export const personLabel = (role: Role) => `${PEOPLE[role].name}, ${PEOPLE[role].job}`;
