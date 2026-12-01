import { useState, type FormEvent } from "react";
import { saveDoctor, validateDoctor, type DoctorInput } from "../../services/mockBackend/doctorService";
import { defaultSchedule } from "../../services/mockBackend/seed";
import { DOCTOR_STATUSES, GENDERS, type DoctorStatus, type Gender } from "../../services/mockBackend/types";
import { useDialogs } from "../actions";
import { resizeImage } from "../files";
import { Modal, useAction, useToast } from "../ui/overlays";
import { Btn, FormField, FormGrid, Input, Notice, PatientAvatar, Select, Textarea } from "../ui/ui";
import { useData } from "../useData";
import { ScheduleEditor } from "./ScheduleEditor";

export function DoctorForm({ id }: { id?: string }) {
  const { db } = useData();
  const { close } = useDialogs();
  const { busy, run } = useAction();
  const toast = useToast();
  const [v, setV] = useState(() => {
    const d = db.doctors.find((x) => x.id === id);
    return {
      name: d?.name ?? "", photo: d?.photo ?? "", phone: d?.phone ?? "", email: d?.email ?? "", gender: (d?.gender ?? "Female") as Gender,
      specialty: d?.specialty ?? "", qualification: d?.qualification ?? "", experience: String(d?.experience ?? 0),
      fee: String(d?.fee ?? db.settings.appointments.defaultFee), bio: d?.bio ?? "", status: (d?.status ?? "Active") as DoctorStatus,
      slotMinutes: String(d?.slotMinutes ?? db.settings.appointments.defaultDuration), schedule: d?.schedule ?? defaultSchedule(),
    };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof v, value: string) => setV((s) => ({ ...s, [key]: value }));
  const field = (key: Exclude<keyof typeof v, "schedule">) => ({ value: v[key], "aria-invalid": !!errors[key], onChange: (e: { target: { value: string } }) => set(key, e.target.value) });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input: DoctorInput = { ...v, name: v.name.trim(), experience: Number(v.experience), fee: v.fee === "" ? NaN : Number(v.fee), slotMinutes: Number(v.slotMinutes) };
    const found = validateDoctor(input);
    setErrors(found);
    if (Object.keys(found).length) return;
    if (await run(() => saveDoctor(input, id), id ? "Doctor updated." : "Doctor added.")) close();
  };

  return (
    <Modal wide title={id ? "Edit doctor" : "Add doctor"} onClose={close} footer={<><Btn onClick={close}>Cancel</Btn><Btn variant="primary" type="submit" form="doctor-form" loading={busy}>Save doctor</Btn></>}>
      <form id="doctor-form" onSubmit={submit} noValidate className="space-y-5">
        {Object.keys(errors).length > 0 && <Notice tone="error">{errors.schedule ?? "Please fix the highlighted fields."}</Notice>}
        <FormGrid>
          <FormField label="Full name" required error={errors.name}><Input {...field("name")} placeholder="Dr. Full Name" /></FormField>
          <FormField label="Phone" required error={errors.phone}><Input type="tel" {...field("phone")} /></FormField>
          <FormField label="Email" required error={errors.email}><Input type="email" {...field("email")} /></FormField>
          <FormField label="Gender"><Select options={GENDERS} {...field("gender")} /></FormField>
          <FormField label="Profile photo URL" error={errors.photo}>
            <Input value={v.photo.startsWith("data:") ? "" : v.photo} placeholder={v.photo.startsWith("data:") ? "Uploaded image" : "https://…"} onChange={(e) => set("photo", e.target.value)} />
          </FormField>
          <div className="flex items-end gap-3">
            <PatientAvatar name={v.name || "Doctor"} photo={v.photo} size="h-11 w-11 text-sm" />
            <label className="min-w-0 text-xs font-medium">
              Or upload
              <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-xs" onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) try { set("photo", await resizeImage(file)); } catch (err) { toast((err as Error).message, true); }
              }} />
            </label>
            {v.photo && <Btn small onClick={() => set("photo", "")}>Remove</Btn>}
          </div>
          <FormField label="Specialty" required error={errors.specialty}><Input {...field("specialty")} /></FormField>
          <FormField label="Qualification"><Input {...field("qualification")} /></FormField>
          <FormField label="Years of experience" error={errors.experience}><Input type="number" min={0} {...field("experience")} /></FormField>
          <FormField label={`Consultation fee (${db.settings.clinic.currency})`} required error={errors.fee}><Input type="number" min={0} {...field("fee")} /></FormField>
          <FormField label="Appointment duration (minutes)" error={errors.slotMinutes}><Input type="number" min={5} max={240} step={5} {...field("slotMinutes")} /></FormField>
          <FormField label="Status"><Select options={DOCTOR_STATUSES} {...field("status")} /></FormField>
          <FormField label="Short bio" wide><Textarea {...field("bio")} /></FormField>
        </FormGrid>
        <div>
          <h3 className="mb-1 text-sm font-semibold">Weekly schedule</h3>
          <p className="mb-2 text-xs text-ink/50">Each day can have different hours. Clear both break times for no break.</p>
          <ScheduleEditor value={v.schedule} onChange={(schedule) => setV((s) => ({ ...s, schedule }))} />
          {id && <p className="mt-2 text-xs text-ink/50">Existing appointments are not moved when hours change.</p>}
        </div>
      </form>
    </Modal>
  );
}
