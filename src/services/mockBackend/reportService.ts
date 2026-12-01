/* Every figure is derived from the store; nothing here is hard-coded. */
import { today } from "./database";
import { holdsSlot } from "./appointmentService";
import { outstandingFor } from "./paymentService";
import type { Database } from "./types";
import { addDays, addMonths, daysBetween, endOfMonth, formatDate, startOfMonth, startOfWeek, sum, toMinutes, weekday } from "./utils";

export const RANGE_PRESETS = ["Today", "This Week", "This Month", "Last 30 Days", "This Year", "All Time", "Custom"] as const;
export type Preset = (typeof RANGE_PRESETS)[number];
export type Range = { preset: Preset; from: string; to: string };

export function rangeFor(preset: Preset, now: string, custom?: Range): Range {
  const make = (from: string, to: string): Range => ({ preset, from, to });
  switch (preset) {
    case "Today": return make(now, now);
    case "This Week": return make(startOfWeek(now), addDays(startOfWeek(now), 6));
    case "This Month": return make(startOfMonth(now), endOfMonth(now));
    case "Last 30 Days": return make(addDays(now, -29), now);
    case "This Year": return make(`${now.slice(0, 4)}-01-01`, `${now.slice(0, 4)}-12-31`);
    case "All Time": return make("0000-01-01", "9999-12-31");
    default: return make(custom?.from || addDays(now, -29), custom?.to || now);
  }
}
export const inRange = (date: string, r: { from: string; to: string }) => date.slice(0, 10) >= r.from && date.slice(0, 10) <= r.to;

export type Bucket = { label: string; from: string; to: string };

/** Daily, weekly or monthly buckets depending on the span. */
export function bucketsBetween(from: string, to: string): Bucket[] {
  const span = daysBetween(from, to) + 1;
  const out: Bucket[] = [];
  if (span <= 31) {
    for (let d = from; d <= to; d = addDays(d, 1)) out.push({ label: formatDate(d, { day: "numeric", month: "short" }), from: d, to: d });
  } else if (span <= 120) {
    for (let d = from; d <= to; d = addDays(d, 7)) out.push({ label: formatDate(d, { day: "numeric", month: "short" }), from: d, to: addDays(d, 6) < to ? addDays(d, 6) : to });
  } else {
    for (let d = startOfMonth(from); d <= to; d = addMonths(d, 1)) out.push({ label: formatDate(d, { month: "short", year: "2-digit" }), from: d < from ? from : d, to: endOfMonth(d) > to ? to : endOfMonth(d) });
  }
  return out;
}

/** Replaces open-ended ranges with the span that actually has data. */
export function chartBounds(db: Database, r: Range) {
  const dates = [...db.payments.map((p) => p.date), ...db.expenses.map((e) => e.date), ...db.appointments.map((a) => a.date)].sort();
  const now = today(db);
  const from = r.preset === "All Time" ? (dates[0] ?? now) : r.from;
  let to = r.preset === "All Time" ? (dates.at(-1) ?? now) : r.to;
  // Money can't exist in the future, so trends stop at today.
  if (to > now && from <= now) to = now;
  return { from, to: to < from ? from : to };
}

export const revenueIn = (db: Database, r: { from: string; to: string }) => sum(db.payments.filter((p) => inRange(p.date, r)), (p) => p.amount);
export const expensesIn = (db: Database, r: { from: string; to: string }) => sum(db.expenses.filter((e) => inRange(e.date, r)), (e) => e.amount);

export function financeSummary(db: Database, r: Range) {
  const payments = db.payments.filter((p) => inRange(p.date, r));
  const revenue = sum(payments, (p) => p.amount);
  const expenses = expensesIn(db, r);
  return {
    payments, revenue, expenses, net: revenue - expenses,
    outstanding: outstandingFor(db, db.appointments.filter((a) => inRange(a.date, r))),
  };
}

export function groupTotals<T>(rows: T[], key: (r: T) => string, value: (r: T) => number = () => 1) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(key(row), (totals.get(key(row)) ?? 0) + value(row));
  return [...totals].map(([label, v]) => ({ label, value: v })).sort((a, b) => b.value - a.value);
}

export function doctorReport(db: Database, r: Range) {
  const { from, to } = chartBounds(db, r);
  const end = r.preset === "All Time" || r.preset === "Last 30 Days" ? to : r.to;
  const days: string[] = [];
  for (let d = from; d <= end && days.length < 1100; d = addDays(d, 1)) days.push(d);
  return db.doctors.map((doctor) => {
    const appointments = db.appointments.filter((a) => a.doctorId === doctor.id && inRange(a.date, r));
    const ids = new Set(db.appointments.filter((a) => a.doctorId === doctor.id).map((a) => a.id));
    const booked = sum(appointments.filter(holdsSlot), (a) => a.duration);
    const available = sum(days, (d) => {
      const s = doctor.schedule[weekday(d)];
      if (!s.on || !db.settings.appointments.workingDays[weekday(d)]) return 0;
      return toMinutes(s.end) - toMinutes(s.start) - (s.breakStart ? toMinutes(s.breakEnd) - toMinutes(s.breakStart) : 0);
    });
    return {
      doctor,
      appointments: appointments.length,
      patients: new Set(appointments.map((a) => a.patientId)).size,
      revenue: sum(db.payments.filter((p) => ids.has(p.appointmentId) && inRange(p.date, r)), (p) => p.amount),
      utilization: available ? Math.min(100, Math.round((booked / available) * 100)) : 0,
    };
  });
}
