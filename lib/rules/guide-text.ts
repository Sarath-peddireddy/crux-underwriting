// The appetite guide in words, for the investigator to look up. The rules themselves are in settled.ts and value.ts.
import * as g from "./guide.ts";
import { money } from "./helpers.ts";

export const GUIDE_TEXT: { id: string; topic: string; text: string }[] = [
  { id: "A1", topic: "states appetite location", text: `States covered: ${g.STATES.join(", ")}. Any other state is outside appetite.` },
  { id: "A2", topic: "business class appetite wanted hotel storeys", text: `Wanted: ${g.WANTED.join(", ")}. Hotels up to ${g.HOTEL_MAX_STOREYS} storeys.` },
  { id: "A3", topic: "business class appetite not wanted", text: `Not wanted: ${g.NOT_WANTED.join(", ")}.` },
  { id: "A4", topic: "business class exception", text: "A class on neither list is an exception." },
  { id: "B1", topic: "insured value total sum schedule", text: "Total insured value is buildings, contents and business income, added up over all locations on the schedule." },
  { id: "B2", topic: "insured value conflict difference form schedule", text: `If two sources for the total differ by more than ${money(g.VALUE_TOLERANCE)}, stop until a person confirms.` },
  { id: "B3", topic: "building value square feet cost", text: `A building value under $${g.MIN_PER_SQFT} or over $${g.MAX_PER_SQFT} per sq ft is in doubt. Stop until a person confirms.` },
  { id: "B4", topic: "building age year built wiring plumbing roof", text: `A building from before ${g.OLD_BUILDING_BEFORE} needs wiring, plumbing and roof replaced in the last ${g.REPLACED_WITHIN_YEARS} years, or it is an exception.` },
  { id: "B5", topic: "sprinklers building value", text: `A building worth over ${money(g.SPRINKLERS_OVER)} without sprinklers is an exception.` },
  { id: "B6", topic: "water damage plumbing age claim", text: `After a water damage claim, plumbing must be ${g.PLUMBING_MAX_AGE} years old or less, or it is an exception.` },
  { id: "B7", topic: "missing building detail", text: "A missing building detail holds the file only if the answer could change the outcome." },
  { id: "B8", topic: "insured value confirm lower figure reason", text: "Confirming a lower figure needs a reason and does not lower the desk. Only a corrected document from the broker can." },
  { id: "C1", topic: "claims history missing loss run", text: `Claims history is needed for ${g.CLAIMS_YEARS} years, or the life of the business. Missing means stop.` },
  { id: "C2", topic: "claims number count", text: `${g.TOO_MANY_CLAIMS} or more claims in ${g.CLAIMS_YEARS} years is an exception.` },
  { id: "C3", topic: "claims size large", text: `Any claim over ${money(g.LARGE_CLAIM_OVER)} is an exception.` },
  { id: "C4", topic: "new business years claims", text: `Under ${g.MIN_YEARS_IN_BUSINESS} years in business is too new to know, an exception.` },
  { id: "C5", topic: "claims conflict form loss run", text: "If the form and the loss run disagree on claims, the loss run is used and the difference is shown." },
  { id: "D1", topic: "duplicate policy system broker clearance", text: "If the business is already in the policy system, stop. A person decides which broker holds it." },
  { id: "D2", topic: "authority limit desk insured value", text: `Up to ${money(g.UNDERWRITER_LIMIT)} an underwriter can decide, up to ${money(g.SENIOR_LIMIT)} a senior underwriter, above that the Chief Underwriting Officer.` },
  { id: "D3", topic: "authority exception desk", text: "An exception goes one desk above, up to the Chief Underwriting Officer." },
];

/** Rules whose topic or text shares a word with the search. */
export function searchGuide(search: string): { id: string; text: string }[] {
  const wanted = search.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 || /^[a-d]\d$/.test(w));
  return GUIDE_TEXT
    .filter((r) => wanted.some((w) => r.id.toLowerCase() === w || `${r.topic} ${r.text.toLowerCase()}`.includes(w)))
    .slice(0, 6)
    .map(({ id, text }) => ({ id, text }));
}
