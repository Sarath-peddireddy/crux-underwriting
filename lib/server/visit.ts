// Who is visiting, and their private sandbox. The role lives in the database, so a page cannot claim another one.
import { cookies } from "next/headers";
import { CASES } from "../cases/files.ts";
import type { Row } from "../documents/read.ts";
import type { Change, Snapshot as BreakSnapshot } from "../../components/view-types.ts";
import type { Decision, Role } from "../rules/types.ts";
import { db } from "./db.ts";

const COOKIE = "crux_morning"; // renamed when every visitor began to start with sample actions
export const OPEN_FILES = CASES.map((c) => c.id);

export interface Sandbox {
  id: string;
  visitorId: string;
  role: Role;
}

export interface SavedConfirmation {
  value: number;
  by: string;
  role: Role;
  reason: string;
  at: string;
  /** The insured values in the papers the person looked at. If a later reading gives others, a person must confirm again. */
  figures: number[];
  version: number;
  sample?: boolean; // done for the demonstration, before the visitor arrived
}

export interface SavedDecision {
  decision: Decision;
  by: string;
  role: Role;
  reason: string;
  at: string;
  sample?: boolean;
}

/** Something a person did, with their name on it. */
export interface PersonAct {
  by: string;
  role: Role;
  at: string;
}

/** How the papers differ from what the broker first sent. */
export interface Extra {
  reply?: boolean; // the sample reply was added
  change?: Change; // "Break this file"
  base?: number; // the version to go back to
  before?: BreakSnapshot; // how the file stood before the change
  question?: Submission["question"]; // the question that was sent before the change
}

export interface Submission {
  cleared: (PersonAct & { reason: string }) | null;
  question: (PersonAct & { text: string; version: number }) | null;
  extra: Extra;
  id: string;
  fileId: string;
  version: number;
  receivedAt: string;
  confirmed: SavedConfirmation | null;
  confirmedRun: string | null;
  decision: SavedDecision | null;
}

export interface StoredDocument {
  name: string;
  rows: Row[];
  sha256: string;
}

export async function sandboxId(): Promise<string | null> {
  const id = (await cookies()).get(COOKIE)?.value;
  return id && /^[0-9a-f-]{36}$/.test(id) ? id : null;
}

export async function rememberSandbox(id: string): Promise<void> {
  (await cookies()).set(COOKIE, id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL), path: "/", maxAge: 60 * 60 * 24 * 30,
  });
}

export const toSandbox = (row: Record<string, any>): Sandbox => ({ id: row.id, visitorId: row.visitor_id, role: row.role });

export async function setRole(sandbox: Sandbox, role: Role): Promise<void> {
  await db()`update sandboxes set role = ${role} where id = ${sandbox.id}`;
}

export function toSubmission(s: Record<string, any>): Submission {
  return {
    id: s.id, fileId: s.file_id, version: s.version, receivedAt: new Date(s.received_at).toISOString(),
    confirmed: s.confirmed, confirmedRun: s.confirmed_run, decision: s.decision, cleared: s.cleared, question: s.question, extra: s.extra ?? {},
  };
}
