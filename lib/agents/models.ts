// Direct calls to the model providers. No SDK, no framework.
// Each Gemini key has one job. The public site has the live key only.

export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const BACKUP_GEMINI_MODEL = "gemini-3.1-flash-lite";
export const SECOND_MODEL = "openai/gpt-oss-120b";
export const BACKUP_SECOND_MODEL = "openai/gpt-oss-120b"; // on OpenRouter. Never a Gemini model.

/** The first Gemini model may be busy this many times in one run. Then the backup does the rest of that run. */
const BUSY_BEFORE_BACKUP = 2;
const TIMEOUT_MS = 45_000;
/** Pauses before trying again. The backup may use all of them, because nothing comes after it. */
const PAUSES_MS = [2_000, 5_000, 10_000];

/** One question to a model, and where its time went. */
export interface ModelCall {
  agent: string;
  used: string | null; // the model that answered
  model: number; // milliseconds the answer itself took
  waiting: number; // milliseconds lost to busy answers, limits and the pauses before trying again
  retries: string[]; // why each earlier try failed, such as "503" or "429 per minute"
  tokens: number;
}

/** What one run used so far. */
export interface Usage {
  calls: ModelCall[];
  busy: number; // how often the first Gemini model was busy
}
export const newUsage = (): Usage => ({ calls: [], busy: 0 });
export const onBackup = (usage: Usage) => usage.busy >= BUSY_BEFORE_BACKUP;

export class ModelError extends Error {
  status: number; // 0 means no answer at all
  constructor(provider: string, status: number) {
    super(status === 429 ? `${provider} reached a limit for now.` : isBusy(status) ? `${provider} did not answer because of heavy use right now.` : `${provider} could not use this request (code ${status}).`);
    this.status = status;
  }
}
const isBusy = (status: number) => status === 0 || status === 429 || status >= 500;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function newCall(usage: Usage, agent: string): ModelCall & { begun: number } {
  const call = { agent, used: null, model: 0, waiting: 0, retries: [], tokens: 0, begun: Date.now() };
  usage.calls.push(call);
  return call;
}

/** One try. Never puts a key or the provider's own sentences in an error or a log. */
async function send(call: ModelCall & { begun: number }, name: string, url: string, headers: Record<string, string>, body: unknown): Promise<{ reply: any; status: number }> {
  const sent = Date.now();
  try {
    const response = await fetch(url, {
      method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) {
      const reply: any = await response.json();
      call.used = name;
      call.model = Date.now() - sent;
      call.waiting = sent - call.begun;
      call.tokens = reply.usageMetadata?.totalTokenCount ?? reply.usage?.total_tokens ?? 0;
      return { reply, status: response.status };
    }
    call.retries.push(`${response.status} ${reasonFor(response.status, await response.text())}`.trim());
    return { reply: null, status: response.status };
  } catch {
    call.retries.push("no answer");
    return { reply: null, status: 0 };
  } finally {
    if (call.used === null) call.waiting = Date.now() - call.begun;
  }
}

/** Which limit was reached, or a short error code such as "json_validate_failed". */
function reasonFor(status: number, text: string): string {
  if (status !== 429) return text.match(/"code":\s*"([a-z_]{1,40})"/)?.[1] ?? "";
  return /per ?minute|TPM|RPM/i.test(text) ? "per minute" : /per ?day|TPD|RPD/i.test(text) ? "per day" : "limit";
}

// ---- Gemini: reader and investigator ----

export interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args: Record<string, unknown>; id?: string };
  functionResponse?: { name: string; id?: string; response: unknown };
}
export interface GeminiMessage {
  role: "user" | "model";
  parts: GeminiPart[];
}

export async function askGemini(usage: Usage, agent: string, request: Record<string, unknown>): Promise<GeminiMessage> {
  const key = process.env.VERCEL ? process.env.GEMINI_API_KEY_LIVE : process.env.CRUX_EVALS ? process.env.GEMINI_API_KEY_EVALS : process.env.GEMINI_API_KEY_DEV;
  const call = newCall(usage, agent);
  for (let backupTries = 0; ; ) {
    const model = onBackup(usage) ? BACKUP_GEMINI_MODEL : GEMINI_MODEL;
    const { reply, status } = await send(call, model, `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { "x-goog-api-key": key ?? "" }, request);
    if (reply) {
      const content = reply.candidates?.[0]?.content;
      if (!content?.parts) throw new Error("Gemini sent an empty answer.");
      return content;
    }
    if (!isBusy(status)) throw new ModelError("Gemini", status);
    if (model === GEMINI_MODEL) {
      usage.busy++;
      if (!onBackup(usage)) await pause(PAUSES_MS[0]);
    } else {
      if (backupTries === PAUSES_MS.length) throw new ModelError("Gemini and its backup model", status);
      await pause(PAUSES_MS[backupTries++]);
    }
  }
}

// ---- Second reader: Groq, then a backup that is also not Gemini ----

export async function askSecondModel(usage: Usage, agent: string, system: string, user: string, schema: unknown): Promise<{ text: string; model: string }> {
  const ask = async (provider: string, url: string, key: string | undefined, model: string, pauses: number[]) => {
    const call = newCall(usage, agent);
    const body = {
      model, max_tokens: 4_000,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: { type: "json_schema", json_schema: { name: "reading", strict: true, schema } },
    };
    for (let tries = 0; ; tries++) {
      const { reply, status } = await send(call, `${model} on ${provider}`, url, { authorization: `Bearer ${key}` }, body);
      if (reply) return { text: String(reply.choices?.[0]?.message?.content ?? ""), model: `${model} on ${provider}` };
      if (!isBusy(status) || tries === pauses.length) throw new ModelError(provider, status);
      await pause(pauses[tries]);
    }
  };
  try {
    return await ask("Groq", "https://api.groq.com/openai/v1/chat/completions", process.env.GROQ_API_KEY, SECOND_MODEL, PAUSES_MS.slice(0, 1));
  } catch {
    return await ask("OpenRouter", "https://openrouter.ai/api/v1/chat/completions", process.env.OPENROUTER_API_KEY, BACKUP_SECOND_MODEL, PAUSES_MS);
  }
}
