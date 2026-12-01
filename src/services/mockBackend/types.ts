export const GENDERS = ["Female", "Male", "Other"] as const;
export const PATIENT_SOURCES = ["Instagram", "Walk-in", "Referral", "Phone", "Website", "Other"] as const;
export const PATIENT_STATUSES = ["Active", "Inactive"] as const;
export const DOCTOR_STATUSES = ["Active", "On leave", "Inactive"] as const;
export const APPOINTMENT_STATUSES = ["Scheduled", "Confirmed", "Completed", "Cancelled", "No-show"] as const;
export const APPOINTMENT_TYPES = ["Consultation", "Follow-up", "Check-up", "Procedure", "Emergency"] as const;
export const LEAD_STATUSES = ["New", "Contacted", "Follow-up", "Appointment Booked", "Converted to Patient", "Lost"] as const;
export const LEAD_SOURCES = ["Instagram DM", "Instagram Comment", "Story Reply", "Campaign"] as const;
export const PAYMENT_METHODS = ["Cash", "Card", "Bank Transfer", "Other"] as const;
export const EXPENSE_CATEGORIES = ["Salaries", "Rent", "Equipment", "Supplies", "Marketing", "Utilities", "Maintenance", "Other"] as const;
export const STAFF_ROLES = ["Clinic Admin", "Receptionist", "Manager", "Doctor", "Finance Staff"] as const;
export const CLINIC_TYPES = ["General Practice", "Dental", "Dermatology", "Physiotherapy", "Cardiology", "Pediatrics", "Gynecology", "Eye Clinic", "Multi-specialty", "Other"] as const;
export const CURRENCIES = ["PKR", "USD", "EUR", "GBP", "AED", "SAR", "INR"] as const;
export const TIMEZONES = ["Asia/Karachi", "Asia/Dubai", "Asia/Riyadh", "Asia/Kolkata", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles"] as const;
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

type Of<T extends readonly string[]> = T[number];
export type Gender = Of<typeof GENDERS>;
export type PatientSource = Of<typeof PATIENT_SOURCES>;
export type PatientStatus = Of<typeof PATIENT_STATUSES>;
export type DoctorStatus = Of<typeof DOCTOR_STATUSES>;
export type AppointmentStatus = Of<typeof APPOINTMENT_STATUSES>;
export type AppointmentType = Of<typeof APPOINTMENT_TYPES>;
export type LeadStatus = Of<typeof LEAD_STATUSES>;
export type LeadSource = Of<typeof LEAD_SOURCES> | "Unknown";
export type PaymentMethod = Of<typeof PAYMENT_METHODS>;
export type ExpenseCategory = Of<typeof EXPENSE_CATEGORIES>;
export type StaffRole = Of<typeof STAFF_ROLES>;
export type PaymentState = "Paid" | "Partial" | "Unpaid";

export type DaySchedule = { on: boolean; start: string; end: string; breakStart: string; breakEnd: string };

export type Patient = {
  id: string; name: string; dob: string; gender: Gender; phone: string; email: string; address: string;
  medicalHistory: string; allergies: string; conditions: string; notes: string;
  doctorId: string; source: PatientSource; registeredOn: string; status: PatientStatus;
};
export type Doctor = {
  id: string; name: string; photo: string; phone: string; email: string; gender: Gender;
  specialty: string; qualification: string; experience: number; fee: number; bio: string;
  status: DoctorStatus; slotMinutes: number; schedule: DaySchedule[]; // Monday first
};
export type Appointment = {
  id: string; patientId: string; doctorId: string; date: string; time: string; duration: number;
  type: AppointmentType; reason: string; notes: string; fee: number; status: AppointmentStatus;
  leadId: string; createdAt: string;
};
export type MedicalRecord = {
  id: string; patientId: string; date: string; doctorId: string; complaint: string; assessment: string;
  treatment: string; prescription: string; followUp: string;
};
export type PatientNote = { id: string; patientId: string; text: string; author: string; createdAt: string };
export type LeadMessage = { id: string; from: "lead" | "clinic"; text: string; at: string };
export type Lead = {
  id: string; name: string; username: string; inquiry: string; receivedAt: string; source: LeadSource;
  staffId: string; status: LeadStatus; phone: string; email: string; followUpDate: string;
  notes: { id: string; text: string; createdAt: string }[]; messages: LeadMessage[]; unread: boolean; patientId: string;
};
export type Payment = { id: string; patientId: string; appointmentId: string; amount: number; method: PaymentMethod; date: string; notes: string };
export type Expense = { id: string; name: string; category: ExpenseCategory; amount: number; date: string; method: PaymentMethod; description: string };
export type Staff = { id: string; name: string; email: string; phone: string; role: StaffRole; department: string; status: "Active" | "Inactive"; joinDate: string };
export type ActivityEntry = { id: string; text: string; at: string };
export type NotificationKind = "newPatient" | "newLead" | "appointmentBooked" | "appointmentCancelled" | "paymentReceived" | "followUpReminder";
export type Notification = { id: string; kind: NotificationKind; text: string; href: string; at: string; read: boolean };

export type ClinicProfile = {
  name: string; logo: string; type: string; phone: string; email: string; address: string;
  website: string; description: string; currency: string; timezone: string;
};
export type AppointmentSettings = {
  defaultDuration: number; buffer: number; cancellationPolicy: string; defaultFee: number;
  bookingWindowDays: number; openTime: string; closeTime: string; workingDays: boolean[];
};
export type IntegrationSettings = {
  autoCreate: boolean; defaultStatus: LeadStatus; assignStaffId: string; notifyStaff: boolean;
  sourceTracking: boolean; autoFollowUp: boolean; mockAccountLabel: string;
};
export type Account = { name: string; email: string; role: string; pageSize: number; calendarView: "month" | "week" | "day" };

export type OnboardingDraft = {
  clinic: { name: string; type: string; phone: string; email: string; address: string };
  doctor: { name: string; specialty: string; fee: string; schedule: DaySchedule[] };
  hours: { defaultDuration: number; openTime: string; closeTime: string; workingDays: boolean[] };
  doctorSkipped: boolean;
  instagram: "" | "setup" | "skipped";
};

export type Database = {
  version: 1;
  counters: Record<string, number>;
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
  records: MedicalRecord[];
  notes: PatientNote[];
  leads: Lead[];
  payments: Payment[];
  expenses: Expense[];
  staff: Staff[];
  activity: ActivityEntry[];
  notifications: Notification[];
  settings: {
    clinic: ClinicProfile;
    appointments: AppointmentSettings;
    notifications: Record<NotificationKind, boolean>;
    integration: IntegrationSettings;
    account: Account;
  };
  onboarding: { step: number; completed: boolean; draft: OnboardingDraft | null };
};
