/* Dates are "YYYY-MM-DD" and times "HH:mm" in the clinic's timezone. */

export const pad = (n: number) => String(n).padStart(2, "0");
/** Noon UTC keeps calendar arithmetic free of daylight-saving surprises. */
export const toDate = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const isoOf = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return isoOf(d);
};
export const addMonths = (iso: string, n: number) => {
  const d = toDate(iso.slice(0, 8) + "01");
  d.setUTCMonth(d.getUTCMonth() + n);
  return isoOf(d);
};
/** Monday = 0 */
export const weekday = (iso: string) => (toDate(iso).getUTCDay() + 6) % 7;
export const startOfWeek = (iso: string) => addDays(iso, -weekday(iso));
export const startOfMonth = (iso: string) => iso.slice(0, 8) + "01";
export const endOfMonth = (iso: string) => addDays(addMonths(iso, 1), -1);
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
export const isValidDate = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(toDate(iso).getTime()) && isoOf(toDate(iso)) === iso;

export function nowIn(timezone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const fromMinutes = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const formatTime = (time: string) => {
  const m = toMinutes(time);
  return `${((Math.floor(m / 60) + 11) % 12) + 1}:${pad(m % 60)} ${m < 720 ? "AM" : "PM"}`;
};
export const formatDate = (iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  iso && isValidDate(iso.slice(0, 10)) ? new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(toDate(iso.slice(0, 10))) : "—";
/** Timestamps are stored as clinic-local "YYYY-MM-DDTHH:mm". */
export const formatStamp = (stamp: string) => `${formatDate(stamp, { day: "numeric", month: "short" })}, ${formatTime(stamp.slice(11, 16))}`;

export const money = (amount: number, currency: string) => `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
export const compact = (n: number) => new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
export const ageOn = (dob: string, today: string) =>
  Number(today.slice(0, 4)) - Number(dob.slice(0, 4)) - (today.slice(5) < dob.slice(5) ? 1 : 0);

export const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((total, row) => total + value(row), 0);
export const phoneKey = (phone: string) => phone.replace(/\D/g, "").slice(-10);
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const isPhone = (v: string) => /^[+\d][\d\s().-]*$/.test(v) && v.replace(/\D/g, "").length >= 7 && v.replace(/\D/g, "").length <= 15;
