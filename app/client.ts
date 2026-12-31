"use client";
// How the pages talk to the server.
import { useCallback, useEffect, useState } from "react";
import type { Role } from "../lib/rules/types.ts";

const withZone = (url: string) => `${url}?tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`;

/** Sends something to the server. Throws the server's own sentence if it refuses. */
export async function send(url: string, body: object = {}): Promise<void> {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.message ?? "Something went wrong. Try again.");
}

/** Loads data for a page, and loads it again when asked. Every page's data says which role the server holds. */
export function useServerData<T extends { role: Role }>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      const load = () => fetch(withZone(url), { cache: "no-store" });
      let response = await load();
      if (response.status >= 500) response = await load(); // one more try. Loading a page changes nothing, so it is safe to repeat
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      setData(body);
      setProblem(null);
    } catch (e) {
      setProblem(e instanceof Error && e.message ? e.message : "The page could not be loaded. Try again.");
    }
  }, [url]);
  useEffect(() => void reload(), [reload]);

  // Shows the new role at once. The page stays locked until its data for that role has arrived.
  const [nextRole, setNextRole] = useState<Role | null>(null);
  async function onRoleChange(role: Role) {
    setNextRole(role);
    try {
      await send("/api/role", { role });
      await reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
    setNextRole(null);
  }
  return { data, problem, setProblem, reload, role: nextRole ?? data?.role ?? "assistant", switching: nextRole !== null, onRoleChange };
}

export const startOver = async () => {
  await send("/api/start-over");
  window.location.href = "/";
};
