"use client";
import { Inbox } from "../components/inbox.tsx";
import { Shell } from "../components/shell.tsx";
import type { FileRow } from "../components/view-types.ts";
import type { Role } from "../lib/rules/types.ts";
import { startOver, useServerData } from "./client.ts";
import { Notice } from "./notice.tsx";

const GUIDE = [
  { href: "/files/kessler", title: "Kessler Machine Shop", text: "Two papers give two different totals. See what explains it." },
  { href: "/files/delmar/decision", title: "Delmar Print Works", text: "One fact is missing. See why it is the only one worth asking for." },
  { href: "/records?file=ridgeway", title: "Ridgeway’s record", text: "See who decided, why, and why nobody chased the missing year." },
];

export default function InboxPage() {
  const { data, problem, role, switching, onRoleChange } = useServerData<{ role: Role; headline: string; files: FileRow[] }>("/api/inbox");
  return (
    <Shell active="inbox" role={role} onRoleChange={onRoleChange} onStartOver={startOver}>
      {problem && <Notice>{problem}</Notice>}
      {data ? <div inert={switching}><Inbox headline={data.headline} files={data.files} guide={GUIDE} /></div> : !problem && <p data-loading role="status" className="text-lg text-soft">Opening the inbox. Crux reads every submission and finds the fact its decision turns on.</p>}
    </Shell>
  );
}
