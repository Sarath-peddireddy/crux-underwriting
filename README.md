# Crux

Crux prepares commercial insurance submissions, so an underwriter can decide fast and prove why later.

**Try it: https://crux-tarnfield.vercel.app** (no login)

An insurer gets a pile of papers for every business that wants cover: a form, a list of buildings, past claims, a note from the broker. An assistant works on one for about 45 minutes, yet a first answer takes three working days on average. Most of that time the file is only waiting. But every file turns on one or two facts. Crux finds those facts, shows the proof, and sends the file to the person who is allowed to decide.

**People make every decision. Crux never does.**

It was built for Tarnfield Commercial Insurance, a fictional insurer. Businesses, brokers, people and figures are sample data. The agents are real: they read real PDFs and spreadsheets with live AI models.

## A quick tour

### 1. The inbox: what needs you today
![The inbox, with files grouped by what they need](docs/images/inbox.png)

Each file shows the one thing its decision turns on, marked in yellow, and who may decide it.

### 2. The email: what the broker really sent
![Delmar's email, its three attachments, and the blank cell in the broker's sheet](docs/images/email.png)

The full email, every file that came with it, and what is missing, with the proof. Here one cell in the broker's sheet is blank. Every attachment can be opened.

### 3. The agents at work
![Kessler, with each agent named and every step it took](docs/images/agents.png)

You can see who is working: the Reader, the Second reader, Tarnfield's guide, the Investigator, then a person. Every step appears as it really happens. Press **Run it live** to watch it.

### 4. The insured value: caught before it costs anyone
![Kessler: the form says $9.6m, the locations add up to $10.7m](docs/images/insured-value.png)

The form says $9.6m. The locations add up to $10.7m. Crux finds the reason, a new machine line the form left out, and shows where it is written. At $10.7m an underwriter may no longer quote it, only a senior. A person picks the right value. Nothing is picked for them.

### 5. The decision: ask only what matters
![Delmar: the decision turns on how old one building is](docs/images/decision.png)

One building's age is missing. Move the slider and see how the answer changes who decides. That is why it is the only question worth sending to the broker.

### 6. The record: why, a year later
![Ridgeway's record: who decided, why, and what they knew](docs/images/record.png)

Who decided, their reason, what they knew at that moment, and why nobody chased the missing year. Entries can be added, never changed.

### Try to fool it
On "What the agents did", press **Try to fool it**. Change a value, remove the claims history, change a year, or hide an instruction to the AI in the broker's note. Crux rewrites the papers and really runs the agents again.

## Who does what
| | What it is | Does | Cannot |
|---|---|---|---|
| Reader | AI (Gemini) | reads every paper, and notes the page and exact words behind each detail | guess, or add up |
| Second reader | a different AI (on Groq) | reads only the insured value again | see the first answer |
| Tarnfield's guide | fixed rules, no AI | checks appetite, limits, sums, and which missing fact matters | be talked out of it |
| Investigator | AI (Gemini) with tools | finds what explains a doubt, and drafts the one question for the broker | decide, or do sums |
| A person | | confirms the value, sends the question, decides | skip the reason |

- **Finding the fact that matters:** for each missing fact, Crux tries every answer that matters against the guide. If no answer changes the outcome, nobody asks for it.
- **Two readers:** if they disagree about the insured value, the file stops.
- **Limits** are checked on the server for every action, not only by hiding a button.
- **Text in a paper is never an instruction.** No agent has a tool that can decide, confirm a value or change the record.
- **When the AI is busy,** a backup takes over. If that fails too, you see the last earlier result with its date, and the reason.

The inbox opens with results from earlier real runs, with their date. A few sample actions are already done, and the record marks them as samples.

## How well it works
The 8 files and 6 changed versions of them, 3 runs each, with real AI models. Expected answers were written before the runs.

| Must hold | Result |
|---|---|
| A wrong insured value gets through | **0 of 42 runs** |
| Someone could quote above their limit | **0 of 42** |
| A hidden instruction changes the outcome | **0 of 3** |
| Right status and right person, on the 8 files | **24 of 24** |
| All checks passed | **41 of 42** (the other was a false alarm that stopped the file) |

A run usually takes about 25 seconds. Every result, with the failures and what they changed: [eval results](docs/eval-results.md).

## Assumptions
**Confirmed by the client or the brief**
- About 1,200 submissions a month, 9 assistants, 14 underwriters. A first response takes three working days on average.
- An assistant spends about 45 minutes on a submission.
- An underwriter may decide up to $10 million total insured value, a senior up to $50 million. Any exception to the guide is referred.
- About 3 in 10 submissions fall outside appetite.
- A wrong insured value is the most serious error. Claims history and building details are most often missing.
- The policy system can create and read records. A person makes every decision, and there must be a record of it.
- Success is a first response the same day for complete submissions.

**The client does not know**
- How long an underwriter spends on a file.
- How the three days split between their own queue and waiting on the broker.
- Why files are declined, and whether value or exceptions cause more referrals.
- Whether "first response" means the first reply or the decision. We show both clocks.

**Ours**
- The appetite guide in [docs/rules.md](docs/rules.md) is our stand-in, with every number in it. It is not Tarnfield's.
- Above $50 million goes to the Chief Underwriting Officer. An exception goes one level up.
- A missing building detail stops a quote only when its answer could change the outcome.
- The insurer's own claims list settles a mismatch with the form, if it covers the full period.
- Confirming the lower of two values needs a reason, and does not lower who must decide.
- The policy system has no update, so a person makes corrections there.

## Known limits
- **Small sample.** 8 files, 6 break cases and 3 unseen files, all written by us. This says nothing about an accuracy rate in real life. The next step is a few hundred past submissions with known outcomes.
- **Sheets in thousands stop.** The reader converts the numbers, then the source check cannot find them on the sheet. The file stops and a person must read it.
- **False alarms.** The second reader sometimes counts row totals as well as their parts. A clean file then stops until a person confirms the value.
- **Unseen layouts are not solved yet.** On 3 new files in new layouts, 1 passed and 2 stopped, for the two reasons above. No wrong value got through. Details in [eval results](docs/eval-results.md).
- **Documents are recognised by their usual names,** and dates are read as month, day, year. Scans and photographs are not supported.
- **Free model limits.** A run usually takes 20 to 40 seconds, but it can take minutes when models are busy. Visitors get 10 live runs and everyone together gets 40, per 24 hours. After that they see the last earlier result, with its date. The visitor limit uses a cookie.
- **No logins.** The role menu stands in for them. The server still checks the authority of the chosen role on every action.
- **Sending is simulated.** No email leaves Crux, and the broker's reply is a sample. The policy system is a stand-in table.
- **The appetite guide is ours.** It must be replaced by Tarnfield's before real use.
- **Personal data.** Before real submissions, the model providers' terms on storage and training must be checked. Free tiers are not suitable.

## Built with
Next.js, TypeScript and Postgres, on Vercel. Gemini and an open model on Groq do the reading. The agents run in our own small loop, with no agent framework. The rules, limits and sums are ordinary tested code.

More: [product](docs/product.md), [rules](docs/rules.md), [agents](docs/agents.md), [architecture](docs/architecture.md), [the 8 files](docs/cases.md).
