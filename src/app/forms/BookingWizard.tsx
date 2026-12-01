import { useState } from "react";
import { availableSlots, createAppointment, slotProblem, updateAppointment } from "../../services/mockBackend/appointmentService";
import { workingDaysLabel, workingHoursLabel } from "../../services/mockBackend/doctorService";
import { APPOINTMENT_TYPES, type AppointmentType } from "../../services/mockBackend/types";
import { addDays, formatTime } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { Modal, useAction } from "../ui/overlays";
import { Btn, DatePicker, EmptyState, Facts, FormField, FormGrid, Input, Notice, Person, SearchBar, Select, Textarea } from "../ui/ui";
import { useData } from "../useData";

const STEPS = ["Patient", "Doctor", "Date", "Time", "Details", "Confirm"];

export function BookingWizard({ patientId, doctorId, date, time, editId }: { patientId?: string; doctorId?: string; date?: string; time?: string; editId?: string }) {
  const data = useData();
  const { db, today } = data;
  const { open, close, replace } = useDialogs();
  const { busy, run } = useAction();
  const editing = db.appointments.find((a) => a.id === editId);
  const initialDoctor = editing?.doctorId ?? doctorId ?? "";
  const [v, setV] = useState({
    patientId: editing?.patientId ?? patientId ?? "",
    doctorId: initialDoctor,
    date: editing?.date ?? date ?? "",
    time: editing?.time ?? time ?? "",
    type: (editing?.type ?? "Consultation") as AppointmentType,
    reason: editing?.reason ?? "",
    notes: editing?.notes ?? "",
    duration: String(editing?.duration ?? db.doctors.find((d) => d.id === initialDoctor)?.slotMinutes ?? db.settings.appointments.defaultDuration),
    fee: String(editing?.fee ?? db.doctors.find((d) => d.id === initialDoctor)?.fee ?? db.settings.appointments.defaultFee),
  });
  const [step, setStep] = useState(editing ? 4 : patientId ? 1 : 0);
  const [query, setQuery] = useState("");
  const doctor = data.doctor(v.doctorId);
  const duration = Number(v.duration);

  // An unchanged slot on an existing appointment doesn't need to be re-validated.
  const unchanged = !!editing && editing.doctorId === v.doctorId && editing.date === v.date && editing.time === v.time && editing.duration === duration;
  const slotRequest = { doctorId: v.doctorId, date: v.date, duration, patientId: v.patientId, ignoreId: editId };
  const slots = v.date && doctor ? availableSlots(db, slotRequest) : [];
  if (unchanged && !slots.includes(v.time)) slots.unshift(v.time);
  const timeProblem = v.time && !unchanged ? slotProblem(db, { ...slotRequest, time: v.time }) : "";

  const blocked = [
    !v.patientId && "Select a patient.",
    !doctor ? "Select a doctor." : doctor.status !== "Active" && !unchanged && `${doctor.name} is ${doctor.status.toLowerCase()}.`,
    !v.date ? "Choose a date." : v.date < today && !unchanged && "Choose today or a future date.",
    !v.time ? "Choose a time slot." : timeProblem,
    !v.reason.trim() ? "Enter the reason for the visit." : !(duration >= 5 && duration <= 240) ? "Duration must be 5–240 minutes." : (v.fee === "" || !(Number(v.fee) >= 0)) && "Enter a valid fee.",
    "",
  ][step] || "";

  const selectDoctor = (id: string) => {
    const d = data.doctor(id)!;
    setV((s) => ({ ...s, doctorId: id, duration: String(d.slotMinutes), fee: String(d.fee), time: s.doctorId === id ? s.time : date && s.date === date ? (time ?? "") : "" }));
  };

  const confirm = async () => {
    const input = { patientId: v.patientId, doctorId: v.doctorId, date: v.date, time: v.time, duration, type: v.type, reason: v.reason.trim(), notes: v.notes.trim(), fee: Number(v.fee), status: editing?.status ?? ("Scheduled" as const), leadId: editing?.leadId ?? "" };
    const result = await run(() => (editId ? updateAppointment(editId, input) : createAppointment(input)), editId ? "Appointment updated." : "Appointment booked.");
    if (!result) return;
    if (editId) close();
    else replace({ kind: "appointment", id: result.value.id });
  };

  const matches = db.patients.filter((p) => `${p.name} ${p.phone} ${p.id}`.toLowerCase().includes(query.toLowerCase()));
  // Don't make people click through steps that are already filled in.
  const next = () => setStep((s) => s + 1);

  return (
    <Modal
      wide
      title={editId ? `Edit appointment ${editId}` : "Book appointment"}
      subtitle={`Step ${step + 1} of 6 · ${STEPS[step]}`}
      onClose={close}
      footer={
        <>
          <Btn onClick={close} className="mr-auto">Cancel</Btn>
          {step > (editing ? 1 : 0) && <Btn onClick={() => setStep(step - 1)}>Back</Btn>}
          {step < 5 ? (
            <Btn variant="primary" disabled={!!blocked} onClick={next}>Continue</Btn>
          ) : (
            <Btn variant="primary" loading={busy} onClick={confirm}>{editId ? "Save changes" : "Confirm appointment"}</Btn>
          )}
        </>
      }
    >
      <ol className="mb-4 grid grid-cols-6 gap-1" aria-label="Booking progress">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className={`border-t-[3px] pt-1.5 text-center text-[10px] sm:text-[11px] ${i <= step ? "border-ink font-semibold" : "border-ink/12 text-ink/40"}`}>{s}</li>
        ))}
      </ol>
      {(date || time) && step < 3 && <div className="mb-3"><Notice>Requested slot: {data.date(date ?? "")} {time && `at ${formatTime(time)}`}</Notice></div>}

      {step === 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <SearchBar value={query} onChange={setQuery} placeholder="Search patients by name, phone or ID" />
            <Btn icon="plus" onClick={() => open({ kind: "patient", onSaved: (id) => { setV((s) => ({ ...s, patientId: id })); setQuery(""); setStep(1); } })}>New patient</Btn>
          </div>
          {v.patientId && <Notice tone="demo">Selected: <b>{data.patientName(v.patientId)}</b> ({v.patientId})</Notice>}
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {matches.slice(0, 25).map((p) => (
              <li key={p.id}>
                <button type="button" aria-pressed={v.patientId === p.id} onClick={() => setV((s) => ({ ...s, patientId: p.id }))} className={`flex w-full rounded-2xl border p-2.5 ${v.patientId === p.id ? "border-ink bg-paper" : "border-ink/10 hover:border-ink/35"}`}>
                  <Person name={p.name} sub={`${p.id} · ${p.phone}`} />
                </button>
              </li>
            ))}
          </ul>
          {!matches.length && <EmptyState title="No patients found" text="Use New patient to register them without leaving this booking." />}
          {matches.length > 25 && <p className="text-xs text-ink/50">Showing 25 of {matches.length}. Search to narrow down.</p>}
        </div>
      )}

      {step === 1 && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {db.doctors.filter((d) => d.status !== "Inactive").map((d) => (
            <li key={d.id}>
              <button type="button" disabled={d.status !== "Active"} aria-pressed={v.doctorId === d.id} onClick={() => selectDoctor(d.id)} className={`h-full w-full rounded-2xl border p-3 text-left disabled:cursor-not-allowed disabled:opacity-50 ${v.doctorId === d.id ? "border-ink bg-paper" : "border-ink/10 hover:border-ink/35"}`}>
                <Person name={d.name} sub={d.specialty} photo={d.photo} />
                <p className="mt-2 text-xs font-semibold">{data.money(d.fee)} · {d.slotMinutes} min</p>
                <p className="mt-0.5 text-[11px] text-ink/55">{d.status === "Active" ? `${workingDaysLabel(d)} · ${workingHoursLabel(d)}` : d.status}</p>
              </button>
            </li>
          ))}
          {!db.doctors.length && <li className="sm:col-span-2"><EmptyState title="No doctors yet" action={<Btn onClick={() => open({ kind: "doctor" })}>Add doctor</Btn>} /></li>}
        </ul>
      )}

      {step === 2 && doctor && (
        <div className="space-y-3">
          <FormField label="Appointment date" required>
            <DatePicker value={v.date} min={today} max={addDays(today, db.settings.appointments.bookingWindowDays)} onChange={(e) => setV((s) => ({ ...s, date: e.target.value, time: e.target.value === date ? (time ?? "") : "" }))} />
          </FormField>
          <p className="text-xs text-ink/55">Days with open slots for {doctor.name}:</p>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 21 }, (_, i) => addDays(today, i)).filter((d) => availableSlots(db, { ...slotRequest, date: d }).length).slice(0, 10).map((d) => (
              <Btn key={d} small variant={v.date === d ? "primary" : "secondary"} onClick={() => setV((s) => ({ ...s, date: d, time: d === date ? (time ?? "") : "" }))}>{data.date(d, { weekday: "short", day: "numeric", month: "short" })}</Btn>
            ))}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <p className="text-sm">{doctor?.name} · {data.date(v.date, { weekday: "long", day: "numeric", month: "long" })} · {duration} min</p>
          {timeProblem && <Notice tone="error">{formatTime(v.time)} isn’t available: {timeProblem}</Notice>}
          {slots.length ? (
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {slots.map((slot) => <Btn key={slot} variant={v.time === slot ? "primary" : "secondary"} aria-pressed={v.time === slot} onClick={() => setV((s) => ({ ...s, time: slot }))}>{formatTime(slot)}</Btn>)}
            </div>
          ) : (
            <EmptyState title="No open slots" text="The doctor is off, fully booked, or the day has passed. Go back and choose another date." />
          )}
          <p className="text-xs text-ink/50">Slots respect working hours, breaks, existing bookings{db.settings.appointments.buffer ? ` and a ${db.settings.appointments.buffer}-minute buffer` : ""}.</p>
        </div>
      )}

      {step === 4 && (
        <FormGrid>
          <FormField label="Appointment type"><Select options={APPOINTMENT_TYPES} value={v.type} onChange={(e) => setV((s) => ({ ...s, type: e.target.value as AppointmentType }))} /></FormField>
          <FormField label="Reason for visit" required><Input value={v.reason} onChange={(e) => setV((s) => ({ ...s, reason: e.target.value }))} /></FormField>
          <FormField label="Duration (minutes)"><Input type="number" min={5} max={240} step={5} value={v.duration} onChange={(e) => setV((s) => ({ ...s, duration: e.target.value }))} /></FormField>
          <FormField label={`Consultation fee (${db.settings.clinic.currency})`}><Input type="number" min={0} value={v.fee} onChange={(e) => setV((s) => ({ ...s, fee: e.target.value }))} /></FormField>
          <FormField label="Notes" wide><Textarea value={v.notes} onChange={(e) => setV((s) => ({ ...s, notes: e.target.value }))} /></FormField>
          {editing && <div className="sm:col-span-2"><Btn onClick={() => setStep(1)}>Change doctor, date or time</Btn></div>}
        </FormGrid>
      )}

      {step === 5 && (
        <>
          {timeProblem && <div className="mb-3"><Notice tone="error">{timeProblem} Go back to choose another slot.</Notice></div>}
          <Facts items={[["Patient", data.patientName(v.patientId)], ["Doctor", `${doctor?.name} · ${doctor?.specialty}`], ["Date", data.date(v.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })], ["Time", `${formatTime(v.time)} · ${duration} min`], ["Type", v.type], ["Reason", v.reason], ["Fee", data.money(Number(v.fee))]]} />
        </>
      )}
      {blocked && step > 0 && step !== 3 && <p className="mt-3 text-xs text-ink/55" role="status">{blocked}</p>}
    </Modal>
  );
}
