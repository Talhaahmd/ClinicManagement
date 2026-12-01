import { find, nextId, today, write } from "./database";
import type { Database, DaySchedule, Doctor } from "./types";
import { WEEKDAYS } from "./types";
import { isEmail, isPhone, nowIn, sum, toMinutes, weekday, formatTime } from "./utils";
import { holdsSlot } from "./appointmentService";
import { paymentsFor } from "./paymentService";

export type DoctorInput = Omit<Doctor, "id">;

export function scheduleError(schedule: DaySchedule[]): string {
  for (const [i, d] of schedule.entries()) {
    if (!d.on) continue;
    if (!d.start || !d.end || d.start >= d.end) return `${WEEKDAYS[i]}: end time must be after start time.`;
    if (!!d.breakStart !== !!d.breakEnd) return `${WEEKDAYS[i]}: set both break times or neither.`;
    if (d.breakStart && (d.breakStart >= d.breakEnd || d.breakStart < d.start || d.breakEnd > d.end)) return `${WEEKDAYS[i]}: the break must fall within working hours.`;
  }
  return "";
}

export function validateDoctor(input: DoctorInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 2) errors.name = "Enter the doctor’s full name.";
  if (!isPhone(input.phone)) errors.phone = "Enter a valid phone number.";
  if (!isEmail(input.email)) errors.email = "Enter a valid email address.";
  if (!input.specialty.trim()) errors.specialty = "Enter a specialty.";
  if (!Number.isFinite(input.experience) || input.experience < 0 || input.experience > 70) errors.experience = "Enter 0–70 years.";
  if (!Number.isFinite(input.fee) || input.fee < 0) errors.fee = "Enter a fee of zero or more.";
  if (!Number.isInteger(input.slotMinutes) || input.slotMinutes < 5 || input.slotMinutes > 240) errors.slotMinutes = "Use 5–240 minutes.";
  if (input.photo && !/^(https:\/\/|data:image\/)/.test(input.photo)) errors.photo = "Use an https:// image address or upload a file.";
  const schedule = scheduleError(input.schedule);
  if (schedule) errors.schedule = schedule;
  return errors;
}

export function insertDoctor(db: Database, input: DoctorInput) {
  const errors = Object.values(validateDoctor(input));
  if (errors.length) throw new Error(errors[0]);
  if (db.doctors.some((d) => d.email.toLowerCase() === input.email.toLowerCase())) throw new Error("A doctor with this email already exists.");
  const doctor: Doctor = { ...input, id: nextId(db, "DR") };
  db.doctors.push(doctor);
  return doctor;
}

export const saveDoctor = (input: DoctorInput, id?: string) =>
  write((db) => {
    if (!id) return insertDoctor(db, input);
    const errors = Object.values(validateDoctor(input));
    if (errors.length) throw new Error(errors[0]);
    if (db.doctors.some((d) => d.id !== id && d.email.toLowerCase() === input.email.toLowerCase())) throw new Error("A doctor with this email already exists.");
    return Object.assign(find(db.doctors, id, "Doctor"), input);
  });

export const deleteDoctor = (id: string) =>
  write((db) => {
    if (db.appointments.some((a) => a.doctorId === id) || db.records.some((r) => r.doctorId === id)) {
      throw new Error("This doctor has appointment or medical history. Set their status to Inactive instead.");
    }
    db.doctors = db.doctors.filter((d) => d.id !== id);
    db.patients.filter((p) => p.doctorId === id).forEach((p) => (p.doctorId = ""));
  });

/** Assign or unassign a patient. */
export const assignPatient = (patientId: string, doctorId: string) => write((db) => void (find(db.patients, patientId, "Patient").doctorId = doctorId));

export type Availability = "In appointment" | "Available now" | "Later today" | "Done today" | "Off today" | "On leave" | "Inactive";

export function availability(db: Database, doctor: Doctor): { state: Availability; detail: string } {
  if (doctor.status !== "Active") return { state: doctor.status, detail: "" };
  const { date, time } = nowIn(db.settings.clinic.timezone);
  const day = doctor.schedule[weekday(date)];
  if (!day.on || !db.settings.appointments.workingDays[weekday(date)]) return { state: "Off today", detail: "" };
  const hours = `${formatTime(day.start)} – ${formatTime(day.end)}`;
  const minute = toMinutes(time);
  const busy = db.appointments.find((a) => a.doctorId === doctor.id && a.date === date && holdsSlot(a) && a.status !== "Completed" && toMinutes(a.time) <= minute && minute < toMinutes(a.time) + a.duration);
  if (busy) return { state: "In appointment", detail: hours };
  if (time < day.start) return { state: "Later today", detail: hours };
  if (time >= day.end) return { state: "Done today", detail: hours };
  return { state: "Available now", detail: hours };
}

export const workingDaysLabel = (doctor: Doctor) => doctor.schedule.map((d, i) => (d.on ? WEEKDAYS[i].slice(0, 3) : "")).filter(Boolean).join(", ") || "No working days";
export function workingHoursLabel(doctor: Doctor) {
  const on = doctor.schedule.filter((d) => d.on);
  if (!on.length) return "—";
  const first = `${formatTime(on[0].start)} – ${formatTime(on[0].end)}`;
  return on.every((d) => d.start === on[0].start && d.end === on[0].end) ? first : "Varies by day";
}

export function doctorSummary(db: Database, id: string) {
  const appointments = db.appointments.filter((a) => a.doctorId === id);
  const ids = new Set(appointments.map((a) => a.id));
  const date = today(db);
  return {
    appointments,
    today: appointments.filter((a) => a.date === date),
    upcoming: appointments.filter((a) => a.date > date && holdsSlot(a)),
    assignedPatients: db.patients.filter((p) => p.doctorId === id),
    revenue: sum(paymentsFor(db, {}).filter((p) => ids.has(p.appointmentId)), (p) => p.amount),
  };
}
