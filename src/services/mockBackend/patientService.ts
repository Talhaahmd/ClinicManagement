import { find, nextId, notify, today, write } from "./database";
import type { Database, MedicalRecord, Patient } from "./types";
import { isEmail, isPhone, isValidDate, phoneKey, stamp } from "./helpers";
import { paymentsFor, outstandingFor, billedFor } from "./paymentService";

export type PatientInput = Omit<Patient, "id">;

export function validatePatient(db: Database, input: PatientInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 2) errors.name = "Enter the patient’s full name.";
  if (!isValidDate(input.dob)) errors.dob = "Enter a date of birth.";
  else if (input.dob > today(db) || input.dob < "1900-01-01") errors.dob = "Enter a realistic date of birth.";
  if (!isPhone(input.phone)) errors.phone = "Enter a valid phone number (7–15 digits).";
  if (input.email && !isEmail(input.email)) errors.email = "Enter a valid email address.";
  if (!isValidDate(input.registeredOn)) errors.registeredOn = "Enter the registration date.";
  else if (input.registeredOn > today(db)) errors.registeredOn = "Registration date can’t be in the future.";
  return errors;
}

/** Same phone and name, or same email, means the same person. */
export function findDuplicate(db: Database, input: Pick<Patient, "name" | "phone" | "email">, ignoreId = "") {
  return db.patients.find(
    (p) =>
      p.id !== ignoreId &&
      ((phoneKey(p.phone) === phoneKey(input.phone) && p.name.trim().toLowerCase() === input.name.trim().toLowerCase()) ||
        (!!input.email && p.email.toLowerCase() === input.email.trim().toLowerCase())),
  );
}

export function insertPatient(db: Database, input: PatientInput): Patient {
  const errors = Object.values(validatePatient(db, input));
  if (errors.length) throw new Error(errors[0]);
  const duplicate = findDuplicate(db, input);
  if (duplicate) throw new Error(`This looks like an existing patient: ${duplicate.name} (${duplicate.id}).`);
  const patient: Patient = { ...input, name: input.name.trim(), email: input.email.trim(), id: nextId(db, "PT") };
  db.patients.push(patient);
  notify(db, "newPatient", `New patient registered: ${patient.name}`, `/app/patients/${patient.id}`);
  return patient;
}

export const createPatient = (input: PatientInput) => write((db) => insertPatient(db, input));

export const updatePatient = (id: string, input: PatientInput) =>
  write((db) => {
    const patient = find(db.patients, id, "Patient");
    const errors = Object.values(validatePatient(db, input));
    if (errors.length) throw new Error(errors[0]);
    const duplicate = findDuplicate(db, input, id);
    if (duplicate) throw new Error(`These details match another patient: ${duplicate.name} (${duplicate.id}).`);
    return Object.assign(patient, input);
  });

export const deletePatient = (id: string) =>
  write((db) => {
    find(db.patients, id, "Patient");
    if (db.appointments.some((a) => a.patientId === id) || paymentsFor(db, { patientId: id }).length) {
      throw new Error("This patient has appointments or payments. Mark them Inactive to keep the history intact.");
    }
    db.patients = db.patients.filter((p) => p.id !== id);
    db.records = db.records.filter((r) => r.patientId !== id);
    db.notes = db.notes.filter((n) => n.patientId !== id);
    // A lead that pointed here goes back to the follow-up queue.
    db.leads.filter((l) => l.patientId === id).forEach((l) => Object.assign(l, { patientId: "", status: "Follow-up" }));
  });

export const saveRecord = (record: Omit<MedicalRecord, "id">, id?: string) =>
  write((db) => {
    find(db.patients, record.patientId, "Patient");
    if (!isValidDate(record.date) || record.date > today(db)) throw new Error("Visit date must be today or earlier.");
    if (!record.doctorId) throw new Error("Choose the attending doctor.");
    if (!record.complaint.trim()) throw new Error("Enter the symptoms or complaint.");
    if (id) Object.assign(find(db.records, id, "Record"), record);
    else db.records.push({ ...record, id: nextId(db, "REC") });
  });
export const deleteRecord = (id: string) => write((db) => void (db.records = db.records.filter((r) => r.id !== id)));

export const addNote = (patientId: string, text: string) =>
  write((db) => {
    find(db.patients, patientId, "Patient");
    if (!text.trim()) throw new Error("Write a note first.");
    db.notes.push({ id: nextId(db, "NOTE"), patientId, text: text.trim(), author: db.settings.account.name, createdAt: stamp(db) });
  });
export const deleteNote = (id: string) => write((db) => void (db.notes = db.notes.filter((n) => n.id !== id)));

export function patientSummary(db: Database, patientId: string) {
  const appointments = db.appointments.filter((a) => a.patientId === patientId);
  const visits = appointments.filter((a) => a.status === "Completed");
  return {
    appointments,
    visits: visits.length,
    lastVisit: visits.reduce((last, a) => (a.date > last ? a.date : last), ""),
    billed: billedFor(db, appointments),
    paid: paymentsFor(db, { patientId }).reduce((t, p) => t + p.amount, 0),
    outstanding: outstandingFor(db, appointments),
  };
}
