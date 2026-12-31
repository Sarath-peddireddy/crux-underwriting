# Architecture

## Stack
- Next.js with TypeScript, one app for screens and server code. Hosted on Vercel.
- Neon Postgres for storage. Plain SQL or a light query helper.
- Gemini for the reader and investigator, Groq for the second reader, OpenRouter as its backup. A second Gemini model takes over when the first is busy twice. The backup second reader is never a Gemini model.
- Direct API calls. No agent framework.
- Tailwind for styling. Zod to validate every model output.

## Why a database
Vercel functions forget everything after each request. The audit record, decisions, saved runs and the policy system stand-in must survive.
Neon rather than Supabase: free Supabase projects pause after about 7 quiet days, and our link must work for 14.

## Data
| Table | Holds |
|---|---|
| `sandboxes` | one per visitor, by cookie |
| `submissions` | file, current version, and what people did: value confirmed, duplicate cleared, question sent, decision |
| `originals` | the 8 files as sent, kept once for everyone. Written by `npm run db:setup` |
| `documents` | a submission's own copy, per version. Made only when its papers change: a broker reply, or break-this-file |
| `runs` | each agent run: models, prompt versions, guide version, steps, tokens, times, live or saved. Its result holds every field with document, place, quote and whether the quote was found |
| `policy_records` | the policy system stand-in. Create and read only. Each record belongs to one sandbox, and the duplicate check never looks outside it. Every new sandbox starts with the seeded Orrin record |
| `events` | append-only record: who, what, when, why, what was known. A database trigger blocks update and delete |

A sandbox reset starts a new sandbox. It never deletes events.
A decision event stores a snapshot: facts, sources, guide version, recommendation, person, reason.

## Documents
The generator turns structured case data into PDFs (pdf-lib) and sheets (exceljs). Break-this-file edits the data, regenerates the documents and runs the agents again. Each change starts from the original papers, and "Put it back" returns to them. The live limit is checked before anything is written. If the run fails, the papers from before come back.
Every run keeps a fingerprint of the exact papers it read. A run is only ever shown for those same papers. **Agents receive only the documents.**

## Running on Vercel
- The functions run in `iad1`, next to the database.
- Free plan functions can run up to 300 seconds. Set `maxDuration`. Aim for under 60 seconds a file.
- Stream progress. Save each step, so a refresh does not lose the run.
- Uploads are limited to 4.5 MB.

## Model limits (check the real numbers in AI Studio on day one)
- User reports for the free tier: Gemini Flash about 20 requests a day, Flash-Lite about 500 a day and 10 to 15 a minute. Google does not publish these. Limits are per project and reset at midnight Pacific.
- Three keys from three projects. **Give each one job, do not rotate them to dodge limits:**
  - `GEMINI_API_KEY_LIVE`: the deployed app only. Protects reviewers from our own testing.
  - `GEMINI_API_KEY_DEV`: building.
  - `GEMINI_API_KEY_EVALS`: eval runs.
- Start with the current Flash-Lite model. List models through the API and use an exact id that exists. Do not guess ids.
- Budget: at most 10 model calls a file. Reader 1, second reader 1, investigator up to 8.
- Groq's published table shows about 100 requests a day for its larger text models, so keep it to one call a file.

## Guard rails for 14 days live
- Limits in any 24 hours: 10 live runs per visitor, 40 for the whole app. Laptop runs are counted apart from public ones.
- When a limit is hit or a model fails: show the last earlier result with its date, and say why.
- If the second reader is unavailable, say so and treat the value as unchecked. Never show it as agreed.
- `/api/health` checks the database and keys without spending a model call.

## Environment
See `.env.example`.
