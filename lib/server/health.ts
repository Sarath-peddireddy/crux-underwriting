// Is everything Crux needs there? Asks the database and each model provider, without spending a model call.
import { BACKUP_GEMINI_MODEL, GEMINI_MODEL } from "../agents/models.ts";
import { db } from "./db.ts";

export interface Health {
  ok: boolean; // false only when visitors would notice
  at: string;
  checks: Record<string, boolean>;
}

/** Remembered for a minute, so nobody can use this page to flood the providers. */
let last: { until: number; health: Health } | null = null;

export async function health(): Promise<Health> {
  if (last && last.until > Date.now()) return last.health;
  const answers = async (url: string, headers: Record<string, string>) => {
    try {
      return (await fetch(url, { headers, signal: AbortSignal.timeout(8_000), cache: "no-store" })).ok;
    } catch {
      return false;
    }
  };
  const gemini = (process.env.VERCEL ? process.env.GEMINI_API_KEY_LIVE : process.env.GEMINI_API_KEY_DEV) ?? "";
  const model = (name: string) => answers(`https://generativelanguage.googleapis.com/v1beta/models/${name}`, { "x-goog-api-key": gemini });
  const [database, savedRuns, reader, backupReader, secondReader, backupSecondReader] = await Promise.all([
    db()`select 1 as yes`.then(() => true, () => false),
    db()`select count(distinct file_id)::int as files from runs where is_saved`.then(([r]) => r.files === 8, () => false),
    model(GEMINI_MODEL),
    model(BACKUP_GEMINI_MODEL),
    answers("https://api.groq.com/openai/v1/models", { authorization: `Bearer ${process.env.GROQ_API_KEY}` }),
    answers("https://openrouter.ai/api/v1/key", { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` }),
  ]);
  const checks = { database, savedRuns, reader, backupReader, secondReader, backupSecondReader };
  // One provider of each pair is enough. The database and the saved runs are always needed.
  const ok = database && savedRuns && (reader || backupReader) && (secondReader || backupSecondReader);
  last = { until: Date.now() + 60_000, health: { ok, at: new Date().toISOString(), checks } };
  return last.health;
}
