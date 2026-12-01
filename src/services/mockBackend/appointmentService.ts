import { find, nextId, notify, stamp, today, write } from "./database";
import type { Appointment, AppointmentStatus, Database, Doctor } from "./types";
import { addDays, formatDate, formatTime, fromMinutes, isValidDate, nowIn, toMinutes, weekday } from "./utils";
import { paymentsFor } from "./paymentService";

export type AppointmentInput = Omit<Appointment, "id" | "createdAt">;

/** Cancelled and no-show appointments release their slot. */
export const holdsSlot = (a: Pick<Appointment, "status">) => a.status !== "Cancelled" && a.status !== "No-show";

type SlotRequest = { doctorId: string; date: string; time: string; duration: number; patientId?: string; ignoreId?: string };

/** Why a time can't be booked, or "" if it can. Enforced on every save. */
export function slotProblem(db: Database, req: SlotRequest): string {
  const doctor = db.doctors.find((d) => d.id === req.doctorId);
  if (!doctor) return "Choose a doctor.";
  if (doctor.status !== "Active") return `${doctor.name} is ${doctor.status.toLowerCase()} and can’t be booked.`;
  if (!isValidDate(req.date)) return "Choose a date.";
  if (!/^\d{2}:\d{2}$/.test(req.time)) return "Choose a time.";
  const rules = db.settings.appointments;
  const now = nowIn(db.settings.clinic.timezone);
  if (req.date < now.date || (req.date === now.date && req.time < now.time)) return "That time is in the past.";
  if (req.date > addDays(now.date, rules.bookingWindowDays)) return `Bookings open ${rules.bookingWindowDays} days ahead.`;
  if (!rules.workingDays[weekday(req.date)]) return "The clinic is closed on that day.";
  const start = toMinutes(req.time);
  const end = start + req.duration;
  if (start < toMinutes(rules.openTime) || end > toMinutes(rules.closeTime)) return "That time is outside clinic opening hours.";
  const day = doctor.schedule[weekday(req.date)];
  if (!day.on) return `${doctor.name} doesn’t work on that day.`;
  if (start < toMinutes(day.start) || end > toMinutes(day.end)) return `That time is outside ${doctor.name}’s working hours.`;
  if (day.breakStart < day.breakEnd && start < toMinutes(day.breakEnd) && end > toMinutes(day.breakStart)) return `That time overlaps ${doctor.name}’s break.`;
  for (const other of db.appointments) {
    if (other.id === req.ignoreId || other.date !== req.date || !holdsSlot(other)) continue;
    const from = toMinutes(other.time);
    const to = from + other.duration;
    if (other.doctorId === req.doctorId && start < to + rules.buffer && from < end + rules.buffer) {
      return `${doctor.name} is already booked at ${formatTime(other.time)}.`;
    }
    if (req.patientId && other.patientId === req.patientId && start < to && from < end) {
      return `This patient already has an appointment at ${formatTime(other.time)}.`;
    }
  }
  return "";
}

export function availableSlots(db: Database, req: Omit<SlotRequest, "time">): string[] {
  const doctor = db.doctors.find((d) => d.id === req.doctorId);
  if (!doctor || !isValidDate(req.date)) return [];
  const day = doctor.schedule[weekday(req.date)];
  if (!day.on) return [];
  const starts = new Set<number>();
  for (let m = toMinutes(day.start); m < toMinutes(day.end); m += doctor.slotMinutes) starts.add(m);
  // Also offer the first free minute after breaks and bookings.
  starts.add(toMinutes(day.breakEnd));
  for (const a of db.appointments) {
    if (a.doctorId === doctor.id && a.date === req.date && holdsSlot(a)) starts.add(toMinutes(a.time) + a.duration + db.settings.appointments.buffer);
  }
  return [...starts]
    .sort((a, b) => a - b)
    .filter((m) => m < 1440)
    .map(fromMinutes)
    .filter((time) => !slotProblem(db, { ...req, time }));
}

function check(db: Database, input: AppointmentInput, ignoreId?: string) {
  find(db.patients, input.patientId, "Patient");
  const doctor: Doctor = find(db.doctors, input.doctorId, "Doctor");
  if (!Number.isInteger(input.duration) || input.duration < 5 || input.duration > 240) throw new Error("Duration must be 5–240 minutes.");
  if (!Number.isFinite(input.fee) || input.fee < 0) throw new Error("Enter a valid consultation fee.");
  if (!input.reason.trim()) throw new Error("Enter the reason for the visit.");
  return { doctor, ignoreId };
}

export const createAppointment = (input: AppointmentInput) =>
  write((db) => {
    const { doctor } = check(db, input);
    const problem = slotProblem(db, input);
    if (problem) throw new Error(problem);
    const lead = db.leads.find((l) => l.patientId === input.patientId);
    const appointment: Appointment = { ...input, leadId: lead?.id ?? "", id: nextId(db, "APT"), createdAt: stamp(db) };
    db.appointments.push(appointment);
    const patient = find(db.patients, input.patientId, "Patient");
    if (!patient.doctorId) patient.doctorId = doctor.id;
    notify(db, "appointmentBooked", `${patient.name} booked with ${doctor.name} on ${formatDate(input.date)}`, "/app/appointments");
    return appointment;
  });

export const updateAppointment = (id: string, input: AppointmentInput) =>
  write((db) => {
    const existing = find(db.appointments, id, "Appointment");
    check(db, input, id);
    if (input.patientId !== existing.patientId) throw new Error("The patient on an appointment can’t be changed. Cancel it and book a new one.");
    const moved = (["doctorId", "date", "time", "duration"] as const).some((k) => existing[k] !== input[k]);
    if (moved && holdsSlot(existing)) {
      if (existing.status === "Completed") throw new Error("A completed visit can’t be rescheduled.");
      const problem = slotProblem(db, { ...input, ignoreId: id });
      if (problem) throw new Error(problem);
    }
    const paid = paymentsFor(db, { appointmentId: id }).reduce((t, p) => t + p.amount, 0);
    if (input.fee < paid) throw new Error("The fee can’t be lower than the amount already paid.");
    return Object.assign(existing, input, { status: existing.status, leadId: existing.leadId });
  });

export const setAppointmentStatus = (id: string, status: AppointmentStatus) =>
  write((db) => {
    const a = find(db.appointments, id, "Appointment");
    if (a.status === status) return a;
    if ((status === "Completed" || status === "No-show") && a.date > today(db)) {
      throw new Error(`A future appointment can’t be marked ${status}. It can be completed on or after ${formatDate(a.date)}.`);
    }
    // Bringing a released slot back must not create a double booking.
    if (!holdsSlot(a) && holdsSlot({ status })) {
      const clash = db.appointments.find(
        (o) => o.id !== id && o.date === a.date && holdsSlot(o) && (o.doctorId === a.doctorId || o.patientId === a.patientId) &&
          toMinutes(a.time) < toMinutes(o.time) + o.duration && toMinutes(o.time) < toMinutes(a.time) + a.duration,
      );
      if (clash) throw new Error("That time has since been booked. Edit the appointment to choose another slot.");
    }
    a.status = status;
    if (status === "Cancelled") notify(db, "appointmentCancelled", `Appointment ${a.id} on ${formatDate(a.date)} was cancelled`, "/app/appointments");
    return a;
  });
