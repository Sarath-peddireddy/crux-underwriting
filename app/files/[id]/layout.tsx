// Built once per file, ahead of time, so the name and the papers show before any data has loaded.
import type { ReactNode } from "react";
import { CASES } from "../../../lib/cases/files.ts";
import { BROKERS } from "../../../lib/documents/brokers.ts";
import { shortName } from "../../../lib/server/files.ts";
import { OPEN_FILES } from "../../../lib/server/visit.ts";
import { SentByProvider } from "./opening.tsx";

export const dynamicParams = false;
export const generateStaticParams = () => OPEN_FILES.map((id) => ({ id }));

export default async function FileLayout({ params, children }: { params: Promise<{ id: string }>; children: ReactNode }) {
  const { id } = await params;
  const file = CASES.find((c) => c.id === id)!;
  const papers = ["Application form", "Locations sheet", ...(file.lossRun ? ["Claims history"] : []), "Covering note"];
  return <SentByProvider value={{ name: shortName(file.insured.name), broker: BROKERS[file.broker].name, papers }}>{children}</SentByProvider>;
}
