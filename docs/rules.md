# Rules: appetite guide v1.0 and crux logic

Our stand-in for the client's guide. Only the authority limits and "any exception is referred" are CONFIRMED by the client. The rest is ASSUMED.
All of this is plain TypeScript with unit tests. No LLM. Each rule has an id, and every outcome lists the ids that caused it.

## A. Appetite
- **A1 States**: OH, PA, NY, NJ, MI, IN, IL, WI, VA, NC, GA, TN, MO, KY, MD. Any other state is outside appetite.
- **A2 Wanted**: commercial printing, machine shop, self storage, cold storage, hotel up to 6 storeys, bakery or food processing without frying, general warehouse.
- **A3 Not wanted**: woodworking or furniture making with spray finishing, foundry, fireworks or explosives, waste recycling, nightclub, cannabis.
- **A4** A class in neither list is an exception.

## B. Property
- **B1** TIV = buildings + contents + business income, summed over all locations on the schedule. Code does the sum.
- **B2** If two sources for the TIV (such as the form and the schedule) differ by more than $1,000, the value is in doubt. Stop until a person confirms.
- **B3** Building value under $100 or over $400 per sq ft is in doubt. Stop until a person confirms.
- **B4** A building from before 1980 needs wiring, plumbing and roof each replaced in the last 25 years. If not, exception.
- **B5** A building worth over $5m without sprinklers is an exception.
- **B6** If a building had a water damage claim in the last 5 years, its plumbing must be 40 years old or less. Plumbing age counts from the later of year built and last replacement. If older, exception.
- **B7** If a building detail is missing (year built, wiring, plumbing, roof, sprinklers, or storeys for a hotel) and the crux logic shows the answer could change the outcome, stop until it is known. If no answer changes the outcome, B7 does not apply and nothing is chased.
- **B8** If a person confirms a value lower than the highest source, they must give a reason, and the desk is still set by the highest source. Only a corrected document from the broker can lower the desk. Without a reason the value is not confirmed.

## C. Claims
- **C1** Claims history is needed for 5 years, or the life of the business if shorter. Missing, or covering less than that, means stop.
- **C2** 3 or more claims in 5 years is an exception.
- **C3** Any single claim over $250,000 (paid plus reserved) is an exception.
- **C4** Under 3 years in business is "too new to know", an exception, unless the owners supply a 3-year record from an earlier business. Zero claims with little history must never be shown as "clean".
- **C5** If the form and the loss run disagree, use the loss run and show the disagreement. The file does not stop for this. C5 applies only when the loss run covers the full period in C1. If it does not, C1 stops the file.

## D. Clearance and authority
- **D1** Before creating anything, read the policy system by normalised legal name and address. A match means stop: a person decides which broker holds it, and gives a reason to clear it. Records are searched inside one visitor's sandbox only, and a record made from the same submission is not a match.
- **D2** Value desk: up to and including $10,000,000 is underwriter, up to and including $50,000,000 is senior, above is CUO. The client said "exceed", so exactly $10m is within an underwriter's authority.
- **D3** An exception needs one desk above the value desk, up to CUO.

Ages are measured at the policy start date. Claims windows run back from it.

## Outcome
`{ status, desk, possibleDesks[], reasons[] }`
- `OUTSIDE`: outside appetite. Recommend decline. A person may instead refer it as an exception.
- `HOLD`: something must be settled first. No recommendation yet, and no single desk. It lists every desk the file could end at, once the open facts are known.
- `EXCEPTION`: recommend refer to the required desk. If the person looking is at that desk or above, show "Exception: your decision" with the reasons.
- `WITHIN`: can be quoted by the named desk. If the person looking is below that desk, recommend refer.

Order of checks: A1 to A3 first, because nothing else can rescue those. Then the checks that hold a file: D1, B1 to B3, C1, B7. Then the rest.

## Who may click what (enforced on the server)
- Quote: only if status is WITHIN, or EXCEPTION at the required desk, **and** the person's desk is high enough, **and** the value is confirmed.
- Decline or refer: any underwriter desk, with a reason, in any status. HOLD blocks quote only.
- Assistants and compliance cannot decide.

## Crux logic
For each missing or doubtful fact:
1. List the possible answers that matter, taken from the rule breakpoints. For a conflict, use each conflicting reading.
2. Run the rules once per answer, everything else unchanged.
3. Compare the outcomes: status, desk, and whether the insured value moves.
4. More than one distinct outcome means this fact is a **crux**. One outcome means it is **not worth chasing**.
5. An optional fact, such as a loss record from an earlier business (C4), can be a crux but never holds the file.

If several facts are open, test them together too, so two harmless-looking gaps that matter jointly are not missed.
If the file is OUTSIDE, chase nothing.
Rank: changes status, then desk, then price.

Always settled whatever the crux result: insured value in doubt, and claims history missing. The one exception is a file that is OUTSIDE, where nothing is chased.

**Known limit, say it openly**: crux is only as good as the written rules. It cannot weigh judgement that is not in the guide. That is why a person decides.

## Unit tests to include
- TIV exactly 10,000,000 / 10,000,001 / 50,000,000 / 50,000,001.
- Year built 1979 / 1980, with and without replacements.
- Built 1983, no plumbing work: WITHIN without a water claim, EXCEPTION with one.
- 2 versus 3 claims. A claim just outside the 5-year window.
- Outside appetite with claims history missing: OUTSIDE, chase nothing.
- B8: lower figure without a reason stays on HOLD. With a reason, value is confirmed and the higher desk is kept. A corrected document lowers the desk.
- B7: Delmar holds. Ridgeway does not.
- C5 with a full loss run does not stop. With a short loss run, C1 stops.
- HOLD: quote blocked, decline and refer allowed, possible desks listed.
- D1: a file never matches its own record, or a record in another sandbox.
