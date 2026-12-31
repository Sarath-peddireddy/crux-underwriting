"use client";
import { useRouter } from "next/navigation";
import { DecisionView } from "../../../../components/decision.tsx";
import { AskBroker } from "../../../../components/run-view.tsx";
import { Notice } from "../../../notice.tsx";
import { FileFrame } from "../frame.tsx";

export default function DecisionPage() {
  const router = useRouter();
  return (
    <FileFrame>
      {(data, { id, act, switchRole }) => data.decision ? (
        <DecisionView
          key={data.role}
          data={data.decision}
          onDecide={(decision, reason) => act("decide", { decision, reason })}
          onSwitchRole={switchRole}
          ask={data.question && !data.question.sentAt && data.role !== "compliance" && <AskBroker question={data.question} onSend={() => void act("ask").catch(() => {})} />}
          onSampleReply={data.question?.sampleReply ? () => router.push(`/files/${id}/working?reply=1`) : undefined}
        />
      ) : <Notice>The agents have not read this file yet. Open “What the agents did” to run them.</Notice>}
    </FileFrame>
  );
}
