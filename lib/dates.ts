const TZ = "Asia/Kolkata";
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export const todayKey = (): string => fmt.format(new Date());
/** The calendar day (in the app's timezone) of an ISO timestamp such as a row's created_at. */
export const dateKey = (iso: string): string => fmt.format(new Date(iso));

const parts = (k: string) => k.split("-").map(Number) as [number, number, number];
const utc = (k: string) => { const [y, m, d] = parts(k); return Date.UTC(y, m - 1, d); };

export const addDays = (k: string, n: number): string => {
  const [y, m, d] = parts(k);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
export const diff = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / 864e5);
export const longLabel = (k: string): string =>
  new Date(utc(k)).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const shortLabel = (k: string): string =>
  new Date(utc(k)).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
export const dow = (k: string): string =>
  new Date(utc(k)).toLocaleDateString("en-IN", { weekday: "narrow", timeZone: "UTC" });
export const dayNum = (k: string): number => parts(k)[2];
/** 0 = Monday … 6 = Sunday. */
export const dowIndex = (k: string): number => (new Date(utc(k)).getUTCDay() + 6) % 7;
export const monthDay = (k: string): string =>
  new Date(utc(k)).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
export const monthLabel = (k: string): string =>
  new Date(utc(k)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
export const weekdayLabel = (k: string): string =>
  new Date(utc(k)).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
export const weekdayShort = (k: string): string =>
  new Date(utc(k)).toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" });

/** Every date from `from` to `to` inclusive, in order. Empty if `to` is before `from`. */
export function daysInRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}
