// Crux logic: which missing or doubtful fact could change the status, the desk or the price?
//
// 1. List each open fact, with the few answers that matter (taken from the rule breakpoints).
// 2. Run the rules on every combination of answers.
// 3. A fact is a crux if changing only that fact, with the others held still, changes the outcome.
//
// Trying every combination is what catches two gaps that look harmless alone but matter together.
import {
  CLAIMS_YEARS, DESKS, HOTEL_MAX_STOREYS, LARGE_CLAIM_OVER, MIN_YEARS_IN_BUSINESS, OLD_BUILDING_BEFORE,
  PLUMBING_MAX_AGE, REPLACED_WITHIN_YEARS, SPRINKLERS_OVER, TOO_MANY_CLAIMS,
} from "./guide.ts";
import { money, unique, yearOf, yearsBefore } from "./helpers.ts";
import { isNewBusiness, settledOutcome } from "./settled.ts";
import type { Claim, Desk, Facts, Location, OpenFact, Settled } from "./types.ts";
import { deskForValue, possibleValues, valueConfirmed, valueDoubts, valueForDesk } from "./value.ts";

const MAX_COMBINATIONS = 50_000;

/** One "what if": the facts with some answers filled in, and the insured value to use. */
interface Scenario {
  facts: Facts;
  value: number;
}
interface Answer {
  answer: string;
  apply: (s: Scenario) => Scenario;
}
interface Question {
  id: string;
  label: string;
  about: OpenFact["about"];
  answers: Answer[];
}
interface CruxResult {
  openFacts: OpenFact[];
  possibleDesks: Desk[];
  /** The outcome using the first answer to everything. Only safe to show when nothing holds the file. */
  ifNothingHolds: Settled;
}

/** C1: claims history must reach back this far. */
export function claimsNeededFrom(facts: Facts): string {
  const fiveYears = yearsBefore(facts.policyStart, CLAIMS_YEARS);
  return facts.formedOn > fiveYears ? facts.formedOn : fiveYears;
}

export function claimsHistoryMissing(facts: Facts): boolean {
  return !facts.lossRun || facts.lossRun.coversFrom > claimsNeededFrom(facts);
}

// ---- Step 1: the open facts and their possible answers ----

function listQuestions(facts: Facts): Question[] {
  const questions: Question[] = [];
  if (!valueConfirmed(facts) && valueDoubts(facts).length > 0) questions.push(valueQuestion(facts));
  if (claimsHistoryMissing(facts)) questions.push(claimsQuestion(facts));
  facts.locations.forEach((l, i) => questions.push(...buildingQuestions(facts, l, i)));
  if (isNewBusiness(facts) && !facts.priorRecord) questions.push(priorRecordQuestion(facts));
  return questions;
}

function valueQuestion(facts: Facts): Question {
  return {
    id: "insuredValue",
    label: "Insured value",
    about: "value",
    answers: possibleValues(facts).map((v) => ({
      answer: `${v.source}: ${money(v.value)}`,
      apply: (s) => ({ ...s, value: v.value }),
    })),
  };
}

function pretendClaim(facts: Facts, kind: string, location: string | null, paid: number): Claim {
  return { date: facts.policyStart, kind, location, paid, reserved: 0 };
}

function claimsQuestion(facts: Facts): Question {
  const known = facts.lossRun?.claims ?? [];
  const withClaims = (answer: string, extra: Claim[]): Answer => ({
    answer,
    apply: (s) => ({
      ...s,
      facts: { ...s.facts, lossRun: { coversFrom: claimsNeededFrom(facts), claims: [...known, ...extra] } },
    }),
  });
  const small = pretendClaim(facts, "slip", null, 1);
  return {
    id: "claimsHistory",
    label: "Claims history",
    about: "claims",
    answers: [
      withClaims("No other claims", []),
      withClaims(`${TOO_MANY_CLAIMS} small claims`, Array(TOO_MANY_CLAIMS).fill(small)),
      withClaims(`One claim over ${money(LARGE_CLAIM_OVER)}`, [pretendClaim(facts, "slip", null, LARGE_CLAIM_OVER + 1)]),
      ...facts.locations.map((l) => withClaims(`Water damage at ${l.name}`, [pretendClaim(facts, "water damage", l.name, 1)])),
    ],
  };
}

function priorRecordQuestion(facts: Facts): Question {
  const supplied = (answer: string, claims: Claim[]): Answer => ({
    answer,
    apply: (s) => ({ ...s, facts: { ...s.facts, priorRecord: { years: MIN_YEARS_IN_BUSINESS, claims } } }),
  });
  const small = pretendClaim(facts, "slip", null, 1);
  return {
    id: "priorRecord",
    label: "Loss record from the owners' earlier business",
    about: "priorRecord",
    answers: [
      { answer: "Not supplied", apply: (s) => s },
      supplied("Supplied, no claims", []),
      supplied(`Supplied, ${TOO_MANY_CLAIMS} claims`, Array(TOO_MANY_CLAIMS).fill(small)),
    ],
  };
}

function buildingQuestions(facts: Facts, l: Location, index: number): Question[] {
  const questions: Question[] = [];
  const ask = (field: keyof Location, label: string, answers: [string, unknown][]) => {
    questions.push({
      id: `${l.name}.${field}`,
      label: `${label}, ${l.name}`,
      about: "building",
      answers: answers.map(([answer, value]) => ({
        answer,
        apply: (s) => ({
          ...s,
          facts: { ...s.facts, locations: s.facts.locations.map((loc, i) => (i === index ? { ...loc, [field]: value } : loc)) },
        }),
      })),
    });
  };

  const startYear = yearOf(facts.policyStart);
  const plumbingOk = startYear - PLUMBING_MAX_AGE; // 1987 for a 2027 start
  const recent = startYear - REPLACED_WITHIN_YEARS; // 2002 for a 2027 start
  const couldBeBefore = (year: number) => l.yearBuilt === null || l.yearBuilt < year;

  if (l.yearBuilt === null) {
    ask("yearBuilt", "Year built", [
      [`Before ${OLD_BUILDING_BEFORE}`, OLD_BUILDING_BEFORE - 1],
      [`${OLD_BUILDING_BEFORE} to ${plumbingOk - 1}`, plumbingOk - 1],
      [`${plumbingOk} or later`, plumbingOk],
    ]);
  }
  if (l.plumbing === null && couldBeBefore(plumbingOk)) {
    ask("plumbing", "Plumbing last replaced", [
      ["Not replaced", "never"],
      [`Replaced ${plumbingOk} to ${recent - 1}`, plumbingOk],
      [`Replaced ${recent} or later`, recent],
    ]);
  }
  if (l.wiring === null && couldBeBefore(OLD_BUILDING_BEFORE)) {
    ask("wiring", "Wiring last replaced", [["Not replaced", "never"], [`Replaced ${recent} or later`, recent]]);
  }
  if (l.roof === null && couldBeBefore(OLD_BUILDING_BEFORE)) {
    ask("roof", "Roof last replaced", [["Not replaced", "never"], [`Replaced ${recent} or later`, recent]]);
  }
  if (l.sprinklers === null && l.buildings > SPRINKLERS_OVER) {
    ask("sprinklers", "Sprinklers", [["Yes", true], ["No", false]]);
  }
  if (l.storeys === null && facts.businessClass === "hotel") {
    ask("storeys", "Number of storeys", [
      [`Up to ${HOTEL_MAX_STOREYS}`, HOTEL_MAX_STOREYS],
      [`Over ${HOTEL_MAX_STOREYS}`, HOTEL_MAX_STOREYS + 1],
    ]);
  }
  return questions;
}

// ---- Step 2: run the rules on every combination ----

/** Every way to pick one answer per question, as lists of answer numbers: [0,0], [0,1], [1,0]... */
function combinations(questions: Question[]): number[][] {
  let picks: number[][] = [[]];
  for (const q of questions) picks = picks.flatMap((p) => q.answers.map((_, i) => [...p, i]));
  return picks;
}

export function findCrux(facts: Facts): CruxResult {
  const questions = listQuestions(facts);
  const start: Scenario = { facts, value: valueForDesk(facts) };
  const count = questions.reduce((n, q) => n * q.answers.length, 1);
  if (count > MAX_COMBINATIONS) return tooManyGaps(facts, questions);

  const results = combinations(questions).map((picks) => {
    let s = start;
    picks.forEach((pick, q) => (s = questions[q].answers[pick].apply(s)));
    return { picks, value: s.value, settled: settledOutcome(s.facts, s.value) };
  });

  // ---- Step 3: does changing one fact alone change the outcome? ----
  const openFacts = questions.map((question, q): OpenFact => {
    // Inside a group every OTHER answer is the same, so any difference comes from this fact.
    const groups = [...Map.groupBy(results, (r) => r.picks.filter((_, i) => i !== q).join()).values()];
    const differs = (read: (r: (typeof results)[number]) => unknown) => groups.some((g) => unique(g.map(read)).length > 1);

    const changes: OpenFact["changes"] = [];
    if (differs((r) => r.settled.status)) changes.push("status");
    if (differs((r) => r.settled.desk)) changes.push("desk");
    if (differs((r) => r.value)) changes.push("price");

    return {
      id: question.id,
      label: question.label,
      about: question.about,
      isCrux: changes.length > 0,
      changes,
      answers: question.answers.map((a, i) => ({
        answer: a.answer,
        outcomes: unique(results.filter((r) => r.picks[q] === i).map((r) => `${r.settled.status} ${r.settled.desk}`)),
      })),
    };
  });

  return {
    openFacts: openFacts.sort((a, b) => rank(a) - rank(b)),
    possibleDesks: DESKS.filter((d) => results.some((r) => r.settled.desk === d)),
    ifNothingHolds: results[0].settled,
  };
}

/** Changes status first, then desk, then price, then not worth chasing. */
function rank(f: OpenFact): number {
  if (f.changes.includes("status")) return 0;
  if (f.changes.includes("desk")) return 1;
  return f.isCrux ? 2 : 3;
}

/** Too much is missing to test it all. Play safe: every gap matters, and any desk from the lowest up is possible. */
function tooManyGaps(facts: Facts, questions: Question[]): CruxResult {
  const lowest = Math.min(...possibleValues(facts).map((v) => DESKS.indexOf(deskForValue(v.value))));
  return {
    openFacts: questions.map((q) => ({
      id: q.id, label: q.label, about: q.about, isCrux: true, changes: ["status", "desk"], answers: [],
    })),
    possibleDesks: DESKS.slice(lowest),
    ifNothingHolds: settledOutcome(facts, valueForDesk(facts)),
  };
}
