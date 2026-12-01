/**
 * Money rules, used by every screen:
 *   Revenue      = payments actually recorded
 *   Charge       = the fee of a Completed appointment
 *   Outstanding  = per appointment, max(0, charge − payments)
 * Advance payments on a not-yet-completed visit count as revenue but never
 * reduce another visit's balance, so nothing is counted twice.
 */
import { find, nextId, notify, today, write } from "./database";
import type { Appointment, Database, Payment, PaymentState } from "./types";
import { isValidDate, money, sum } from "./utils";

export const paymentsFor = (db: Database, by: { patientId?: string; appointmentId?: string }) =>
  db.payments.filter((p) => (!by.patientId || p.patientId === by.patientId) && (!by.appointmentId || p.appointmentId === by.appointmentId));

export function paidByAppointment(db: Database) {
  const paid = new Map<string, number>();
  for (const p of db.payments) paid.set(p.appointmentId, (paid.get(p.appointmentId) ?? 0) + p.amount);
  return paid;
}

export const chargeOf = (a: Appointment) => (a.status === "Completed" ? a.fee : 0);
export const billedFor = (_db: Database, appointments: Appointment[]) => sum(appointments, chargeOf);
export function outstandingFor(db: Database, appointments: Appointment[]) {
  const paid = paidByAppointment(db);
  return sum(appointments, (a) => Math.max(0, chargeOf(a) - (paid.get(a.id) ?? 0)));
}
export const paymentState = (a: Appointment, paid: number): PaymentState => (paid >= a.fee && a.fee >= 0 && (paid > 0 || a.fee === 0) ? "Paid" : paid > 0 ? "Partial" : "Unpaid");

/** How much can still be recorded against an appointment. */
export const remainingOn = (db: Database, appointmentId: string, ignorePaymentId = "") => {
  const a = db.appointments.find((x) => x.id === appointmentId);
  if (!a) return 0;
  return Math.max(0, a.fee - sum(paymentsFor(db, { appointmentId }).filter((p) => p.id !== ignorePaymentId), (p) => p.amount));
};

export type PaymentInput = Omit<Payment, "id">;

export const savePayment = (input: PaymentInput, id?: string) =>
  write((db) => {
    const appointment = find(db.appointments, input.appointmentId, "Appointment");
    if (appointment.patientId !== input.patientId) throw new Error("That appointment belongs to a different patient.");
    const existing = id ? find(db.payments, id, "Payment") : undefined;
    const sameAppointment = existing?.appointmentId === appointment.id;
    if (!sameAppointment && (appointment.status === "Cancelled" || appointment.status === "No-show")) {
      throw new Error(`Payments can’t be added to a ${appointment.status.toLowerCase()} appointment.`);
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0 || !Number.isInteger(input.amount)) throw new Error("Enter a whole amount above zero.");
    const remaining = remainingOn(db, appointment.id, id);
    if (input.amount > remaining) {
      throw new Error(remaining ? `Only ${money(remaining, db.settings.clinic.currency)} remains on this appointment.` : "This appointment is already fully paid.");
    }
    if (!isValidDate(input.date) || input.date > today(db)) throw new Error("Payment date must be today or earlier.");
    if (existing) return Object.assign(existing, input);
    const payment: Payment = { ...input, id: nextId(db, "TXN") };
    db.payments.push(payment);
    notify(db, "paymentReceived", `Payment of ${money(payment.amount, db.settings.clinic.currency)} recorded`, "/app/payments");
    return payment;
  });

export const deletePayment = (id: string) =>
  write((db) => {
    find(db.payments, id, "Payment");
    db.payments = db.payments.filter((p) => p.id !== id);
  });
