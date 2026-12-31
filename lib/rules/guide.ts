// Appetite guide v1.0. Every number the rules use lives here. See docs/rules.md.
import type { Desk } from "./types.ts";

export const GUIDE_VERSION = "1.0";

// A1
export const STATES = ["OH", "PA", "NY", "NJ", "MI", "IN", "IL", "WI", "VA", "NC", "GA", "TN", "MO", "KY", "MD"];

// A2
export const WANTED = [
  "commercial printing",
  "machine shop",
  "self storage",
  "cold storage",
  "hotel",
  "bakery or food processing without frying",
  "general warehouse",
];
export const HOTEL_MAX_STOREYS = 6;

// A3
export const NOT_WANTED = [
  "furniture making with spray finishing",
  "woodworking with spray finishing",
  "foundry",
  "fireworks or explosives",
  "waste recycling",
  "nightclub",
  "cannabis",
];

export const VALUE_TOLERANCE = 1_000; // B2, B8
export const MIN_PER_SQFT = 100; // B3
export const MAX_PER_SQFT = 400; // B3
export const OLD_BUILDING_BEFORE = 1980; // B4
export const REPLACED_WITHIN_YEARS = 25; // B4
export const SPRINKLERS_OVER = 5_000_000; // B5
export const PLUMBING_MAX_AGE = 40; // B6

export const CLAIMS_YEARS = 5; // C1
export const TOO_MANY_CLAIMS = 3; // C2
export const LARGE_CLAIM_OVER = 250_000; // C3
export const MIN_YEARS_IN_BUSINESS = 3; // C4

// D2. "Up to and including", because the client said "exceed".
export const UNDERWRITER_LIMIT = 10_000_000;
export const SENIOR_LIMIT = 50_000_000;

/** Lowest authority to highest. */
export const DESKS: Desk[] = ["underwriter", "senior", "cuo"];
export const DESK_NAMES: Record<Desk, string> = {
  underwriter: "Underwriter",
  senior: "Senior underwriter",
  cuo: "Chief Underwriting Officer",
};
