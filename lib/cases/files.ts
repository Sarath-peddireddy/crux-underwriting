// The 8 sample submissions. Names, brokers and Delmar's headline facts come from the brief. The rest is invented.
import type { CaseFile, CaseLocation } from "./types.ts";

const POLICY_START = "2027-03-01";

/** Fills in the fields most locations share. Anything can be overridden. */
function place(l: Partial<CaseLocation> & Pick<CaseLocation, "name" | "address" | "state" | "buildings" | "contents" | "businessIncome" | "sqft" | "yearBuilt">): CaseLocation {
  return { storeys: 1, construction: "Masonry", sprinklers: true, wiring: null, plumbing: null, roof: null, ...l };
}

export const CASES: CaseFile[] = [
  {
    id: "lakefront",
    broker: "westmere",
    subject: "Lakefront Self Storage, new business",
    receivedOn: "2026-12-30",
    policyStart: POLICY_START,
    insured: {
      name: "Lakefront Self Storage LLC",
      address: "2140 Breakwater Road, Erie, PA 16505",
      formedOn: "2012-06-04",
      business: "Self storage, two sites",
      annualSales: 1_900_000,
      employees: 11,
    },
    locations: [
      place({ name: "Breakwater Road", address: "2140 Breakwater Road, Erie, PA 16505", state: "PA", buildings: 3_400_000, contents: 200_000, businessIncome: 600_000, sqft: 28_000, yearBuilt: 2012 }),
      place({ name: "Gannet Street", address: "77 Gannet Street, Erie, PA 16507", state: "PA", buildings: 2_700_000, contents: 200_000, businessIncome: 500_000, sqft: 22_000, yearBuilt: 2015 }),
    ],
    formTotal: 7_600_000,
    formClaimCount: 0,
    lossRun: { insurer: "Harrowgate Mutual", coversFrom: "2021-03-01", valuedOn: "2026-12-14", claims: [] },
    note: [
      "Please find attached our submission for Lakefront Self Storage. They run two sites in Erie and are looking for property and general liability from March 1.",
      "Both buildings have sprinklers. The loss run from the current insurer is attached and shows no claims.",
      "The client would like to settle this in January, so an early answer would help.",
    ],
    updatesShownIn: "schedule",
  },
  {
    id: "delmar",
    broker: "halden",
    subject: "Delmar Print Works, property and GL",
    receivedOn: "2026-12-30",
    policyStart: POLICY_START,
    insured: {
      name: "Delmar Print Works, Inc.",
      address: "600 Letterpress Way, Dayton, OH 45404",
      formedOn: "2004-09-13",
      business: "Commercial printing, offset and digital",
      annualSales: 21_500_000,
      employees: 118,
    },
    locations: [
      place({ name: "Dayton", address: "600 Letterpress Way, Dayton, OH 45404", state: "OH", buildings: 4_200_000, contents: 2_400_000, businessIncome: 600_000, sqft: 30_000, yearBuilt: 2004 }),
      place({ name: "Toledo", address: "1185 Quarto Avenue, Toledo, OH 43607", state: "OH", buildings: 3_500_000, contents: 2_000_000, businessIncome: 600_000, sqft: 25_000, yearBuilt: 1998 }),
      place({ name: "Akron", address: "42 Bindery Street, Akron, OH 44311", state: "OH", buildings: 3_000_000, contents: 1_600_000, businessIncome: 500_000, sqft: 21_500, yearBuilt: null }),
    ],
    formTotal: 18_400_000,
    formClaimCount: 1,
    lossRun: {
      insurer: "Pennant Casualty",
      coversFrom: "2021-03-01",
      valuedOn: "2026-12-09",
      claims: [
        { date: "2024-02-11", kind: "water damage", location: "Akron", description: "Burst pipe above press hall, stock and flooring damaged", paid: 84_000, reserved: 0, open: false },
      ],
    },
    note: [
      "We are pleased to submit Delmar Print Works for your review. Three print plants in Ohio, all with sprinklers, 22 years in business.",
      "There is one claim in the period, a water damage loss that is now closed. Cover is needed from March 1.",
      "The schedule of values and loss run are attached. Let us know if you need anything else.",
    ],
    sampleReply: ["Thank you for the quick question.", "Akron was built in 1991. Nothing replaced since."],
    updatesShownIn: "schedule",
  },
  {
    id: "ridgeway",
    broker: "carrow",
    subject: "Ridgeway Foods, submission for March 1",
    receivedOn: "2026-12-29",
    policyStart: POLICY_START,
    insured: {
      name: "Ridgeway Foods, Inc.",
      address: "3300 Millrace Drive SE, Grand Rapids, MI 49512",
      formedOn: "2009-10-19",
      business: "Wholesale bakery, bread and rolls. Oven baking only, no frying",
      annualSales: 14_200_000,
      employees: 86,
    },
    locations: [
      place({ name: "Millrace Drive", address: "3300 Millrace Drive SE, Grand Rapids, MI 49512", state: "MI", buildings: 3_600_000, contents: 2_100_000, businessIncome: 700_000, sqft: 26_000, yearBuilt: null, wiring: 2018, plumbing: 2018, roof: 2018 }),
      place({ name: "Tamarack Court", address: "18 Tamarack Court, Grand Rapids, MI 49508", state: "MI", buildings: 1_100_000, contents: 600_000, businessIncome: 200_000, sqft: 8_000, yearBuilt: 2009 }),
    ],
    formTotal: 8_300_000,
    formClaimCount: 1,
    lossRun: {
      insurer: "Harrowgate Mutual",
      coversFrom: "2021-03-01",
      valuedOn: "2026-12-11",
      claims: [
        { date: "2023-06-14", kind: "slip", location: "Tamarack Court", description: "Delivery driver slipped at loading door", paid: 9_000, reserved: 0, open: false },
      ],
    },
    note: [
      "Attached is our submission for Ridgeway Foods, a wholesale bakery in Grand Rapids. Oven baking only, there is no frying on either site.",
      "The insured is not certain when the main building on Millrace Drive was built. Wiring, plumbing and roof there were all replaced in 2018.",
      "One small claim in the period, now closed.",
    ],
    updatesShownIn: "note",
  },
  {
    id: "kessler",
    broker: "orchard",
    subject: "Kessler Machine Shop, quote needed",
    receivedOn: "2026-12-30",
    policyStart: POLICY_START,
    insured: {
      name: "Kessler Machine Shop, Inc.",
      address: "915 Spindle Avenue, Lansing, MI 48910",
      formedOn: "1995-04-03",
      business: "Machine shop, precision metal parts",
      annualSales: 12_800_000,
      employees: 64,
    },
    locations: [
      place({ name: "Spindle Avenue", address: "915 Spindle Avenue, Lansing, MI 48910", state: "MI", buildings: 3_000_000, contents: 1_400_000, businessIncome: 500_000, sqft: 20_000, yearBuilt: 1988 }),
      place({ name: "Collet Road", address: "240 Collet Road, Jackson, MI 49202", state: "MI", buildings: 2_100_000, contents: 1_100_000, businessIncome: 400_000, sqft: 14_000, yearBuilt: 1994 }),
      place({ name: "Turnbull Lane", address: "61 Turnbull Lane, Lansing, MI 48911", state: "MI", buildings: 700_000, contents: 300_000, extraContents: { label: "New CNC line", amount: 1_100_000 }, businessIncome: 100_000, sqft: 5_000, yearBuilt: 2003 }),
    ],
    formTotal: 9_600_000,
    formClaimCount: 1,
    lossRun: {
      insurer: "Bellwright Insurance",
      coversFrom: "2021-03-01",
      valuedOn: "2026-12-16",
      claims: [
        { date: "2023-09-05", kind: "equipment", location: "Collet Road", description: "Lathe spindle failure", paid: 12_000, reserved: 0, open: false },
      ],
    },
    note: [
      "Please quote property and general liability for Kessler Machine Shop. Family owned, 31 years in business, three buildings in Michigan.",
      "It has been a good year for them. A new CNC line went in at Turnbull Lane in October and is already running two shifts.",
      "Application, schedule and loss run attached. We are speaking to two other markets, so a quick turnaround would be appreciated.",
    ],
    updatesShownIn: "schedule",
  },
  {
    id: "benning",
    broker: "carrow",
    subject: "Benning Hotels, property and GL",
    receivedOn: "2026-12-29",
    policyStart: POLICY_START,
    insured: {
      name: "Benning Hotels Group LLC",
      address: "800 Overlook Drive, Roanoke, VA 24014",
      formedOn: "2007-11-05",
      business: "Hotels, three properties, up to 4 storeys",
      annualSales: 9_700_000,
      employees: 132,
    },
    locations: [
      place({ name: "Benning Roanoke", address: "800 Overlook Drive, Roanoke, VA 24014", state: "VA", buildings: 3_100_000, contents: 500_000, businessIncome: 600_000, sqft: 22_000, yearBuilt: 1996, storeys: 4 }),
      place({ name: "Benning Staunton", address: "15 Larkspur Street, Staunton, VA 24401", state: "VA", buildings: 2_200_000, contents: 300_000, businessIncome: 400_000, sqft: 16_000, yearBuilt: 2001, storeys: 3 }),
      place({ name: "Benning Lynchburg", address: "2207 Ferry Hill Road, Lynchburg, VA 24503", state: "VA", buildings: 1_300_000, contents: 200_000, businessIncome: 300_000, sqft: 9_500, yearBuilt: 2008, storeys: 2 }),
    ],
    formTotal: 8_900_000,
    formClaimCount: 1,
    lossRun: {
      insurer: "Pennant Casualty",
      coversFrom: "2021-03-01",
      valuedOn: "2026-12-15",
      claims: [
        { date: "2022-08-20", kind: "slip", location: "Benning Roanoke", description: "Guest slipped at pool entrance", paid: 41_000, reserved: 0, open: false },
        { date: "2024-02-06", kind: "water damage", location: "Benning Staunton", description: "Water leak, second floor bathroom", paid: 28_000, reserved: 0, open: false },
        { date: "2025-06-28", kind: "slip", location: "Benning Roanoke", description: "Guest slipped at pool entrance", paid: 0, reserved: 95_000, open: true },
      ],
    },
    note: [
      "We are submitting Benning Hotels, three well kept properties in Virginia, for property and general liability from March 1.",
      "All three have sprinklers. The insured reports one claim in the last five years.",
      "Application, schedule and loss run are attached.",
    ],
    updatesShownIn: "schedule",
  },
  {
    id: "tolland",
    broker: "pike",
    subject: "Tolland Furniture, property",
    receivedOn: "2026-12-30",
    policyStart: POLICY_START,
    insured: {
      name: "Tolland Furniture Company",
      address: "1450 Dovetail Road, High Point, NC 27260",
      formedOn: "2001-02-12",
      business: "Furniture making, with spray finishing on site",
      annualSales: 8_300_000,
      employees: 57,
    },
    locations: [
      place({ name: "Dovetail Road", address: "1450 Dovetail Road, High Point, NC 27260", state: "NC", buildings: 3_300_000, contents: 2_200_000, businessIncome: 700_000, sqft: 25_000, yearBuilt: 1991 }),
    ],
    formTotal: 6_200_000,
    formClaimCount: 0,
    lossRun: null,
    note: [
      "Submission for Tolland Furniture attached. They make dining and bedroom furniture at one site in High Point, including cutting, assembly and spray finishing.",
      "Loss runs have been requested from the current insurer and will follow.",
    ],
    updatesShownIn: "schedule",
  },
  {
    id: "bexley",
    broker: "pike",
    subject: "Quote request, two warehouses",
    receivedOn: "2026-12-28",
    policyStart: POLICY_START,
    insured: {
      name: "Bexley Freight Storage LLC",
      address: "5020 Switchyard Drive, Indianapolis, IN 46241",
      formedOn: "2026-06-08",
      business: "General warehouse, dry goods storage",
      annualSales: 2_100_000,
      employees: 19,
    },
    locations: [
      place({ name: "Switchyard Drive", address: "5020 Switchyard Drive, Indianapolis, IN 46241", state: "IN", buildings: 2_100_000, contents: 600_000, businessIncome: 200_000, sqft: 19_000, yearBuilt: 2003 }),
      place({ name: "Pallet Court", address: "310 Pallet Court, Indianapolis, IN 46221", state: "IN", buildings: 1_800_000, contents: 500_000, businessIncome: 200_000, sqft: 16_000, yearBuilt: 2006 }),
    ],
    formTotal: 5_400_000,
    formClaimCount: 0,
    lossRun: { insurer: "Harrowgate Mutual", coversFrom: "2026-06-08", valuedOn: "2026-12-17", claims: [] },
    note: [
      "Quote request for two warehouses in Indianapolis. Dry goods only, both buildings with sprinklers.",
      "The owners are experienced operators who set up this company in June 2026. No claims to date.",
      "Application, schedule and loss run attached.",
    ],
    updatesShownIn: "schedule",
  },
  {
    id: "orrin",
    broker: "halden",
    subject: "Orrin Cold Storage, March 1 renewal",
    receivedOn: "2026-12-29",
    policyStart: POLICY_START,
    insured: {
      name: "Orrin Cold Storage Inc",
      address: "4410 Icehouse Rd, Milwaukee, WI 53207",
      formedOn: "2010-08-23",
      business: "Cold storage warehousing",
      annualSales: 11_400_000,
      employees: 73,
    },
    locations: [
      place({ name: "Milwaukee", address: "4410 Icehouse Rd, Milwaukee, WI 53207", state: "WI", buildings: 6_200_000, contents: 1_900_000, businessIncome: 900_000, sqft: 38_000, yearBuilt: 2010 }),
      place({ name: "Green Bay", address: "129 Floe Street, Green Bay, WI 54303", state: "WI", buildings: 4_100_000, contents: 1_200_000, businessIncome: 500_000, sqft: 26_000, yearBuilt: 2014 }),
    ],
    formTotal: 14_800_000,
    formClaimCount: 0,
    lossRun: { insurer: "Bellwright Insurance", coversFrom: "2021-03-01", valuedOn: "2026-12-10", claims: [] },
    note: [
      "Please see attached for Orrin Cold Storage, two temperature controlled warehouses in Wisconsin, both with sprinklers.",
      "No claims in the last five years. Cover is needed from March 1.",
    ],
    updatesShownIn: "schedule",
  },
];

/** Already in the policy system stand-in when a sandbox starts. */
export const SEEDED_POLICY_RECORD = {
  name: "Orrin Cold Storage, Inc.",
  address: "4410 Icehouse Road, Milwaukee, WI 53207",
  broker: "Carrow Partners",
  createdOn: "2026-12-20",
};
