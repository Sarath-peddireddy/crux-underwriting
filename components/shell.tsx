"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Role } from "../lib/rules/types.ts";
import { ROLE_NAMES } from "./view-types.ts";

interface Props {
  active: "inbox" | "records";
  role: Role;
  onRoleChange: (role: Role) => void;
  onStartOver?: () => void; // gives the visitor a fresh sandbox
  inboxHref?: string;
  recordsHref?: string;
  children: ReactNode;
}

export function Shell({ active, role, onRoleChange, onStartOver, inboxHref = "/", recordsHref = "/records", children }: Props) {
  const tab = (name: Props["active"]) => `py-2.5 ${active === name ? "text-green" : "text-soft hover:text-ink"}`;
  return (
    <div className="min-h-screen leading-6">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-line bg-white px-5 py-3 sm:px-12">
        <div className="flex flex-wrap items-center gap-x-9 gap-y-2">
          <span className="flex items-center gap-3 text-lg">
            <span className="grid size-[34px] place-items-center rounded-[5px] bg-green text-sm font-medium text-white">TC</span>
            Tarnfield
          </span>
          <nav className="flex gap-7">
            <Link href={inboxHref} aria-current={active === "inbox" ? "page" : undefined} className={tab("inbox")}>Inbox</Link>
            <Link href={recordsHref} aria-current={active === "records" ? "page" : undefined} className={tab("records")}>Records</Link>
          </nav>
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-5 gap-y-2">
          {onStartOver && <button onClick={onStartOver} className="min-h-11 text-soft underline underline-offset-3 hover:text-ink">Start over</button>}
          <label className="flex min-w-0 max-w-full items-center gap-2.5 text-soft">
            <span className="whitespace-nowrap">Working as</span>
            <select value={role} onChange={(e) => onRoleChange(e.target.value as Role)} className="min-h-11 min-w-0 rounded-control border border-edge bg-white px-3 text-ink">
              {Object.entries(ROLE_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-5 pt-9 pb-14 sm:px-12">
        {children}
        <p className="mt-10 text-[15px] text-soft">Tarnfield is a fictional insurer. Businesses, brokers, people and figures are sample data.</p>
      </main>
    </div>
  );
}
