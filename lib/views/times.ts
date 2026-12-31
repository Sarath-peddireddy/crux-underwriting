// Times in the visitor's own time zone. The browser says which one.
export function safeZone(zone: string | null): string {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone ?? "UTC" }).resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

/** Making a formatter is slow, so each one is made once. */
const made = new Map<string, Intl.DateTimeFormat>();
function format(language: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = language + JSON.stringify(options);
  if (!made.has(key)) made.set(key, new Intl.DateTimeFormat(language, options));
  return made.get(key)!;
}

export function clock(at: string, timeZone: string): string {
  return format("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(new Date(at)).replace(/\u202f/g, " ");
}

/** "December 30 at 10:05 AM" */
export function dayAndTime(at: string, timeZone: string, withYear = false): string {
  const day = format("en-US", { timeZone, month: "long", day: "numeric", ...(withYear && { year: "numeric" }) }).format(new Date(at));
  return `${day} at ${clock(at, timeZone)}`;
}

/** "Dec 30, 10:05 AM" for a narrow column. */
export function shortTime(at: string, timeZone: string): string {
  return `${format("en-US", { timeZone, month: "short", day: "numeric" }).format(new Date(at))}, ${clock(at, timeZone)}`;
}

/** "today at 9:12 AM", or the day if it was not today. */
export function received(at: string, timeZone: string): string {
  const day = (d: Date) => format("en-CA", { timeZone }).format(d);
  return day(new Date(at)) === day(new Date()) ? `today at ${clock(at, timeZone)}` : dayAndTime(at, timeZone);
}
