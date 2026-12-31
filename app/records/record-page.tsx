"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RecordView } from "../../components/record.tsx";
import { Shell } from "../../components/shell.tsx";
import type { RecordData } from "../../components/view-types.ts";
import type { Role } from "../../lib/rules/types.ts";
import { startOver, useServerData } from "../client.ts";
import { Notice } from "../notice.tsx";

export function RecordPage({ files }: { files: { id: string; name: string }[] }) {
  const asked = useSearchParams().get("file");
  const id = files.find((f) => f.id === asked)?.id ?? "kessler";
  return <OneRecord key={id} id={id} files={files} />;
}

function OneRecord({ id, files }: { id: string; files: { id: string; name: string }[] }) {
  const { data, problem, role, switching, onRoleChange } = useServerData<{ role: Role; record: RecordData }>(`/api/files/${id}/record`);
  return (
    <Shell active="records" role={role} onRoleChange={onRoleChange} onStartOver={startOver}>
      <nav aria-label="Records" className="mb-7 flex flex-wrap gap-x-6 gap-y-1 border-b border-line">
        {files.map((f) => (
          <Link key={f.id} href={`/records?file=${f.id}`} aria-current={f.id === id ? "page" : undefined}
            className={`-mb-px border-b-2 py-2.5 ${f.id === id ? "border-green text-green" : "border-transparent text-soft hover:text-ink"}`}>{f.name.split(" ")[0]}</Link>
        ))}
      </nav>
      {problem && <Notice>{problem}</Notice>}
      {data ? <div inert={switching}><RecordView data={data.record} /></div> : !problem && <p data-loading role="status" className="text-lg text-soft">Opening the record. It shows who decided, why, and what they knew.</p>}
    </Shell>
  );
}
