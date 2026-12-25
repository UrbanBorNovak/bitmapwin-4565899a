/** SHIFTLOG OS dates: stored in UTC, shown in Europe/Ljubljana, DD.MM.YYYY and 24-hour time. */
export const TZ = "Europe/Ljubljana";

export const WEEKDAYS = ["Ponedeljek", "Torek", "Sreda", "Četrtek", "Petek", "Sobota", "Nedelja"] as const;
export const WEEKDAYS_SHORT = ["Pon", "Tor", "Sre", "Čet", "Pet", "Sob", "Ned"] as const;

const partsFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function parts(d: Date): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of partsFmt.formatToParts(d)) out[p.type] = p.value;
  return out;
}

/** Ljubljana calendar date as YYYY-MM-DD. */
export function ljDate(d: Date = new Date()): string {
  const p = parts(d);
  return `${p["year"]}-${p["month"]}-${p["day"]}`;
}

/** Ljubljana wall-clock time as HH:MM. */
export function ljTime(d: Date = new Date(), withSeconds = false): string {
  const p = parts(d);
  return withSeconds ? `${p["hour"]}:${p["minute"]}:${p["second"]}` : `${p["hour"]}:${p["minute"]}`;
}

/** UTC instant for a Ljubljana wall-clock date and time (handles summer and winter time). */
export function ljToUtc(date: string, time: string): Date {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  const [hh = 0, mm = 0] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(guess));
    const shown = Date.UTC(
      Number(p["year"]), Number(p["month"]) - 1, Number(p["day"]), Number(p["hour"]), Number(p["minute"]),
    );
    guess += wanted - shown;
  }
  return new Date(guess);
}

function utcOf(iso: string): Date {
  const [y = 1970, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDays(iso: string, n: number): string {
  const d = utcOf(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(iso: string): number {
  return (utcOf(iso).getUTCDay() + 6) % 7;
}

/** The Monday of the week containing the date. */
export function weekStart(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export function weekDays(start: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** YYYY-MM-DD → DD.MM.YYYY */
export function fmtDate(iso: string): string {
  const [y = "", m = "", d = ""] = iso.split("-");
  return `${d}.${m}.${y}`;
}

/** Stored timestamp → "DD.MM.YYYY HH:MM" in Ljubljana. */
export function fmtDateTime(ts: string): string {
  const d = new Date(ts);
  return `${fmtDate(ljDate(d))} ${ljTime(d)}`;
}

/** "08:00:00" → "08:00" */
export function hhmm(t: string | null | undefined): string {
  return t ? t.slice(0, 5) : "";
}

function minutes(t: string): number {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
}

/** Length of a shift in hours; an end at or before the start means it runs past midnight. */
export function shiftHours(start: string | null, end: string | null): number {
  if (!start || !end) return 0;
  let diff = minutes(end) - minutes(start);
  if (diff <= 0) diff += 24 * 60;
  return diff / 60;
}

/** Whether a shift that starts on its own date is running at the given time of that date. */
export function shiftCovers(start: string | null, end: string | null, at: string): boolean {
  if (!start || !end) return false;
  const s = minutes(start);
  const e = minutes(end);
  const t = minutes(at);
  return e > s ? t >= s && t < e : t >= s;
}

/** Hours as "7,5 h". */
export function fmtHours(h: number): string {
  const r = Math.round(h * 100) / 100;
  return `${String(r).replace(".", ",")} h`;
}

export function greeting(hour: number): string {
  if (hour < 10) return "Dobro jutro";
  if (hour < 18) return "Dober dan";
  return "Dober večer";
}
