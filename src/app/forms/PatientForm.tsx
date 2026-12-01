import { useState, type FormEvent } from "react";
import { convertLead, linkLead, matchingPatient } from "../../services/mockBackend/leadService";
import { createPatient, updatePatient, validatePatient, type PatientInput } from "../../services/mockBackend/patientService";
import { GENDERS, PATIENT_SOURCES, PATIENT_STATUSES, type Gender, type PatientSource, type PatientStatus } from "../../services/mockBackend/types";
import { useDialogs } from "../actions";
import { Modal, useAction } from "../ui/overlays";
import { Btn, DatePicker, FormField, FormGrid, Input, Notice, Select, Textarea } from "../ui/ui";
import { useData } from "../useData";

const Section = ({ title }: { title: string }) => <h3 className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wider text-ink/45 first:mt-0">{title}</h3>;

export function PatientForm({ id, leadId, thenBook, onSaved }: { id?: string; leadId?: string; thenBook?: boolean; onSaved?: (id: string) => void }) {
  const { db, today, doctorOptions } = useData();
  const { close, replace } = useDialogs();
  const { busy, run } = useAction();
  const lead = leadId ? db.leads.find((l) => l.id === leadId) : undefined;
  const [values, setValues] = useState<PatientInput>(() => {
    const existing = db.patients.find((p) => p.id === id);
    if (existing) {
      const { id: _id, ...rest } = existing;
      return rest;
    }
    return {
      name: lead?.name ?? "", dob: "", gender: "Female", phone: lead?.phone ?? "", email: lead?.email ?? "", address: "",
      medicalHistory: "", allergies: "", conditions: "",
      notes: lead ? `Instagram @${lead.username} inquiry: “${lead.inquiry}”` : "",
      doctorId: "", source: lead ? "Instagram" : "Walk-in", registeredOn: today, status: "Active",
    };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof PatientInput>(key: K, value: PatientInput[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors(({ [key]: _gone, ...rest }) => rest);
  };
  const match = lead && !lead.patientId ? matchingPatient(db, lead, values.phone, values.email) : undefined;

  const finish = (patientId: string) => {
    onSaved?.(patientId);
    if (thenBook) replace({ kind: "booking", patientId });
    else close();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validatePatient(db, values);
    setErrors(found);
    if (Object.keys(found).length) return;
    const result = await run(
      () => (id ? updatePatient(id, values) : leadId ? convertLead(leadId, values) : createPatient(values)),
      id ? "Patient updated." : leadId ? "Lead converted to a patient." : "Patient registered.",
    );
    if (result) finish(result.value.id);
  };

  const linkExisting = async () => {
    const result = await run(() => linkLead(leadId!, match!.id), `Lead linked to ${match!.name}. No duplicate was created.`);
    if (result) finish(result.value.id);
  };

  const field = (key: keyof PatientInput) => ({
    value: values[key],
    "aria-invalid": !!errors[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });

  return (
    <Modal
      wide
      title={id ? "Edit patient" : lead ? "Convert lead to patient" : "Add patient"}
      subtitle={lead ? `Prefilled from @${lead.username}. Check the details with the patient.` : undefined}
      onClose={close}
      footer={
        <>
          <Btn onClick={close}>Cancel</Btn>
          <Btn variant="primary" type="submit" form="patient-form" loading={busy} disabled={!!match}>Save patient</Btn>
        </>
      }
    >
      <form id="patient-form" onSubmit={submit} noValidate>
        {match && (
          <div className="mb-3">
            <Notice tone="demo">
              <b>{match.name}</b> ({match.id}) already matches this lead. Link them to avoid a duplicate record.
              <div className="mt-2"><Btn small variant="primary" loading={busy} onClick={linkExisting}>Link to existing patient</Btn></div>
            </Notice>
          </div>
        )}
        {Object.keys(errors).length > 0 && <div className="mb-3"><Notice tone="error">Please fix the highlighted fields.</Notice></div>}
        <Section title="Personal information" />
        <FormGrid>
          <FormField label="Full name" required error={errors.name}><Input {...field("name")} autoComplete="off" /></FormField>
          <FormField label="Date of birth" required error={errors.dob}><DatePicker {...field("dob")} max={today} /></FormField>
          <FormField label="Gender"><Select options={GENDERS} value={values.gender} onChange={(e) => set("gender", e.target.value as Gender)} /></FormField>
          <FormField label="Phone number" required error={errors.phone}><Input type="tel" {...field("phone")} placeholder="+92 300 1234567" /></FormField>
          <FormField label="Email" error={errors.email}><Input type="email" {...field("email")} /></FormField>
          <FormField label="Address"><Input {...field("address")} /></FormField>
        </FormGrid>
        <Section title="Medical information (entered by clinic staff)" />
        <FormGrid>
          <FormField label="Medical history" wide><Textarea {...field("medicalHistory")} /></FormField>
          <FormField label="Allergies"><Textarea {...field("allergies")} /></FormField>
          <FormField label="Existing conditions"><Textarea {...field("conditions")} /></FormField>
          <FormField label="Notes" wide><Textarea {...field("notes")} /></FormField>
        </FormGrid>
        <Section title="Clinic information" />
        <FormGrid>
          <FormField label="Assigned doctor"><Select options={doctorOptions} placeholder="Unassigned" value={values.doctorId} onChange={(e) => set("doctorId", e.target.value)} /></FormField>
          <FormField label="Patient source" hint={lead ? "Kept as Instagram for converted leads." : undefined}>
            <Select options={PATIENT_SOURCES} value={values.source} disabled={!!lead} onChange={(e) => set("source", e.target.value as PatientSource)} />
          </FormField>
          <FormField label="Registration date" required error={errors.registeredOn}><DatePicker {...field("registeredOn")} max={today} /></FormField>
          <FormField label="Status"><Select options={PATIENT_STATUSES} value={values.status} onChange={(e) => set("status", e.target.value as PatientStatus)} /></FormField>
        </FormGrid>
      </form>
    </Modal>
  );
}
