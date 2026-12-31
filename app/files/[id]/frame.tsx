"use client";
// What the three file screens share: the header, the links between them, and loading.
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useContext, type ReactNode } from "react";
import { Chip, FileHeader } from "../../../components/bits.tsx";
import { Shell } from "../../../components/shell.tsx";
import type { Clocks, DecisionData, DocumentView, DuplicateData, EmailData, Mood, QuestionData, RunStep, SavedLabel, ValueCheckData } from "../../../components/view-types.ts";
import type { Role } from "../../../lib/rules/types.ts";
import type { BreakData } from "../../../lib/views/file-view.ts";
import { send, startOver, useServerData } from "../../client.ts";
import { Notice } from "../../notice.tsx";
import { Opening, SentBy } from "./opening.tsx";

export interface FileData {
  role: Role;
  runId: string | null;
  confirmed: boolean;
  header: { name: string; about: string; clocks: Clocks; mood: Mood; chip: string };
  email: EmailData;
  working: { documents: DocumentView[]; steps: RunStep[]; ranAt: string | null; models: string[]; notReadAgain: string | null };
  saved: SavedLabel | null;
  question: QuestionData | null;
  duplicate: DuplicateData | null;
  breakFile: BreakData | null;
  valueCheck: ValueCheckData | null;
  decision: DecisionData | null;
}

export interface Tools {
  id: string;
  reload: () => Promise<void>;
  say: (message: string | null) => void;
  /** Sends an action and loads the file again. Shows the server's own sentence if it refuses. */
  act: (action: string, body?: object) => Promise<void>;
  switchRole: (role: Role) => void;
}

export function FileFrame({ children }: { children: (data: FileData, tools: Tools) => ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const path = usePathname();
  const { data, problem, setProblem, reload, role, switching, onRoleChange } = useServerData<FileData>(`/api/files/${id}`);
  const sent = useContext(SentBy);
  const act = async (action: string, body?: object) => {
    try {
      await send(`/api/files/${id}/${action}`, body);
    } catch (e) {
      setProblem((e as Error).message);
      throw e;
    }
    await reload();
  };
  const links = [[`/files/${id}/email`, "The email"], [`/files/${id}/working`, "What the agents did"], [`/files/${id}`, "Insured value"], [`/files/${id}/decision`, "Decision"], [`/records?file=${id}`, "Record"]];

  return (
    <Shell active="inbox" role={role} onRoleChange={onRoleChange} onStartOver={startOver}>
      {data ? (
        <FileHeader name={data.header.name} about={data.header.about} clocks={data.header.clocks} chip={<Chip mood={data.header.mood}>{data.header.chip}</Chip>} />
      ) : (
        <div className="pb-7">
          <h1 className="text-4xl leading-[42px] tracking-[-0.02em]">{sent.name}</h1>
          <p className="mt-1 text-[17px] text-soft">Sent by {sent.broker}.</p>
        </div>
      )}
      <nav aria-label="This file" className="mb-6 flex flex-wrap gap-x-7 gap-y-1 border-b border-line">
            {links.map(([href, label]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
                className={`-mb-px border-b-2 py-2.5 ${path === href ? "border-green text-green" : "border-transparent text-soft hover:text-ink"}`}>{label}</Link>
            ))}
      </nav>
      {problem && <Notice>{problem}</Notice>}
      {data ? (
        <div inert={switching}>
          {children(data, { id, reload, say: setProblem, act, switchRole: onRoleChange })}
        </div>
      ) : !problem && <Opening />}
    </Shell>
  );
}
