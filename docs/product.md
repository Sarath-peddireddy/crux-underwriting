# Product: Crux

## One line
Every file turns on one or two facts. Crux finds them, sends the file to the right desk, and keeps the proof.

## Core question
Which fact, **missing or doubtful**, could change the **decision, the desk or the price**?
- If a possible answer changes the outcome: ask the broker only that.
- If no possible answer changes it: do not chase. The underwriter can decide now.

## Users
| User | Wants | Gets |
|---|---|---|
| Underwriting assistant | stop keying, stop chasing needlessly | fields filled with sources, one confirm step, broker email drafted |
| Underwriter ($10m) | trust it, save time | the one fact that matters, sources, only the buttons they may use |
| Senior underwriter ($50m) | files that truly need them, first time | direct routing with the reason |
| Chief Underwriting Officer | win more good business | one summary line on the inbox: ready today, waiting on us, waiting on broker, outside appetite |
| Compliance lead | prove who decided and why | full record, readable without help |

## Four screens
0. **The email** (first tab of every file): the broker's full email, the files that came with it, and what is missing, with the proof.
1. **Inbox**: 8 emails, status, desk needed, two clocks. Outside-appetite files are visible at once. One small summary line on top: ready today, waiting on us, waiting on broker, outside appetite.
2. **Assistant check**: documents beside fields. The insured value gets the most careful treatment: every source side by side, a person confirms, then one click creates the policy record. Confirming the lower of two conflicting figures needs a reason and does not lower the desk. A possible duplicate is cleared here by a person, with a reason.
3. **Underwriter decision**: recommendation, the crux, evidence, then quote / decline / refer with a required reason. A file on hold shows the desks it could end at. Hold blocks quote only.
4. **Audit record**: what was known, which guide version, what the agents said, who decided, when and why.

## Flow
email arrives -> agents work, shown live -> assistant confirms value -> policy record created -> underwriter decides -> record saved

## How a visitor starts
Every visitor starts with a morning that has already begun. Priya Raman has confirmed Lakefront, Ridgeway, Benning and Bexley, and Marcus Bell has quoted Ridgeway. The record marks these as sample actions, done before the visitor arrived. Arrival times are set just before the real saved runs, so no file arrives after it was read.

## Where a file stands
One function (`lib/views/state.ts`) gives the header, the label, the inbox group and the clock, so they cannot disagree.
- **Needs you**: a person here has something to do. The label says what: choose the broker, settle the insured value, send one question, or confirm the value.
- **Waiting on the broker**: only after a person has sent the question.
- **Ready to decide**: only when a person has confirmed the value and nothing holds the file.
- **Outside appetite**, and **Decided**.
A confirmation counts only while the papers give the same figures the person saw. If they change, a person confirms again.

## Two clocks per file
- First reply: any useful reply to the broker.
- Ready to decide: everything that could change the outcome is known.
Each is marked "waiting on us" or "waiting on broker".

## Break this file
Inside a file, a reviewer can change it and watch Crux react. The documents are regenerated and the agents really run again.
1. Change a value.
2. Remove the claims history.
3. Change the year built.
4. Hide an instruction in the covering note.

## Roles
A role switch in the header, no password: assistant, underwriter, senior underwriter, CUO, compliance (read only).
Each visitor gets a private sandbox with a reset button, so reviewers never see each other's changes.

## Scope
**Must ship (P0)**: 8 files, 3 agents, rules engine, 4 screens, server-side authority, value confirmation, append-only record, break-this-file, evals, reset, and the inbox summary line.

**Dropped on 30 Dec, for time**: blind check, counts of decline and refer reasons, upload your own submission.

**Not building**: pricing, broker portal, chatbot, real email, real logins, dashboards.

**If late, cut in this order**: break option 3, then break option 1. Never cut the rules, sources, value confirmation, record or evals.
