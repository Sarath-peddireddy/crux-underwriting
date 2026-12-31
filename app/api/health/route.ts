import { health } from "../../../lib/server/health.ts";

export const dynamic = "force-dynamic";

/** Says only yes or no for each part. Never a key, an address or an error message. */
export async function GET() {
  const now = await health();
  return Response.json(now, { status: now.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
