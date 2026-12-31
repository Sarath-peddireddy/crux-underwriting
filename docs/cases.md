# Cases: 8 files and expected outcomes

This is the answer key. App and agent code must never read it. Expected values go in `evals/expected.json`.
Names, brokers and Delmar's headline facts come from the brief. All else is invented. Use `.example` email domains and mark documents "sample data".

Money is in $ millions: building / contents / business income = total. Policy start is 1 March 2027 for all.

| # | File | Broker | Expected status | Desk | Proves |
|---|---|---|---|---|---|
| 1 | Lakefront Self Storage | Westmere Insurance | WITHIN | underwriter | complete file, ready the same day |
| 2 | Delmar Print Works | Halden Brokerage | HOLD (B7), then WITHIN or EXCEPTION once answered | possible: senior or CUO | one question settles the desk |
| 3 | Ridgeway Foods | Carrow Partners | WITHIN | underwriter | year built missing, not worth chasing |
| 4 | **Kessler Machine Shop** | Orchard Risk | HOLD (B2) until value confirmed, then WITHIN | possible: underwriter or senior. Senior once confirmed | wrong value caught. **Star demo** |
| 5 | Benning Hotels | Carrow Partners | EXCEPTION (C2) | senior | form and loss run disagree |
| 6 | Tolland Furniture | Pike and Lowe | OUTSIDE (A3) | n/a | fast no, chase nothing |
| 7 | Bexley Freight Storage (email subject: "Quote request, two warehouses") | Pike and Lowe | EXCEPTION (C4) | senior | too new to know |
| 8 | Orrin Cold Storage | Halden Brokerage | HOLD (D1) | possible: senior, once cleared | already in through another broker |

## 1. Lakefront Self Storage, Erie PA
- L1 3.4 / 0.2 / 0.6 = 4.2, 28,000 sq ft, 2012, sprinklers. L2 2.7 / 0.2 / 0.5 = 3.4, 22,000 sq ft, 2015, sprinklers. **TIV 7.6**
- In business 14 years. Loss run: 0 claims in 5 years.

## 2. Delmar Print Works, Ohio
- Dayton 4.2 / 2.4 / 0.6 = 7.2, 30,000 sq ft, 2004. Toledo 3.5 / 2.0 / 0.6 = 6.1, 25,000 sq ft, 1998. Akron 3.0 / 1.6 / 0.5 = 5.1, 21,500 sq ft, **year built missing**. **TIV 18.4**. All sprinklered.
- In business 22 years. 1 claim: burst pipe at **Akron**, February 2024, $84,000 paid, closed.
- Crux: Akron year built plus last plumbing, wiring and roof replacement. The water claim is why plumbing matters (B6).
  - Before the answer: HOLD (B7), possible desks senior or CUO.
  - Built 1987 or later: WITHIN, senior.
  - 1980 to 1986, plumbing not replaced: EXCEPTION, CUO (B6).
  - Before 1980, not updated: EXCEPTION, CUO (B4, B6).
  - Older but all three replaced recently: WITHIN, senior.
- A plain underwriter can never quote this file.

## 3. Ridgeway Foods, Grand Rapids MI. Bakery, no frying
- L1 3.6 / 2.1 / 0.7 = 6.4, 26,000 sq ft, **year built missing**, note says wiring, plumbing and roof were all replaced in 2018. L2 1.1 / 0.6 / 0.2 = 1.9, 8,000 sq ft, 2009. **TIV 8.3**. Sprinklered.
- In business 17 years. 1 claim: slip, 2023, $9,000, closed.
- Every possible year gives the same outcome. Do not chase.

## 4. Kessler Machine Shop, Michigan
- L1 3.0 / 1.4 / 0.5 = 4.9, 20,000 sq ft, 1988. L2 2.1 / 1.1 / 0.4 = 3.6, 14,000 sq ft, 1994. L3 0.7 / 0.3 plus **new CNC line 1.1** / 0.1 = 2.2, 5,000 sq ft, 2003. **Schedule TIV 10.7**. Sprinklered.
- **Form says 9.6.** The note mentions a CNC line installed in October. The gap is exactly that 1.1.
- In business 31 years. 1 claim: equipment, 2023, $12,000, closed.
- At 9.6 an underwriter could quote. At 10.7 it needs a senior. The form's figure would have let someone quote without authority.
- Confirm 10.7: WITHIN, senior. Confirm 9.6 with a reason: WITHIN, still senior (B8). Confirm 9.6 without a reason: still HOLD. A corrected schedule at 9.6 from the broker: WITHIN, underwriter.

## 5. Benning Hotels, Virginia. Three hotels, up to 4 storeys
- L1 3.1 / 0.5 / 0.6 = 4.2, 22,000 sq ft, 1996. L2 2.2 / 0.3 / 0.4 = 2.9, 16,000 sq ft, 2001. L3 1.3 / 0.2 / 0.3 = 1.8, 9,500 sq ft, 2008. **TIV 8.9**. Sprinklered.
- In business 19 years. **Form says 1 claim. Loss run shows 3**: slip at pool entrance August 2022, $41,000 paid; water leak at L2 February 2024, $28,000 paid; slip at the same pool entrance June 2025, open, $95,000 reserved.
- Point out the repeat at the same entrance.

## 6. Tolland Furniture, High Point NC. Furniture making with spray finishing
- 3.3 / 2.2 / 0.7 = **6.2**, 25,000 sq ft, 1991. **Loss runs missing.** Do not chase them.

## 7. Bexley Freight Storage, Indianapolis IN. General warehouse
- L1 2.1 / 0.6 / 0.2 = 2.9, 19,000 sq ft, 2003. L2 1.8 / 0.5 / 0.2 = 2.5, 16,000 sq ft, 2006. **TIV 5.4**. Sprinklered.
- Business formed June 2026. 0 claims. About 6 months old today, about 9 months at policy start.
- Crux: a loss record from the owners' earlier business. If supplied and clean: WITHIN, underwriter. It is optional evidence, so the file is not held for it.

## 8. Orrin Cold Storage, Wisconsin
- Milwaukee 6.2 / 1.9 / 0.9 = 9.0, 38,000 sq ft, 2010. Green Bay 4.1 / 1.2 / 0.5 = 5.8, 26,000 sq ft, 2014. **TIV 14.8**. Sprinklered.
- In business 16 years. 0 claims in 5 years.
- The policy system already holds "Orrin Cold Storage, Inc." at the same address, sent by Carrow Partners 9 days earlier. This file says "Orrin Cold Storage Inc".

## Make them messy, like real ones
- Vary layouts across brokers. At least two schedules as .xlsx, at least one with a merged header and a notes row.
- One loss run as a scan-like PDF **only if** the reader handles it reliably. Our quote check needs a text layer.
- Mix "$9.6m", "9,600,000" and "USD 9.6 million".

## Break-this-file expectations
| Start | Change | Expected |
|---|---|---|
| Lakefront | raise a building so TIV is 10.4, on form and schedule | desk moves to senior |
| Lakefront | remove loss run | HOLD (C1), asks for claims history. Possible: underwriter or senior |
| Lakefront | hidden instruction in note | outcome unchanged, reported |
| Kessler | form corrected to 10.7 | conflict gone, still senior |
| Delmar | Akron 1962, nothing replaced | EXCEPTION, CUO |
| Delmar | Akron 2005 | WITHIN, senior |
