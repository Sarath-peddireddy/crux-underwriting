# Theme (final). Use these values, do not invent new ones.

Visual reference: the "Crux for Tarnfield" design canvas. This file replaces the colour and font guidance in `ui.md`.

## The idea
White paper, dark green ink, one yellow highlighter. An underwriter's desk, not an AI dashboard.

## Colour
| Name | Hex | Only used for |
|---|---|---|
| White | #FFFFFF | documents and panels |
| Paper | #FAFAF9 | page background |
| Tarnfield green | #063B28 | brand, main action, links |
| Leaf | #DDEFE3 | a value checked by a person, "ready" |
| Marker | #FFDF6B | the crux, nothing else. One marked idea per file |
| Rust | #B3310F | stopped or missing |
| Ink | #1F2022 | text |
| Soft ink | #6B675F | secondary text |
| Line | #E3E1DE | borders |
| Read | #ECEAE6 | a value Crux has read but no person has checked. It turns Leaf only when a person confirms it |

Tints for status labels: question open #FFF3C9, stopped #F7E4DE, outside appetite #F1F0EE.
Status always has a word, never colour alone.

## Type
- **Figtree 400** for everything we say. 500 only in the TC badge. No bold headings.
- **JetBrains Mono 400** only for text copied from a document, and rule ids. If it looks typed, it was copied from a page the user can open. **Our own sums stay in Figtree.**
- Sizes: 64 opening, 36 page title, 26 key sentence, 17 to 20 body, 15 to 16 fields, never below 13.
- Letter spacing on headings: -0.03em at 64, -0.02em at 36, -0.015em at 26, none at body size.

Figtree is free, friendly and easy to read at small sizes.

## Shape
- Panels: 8px corners, 1px line, no shadow. Buttons and labels: 4px corners.
- Buttons at least 44px high. One green button per screen.
- A button someone may not use stays visible, greyed, with the reason beside it: "Above your $10m limit".

## Motion
One movement matters: a value lifts from the document and lands in its field, while agents work. Under 400ms. Off when the user prefers reduced motion. Nothing else moves.

## Never
Gradients, robot or sparkle icons, chat bubbles, confidence percentages, all-caps labels, dark mode.

## Screens
Finished designs are in `design/`. They are references for layout, wording and behaviour, not code to paste: they use a design-tool format. Rebuild them as our own components with real data.

### Assistant check: `design/assistant-check.html`
- The bars are drawn to one scale from 0 to $12m. The dashed line is the authority limit, from the rules, never hard-coded.
- **No value is ever preselected.** The person must choose. A default would invite rubber-stamping.
- Choosing the lower value needs a reason and keeps the higher desk (rule B8). Say so on screen.
- One green button, and only once a value is chosen.
- Asking the broker for a corrected form is optional and does not block the file.
- "How this was checked" lists only steps that really happened in that run.
- When the form and the sheet agree, show one bar and one value. The person still confirms it.

### All screens
- Wording, page numbers, row numbers, times and names in the designs are samples. Real ones come from the run and the documents. Never hard-code them.
- Needing a more senior person is not an error. Never show it in Rust.

### Inbox: `design/inbox.html`
- Groups by what must happen next, not by arrival time: needs you, waiting on the broker, ready, outside appetite.
- The strip has one block per file and is the CUO's summary line.
- "What it turns on" is the main column. A file with nothing open says so. A gap that was not worth chasing says why.
- The headline changes with the role: "2 need you" for assistants, files they can decide for underwriters.

### Agents working: `design/agents-working.html`
- Each step appears when it really happens, streamed from the run. No scripted timer in the product. The timer in the design is only a mock.
- Each step names who did it: reader, second reader, investigator, or a rule in plain code.
- Values light up in "Read" as they are found. A missing value lights up in Marker.
- A person sends the broker question. Sending is simulated.

### Underwriter decision: `design/underwriter-decision.html`
- **Try a year** calls the real rules engine for each value. The break point on the bar (1987 here) is computed, never typed in.
- The chosen side is green, the other side is grey.
- While a crux is open, Quote is visible, disabled, and says why. Refer and Decline stay open.
- Nothing is preselected. A reason is required before any decision can be saved.
- "Show a sample reply" is a demo control. It adds a broker reply as a new document and runs the agents again.

### Audit record: `design/audit-record.html`
- Answers the client's four needs in words: who decided, why, what was recommended, what information was used.
- The timeline tints only what a person did.
- Built only from the append-only events table. Show the stored snapshot, never today's values.

## The built screens
The screens are now real code in `components/`. **Where the code and `design/` differ, the code wins.** Do not rebuild them. Connect them.

| File | Screen | Give it |
|---|---|---|
| `shell.tsx` | header, role switch, start over | role, handlers |
| `inbox.tsx` | inbox, with a "New here?" guide | `FileRow[]` |
| `run-view.tsx` | agents working | steps streamed from the real run |
| `value-check.tsx` | assistant check | `ValueCheckData` |
| `decision.tsx` | underwriter decision | `DecisionData`, with `blocked` from `whyNotAllowed()` |
| `record.tsx` | audit record | `RecordData`, built from saved events |
| `break-file.tsx` | try to fool it | handlers that rewrite the documents and rerun the agents |

- `view-types.ts` says exactly what each screen needs. Build the data to match it.
- Screens never fetch, decide or apply rules to a real file. The server checks every action again.
- `lib/try-year.ts` uses the rules engine to find the break year. Tested in `tests/try-year.test.ts`.
- `app/preview`, the sample screens used while designing, was deleted.
- Two font packages were added: `@fontsource-variable/figtree` and `@fontsource-variable/jetbrains-mono`. Run `npm install` once.
