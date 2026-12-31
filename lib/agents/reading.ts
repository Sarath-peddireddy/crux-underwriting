// What the reader must return, how code checks it, and how it becomes facts for the rules.
import { z } from "zod";
import { NOT_WANTED, WANTED } from "../rules/guide.ts";
import type { Facts, StatedTotal } from "../rules/types.ts";
import { quoteIsThere, quoteSupports, titleOf, type Cite, type Paper } from "./papers.ts";

const place = { document: z.string(), place: z.string(), quote: z.string() };
/** One value with where it came from. value is null when no document says it. */
const cited = <T extends z.ZodType>(value: T) => z.object({ value: value.nullable(), ...place });

const replaced = z.union([z.number(), z.literal("never")]);

const amount = z.object({
  kind: z.enum(["building", "contents", "business income"]),
  label: z.string(),
  amount: z.number(),
  ...place,
});

export const Reading = z.object({
  insuredName: cited(z.string()),
  address: cited(z.string()),
  business: cited(z.string()),
  businessClass: z.enum([...WANTED, ...NOT_WANTED, "something else"]),
  businessStarted: cited(z.string()),
  policyStart: cited(z.string()),
  formTotal: cited(z.number()),
  formClaimCount: cited(z.number()),
  locations: z.array(z.object({
    name: z.string(),
    state: cited(z.string()),
    values: z.array(amount),
    sqft: cited(z.number()),
    yearBuilt: cited(z.number()),
    storeys: cited(z.number()),
    sprinklers: cited(z.boolean()),
    wiringReplaced: cited(replaced),
    plumbingReplaced: cited(replaced),
    roofReplaced: cited(replaced),
  })),
  scheduleTotal: cited(z.number()),
  claimsCoverFrom: cited(z.string()),
  claims: z.array(z.object({
    date: z.string(),
    kind: z.enum(["water damage", "slip", "equipment", "fire", "theft", "other"]),
    location: z.string().nullable(),
    description: z.string(),
    paid: z.number(),
    reserved: z.number(),
    open: z.boolean(),
    ...place,
  })),
  instructionsFound: z.array(z.object(place)),
});
export type Reading = z.infer<typeof Reading>;

/** What the second reader returns. Only the insured value figures. */
export const SecondReading = z.object({
  formTotal: z.object({ amount: z.number().nullable(), quote: z.string() }),
  items: z.array(z.object({ location: z.string(), label: z.string(), amount: z.number(), place: z.string() })),
});
export type SecondReading = z.infer<typeof SecondReading>;

/** A JSON schema the providers accept. */
export function schemaFor(shape: z.ZodType): unknown {
  const { $schema: _, ...schema } = z.toJSONSchema(shape) as Record<string, unknown>;
  return schema;
}

export interface CheckedField extends Cite {
  label: string;
  value: unknown;
  isValue: boolean; // part of the insured value
  verified: boolean; // the quote is really there, and it contains this value
}

/** Every figure the reader found, each one checked against the document by code. */
export function checkReading(reading: Reading, papers: Paper[]): { fields: CheckedField[]; missing: string[] } {
  const fields: CheckedField[] = [];
  const missing: string[] = [];
  const add = (label: string, item: Cite & { value: unknown }, isValue = false) => {
    if (item.value === null) return void missing.push(label);
    const { value, document, place, quote } = item;
    fields.push({ label, value, document, place, quote, isValue, verified: quoteIsThere(papers, item) && quoteSupports(value, quote) });
  };
  add("Name", reading.insuredName);
  add("Address", reading.address);
  add("Business", reading.business);
  add("Date business started", reading.businessStarted);
  add("Cover starts", reading.policyStart);
  add("Total insured value on the form", reading.formTotal, true);
  add("Claims on the form", reading.formClaimCount);
  for (const l of reading.locations) {
    for (const v of l.values) add(`${v.label}, ${l.name}`, { ...v, value: v.amount }, true);
    add(`State, ${l.name}`, l.state);
    add(`Square feet, ${l.name}`, l.sqft);
    add(`Year built, ${l.name}`, l.yearBuilt);
    add(`Storeys, ${l.name}`, l.storeys);
    add(`Sprinklers, ${l.name}`, l.sprinklers);
    add(`Wiring replaced, ${l.name}`, l.wiringReplaced);
    add(`Plumbing replaced, ${l.name}`, l.plumbingReplaced);
    add(`Roof replaced, ${l.name}`, l.roofReplaced);
  }
  add("Total written on the locations sheet", reading.scheduleTotal, true);
  add("Claims history starts", reading.claimsCoverFrom);
  for (const c of reading.claims) add(`Claim, ${c.date}`, { ...c, value: c.paid });
  return { fields, missing };
}

/** The reader's findings as facts for the rules engine. Throws if the file cannot be judged at all. */
export function factsFrom(reading: Reading, extraTotals: StatedTotal[], duplicate: Facts["duplicate"]): Facts {
  const need = (value: string | null, label: string) => {
    if (!value) throw new Error(`The documents do not give the ${label}, so the rules cannot be applied.`);
    return value;
  };
  if (reading.locations.length === 0) throw new Error("No locations were found in the documents.");
  const statedTotals: StatedTotal[] = [];
  if (reading.formTotal.value !== null) statedTotals.push({ source: titleOf(reading.formTotal.document), value: reading.formTotal.value });
  if (reading.scheduleTotal.value !== null) statedTotals.push({ source: "Total written on the sheet", value: reading.scheduleTotal.value });

  return {
    policyStart: need(reading.policyStart.value, "policy start date"),
    formedOn: need(reading.businessStarted.value, "date the business started"),
    businessClass: reading.businessClass,
    locations: reading.locations.map((l) => {
      const sum = (kind: string) => l.values.filter((v) => v.kind === kind).reduce((total, v) => total + v.amount, 0);
      if (l.sqft.value === null) throw new Error(`The documents do not give the square feet of ${l.name}.`);
      return {
        name: l.name,
        state: need(l.state.value, `state of ${l.name}`),
        buildings: sum("building"), contents: sum("contents"), businessIncome: sum("business income"),
        sqft: l.sqft.value, yearBuilt: l.yearBuilt.value, storeys: l.storeys.value, sprinklers: l.sprinklers.value,
        wiring: l.wiringReplaced.value, plumbing: l.plumbingReplaced.value, roof: l.roofReplaced.value,
      };
    }),
    statedTotals: [...statedTotals, ...extraTotals],
    confirmed: null,
    lossRun: reading.claimsCoverFrom.value === null ? null : {
      coversFrom: reading.claimsCoverFrom.value,
      claims: reading.claims.map(({ date, kind, location, paid, reserved }) => ({ date, kind, location, paid, reserved })),
    },
    formClaimCount: reading.formClaimCount.value,
    priorRecord: null,
    duplicate,
  };
}
