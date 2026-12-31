# FACTS: ground truth

Three labels are used. Keep them separate, also in the README.
- **CONFIRMED**: in the brief, or said by the client.
- **CLIENT DOES NOT KNOW**: she was asked and had no figure.
- **ASSUMED**: ours. Editable in the product where it affects a number.

## 1. The brief
- Title: Commercial insurance submission intake and underwriting triage.
- Client: Tarnfield Commercial Insurance (fictional). The insurer.
- Business: property and general liability insurance for mid-sized US businesses, sold through independent brokers.
- Contact: Dana Whitfield, Head of Underwriting Operations. Played by an AI agent.
- We present to: Chief Underwriting Officer, Compliance lead, two Underwriters.

### Current process (CONFIRMED, brief)
- Brokers email about 1,200 new submissions a month to a shared inbox.
- A submission is usually an application form, a schedule of locations and values, claims history and a covering note, as PDFs and spreadsheets.
- Nine underwriting assistants read each one, key details into the policy system, check the appetite guide, and ask the broker for anything missing.
- One of 14 underwriters decides: quote, decline, or refer to someone with higher authority.
- A first response takes three working days on average. Brokers usually send the same business to several insurers.

### What the client needs (CONFIRMED, brief)
1. Agents that prepare each submission for an underwriter's decision.
2. A product assistants and underwriters would use every day, alongside the existing policy system.
3. A person making every decision to quote, decline or refer.
4. A record, for any submission, of the information used, the recommendation, who decided and why. Regulators and internal audit ask for this.

### Details shown in the brief's own animation (CONFIRMED)
Inbox: Orrin Cold Storage (Halden Brokerage), "Quote request, two warehouses" (Pike and Lowe), Delmar Print Works (Halden Brokerage), Benning Hotels, property and GL (Carrow Partners), Lakefront Self Storage (Westmere Insurance), Tolland Furniture (Pike and Lowe), Kessler Machine Shop (Orchard Risk), Ridgeway Foods (Carrow Partners).

Delmar Print Works: commercial printing, 3 Ohio locations: Dayton $7.2m, Toledo $6.1m, Akron $5.1m, total $18.4m. One claim, water damage. Cover from March 1. Year built: missing.

## 2. What Dana answered (CONFIRMED)
1. **Time.** An assistant spends about 45 minutes on a submission on average (her estimate). Large property schedules can take half a day.
2. **Missing items.** No set list of what stops a decision and what can be a condition. Claims history and building details are most often missing. A wrong insured value is the most serious error, because the price depends on it.
3. **Decline and refer.** About 3 in 10 submissions fall outside appetite. Files are referred when they exceed the underwriter's authority, $10 million total insured value, or $50 million for a senior underwriter, or when they need any exception to the appetite guide.
4. **Policy system.** It has an API that can create and read records. No rule on whether a person must key details. Her concern is a wrong insured value, and underwriters need to see where each figure came from.
5. **Success.** A first response the same day for complete submissions.

## 3. CLIENT DOES NOT KNOW
- Underwriter time per file.
- How the three days splits between their own queue and waiting on the broker.
- The breakdown of decline reasons.
- Whether value or exceptions cause more referrals.
- Whether "first response" means the first reply of any kind or the decision.

The product should produce these answers as a by-product of its record.

## 4. ASSUMED
- "First response" means the decision, the stricter reading. We show two clocks: first reply, and ready to decide.
- Value over authority is the more common referral reason.
- Above $50 million goes to the Chief Underwriting Officer.
- An exception goes one level above whoever could decide on value alone.
- Insured value and claims history always stop a quote when missing or in doubt, unless the file is already outside appetite. Then nothing is chased.
- If the form and the loss run disagree, the loss run settles it, so claims history is not "in doubt". This holds only when the loss run covers the full period needed. If it does not, the file stops.
- Building details stop a quote only when the answer could change the outcome. Signed forms and inspections can be conditions of a quote.
- "Stop" means no quote. An underwriter can still decline or refer, with a reason.
- If value sources conflict and a person confirms the lower figure, they must give a reason and the file stays at the higher desk. Only a corrected document from the broker can lower the desk.
- The policy API has no update. Corrections are made by a person in the policy system.
- A working month is 21 days and a working day is 7.5 hours.
- The appetite guide in `docs/rules.md` is our stand-in, not the client's.

## 5. Maths (derived, recheck with a script)
- 1,200 x 45 min = 900 assistant hours a month.
- 1,200 / 21 = about 57 files a day, about 6.3 per assistant and 4.1 per underwriter.
- Three working days = 22.5 hours.
- Underwriter ceiling: 14 x 21 x 7.5 / 1,200 = about 1.84 hours a file, if they did nothing else.
- So hands-on time is at most 0.75 + 1.84 = about 2.6 hours, about 11.5% of the wait. **At least 88% is waiting.** This holds under both meanings of "first response", as an average.
- 30% of 1,200 = 360 files a month outside appetite. At 45 minutes each, about 270 hours a month. Assumes those files take the average time.

## 6. Insurance words
- **Broker**: middleman who sends the business's papers to several insurers.
- **Underwriter**: decides whether to take a risk, and on what terms.
- **Appetite guide**: the risks the insurer wants and does not want.
- **Total insured value (TIV)**: buildings, contents and business income, over all locations.
- **Claim**: a request to be paid after a loss. **Loss run**: the official claims list from the past insurer.
- **Refer**: pass to someone with higher authority.
- **Clearance**: checking the same business has not already come in through another broker.
