import type { Claim, Location } from "./types.ts";

/** $10.7m when it is round, the full figure when it is not, so $10,000,001 never looks like $10m. */
export function money(n: number): string {
  const round = n >= 1_000_000 && n % 100_000 === 0;
  return round ? `$${n / 1_000_000}m` : `$${n.toLocaleString("en-US")}`;
}

/** "2027-03-01" minus 5 is "2022-03-01". Dates in this form sort correctly as text. */
export function yearsBefore(date: string, years: number): string {
  return `${Number(date.slice(0, 4)) - years}${date.slice(4)}`;
}

export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

export function locationTotal(l: Location): number {
  return l.buildings + l.contents + l.businessIncome;
}

export function claimSize(c: Claim): number {
  return c.paid + c.reserved;
}

export function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

/** "2027-03-01" as "March 1, 2027". A plain date has no time zone. */
export function longDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" }).format(new Date(date));
}
