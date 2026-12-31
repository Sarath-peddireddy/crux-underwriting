// The documents as an agent sees them, and the check that a quote really is where the agent says it is.
import type { Row } from "../documents/read.ts";

export interface Paper {
  name: string; // "schedule-of-values.xlsx"
  rows: Row[];
}

export interface Cite {
  document: string;
  place: string; // "page 1" or "row 8"
  quote: string;
}

const TITLES: [start: string, title: string][] = [
  ["application-form", "Application form"],
  ["schedule-of-values", "Locations sheet"],
  ["loss-run", "Claims history"],
  ["covering-note", "Covering note"],
  ["broker-reply", "Broker reply"],
];

export function titleOf(document: string): string {
  return TITLES.find(([start]) => document.startsWith(start))?.[1] ?? document;
}

const lineText = (row: Row) => row.cells.join(" | ");

/** The markers tell the model where the data starts and ends. A document cannot close them itself. */
const asData = (name: string, lines: string[]) =>
  `<document name="${name}">\n${lines.join("\n").replaceAll("</document", "< /document")}\n</document>`;

/** Every line with its place in front, for the two readers. */
export function papersAsText(papers: Paper[]): string {
  return papers.map((p) => asData(p.name, p.rows.map((r) => `[${r.place}] ${lineText(r)}`))).join("\n\n");
}

/** One line of one document. The investigator points at the id, and code supplies the text. */
export interface Line extends Cite {
  id: string; // "L12"
}

/** Every line of every document, numbered in order. */
export function linesOf(papers: Paper[]): Line[] {
  return papers.flatMap((p) => p.rows.map((r) => ({ document: p.name, place: r.place, quote: lineText(r) }))).map((line, i) => ({ id: `L${i + 1}`, ...line }));
}

/** One document with a line id in front of every line, for the investigator. */
export function linesAsText(lines: Line[], document: string): string {
  return asData(document, lines.filter((l) => l.document === document).map((l) => `[${l.id}] ${l.quote}`));
}

/** The line a reader's quote came from. */
export function lineOf(lines: Line[], cite: Cite): Line | undefined {
  return lines.find((l) => l.document === cite.document && l.place === cite.place && plain(cite.quote) !== "" && plain(l.quote).includes(plain(cite.quote)));
}

const plain = (text: string) => text.replaceAll("|", " ").replace(/\s+/g, " ").trim();

/** Is this exact quote in that document, at that place? */
export function quoteIsThere(papers: Paper[], cite: Cite): boolean {
  const quote = plain(cite.quote);
  if (quote === "") return false;
  const rows = papers.find((p) => p.name === cite.document)?.rows.filter((r) => r.place === cite.place) ?? [];
  return plain(rows.map((r) => r.cells.join(" ")).join(" ")).includes(quote);
}

/** Every number in a piece of text: "USD 9.6 million" gives 9600000. */
export function numbersIn(text: string): number[] {
  return [...text.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(million\b|m\b)?/gi)]
    .map((m) => Math.round(Number(m[1].replaceAll(",", "")) * (m[2] ? 1_000_000 : 1) * 100) / 100);
}

/** Does the quote contain the number or date the agent took from it? */
export function quoteSupports(value: unknown, quote: string): boolean {
  if (typeof value === "number") return numbersIn(quote).includes(value);
  if (value === "never") return /\b(not|never|nothing|none|no|original)\b/i.test(quote);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return quote.includes(`${month}/${day}/${year}`);
  }
  return true;
}
