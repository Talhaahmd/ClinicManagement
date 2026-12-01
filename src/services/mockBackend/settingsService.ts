import { mutate, write } from "./database";
import { insertDoctor, scheduleError } from "./doctorService";
import { defaultSchedule } from "./seed";
import type { Database, OnboardingDraft } from "./types";
import { isEmail, isPhone } from "./utils";

type Settings = Database["settings"];

export function validateSettings<K extends keyof Settings>(section: K, value: Settings[K]): string {
  if (section === "clinic") {
    const c = value as Settings["clinic"];
    if (!c.name.trim()) return "Enter the clinic name.";
    if (c.phone && !isPhone(c.phone)) return "Enter a valid phone number.";
    if (c.email && !isEmail(c.email)) return "Enter a valid email address.";
    if (c.website && !/^https?:\/\/\S+$/.test(c.website)) return "Website should start with http:// or https://";
  }
  if (section === "appointments") {
    const a = value as Settings["appointments"];
    if (!(a.defaultDuration >= 5 && a.defaultDuration <= 240)) return "Default duration must be 5–240 minutes.";
    if (!(a.buffer >= 0 && a.buffer <= 120)) return "Buffer must be 0–120 minutes.";
    if (!(a.defaultFee >= 0)) return "Default fee can’t be negative.";
    if (!(a.bookingWindowDays >= 1 && a.bookingWindowDays <= 365)) return "Booking window must be 1–365 days.";
    if (a.openTime >= a.closeTime) return "Closing time must be after opening time.";
    if (!a.workingDays.some(Boolean)) return "Choose at least one working day.";
  }
  if (section === "account") {
    const a = value as Settings["account"];
    if (!a.name.trim()) return "Enter your name.";
    if (!isEmail(a.email)) return "Enter a valid email address.";
  }
  return "";
}

export const saveSettings = <K extends keyof Settings>(section: K, value: Settings[K]) =>
  write((db) => {
    const problem = validateSettings(section, value);
    if (problem) throw new Error(problem);
    db.settings[section] = value;
  });

export const markNotificationsRead = () => mutate((db) => db.notifications.forEach((n) => (n.read = true)));

/* ── onboarding ───────────────────────────────────────────────────────── */

export function freshDraft(db: Database): OnboardingDraft {
  const c = db.settings.clinic;
  const a = db.settings.appointments;
  return {
    clinic: { name: c.name === "My Clinic" ? "" : c.name, type: c.type, phone: c.phone, email: c.email, address: c.address },
    doctor: { name: "", specialty: "", fee: String(a.defaultFee), schedule: defaultSchedule() },
    hours: { defaultDuration: a.defaultDuration, openTime: a.openTime, closeTime: a.closeTime, workingDays: [...a.workingDays] },
    doctorSkipped: false,
    instagram: "",
  };
}

/** Saved on every step so onboarding can be resumed after a refresh. */
export const saveOnboarding = (step: number, draft: OnboardingDraft) =>
  mutate((db) => {
    db.onboarding = { step, completed: db.onboarding.completed, draft };
  });

export const restartOnboarding = () => mutate((db) => void (db.onboarding = { step: 1, completed: false, draft: null }));

export function onboardingStepError(step: number, d: OnboardingDraft): string {
  if (step === 1) {
    if (!d.clinic.name.trim()) return "Enter your clinic name.";
    if (!isPhone(d.clinic.phone)) return "Enter a valid clinic phone number.";
    if (!isEmail(d.clinic.email)) return "Enter a valid clinic email address.";
    if (!d.clinic.address.trim()) return "Enter the clinic address.";
  }
  if (step === 2 && !d.doctorSkipped) {
    if (d.doctor.name.trim().length < 2) return "Enter the doctor’s name, or choose Skip for now.";
    if (!d.doctor.specialty.trim()) return "Enter the doctor’s specialty.";
    if (!(Number(d.doctor.fee) >= 0) || d.doctor.fee === "") return "Enter a consultation fee.";
    if (!d.doctor.schedule.some((s) => s.on)) return "Choose at least one working day.";
    return scheduleError(d.doctor.schedule);
  }
  if (step === 3) {
    if (d.hours.openTime >= d.hours.closeTime) return "Closing time must be after opening time.";
    if (!d.hours.workingDays.some(Boolean)) return "Choose at least one working day.";
  }
  return "";
}

export const finishOnboarding = (draft: OnboardingDraft) =>
  write((db) => {
    for (const step of [1, 2, 3]) {
      const problem = onboardingStepError(step, draft);
      if (problem) throw new Error(problem);
    }
    Object.assign(db.settings.clinic, draft.clinic);
    Object.assign(db.settings.appointments, draft.hours);
    if (!draft.doctorSkipped) {
      const slug = draft.doctor.name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");
      insertDoctor(db, {
        name: draft.doctor.name.trim(), specialty: draft.doctor.specialty.trim(), fee: Number(draft.doctor.fee), schedule: draft.doctor.schedule,
        phone: draft.clinic.phone, email: `${slug || "doctor"}.${(db.counters.DR ?? 0) + 1}@clinic.example`, gender: "Other", photo: "",
        qualification: "", experience: 0, bio: "", status: "Active", slotMinutes: draft.hours.defaultDuration,
      });
    }
    db.onboarding = { step: 5, completed: true, draft: null };
  });
