"use client";
import { Duplicate } from "../../../components/duplicate.tsx";
import { ValueCheck } from "../../../components/value-check.tsx";
import { Notice } from "../../notice.tsx";
import { FileFrame } from "./frame.tsx";

export default function ValuePage() {
  return (
    <FileFrame>
      {(data, { act, switchRole }) => data.valueCheck ? (
        <>
          {data.duplicate && <Duplicate data={data.duplicate} onClear={(reason) => act("clear", { reason })} />}
          <ValueCheck data={data.valueCheck} onSwitchRole={switchRole} onConfirm={(value, reason) => act("confirm", { runId: data.runId, value, reason })} />
        </>
      ) : <Notice>The agents have not read this file yet. Open “What the agents did” to run them.</Notice>}
    </FileFrame>
  );
}
