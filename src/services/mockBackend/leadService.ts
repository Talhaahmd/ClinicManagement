import { find, logActivity, nextId, notify, stamp, today, write } from "./database";
import type { Database, Lead, LeadStatus, Patient } from "./types";
import { addDays, isValidDate, phoneKey } from "./utils";
import { insertPatient, type PatientInput } from "./patientService";

const get = (db: Database, id: string) => find(db.leads, id, "Lead");

export function applyStatus(lead: Lead, status: LeadStatus) {
  if (lead.patientId && status !== "Converted to Patient") throw new Error("This lead is already linked to a patient record.");
  if (!lead.patientId && status === "Converted to Patient") throw new Error("Use Convert to patient to create or link the patient record.");
  lead.status = status;
}

export const setLeadStatus = (id: string, status: LeadStatus) => write((db) => applyStatus(get(db, id), status));

export const assignLead = (id: string, staffId: string) =>
  write((db) => {
    const lead = get(db, id);
    if (staffId && find(db.staff, staffId, "Staff member").status !== "Active") throw new Error("Choose an active staff member.");
    lead.staffId = staffId;
    if (staffId) logActivity(db, `Lead assigned: ${lead.name}.`);
  });

export const scheduleFollowUp = (id: string, date: string) =>
  write((db) => {
    const lead = get(db, id);
    if (!isValidDate(date) || date < today(db)) throw new Error("Choose today or a future date.");
    lead.followUpDate = date;
    if (!lead.patientId) lead.status = "Follow-up";
    logActivity(db, `Follow-up scheduled: ${lead.name}.`);
  });

export const clearFollowUp = (id: string) => write((db) => void (get(db, id).followUpDate = ""));

export const addLeadNote = (id: string, text: string) =>
  write((db) => {
    if (!text.trim()) throw new Error("Write a note first.");
    get(db, id).notes.push({ id: nextId(db, "LN"), text: text.trim(), createdAt: stamp(db) });
  });

export const deleteLead = (id: string) =>
  write((db) => {
    if (get(db, id).patientId) throw new Error("Converted leads are kept as part of the patient’s history.");
    db.leads = db.leads.filter((l) => l.id !== id);
  });

export type LeadInput = Pick<Lead, "name" | "username" | "inquiry" | "phone" | "source">;

/** Manual entry by staff. */
export const createLead = (input: LeadInput) =>
  write((db) => {
    if (!input.name.trim()) throw new Error("Enter a name.");
    if (!/^[A-Za-z0-9._]{1,30}$/.test(input.username)) throw new Error("Enter a valid Instagram username (letters, numbers, dots, underscores).");
    if (!input.inquiry.trim()) throw new Error("Enter the inquiry.");
    if (db.leads.some((l) => l.username.toLowerCase() === input.username.toLowerCase() && l.status !== "Lost")) throw new Error("There is already an open lead for this username.");
    return insertLead(db, input, "New", "");
  });

function insertLead(db: Database, input: LeadInput, status: LeadStatus, staffId: string) {
  const at = stamp(db);
  const lead: Lead = {
    ...input, id: nextId(db, "LD"), receivedAt: at, status, staffId, email: "", followUpDate: "", notes: [], unread: true, patientId: "",
    messages: [{ id: nextId(db, "MSG"), from: "lead", text: input.inquiry, at }],
  };
  db.leads.unshift(lead);
  return lead;
}

const SAMPLES = [
  ["Nashit Ali", "Hi, can I book a visit this week?"], ["Maha Saeed", "What are your consultation charges?"],
  ["Shayan Butt", "Is a doctor available in the evening?"], ["Alishba Noor", "I saw your reel. Do you treat acne?"],
  ["Rohail Ahmed", "Can I get an appointment for my child?"],
] as const;

/**
 * DEMO ONLY. Stands in for a future Zernio webhook so the integration settings
 * can be seen working. No network request is made.
 */
export const simulateInquiry = () =>
  write((db) => {
    const rules = db.settings.integration;
    const n = (db.counters.SIM = (db.counters.SIM ?? 0) + 1);
    const [name, inquiry] = SAMPLES[(n - 1) % SAMPLES.length];
    logActivity(db, `New lead received: ${name} (simulated).`);
    if (!rules.autoCreate) return null;
    const staff = db.staff.find((s) => s.id === rules.assignStaffId && s.status === "Active");
    const lead = insertLead(
      db,
      { name, username: `${name.toLowerCase().replace(" ", ".")}.demo${n}`, inquiry, phone: "", source: rules.sourceTracking ? "Instagram DM" : "Unknown" },
      rules.defaultStatus,
      staff?.id ?? "",
    );
    logActivity(db, `Lead created: ${name} (simulated).`);
    if (staff) logActivity(db, `Lead assigned: ${name} to ${staff.name} (simulated).`);
    if (rules.autoFollowUp) {
      lead.followUpDate = addDays(today(db), 1);
      logActivity(db, `Follow-up scheduled: ${name} (simulated).`);
    }
    if (rules.notifyStaff) notify(db, "newLead", `New demo inquiry from ${name}${staff ? ` for ${staff.name}` : ""}`, "/app/inbox");
    return lead;
  });

/** Existing patient who is probably this lead (phone, email or linked handle). */
export function matchingPatient(db: Database, lead: Lead, phone = lead.phone, email = lead.email): Patient | undefined {
  const linkedHandle = db.leads.find((l) => l.patientId && l.username.toLowerCase() === lead.username.toLowerCase());
  return db.patients.find(
    (p) =>
      p.id === linkedHandle?.patientId ||
      (phoneKey(phone).length >= 7 && phoneKey(p.phone) === phoneKey(phone)) ||
      (!!email && p.email.toLowerCase() === email.toLowerCase()),
  );
}

function link(db: Database, lead: Lead, patientId: string) {
  lead.patientId = patientId;
  lead.status = "Converted to Patient";
  lead.followUpDate = "";
  db.appointments.filter((a) => a.patientId === patientId && a.createdAt >= lead.receivedAt).forEach((a) => (a.leadId = lead.id));
  logActivity(db, `Lead converted: ${lead.name}.`);
}

/** Creates the patient and links it in one step. Safe to call twice. */
export const convertLead = (id: string, input: PatientInput) =>
  write((db) => {
    const lead = get(db, id);
    if (lead.patientId) return find(db.patients, lead.patientId, "Patient");
    const match = matchingPatient(db, lead, input.phone, input.email);
    if (match) throw new Error(`${match.name} (${match.id}) already matches these details. Link the lead to that record instead.`);
    const patient = insertPatient(db, { ...input, source: "Instagram" });
    link(db, lead, patient.id);
    return patient;
  });

export const linkLead = (id: string, patientId: string) =>
  write((db) => {
    const lead = get(db, id);
    if (lead.patientId) return find(db.patients, lead.patientId, "Patient");
    const patient = find(db.patients, patientId, "Patient");
    link(db, lead, patient.id);
    return patient;
  });

export function leadStats(leads: Lead[]) {
  const count = (s: LeadStatus) => leads.filter((l) => l.status === s).length;
  const converted = count("Converted to Patient");
  return {
    total: leads.length,
    fresh: count("New"),
    contacted: count("Contacted"),
    converted,
    lost: count("Lost"),
    conversionRate: leads.length ? Math.round((converted / leads.length) * 100) : 0,
  };
}
