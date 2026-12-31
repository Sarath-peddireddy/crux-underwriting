# Agents: three, and why not more

| Agent | Model | Job | Must not |
|---|---|---|---|
| 1. Reader | Gemini | Reads all documents, fills every field with document, page or cell, and exact quote. Says "not found" when it is not there. | guess, add up, judge |
| 2. Second reader | Groq, a different model | Reads only the insured value figures, from extracted text, without seeing agent 1's answer. | see the first answer |
| 3. Investigator | Gemini, tool loop | Follows up doubts, explains conflicts, finds the crux, drafts the broker question and the summary. | decide, apply authority, do sums itself |

Why a second reader: the client named a wrong insured value as the most serious error, and our own misreading would be exactly that. A different model, reading blind, is a real check. If they disagree, the file stops. If Groq is down, the backup on OpenRouter must never be a Gemini model, or both readers could make the same mistake.

If `gemini-3.5-flash-lite` answers "busy" twice, `gemini-3.1-flash-lite` does the rest of that run. The run shows a step saying so, and lists which model did what. If both are busy, the saved run is shown with its date and the reason.

## Investigator tools (each is plain code)
- `open_document(doc)`: the text of one document, with a short line id such as `L12` in front of every line.
- `sum_schedule()`: totals by location and overall, with the line id of each amount.
- `search_guide(topic)`: matching rules, with ids.
- `find_policy_record(name, address)`: reads the policy system stand-in.
- `check_rules()`: runs the rules engine on the facts the reader found. The agent cannot pass in its own facts.
- `test_fact(field)`: runs the crux logic for one fact.
- `finish(findings, broker_question?, summary)`: ends the run. Evidence is a list of line ids, never copied text.

It chooses which tools to call and in what order. At most 8 steps, then it must finish, saying what is unresolved.
If the same claim is rejected twice, the investigation ends as unresolved straight away.
The broker question must ask for every open fact that could change the outcome, and there must be no question when none could. Code checks this from the crux logic and drops a question that fails.
Our own loop, around 100 lines. No framework.

## Checks after the agents (plain code)
- The quote exists in that document at that place. If not, the field is shown as unverified.
- Numbers in the summary and the broker question match the documents, our own sums or the authority limits.
- A figure's number matches the number inside its quote.
- An explanation for a gap counts only if: every line id exists, every line names the item, the first line contains the amount, the location is in the file, and the amount equals the gap exactly. Code then fetches the exact text of those lines for the screen and the record.
- A claim that fails is dropped with its summary and broker question. Code tells the agent what was wrong, never which line is right, and never fills in the answer.
- The recommendation shown always comes from the rules engine, never from model text.
- Every rule id mentioned exists.

## Time
Every step keeps its seconds: the total, the model's own time, and time lost to busy answers, limits and retries. The rest is our code and the database.

## Hostile text
Document text is passed as data inside clear markers. The reader lists any text that tries to give orders. Code checks that the text is really there, and the run shows a step saying it was reported and ignored. The real protection is structural: no agent has a tool that can decide, confirm a value or write a policy record.

## Live view
Stream each step in plain words an assistant understands, such as "Added up 3 locations: $10.7m. The form says $9.6m." Not raw logs. A small "details" link can show tool input and output.

## Broker question style
Short, polite, asks only for the crux, and says why it matters. A person sends it. Sending is simulated.
The sample reply is a real new document, `broker-reply.pdf`. It makes a new version of the file, and all three agents read everything again.
