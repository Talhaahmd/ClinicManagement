import { useState, type FormEvent, type ReactNode } from "react";
import { saveExpense } from "../../services/mockBackend/expenseService";
import { createLead } from "../../services/mockBackend/leadService";
import { saveRecord } from "../../services/mockBackend/patientService";
import { remainingOn, savePayment } from "../../services/mockBackend/paymentService";
import { PERMISSIONS, saveStaff } from "../../services/mockBackend/staffService";
import { EXPENSE_CATEGORIES, LEAD_SOURCES, PAYMENT_METHODS, STAFF_ROLES, type ExpenseCategory, type LeadSource, type PaymentMethod, type StaffRole } from "../../services/mockBackend/types";
import { formatTime } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { Modal, useAction } from "../ui/overlays";
import { Btn, DatePicker, FormField, FormGrid, Input, Notice, Select, Textarea } from "../ui/ui";
import { useData } from "../useData";

function FormModal({ title, submitLabel = "Save", busy, disabled, onSubmit, children }: { title: string; submitLabel?: string; busy: boolean; disabled?: boolean; onSubmit: () => void; children: ReactNode }) {
  const { close } = useDialogs();
  return (
    <Modal title={title} onClose={close} footer={<><Btn onClick={close}>Cancel</Btn><Btn variant="primary" type="submit" form="simple-form" loading={busy} disabled={disabled}>{submitLabel}</Btn></>}>
      <form id="simple-form" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(); }}>{children}</form>
    </Modal>
  );
}

/** Submits through a service; its validation message is shown inline. */
function useSubmit() {
  const { close } = useDialogs();
  const { busy, run } = useAction();
  const [error, setError] = useState("");
  const submit = async (task: () => Promise<unknown>, success: string) => {
    setError("");
    const result = await run(() => task().catch((e: Error) => { setError(e.message); throw e; }), success);
    if (result) close();
  };
  return { busy, error, submit };
}

const useFields = <T extends Record<string, string>>(initial: () => T) => {
  const [v, setV] = useState(initial);
  const field = (key: keyof T) => ({ value: v[key], onChange: (e: { target: { value: string } }) => setV((s) => ({ ...s, [key]: e.target.value })) });
  return { v, setV, field };
};

const ErrorLine = ({ error }: { error: string }) => (error ? <div className="mb-3"><Notice tone="error">{error}</Notice></div> : null);

export function PaymentForm({ id, patientId, appointmentId }: { id?: string; patientId?: string; appointmentId?: string }) {
  const data = useData();
  const { db, today } = data;
  const { busy, error, submit } = useSubmit();
  const { v, setV, field } = useFields(() => {
    const p = db.payments.find((x) => x.id === id);
    const appt = db.appointments.find((a) => a.id === (p?.appointmentId ?? appointmentId));
    return {
      patientId: p?.patientId ?? appt?.patientId ?? patientId ?? "",
      appointmentId: appt?.id ?? "",
      amount: p ? String(p.amount) : appt ? String(remainingOn(db, appt.id) || "") : "",
      method: p?.method ?? "Cash", date: p?.date ?? today, notes: p?.notes ?? "",
    };
  });
  // Only appointments that can still take money (plus the one being edited).
  const payable = (pid: string) => db.appointments
    .filter((a) => a.patientId === pid && ((a.status !== "Cancelled" && a.status !== "No-show" && remainingOn(db, a.id, id) > 0) || a.id === v.appointmentId))
    .sort((a, b) => b.date.localeCompare(a.date));
  const patients = db.patients.filter((p) => p.id === v.patientId || payable(p.id).length).sort((a, b) => a.name.localeCompare(b.name));
  const remaining = v.appointmentId ? remainingOn(db, v.appointmentId, id) : 0;

  return (
    <FormModal title={id ? `Edit payment ${id}` : "Record payment"} submitLabel={id ? "Save changes" : "Record payment"} busy={busy} disabled={!id && !!v.appointmentId && remaining === 0}
      onSubmit={() => v.appointmentId ? submit(() => savePayment({ ...v, method: v.method as PaymentMethod, amount: Number(v.amount) }, id), id ? "Payment updated." : "Payment recorded.") : submit(async () => { throw new Error("Choose a patient and appointment."); }, "")}>
      <ErrorLine error={error} />
      <FormGrid>
        <FormField label="Patient" required wide>
          <Select value={v.patientId} disabled={!!id} placeholder="Select patient" options={patients.map((p) => ({ value: p.id, label: `${p.name} · ${p.id}` }))} onChange={(e) => setV((s) => ({ ...s, patientId: e.target.value, appointmentId: "", amount: "" }))} />
        </FormField>
        <FormField label="Appointment" required wide hint={v.patientId && !payable(v.patientId).length ? "No appointment with a balance. Book one first." : v.appointmentId ? `Remaining: ${data.money(remaining)}` : undefined}>
          <Select value={v.appointmentId} disabled={!v.patientId} placeholder="Select appointment" options={payable(v.patientId).map((a) => ({ value: a.id, label: `${a.id} · ${data.date(a.date)} ${formatTime(a.time)} · ${a.status}` }))}
            onChange={(e) => setV((s) => ({ ...s, appointmentId: e.target.value, amount: String(remainingOn(db, e.target.value, id) || "") }))} />
        </FormField>
        <FormField label={`Amount (${db.settings.clinic.currency})`} required><Input type="number" min={1} inputMode="numeric" {...field("amount")} /></FormField>
        <FormField label="Payment method"><Select options={PAYMENT_METHODS} {...field("method")} /></FormField>
        <FormField label="Payment date" required><DatePicker max={today} {...field("date")} /></FormField>
        <FormField label="Notes" wide><Textarea {...field("notes")} /></FormField>
      </FormGrid>
      <p className="mt-3 text-[11px] text-ink/50">Demo record only. No money is collected or moved.</p>
    </FormModal>
  );
}

export function ExpenseForm({ id }: { id?: string }) {
  const { db, today } = useData();
  const { busy, error, submit } = useSubmit();
  const { v, field } = useFields(() => {
    const x = db.expenses.find((e) => e.id === id);
    return { name: x?.name ?? "", category: x?.category ?? "Supplies", amount: x ? String(x.amount) : "", date: x?.date ?? today, method: x?.method ?? "Cash", description: x?.description ?? "" };
  });
  return (
    <FormModal title={id ? "Edit expense" : "Add expense"} busy={busy} onSubmit={() => submit(() => saveExpense({ ...v, category: v.category as ExpenseCategory, method: v.method as PaymentMethod, amount: Number(v.amount) }, id), id ? "Expense updated." : "Expense added.")}>
      <ErrorLine error={error} />
      <FormGrid>
        <FormField label="Expense name" required wide><Input {...field("name")} /></FormField>
        <FormField label="Category"><Select options={EXPENSE_CATEGORIES} {...field("category")} /></FormField>
        <FormField label={`Amount (${db.settings.clinic.currency})`} required><Input type="number" min={1} {...field("amount")} /></FormField>
        <FormField label="Date" required><DatePicker max={today} {...field("date")} /></FormField>
        <FormField label="Payment method"><Select options={PAYMENT_METHODS} {...field("method")} /></FormField>
        <FormField label="Description" wide><Textarea {...field("description")} /></FormField>
      </FormGrid>
    </FormModal>
  );
}

export function StaffForm({ id }: { id?: string }) {
  const { db, today } = useData();
  const { busy, error, submit } = useSubmit();
  const { v, field } = useFields(() => {
    const s = db.staff.find((x) => x.id === id);
    return { name: s?.name ?? "", email: s?.email ?? "", phone: s?.phone ?? "", role: s?.role ?? "Receptionist", department: s?.department ?? "", status: s?.status ?? "Active", joinDate: s?.joinDate ?? today };
  });
  return (
    <FormModal title={id ? "Edit staff member" : "Add staff member"} busy={busy} onSubmit={() => submit(() => saveStaff({ ...v, role: v.role as StaffRole, status: v.status as "Active" | "Inactive" }, id), id ? "Staff member updated." : "Staff member added.")}>
      <ErrorLine error={error} />
      <FormGrid>
        <FormField label="Full name" required><Input {...field("name")} /></FormField>
        <FormField label="Email" required><Input type="email" {...field("email")} /></FormField>
        <FormField label="Phone" required><Input type="tel" {...field("phone")} /></FormField>
        <FormField label="Role" hint={`Planned access: ${PERMISSIONS[v.role as StaffRole].join(", ")}`}><Select options={STAFF_ROLES} {...field("role")} /></FormField>
        <FormField label="Department"><Input {...field("department")} /></FormField>
        <FormField label="Status"><Select options={["Active", "Inactive"]} {...field("status")} /></FormField>
        <FormField label="Join date" required><DatePicker max={today} {...field("joinDate")} /></FormField>
      </FormGrid>
      <p className="mt-3 text-[11px] text-ink/50">Demo mode: no invitation email is sent and roles don’t restrict access yet.</p>
    </FormModal>
  );
}

export function RecordForm({ patientId, id }: { patientId: string; id?: string }) {
  const { db, today, doctorOptions } = useData();
  const { busy, error, submit } = useSubmit();
  const { v, field } = useFields(() => {
    const r = db.records.find((x) => x.id === id);
    return { date: r?.date ?? today, doctorId: r?.doctorId ?? db.patients.find((p) => p.id === patientId)?.doctorId ?? "", complaint: r?.complaint ?? "", assessment: r?.assessment ?? "", treatment: r?.treatment ?? "", prescription: r?.prescription ?? "", followUp: r?.followUp ?? "" };
  });
  return (
    <FormModal title={id ? "Edit visit record" : "Add visit record"} submitLabel="Save record" busy={busy} onSubmit={() => submit(() => saveRecord({ ...v, patientId }, id), id ? "Record updated." : "Visit record added.")}>
      <ErrorLine error={error} />
      <FormGrid>
        <FormField label="Visit date" required><DatePicker max={today} {...field("date")} /></FormField>
        <FormField label="Doctor" required><Select options={doctorOptions} placeholder="Select doctor" {...field("doctorId")} /></FormField>
        <FormField label="Symptoms / complaint" required wide><Textarea {...field("complaint")} /></FormField>
        <FormField label="Assessment" wide><Textarea {...field("assessment")} /></FormField>
        <FormField label="Treatment notes" wide><Textarea {...field("treatment")} /></FormField>
        <FormField label="Prescription / medication notes" wide><Textarea {...field("prescription")} /></FormField>
        <FormField label="Follow-up recommendation" wide><Textarea {...field("followUp")} /></FormField>
      </FormGrid>
      <p className="mt-3 text-[11px] text-ink/50">Written by authorised clinic staff. ClinicFlow does not generate diagnoses or treatment advice. Demo data only: don’t enter real patient information.</p>
    </FormModal>
  );
}

export function NewLeadForm() {
  const { busy, error, submit } = useSubmit();
  const { v, field } = useFields(() => ({ name: "", username: "", inquiry: "", phone: "", source: "Instagram DM" }));
  return (
    <FormModal title="Add lead manually" submitLabel="Add lead" busy={busy} onSubmit={() => submit(() => createLead({ ...v, username: v.username.replace(/^@/, ""), source: v.source as LeadSource }), "Lead added.")}>
      <ErrorLine error={error} />
      <FormGrid>
        <FormField label="Name" required><Input {...field("name")} /></FormField>
        <FormField label="Instagram username" required><Input {...field("username")} placeholder="@username" /></FormField>
        <FormField label="Phone"><Input type="tel" {...field("phone")} /></FormField>
        <FormField label="Source"><Select options={LEAD_SOURCES} {...field("source")} /></FormField>
        <FormField label="Inquiry" required wide><Textarea {...field("inquiry")} /></FormField>
      </FormGrid>
    </FormModal>
  );
}
