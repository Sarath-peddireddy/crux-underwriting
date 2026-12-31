// For testing only. Loaded before the app starts, it makes the first Gemini model look busy, so the backup has to work.
//   NODE_OPTIONS="--import ./evals/force-busy.mjs" npm start
//   FORCE_BUSY_AFTER=3   lets the first 3 calls through, to test a switch in the middle of a run
//   FORCE_BUSY_BOTH=1    makes the backup busy too
const real = globalThis.fetch;
let calls = 0;
globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (url.includes("generativelanguage.googleapis.com")) {
    const first = url.includes("gemini-3.5-flash-lite");
    if (first && calls++ < Number(process.env.FORCE_BUSY_AFTER ?? 0)) return real(input, init);
    if (first || process.env.FORCE_BUSY_BOTH) return new Response("{}", { status: 503 });
  }
  return real(input, init);
};
