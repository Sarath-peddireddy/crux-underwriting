"use client";
// The business is already in the policy system. A person decides which broker holds it, and says why.
import { useId, useState } from "react";
import { MainButton, Mark, Panel } from "./bits.tsx";
import type { DuplicateData } from "./view-types.ts";

export function Duplicate({ data, onClear }: { data: DuplicateData; onClear: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const id = useId();

  if (data.cleared) {
    return (
      <section className="mb-6 rounded-panel bg-leaf px-5 py-6 sm:px-8">
        <h2 className="text-[22px] leading-7">{data.cleared.by} decided that {data.broker} holds this business</h2>
        <p className="mt-2">At {data.cleared.at}. Reason: “{data.cleared.reason}”</p>
      </section>
    );
  }
  return (
    <Panel className="mb-6 px-5 py-7 sm:p-8">
      <h2 className="max-w-[760px] text-[26px] leading-8 tracking-[-0.018em] sm:text-[32px] sm:leading-10">This business is <Mark>already here from {data.heldBy}</Mark></h2>
      <p className="mt-3 max-w-[720px] text-lg text-soft">
        The policy system has the same name and address. {data.broker} sent this file, so a person decides which broker holds the business. If it is {data.heldBy}, leave this file stopped, and an underwriter can decline it.
      </p>
      <label htmlFor={id} className="mt-6 block">Why does {data.broker} hold it? Your reason is kept in the record.</label>
      <textarea id={id} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-2 mb-3 block w-full max-w-[720px] rounded-control border border-soft bg-white p-2.5" />
      <MainButton
        disabled={reason.trim() === "" || saving}
        onClick={async () => {
          setSaving(true);
          await onClear(reason.trim()).catch(() => {}); // the page shows the server's reason
          setSaving(false);
        }}
      >
        {reason.trim() === "" ? "Add a reason" : saving ? "Saving" : `${data.broker} holds this business`}
      </MainButton>
    </Panel>
  );
}
