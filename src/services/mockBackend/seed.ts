/* Fictional, internally consistent demo data generated relative to today. */
import type { Appointment, AppointmentStatus, AppointmentType, Database, DaySchedule, Doctor, Lead, LeadStatus, Patient, PatientSource } from "./types";
import { addDays, addMonths, fromMinutes, nowIn, toMinutes, weekday } from "./utils";

const TIMEZONE = "Asia/Karachi";

export const day = (start: string, end: string, breakStart = "13:00", breakEnd = "14:00"): DaySchedule => ({ on: true, start, end, breakStart, breakEnd });
export const off = (): DaySchedule => ({ on: false, start: "09:00", end: "17:00", breakStart: "13:00", breakEnd: "14:00" });
export const defaultSchedule = (): DaySchedule[] => [0, 1, 2, 3, 4, 5, 6].map((i) => (i < 5 ? day("09:00", "17:00") : off()));

export function buildEmptyDatabase(): Database {
  return {
    version: 1,
    counters: {},
    patients: [], doctors: [], appointments: [], records: [], notes: [], leads: [], payments: [], expenses: [], staff: [], activity: [], notifications: [],
    settings: {
      clinic: { name: "My Clinic", logo: "", type: "General Practice", phone: "", email: "", address: "", website: "", description: "", currency: "PKR", timezone: TIMEZONE },
      appointments: { defaultDuration: 30, buffer: 0, cancellationPolicy: "Please cancel at least 4 hours before your appointment.", defaultFee: 3000, bookingWindowDays: 90, openTime: "08:00", closeTime: "21:00", workingDays: [true, true, true, true, true, true, true] },
      notifications: { newPatient: true, newLead: true, appointmentBooked: true, appointmentCancelled: true, paymentReceived: true, followUpReminder: true },
      integration: { autoCreate: true, defaultStatus: "New", assignStaffId: "", notifyStaff: true, sourceTracking: true, autoFollowUp: false, mockAccountLabel: "" },
      account: { name: "Demo Admin", email: "admin@example.com", role: "Clinic Admin", pageSize: 10, calendarView: "week" },
    },
    onboarding: { step: 1, completed: false, draft: null },
  };
}

export function buildSeedDatabase(): Database {
  const db = buildEmptyDatabase();
  const { date: today, time: now } = nowIn(TIMEZONE);
  let state = 20260101;
  const rand = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const id = (prefix: string) => {
    db.counters[prefix] = (db.counters[prefix] ?? 0) + 1;
    return `${prefix}-${String(db.counters[prefix]).padStart(4, "0")}`;
  };
  const phone = () => `+92 300 ${int(1000000, 9999999)}`;

  db.settings.clinic = {
    ...db.settings.clinic,
    name: "Noor Medical Centre", type: "Multi-specialty", phone: "+92 42 0000 0000", email: "hello@noorclinic.example",
    address: "12 Sample Road, Gulberg, Lahore", website: "https://noorclinic.example", description: "A fictional multi-specialty clinic used for the ClinicFlow demo.",
  };
  db.onboarding = { step: 5, completed: true, draft: null };

  /* Doctors */
  const weekdays = (s: string, e: string, extra: Record<number, DaySchedule> = {}) =>
    [0, 1, 2, 3, 4, 5, 6].map((i) => extra[i] ?? (i < 5 ? day(s, e) : off()));
  const doctorRows: [string, "Female" | "Male", string, string, number, number, number, DaySchedule[]][] = [
    ["Dr. Sana Malik", "Female", "General Physician", "MBBS, FCPS", 11, 3000, 30, weekdays("09:00", "17:00", { 5: day("10:00", "16:00") })],
    ["Dr. Omar Farooq", "Male", "Dentist", "BDS, RDS", 8, 3500, 30, [day("09:00", "17:00"), day("09:00", "17:00"), off(), day("09:00", "17:00"), day("14:00", "20:00", "17:00", "17:30"), day("10:00", "16:00"), off()]],
    ["Dr. Mehwish Raza", "Female", "Dermatologist", "MBBS, MCPS (Derm)", 9, 4500, 30, weekdays("12:00", "20:00", { 0: off(), 5: day("11:00", "17:00") })],
    ["Dr. Ahsan Qureshi", "Male", "Cardiologist", "MBBS, FCPS (Cardiology)", 16, 6000, 30, weekdays("10:00", "18:00", { 2: off(), 6: day("10:00", "14:00", "12:00", "12:15") })],
    ["Dr. Hina Shah", "Female", "Pediatrician", "MBBS, DCH", 7, 3200, 20, weekdays("09:00", "15:00", { 5: day("09:00", "13:00", "11:00", "11:15") })],
    ["Dr. Bilal Hussain", "Male", "Physiotherapist", "DPT", 6, 2800, 45, weekdays("11:00", "19:00", { 3: off(), 6: day("10:00", "15:00") })],
    ["Dr. Ayesha Nadeem", "Female", "Gynecologist", "MBBS, FCPS (Gyn)", 13, 5000, 30, weekdays("09:00", "16:00", { 4: day("14:00", "20:00", "17:00", "17:30") })],
    ["Dr. Farhan Iqbal", "Male", "Eye Specialist", "MBBS, DOMS", 10, 4000, 20, weekdays("13:00", "19:00", { 1: off(), 5: day("10:00", "14:00", "12:00", "12:15") })],
  ];
  db.doctors = doctorRows.map(([name, gender, specialty, qualification, experience, fee, slotMinutes, schedule]): Doctor => ({
    id: id("DR"), name, gender, specialty, qualification, experience, fee, slotMinutes, schedule, photo: "", phone: phone(),
    email: `${name.replace("Dr. ", "").toLowerCase().replace(" ", ".")}@noorclinic.example`,
    bio: `${name} is a fictional ${specialty.toLowerCase()} with ${experience} years of experience.`, status: "Active",
  }));
  db.doctors[7].status = "On leave";

  /* Patients */
  const female = ["Ayesha Khan", "Hira Siddiqui", "Maryam Aslam", "Zainab Ali", "Fatima Noor", "Sadia Rehman", "Mahnoor Butt", "Iqra Javed", "Amna Sheikh", "Rabia Anwar", "Kiran Yousaf", "Nida Waheed", "Sana Tariq", "Mehreen Akram", "Anum Riaz", "Laiba Imran", "Saima Khalid", "Bushra Naveed", "Eman Rashid", "Sidra Afzal", "Komal Zafar"];
  const male = ["Bilal Ahmed", "Usman Ghani", "Hamza Sheikh", "Ali Raza", "Hassan Mirza", "Saad Qureshi", "Danish Mehmood", "Fahad Saleem", "Imran Latif", "Kamran Shafiq", "Junaid Akhtar", "Waqas Habib", "Taha Siddiq", "Adeel Chaudhry", "Zubair Hanif", "Shahzaib Karim", "Faisal Nawaz", "Rizwan Bashir", "Arslan Majeed", "Noman Pervaiz", "Owais Farid"];
  const areas = ["Gulberg", "Model Town", "Johar Town", "DHA Phase 5", "Cantt", "Iqbal Town", "Garden Town", "Wapda Town"];
  const names = female.flatMap((f, i) => [f, male[i]]);
  db.patients = names.map((name, i): Patient => ({
    id: id("PT"), name, gender: female.includes(name) ? "Female" : "Male",
    dob: `${int(1955, 2018)}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`,
    phone: phone(), email: i % 6 === 5 ? "" : `${name.toLowerCase().replace(" ", ".")}@example.com`,
    address: `House ${int(1, 240)}, ${pick(areas)}, Lahore`,
    medicalHistory: pick(["No significant history reported.", "Appendectomy several years ago.", "Seasonal allergies reported by patient.", "Family history of diabetes reported.", ""]),
    allergies: pick(["None reported", "Penicillin", "Dust", "Peanuts", "None reported", "None reported"]),
    conditions: pick(["None recorded", "Asthma", "Hypertension", "Type 2 diabetes", "None recorded", "None recorded"]),
    notes: "", doctorId: db.doctors[i % 8].id,
    source: pick<PatientSource>(["Walk-in", "Walk-in", "Referral", "Phone", "Website", "Instagram", "Other"]),
    registeredOn: addDays(today, -int(5, 320)), status: i % 17 === 16 ? "Inactive" : "Active",
  }));

  /* Appointments: walk each doctor's real schedule so nothing overlaps. */
  const types: AppointmentType[] = ["Consultation", "Consultation", "Follow-up", "Check-up", "Procedure"];
  const reasons = ["Routine check-up", "Follow-up visit", "New concern raised by patient", "Review of previous visit", "Scheduled procedure", "General consultation"];
  const nowMinutes = toMinutes(now);
  for (let offset = -75; offset <= 14; offset++) {
    const date = addDays(today, offset);
    const available = db.doctors.filter((d) => d.schedule[weekday(date)].on && !(d.status === "On leave" && offset >= 0));
    const wanted = offset === 0 ? 12 : offset > 0 ? int(1, 4) : int(2, 5);
    const used = new Set<string>();
    const busyPatients = new Set<string>();
    for (let n = 0, tries = 0; n < wanted && tries < 60 && available.length; tries++) {
      const doctor = pick(available);
      const s = doctor.schedule[weekday(date)];
      const slots: number[] = [];
      for (let m = toMinutes(s.start); m + doctor.slotMinutes <= toMinutes(s.end); m += doctor.slotMinutes) {
        if (m + doctor.slotMinutes <= toMinutes(s.breakStart) || m >= toMinutes(s.breakEnd)) slots.push(m);
      }
      const start = pick(slots);
      const own = db.patients.filter((p) => p.doctorId === doctor.id && p.status === "Active");
      const patient = rand() < 0.85 ? pick(own) : pick(db.patients);
      const overlaps = db.appointments.some((a) => a.date === date && a.doctorId === doctor.id && start < toMinutes(a.time) + a.duration && toMinutes(a.time) < start + doctor.slotMinutes);
      if (!patient || overlaps || used.has(`${doctor.id}-${start}`) || busyPatients.has(patient.id)) continue;
      used.add(`${doctor.id}-${start}`);
      busyPatients.add(patient.id);
      const past = offset < 0 || (offset === 0 && start + doctor.slotMinutes <= nowMinutes);
      const roll = rand();
      const status: AppointmentStatus = past
        ? roll < 0.83 ? "Completed" : roll < 0.92 ? "Cancelled" : "No-show"
        : roll < 0.6 ? "Confirmed" : roll < 0.93 ? "Scheduled" : "Cancelled";
      db.appointments.push({
        id: "", patientId: patient.id, doctorId: doctor.id, date, time: fromMinutes(start), duration: doctor.slotMinutes,
        type: pick(types), reason: pick(reasons), notes: "", fee: doctor.fee, status, leadId: "", createdAt: `${addDays(date, -int(1, 6))}T10:00`,
      });
      n++;
    }
  }
  db.appointments.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  db.appointments.forEach((a) => (a.id = id("APT")));

  /* Leads. Converted ones are linked to real Instagram-sourced patients. */
  db.staff = ([
    ["Nimra Aziz", "Clinic Admin", "Administration", 900], ["Saba Kareem", "Receptionist", "Front Desk", 420],
    ["Hammad Yasin", "Receptionist", "Front Desk", 210], ["Rehan Abbas", "Manager", "Operations", 640],
    ["Dr. Sana Malik", "Doctor", "General Medicine", 760], ["Uzma Parveen", "Finance Staff", "Accounts", 330], ["Talal Ijaz", "Receptionist", "Patient Outreach", 95],
  ] as const).map(([name, role, department, ago], i) => ({
    id: id("ST"), name, role, department, joinDate: addDays(today, -ago), phone: phone(),
    email: i === 4 ? db.doctors[0].email : `${name.toLowerCase().replace(" ", ".")}@noorclinic.example`, status: i === 6 ? "Inactive" : "Active",
  }));
  const handlers = [db.staff[1].id, db.staff[2].id, db.staff[0].id];
  db.settings.integration.assignStaffId = handlers[0];

  const leadRows: [string, string, LeadStatus, number][] = [
    ["Maria Iqbal", "Do you do skin consultations? I saw your post.", "New", 0],
    ["Usman Tariq", "How much is a teeth cleaning?", "New", 0],
    ["Areeba Hassan", "Is there a pediatrician available on Saturday?", "New", 0],
    ["Moiz Rafiq", "Can I book a heart check-up for my father?", "New", 1],
    ["Sara Javed", "I would like a general check-up this week.", "Contacted", 2],
    ["Haris Mehmood", "Do you offer physiotherapy for knee pain?", "Contacted", 3],
    ["Mishal Omer", "What are your timings for the gynecologist?", "Follow-up", 4],
    ["Zeeshan Ali", "Can someone call me about an eye exam?", "Follow-up", 6],
    ["Aiman Sohail", "Is the dermatologist taking new patients?", "Appointment Booked", 5],
    ["Daniyal Khan", "Looking for a dentist near Gulberg.", "Lost", 18],
    ["Huma Qadir", "What is the consultation fee?", "Lost", 24],
    ["Rida Fatima", "Hello, I want to book a visit.", "New", 1],
    ["Ahmed Sultan", "Do you take walk-ins on Sunday?", "Contacted", 7],
    [db.patients[0].name, "I saw your campaign. Can I get an appointment?", "Converted to Patient", 34],
    [db.patients[1].name, "Please share your available slots.", "Converted to Patient", 41],
    [db.patients[2].name, "Do you have evening appointments?", "Converted to Patient", 22],
    [db.patients[3].name, "I want to book a consultation.", "Converted to Patient", 12],
  ];
  db.leads = leadRows.map(([name, inquiry, status, daysAgo], i): Lead => {
    const received = addDays(today, -daysAgo);
    const at = `${received}T${daysAgo === 0 ? "00:0" + (i + 1) : `${String(9 + (i % 9)).padStart(2, "0")}:${String(int(10, 59))}`}`;
    const username = `${name.toLowerCase().replace(" ", ".")}${i % 3 === 0 ? "_" : ""}`;
    const lead: Lead = {
      id: id("LD"), name, username, inquiry, receivedAt: at, source: pick(["Instagram DM", "Instagram DM", "Instagram Comment", "Story Reply", "Campaign"] as const),
      staffId: status === "New" && i % 2 ? "" : handlers[i % 3], status, phone: i % 3 === 2 ? "" : phone(), email: "",
      followUpDate: status === "Follow-up" ? addDays(today, i % 2 ? 0 : 2) : "", notes: [], unread: status === "New", patientId: "",
      messages: [{ id: `${i}-1`, from: "lead", text: inquiry, at }],
    };
    if (status !== "New") {
      lead.messages.push({ id: `${i}-2`, from: "clinic", text: "Thank you for reaching out. Which day suits you best?", at });
      lead.messages.push({ id: `${i}-3`, from: "lead", text: pick(["Thursday would work for me.", "An evening slot if possible.", "Let me check and get back to you."]), at });
      lead.notes.push({ id: `${i}-n`, text: status === "Lost" ? "Patient chose not to proceed." : "Replied with clinic timings.", createdAt: at });
    }
    if (status === "Converted to Patient") {
      const patient = db.patients[i - 13];
      patient.source = "Instagram";
      patient.registeredOn = addDays(received, 1);
      lead.patientId = patient.id;
      lead.phone = patient.phone;
      lead.email = patient.email;
    }
    return lead;
  });
  db.leads.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));

  /* A patient can't have visited before registering. */
  for (const patient of db.patients) {
    const first = db.appointments.find((a) => a.patientId === patient.id);
    const lead = db.leads.find((l) => l.patientId === patient.id);
    if (lead) {
      // Visits before the inquiry belong to a different fictional history, so drop them.
      db.appointments = db.appointments.filter((a) => a.patientId !== patient.id || a.date >= patient.registeredOn);
      db.appointments.filter((a) => a.patientId === patient.id).forEach((a) => (a.leadId = lead.id));
    } else if (first && first.date < patient.registeredOn) patient.registeredOn = addDays(first.date, -int(0, 20));
  }

  /* Payments: only against completed visits, never above the fee. */
  for (const a of db.appointments.filter((x: Appointment) => x.status === "Completed")) {
    const roll = rand();
    if (roll < 0.1) continue;
    db.payments.push({
      id: id("TXN"), patientId: a.patientId, appointmentId: a.id, amount: roll < 0.2 ? Math.round(a.fee / 200) * 100 : a.fee,
      method: pick(["Cash", "Cash", "Card", "Bank Transfer", "Other"] as const), date: a.date, notes: "",
    });
  }

  /* Visit records, typed by staff in this fiction. */
  for (const a of db.appointments.filter((x) => x.status === "Completed").filter((_, i) => i % 4 === 0)) {
    db.records.push({
      id: id("REC"), patientId: a.patientId, date: a.date, doctorId: a.doctorId, complaint: a.reason,
      assessment: "Sample entry: findings recorded by the attending clinician.", treatment: "Sample entry: care discussed with the patient.",
      prescription: "", followUp: "Return if the concern continues.",
    });
  }
  db.notes.push({ id: id("NOTE"), patientId: db.patients[0].id, text: "Prefers evening appointments.", author: "Saba Kareem", createdAt: `${addDays(today, -3)}T15:20` });

  /* Expenses over the last three months. */
  const add = (name: string, category: Database["expenses"][number]["category"], amount: number, date: string, method: Database["expenses"][number]["method"] = "Bank Transfer") => {
    if (date <= today) db.expenses.push({ id: id("EXP"), name, category, amount, date, method, description: "Sample expense for the demo." });
  };
  for (const back of [-2, -1, 0]) {
    const month = addMonths(today, back);
    add("Clinic rent", "Rent", 85000, month);
    add("Support staff salaries", "Salaries", 115000, addDays(month, 27));
    add("Electricity and internet", "Utilities", int(22, 34) * 1000, addDays(month, 9));
    add("Medical supplies restock", "Supplies", int(14, 26) * 1000, addDays(month, 14), "Card");
  }
  add("Instagram campaign", "Marketing", 18000, addDays(today, -19), "Card");
  add("Sterilizer service", "Maintenance", 9500, addDays(today, -11), "Cash");
  add("Examination lamp", "Equipment", 27000, addDays(today, -33), "Card");
  add("Printed patient forms", "Other", 4200, addDays(today, -6), "Cash");
  add("Waiting room water supply", "Utilities", 2600, today, "Cash");
  add("Disposable gloves", "Supplies", 6800, addDays(today, -2), "Cash");

  db.activity = [
    ["Lead converted.", 12], ["Follow-up scheduled.", 6], ["Lead assigned.", 2], ["Lead created.", 1], ["New lead received.", 1],
  ].map(([text, ago]) => ({ id: id("ACT"), text: `${text} (seeded demo activity)`, at: `${addDays(today, -Number(ago))}T11:00` })).reverse();

  db.notifications = [
    { id: id("NTF"), kind: "newLead", text: "New demo inquiry from Maria Iqbal", href: "/app/inbox", at: `${today}T00:01`, read: false },
  ];
  return db;
}
