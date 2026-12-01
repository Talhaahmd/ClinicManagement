import { useState } from "react";
import { navigate } from "../../router";
import { assignPatient, availability, deleteDoctor, doctorSummary, workingDaysLabel, workingHoursLabel } from "../../services/mockBackend/doctorService";
import { WEEKDAYS, type Doctor } from "../../services/mockBackend/types";
import { formatTime, weekday } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { useAction, useConfirm } from "../ui/overlays";
import { Btn, Card, CardTitle, EmptyState, Facts, FilterDropdown, PageHeader, PatientAvatar, Person, SearchBar, Select, StatCard, StatusBadge, Toolbar } from "../ui/ui";
import { useData } from "../useData";
import { AppointmentTable } from "./Appointments";

const AVAILABILITY = ["Working today", "Available now", "Off today", "On leave", "Inactive"];

function DoctorCard({ doctor }: { doctor: Doctor }) {
  const data = useData();
  const { open } = useDialogs();
  const now = availability(data.db, doctor);
  const booked = data.db.appointments.filter((a) => a.doctorId === doctor.id).length;
  return (
    <article className="flex min-w-0 flex-col rounded-3xl bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <PatientAvatar name={doctor.name} photo={doctor.photo} size="h-14 w-14 text-base" />
        <div className="text-right"><StatusBadge status={doctor.status} />{doctor.status === "Active" && <p className="mt-1.5 text-[11px] text-ink/55">{now.state}</p>}</div>
      </div>
      <h2 className="mt-3 truncate text-lg font-semibold tracking-[-0.025em]">{doctor.name}</h2>
      <p className="text-[13px] text-ink/55">{doctor.specialty}</p>
      <div className="mt-2 flex-1">
        <Facts items={[["Phone", doctor.phone], ["Email", <span className="block max-w-[170px] truncate" title={doctor.email}>{doctor.email}</span>], ["Working days", workingDaysLabel(doctor)], ["Hours", workingHoursLabel(doctor)], ["Fee", data.money(doctor.fee)], ["Appointments", booked]]} />
      </div>
      <div className="mt-3 flex gap-2">
        <Btn variant="primary" className="flex-1" onClick={() => navigate(`/app/doctors/${doctor.id}`)}>View Profile</Btn>
        <Btn onClick={() => open({ kind: "doctor", id: doctor.id })}>Edit</Btn>
      </div>
    </article>
  );
}

export function Doctors() {
  const { db, today } = useData();
  const { open } = useDialogs();
  const [q, setQ] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [available, setAvailable] = useState("");
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(0);

  const rows = db.doctors.filter((d) => {
    const state = availability(db, d).state;
    const works = d.status === "Active" && d.schedule[weekday(today)].on && db.settings.appointments.workingDays[weekday(today)];
    return `${d.name} ${d.specialty} ${d.email}`.toLowerCase().includes(q.trim().toLowerCase()) && (!specialty || d.specialty === specialty) &&
      (!available || (available === "Working today" ? works : state === available));
  }).sort((a, b) => (sort === "fee" ? a.fee - b.fee : sort === "specialty" ? a.specialty.localeCompare(b.specialty) : a.name.localeCompare(b.name)));
  const pages = Math.max(1, Math.ceil(rows.length / 12));
  const current = Math.min(page, pages - 1);

  return (
    <>
      <PageHeader title="Doctors" description={`${db.doctors.length} doctors`} actions={<Btn variant="primary" icon="plus" onClick={() => open({ kind: "doctor" })}>Add Doctor</Btn>} />
      <Toolbar>
        <SearchBar value={q} onChange={(v) => { setQ(v); setPage(0); }} placeholder="Search doctors" />
        <FilterDropdown label="Specialty" value={specialty} onChange={setSpecialty} options={[...new Set(db.doctors.map((d) => d.specialty))].sort()} />
        <FilterDropdown label="Availability" value={available} onChange={setAvailable} options={AVAILABILITY} />
        <Select aria-label="Sort doctors" className="!w-auto" value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: "name", label: "Sort: Name" }, { value: "specialty", label: "Sort: Specialty" }, { value: "fee", label: "Sort: Fee" }]} />
      </Toolbar>
      {rows.length ? <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{rows.slice(current * 12, current * 12 + 12).map((d) => <DoctorCard key={d.id} doctor={d} />)}</div>
        : <Card><EmptyState title={db.doctors.length ? "No doctors match" : "No doctors yet"} action={<Btn onClick={() => open({ kind: "doctor" })}>Add Doctor</Btn>} /></Card>}
      {pages > 1 && <div className="mt-3 flex items-center justify-end gap-2 text-xs"><Btn small disabled={!current} onClick={() => setPage(current - 1)}>Previous</Btn>Page {current + 1} of {pages}<Btn small disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Btn></div>}
    </>
  );
}

export function DoctorDetail({ id }: { id: string }) {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const [assign, setAssign] = useState("");
  const d = data.doctor(id);
  if (!d) return <EmptyState title="Doctor not found" action={<a href="/app/doctors" className="text-sm underline">Back to doctors</a>} />;
  const s = doctorSummary(db, id);
  const history = s.appointments.filter((a) => a.date < today);

  const remove = async () => {
    if (!(await confirm({ title: `Delete ${d.name}?`, message: "Assigned patients become unassigned. This can’t be undone.", confirmLabel: "Delete doctor", danger: true }))) return;
    if (await run(() => deleteDoctor(id), "Doctor deleted.")) navigate("/app/doctors");
  };

  return (
    <>
      <PageHeader back={{ href: "/app/doctors", label: "All doctors" }} title={d.name} description={<span className="flex flex-wrap items-center gap-2">{d.specialty}<StatusBadge status={d.status} /><StatusBadge status={availability(db, d).state} /></span>}
        actions={<><Btn onClick={() => open({ kind: "doctor", id })}>Edit Doctor</Btn><Btn variant="primary" disabled={d.status !== "Active"} onClick={() => open({ kind: "booking", doctorId: id })}>Book Appointment</Btn><Btn variant="accent" onClick={() => navigate(`/app/calendar?doctor=${id}`)}>View Calendar</Btn></>} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatCard label="Today’s appointments" value={s.today.filter((a) => a.status !== "Cancelled").length} />
        <StatCard label="Assigned patients" value={s.assignedPatients.length} />
        <StatCard label="Consultation fee" value={data.money(d.fee)} note={`${d.slotMinutes}-minute slots`} />
        <StatCard accent label="Revenue generated" value={data.money(s.revenue)} note="Payments on their appointments" />
      </div>
      <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">
        <Card>
          <div className="mb-3"><Person name={d.name} sub={d.qualification} photo={d.photo} /></div>
          <p className="text-[13px] leading-relaxed text-ink/65">{d.bio || "No bio added."}</p>
          <div className="mt-2"><Facts items={[["Experience", `${d.experience} years`], ["Gender", d.gender], ["Phone", d.phone], ["Email", d.email]]} /></div>
        </Card>
        <Card>
          <CardTitle title="Weekly schedule" action={<Btn small onClick={() => open({ kind: "doctor", id })}>Configure</Btn>} />
          <Facts items={d.schedule.map((day, i) => [WEEKDAYS[i], day.on ? <span>{formatTime(day.start)} – {formatTime(day.end)}{day.breakStart && <span className="block text-[11px] font-normal text-ink/45">Break {formatTime(day.breakStart)} – {formatTime(day.breakEnd)}</span>}</span> : <span className="text-ink/40">Off</span>])} />
        </Card>
        <Card className="lg:col-span-2"><CardTitle title="Today’s appointments" /><AppointmentTable rows={s.today} hide="Doctor" empty={<EmptyState title="Nothing today" />} /></Card>
        <Card className="lg:col-span-2"><CardTitle title="Upcoming appointments" /><AppointmentTable rows={s.upcoming} hide="Doctor" ascending empty={<EmptyState title="No upcoming appointments" />} /></Card>
        <Card className="lg:col-span-2"><CardTitle title="Appointment history" /><AppointmentTable rows={history} hide="Doctor" empty={<EmptyState title="No past appointments" />} /></Card>
        <Card className="lg:col-span-2">
          <CardTitle title={`Assigned patients (${s.assignedPatients.length})`} />
          <form className="mb-3 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (assign && (await run(() => assignPatient(assign, id), "Patient assigned."))) setAssign(""); }}>
            <Select aria-label="Patient to assign" className="!w-auto min-w-0 flex-1" placeholder="Assign a patient…" value={assign} onChange={(e) => setAssign(e.target.value)} options={db.patients.filter((p) => p.doctorId !== id).map((p) => ({ value: p.id, label: `${p.name} · ${p.id}${p.doctorId ? ` (now ${data.doctorName(p.doctorId)})` : ""}` }))} />
            <Btn type="submit" loading={busy} disabled={!assign}>Assign</Btn>
          </form>
          {s.assignedPatients.length ? <ul className="grid max-h-80 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">{s.assignedPatients.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 rounded-2xl border border-ink/10 p-2"><a href={`/app/patients/${p.id}`} className="min-w-0"><Person name={p.name} sub={p.id} /></a><Btn small variant="ghost" disabled={busy} onClick={() => run(() => assignPatient(p.id, ""), "Patient unassigned.")}>Remove</Btn></li>
          ))}</ul> : <EmptyState title="No patients assigned" />}
          <Btn small variant="ghost" className="mt-4 text-[#97201a]" disabled={busy} onClick={remove}>Delete doctor</Btn>
        </Card>
      </div>
    </>
  );
}
