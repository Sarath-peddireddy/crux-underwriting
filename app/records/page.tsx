import { Suspense } from "react";
import { CASES } from "../../lib/cases/files.ts";
import { shortName } from "../../lib/server/files.ts";
import { RecordPage } from "./record-page.tsx";

export default function Page() {
  return <Suspense><RecordPage files={CASES.map((c) => ({ id: c.id, name: shortName(c.insured.name) }))} /></Suspense>;
}
