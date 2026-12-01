import { useState } from "react";
import { navigate } from "../../router";
import { addNote, deleteNote, deletePatient, deleteRecord, patientSummary } from "../../services/mockBackend/patientService";
import { GENDERS, PATIENT_SOURCES, PATIENT_STATUSES, type Patient } from "../../services/mockBackend/types";
import { ageOn, formatStamp } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { downloadCsv } from "../files";
import { useAction, useConfirm } from "../ui/overlays";
import { DataTable, NoMatches } from "../ui/DataTable";
import { Btn, Card, CardTitle, EmptyState, Facts, FilterDropdown, Notice, PageHeader, Person, SearchBar, StatCard, StatusBadge, Tabs, Textarea, Toolbar } from "../ui/ui";
import { useData } from "../useData";
import { AppointmentTable } from "./Appointments";
import { PaymentTable } from "./Finance";

export function Patients() {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [doctor, setDoctor] = useState("");
  const [gender, setGender] = useState("");
  const [source, setSource] = useState("");

  const lastVisit = new Map<string, string>();
  for (const a of db.appointments) if (a.status === "Completed" && a.date > (lastVisit.get(a.patientId) ?? "")) lastVisit.set(a.patientId, a.date);

  const rows = db.patients.filter((p) =>
    `${p.name} ${p.id} ${p.phone} ${p.email}`.toLowerCase().includes(q.trim().toLowerCase()) &&
    (!status || p.status === status) && (!doctor || p.doctorId === doctor) && (!gender || p.gender === gender) && (!source || p.source === source));

  const exportRows = () => downloadCsv("clinicflow-patients.csv", ["Patient ID", "Name", "Phone", "Email", "Gender", "Age", "Last visit", "Assigned doctor", "Status", "Source", "Registered"],
    rows.map((p) => [p.id, p.name, p.phone, p.email, p.gender, ageOn(p.dob, today), lastVisit.get(p.id) ?? "", data.doctorName(p.doctorId), p.status, p.source, p.registeredOn]));

  return (
    <>
      <PageHeader title="Patients" description={`${db.patients.length} patients${rows.length !== db.patients.length ? ` · ${rows.length} shown` : ""}`}
        actions={<><Btn icon="download" disabled={!rows.length} onClick={exportRows}>Export CSV</Btn><Btn variant="primary" icon="plus" onClick={() => open({ kind: "patient" })}>Add Patient</Btn></>} />
      <Card>
        <Toolbar>
          <SearchBar value={q} onChange={setQ} placeholder="Search name, ID, phone or email" />
          <FilterDropdown label="Status" value={status} onChange={setStatus} options={PATIENT_STATUSES} />
          <FilterDropdown label="Doctor" value={doctor} onChange={setDoctor} options={data.doctorOptions} />
          <FilterDropdown label="Gender" value={gender} onChange={setGender} options={GENDERS} />
          <FilterDropdown label="Source" value={source} onChange={setSource} options={PATIENT_SOURCES} />
        </Toolbar>
        <DataTable<Patient> label="Patients" rows={rows} resetKey={q + status + doctor + gender + source} initialSort={{ column: "Patient ID", desc: true }} onRowClick={(p) => navigate(`/app/patients/${p.id}`)}
          empty={db.patients.length ? <NoMatches /> : <EmptyState title="No patients yet" text="Register your first patient to get started." action={<Btn variant="primary" onClick={() => open({ kind: "patient" })}>Add Patient</Btn>} />}
          columns={[
            { header: "Patient ID", cell: (p) => <span className="text-ink/60">{p.id}</span>, sort: (p) => p.id },
            { header: "Patient Name", cell: (p) => <a href={`/app/patients/${p.id}`}><Person name={p.name} /></a>, sort: (p) => p.name },
            { header: "Phone", cell: (p) => <span className="whitespace-nowrap">{p.phone}</span> },
            { header: "Email", cell: (p) => <span className="block max-w-[180px] truncate" title={p.email}>{p.email || "—"}</span> },
            { header: "Gender", cell: (p) => p.gender, sort: (p) => p.gender },
            { header: "Age", cell: (p) => ageOn(p.dob, today), sort: (p) => ageOn(p.dob, today) },
            { header: "Last Visit", cell: (p) => <span className="whitespace-nowrap">{data.date(lastVisit.get(p.id) ?? "")}</span>, sort: (p) => lastVisit.get(p.id) ?? "" },
            { header: "Assigned Doctor", cell: (p) => data.doctorName(p.doctorId), sort: (p) => data.doctorName(p.doctorId) },
            { header: "Status", cell: (p) => <StatusBadge status={p.status} />, sort: (p) => p.status },
          ]} />
      </Card>
    </>
  );
}

const TABS = ["Overview", "Appointments", "Medical Records", "Payments", "Notes"] as const;

export function PatientDetail({ id }: { id: string }) {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [note, setNote] = useState("");
  const p = data.patient(id);
  if (!p) return <EmptyState title="Patient not found" action={<a href="/app/patients" className="text-sm underline">Back to patients</a>} />;

  const s = patientSummary(db, id);
  const records = db.records.filter((r) => r.patientId === id).sort((a, b) => b.date.localeCompare(a.date));
  const notes = db.notes.filter((n) => n.patientId === id).reverse();
  const lead = db.leads.find((l) => l.patientId === id);
  const payments = db.payments.filter((x) => x.patientId === id);

  const remove = async () => {
    if (!(await confirm({ title: `Delete ${p.name}?`, message: "Their visit records and notes are removed too. This can’t be undone.", confirmLabel: "Delete patient", danger: true }))) return;
    if (await run(() => deletePatient(id), "Patient deleted.")) navigate("/app/patients");
  };

  return (
    <>
      <PageHeader back={{ href: "/app/patients", label: "All patients" }} title={p.name}
        description={<span className="flex flex-wrap items-center gap-x-3 gap-y-1">{p.id}<span>{p.phone}</span>{p.email && <span className="break-all">{p.email}</span>}<span>{data.doctorName(p.doctorId)}</span><StatusBadge status={p.status} /></span>}
        actions={<>
          <Btn onClick={() => open({ kind: "patient", id })}>Edit Patient</Btn>
          <Btn variant="primary" onClick={() => open({ kind: "booking", patientId: id, doctorId: p.doctorId || undefined })}>Book Appointment</Btn>
          <Btn onClick={() => open({ kind: "record", patientId: id })}>Add Visit</Btn>
          <Btn variant="accent" onClick={() => open({ kind: "payment", patientId: id })}>Add Payment</Btn>
        </>} />
      <div className="mb-2"><Tabs label="Patient sections" tabs={TABS} value={tab} onChange={setTab} /></div>

      {tab === "Overview" && (
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
          <div className="grid grid-cols-2 gap-2 lg:col-span-3 lg:grid-cols-4">
            <StatCard label="Total visits" value={s.visits} note="Completed appointments" />
            <StatCard label="Last visit" value={s.lastVisit ? data.date(s.lastVisit, { day: "numeric", month: "short" }) : "—"} />
            <StatCard label="Total billed" value={data.money(s.billed)} note="Completed visits" />
            <StatCard accent={s.outstanding > 0} label="Outstanding balance" value={data.money(s.outstanding)} />
          </div>
          <Card className="lg:col-span-2">
            <CardTitle title="Patient information" />
            <Facts items={[["Date of birth", `${data.date(p.dob)} (${ageOn(p.dob, today)} yrs)`], ["Gender", p.gender], ["Phone", p.phone], ["Email", p.email], ["Address", p.address], ["Source", lead ? <button type="button" className="underline" onClick={() => open({ kind: "lead", id: lead.id })}>Instagram · @{lead.username}</button> : p.source], ["Registration date", data.date(p.registeredOn)], ["Assigned doctor", data.doctorName(p.doctorId)]]} />
          </Card>
          <Card>
            <CardTitle title="Medical information" hint="Entered by clinic staff" />
            <Facts items={[["History", p.medicalHistory], ["Allergies", p.allergies], ["Conditions", p.conditions], ["Notes", p.notes]]} />
            <Btn small variant="ghost" className="mt-4 text-[#97201a]" disabled={busy} onClick={remove}>Delete patient</Btn>
          </Card>
        </div>
      )}
      {tab === "Appointments" && <Card><AppointmentTable rows={s.appointments} hide="Patient" empty={<EmptyState title="No appointments yet" action={<Btn onClick={() => open({ kind: "booking", patientId: id })}>Book Appointment</Btn>} />} /></Card>}
      {tab === "Medical Records" && (
        <Card>
          <CardTitle title="Visit records" hint="Entered and managed by authorised clinic staff" action={<Btn small variant="primary" icon="plus" onClick={() => open({ kind: "record", patientId: id })}>Add Visit</Btn>} />
          {records.length ? <ul className="space-y-2">{records.map((r) => (
            <li key={r.id} className="rounded-2xl border border-ink/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">{data.date(r.date)} · {data.doctorName(r.doctorId)}</p>
                <span className="flex gap-1.5">
                  <Btn small onClick={() => open({ kind: "record", patientId: id, id: r.id })}>Edit</Btn>
                  <Btn small onClick={async () => { if (await confirm({ title: "Delete visit record?", message: "This can’t be undone.", confirmLabel: "Delete record", danger: true })) await run(() => deleteRecord(r.id), "Record deleted."); }}>Delete</Btn>
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {([["Symptoms / complaint", r.complaint], ["Assessment", r.assessment], ["Treatment notes", r.treatment], ["Prescription / medication", r.prescription], ["Follow-up", r.followUp]] as const).map(([k, v]) => <div key={k}><dt className="text-[11px] text-ink/45">{k}</dt><dd className="whitespace-pre-wrap break-words text-[13px]">{v || "—"}</dd></div>)}
              </dl>
            </li>
          ))}</ul> : <EmptyState title="No visit records yet" />}
        </Card>
      )}
      {tab === "Payments" && (
        <Card>
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {([["Total billed", s.billed], ["Paid", s.paid], ["Outstanding", s.outstanding]] as const).map(([k, v]) => <div key={k} className="rounded-2xl bg-paper p-3"><p className="text-xs text-ink/55">{k}</p><p className="mt-1 text-xl font-medium tracking-[-0.03em]">{data.money(v)}</p></div>)}
          </div>
          {s.paid > s.billed - s.outstanding && <div className="mb-3"><Notice>Includes {data.money(s.paid - (s.billed - s.outstanding))} received for visits that aren’t completed yet. It doesn’t reduce other balances.</Notice></div>}
          <CardTitle title="Payment history" action={<Btn small variant="primary" icon="plus" onClick={() => open({ kind: "payment", patientId: id })}>Add Payment</Btn>} />
          <PaymentTable rows={payments} hidePatient empty={<EmptyState title="No payments recorded" />} />
        </Card>
      )}
      {tab === "Notes" && (
        <Card>
          <CardTitle title="Internal notes" hint="Visible to clinic staff only" />
          <form onSubmit={async (e) => { e.preventDefault(); if (await run(() => addNote(id, note), "Note added.")) setNote(""); }}>
            <Textarea aria-label="New internal note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Write an internal note" />
            <Btn type="submit" variant="primary" className="mt-2" loading={busy} disabled={!note.trim()}>Add note</Btn>
          </form>
          <ul className="mt-4 space-y-2">{notes.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-3 rounded-2xl bg-paper p-3">
              <div className="min-w-0"><p className="whitespace-pre-wrap break-words text-[13px]">{n.text}</p><p className="mt-1 text-[11px] text-ink/45">{n.author} · {formatStamp(n.createdAt)}</p></div>
              <Btn small variant="ghost" onClick={async () => { if (await confirm({ title: "Delete note?", message: n.text, confirmLabel: "Delete note", danger: true })) await run(() => deleteNote(n.id), "Note deleted."); }}>Delete</Btn>
            </li>
          ))}</ul>
          {!notes.length && <EmptyState title="No notes yet" />}
        </Card>
      )}
    </>
  );
}
