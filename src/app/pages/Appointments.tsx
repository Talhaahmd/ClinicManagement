import { useState, type ReactNode } from "react";
import { holdsSlot } from "../../services/mockBackend/appointmentService";
import { paymentState } from "../../services/mockBackend/paymentService";
import { APPOINTMENT_STATUSES, type Appointment, type AppointmentStatus } from "../../services/mockBackend/types";
import { formatTime } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { useAppointmentStatus } from "../drawers";
import { downloadCsv } from "../files";
import { DataTable, NoMatches } from "../ui/DataTable";
import { Btn, Card, DatePicker, EmptyState, FilterDropdown, PageHeader, Person, SearchBar, StatusBadge, Tabs, Toolbar } from "../ui/ui";
import { useData } from "../useData";

export function AppointmentTable({ rows, hide, empty, ascending, editableStatus, resetKey }: { rows: Appointment[]; hide?: "Patient" | "Doctor"; empty: ReactNode; ascending?: boolean; editableStatus?: boolean; resetKey?: string }) {
  const data = useData();
  const { open } = useDialogs();
  const { busy, change } = useAppointmentStatus();
  const columns = [
    { header: "ID", cell: (a: Appointment) => <button type="button" className="font-medium underline underline-offset-2" onClick={() => open({ kind: "appointment", id: a.id })}>{a.id}</button>, sort: (a: Appointment) => a.id },
    { header: "Patient", cell: (a: Appointment) => <Person name={data.patientName(a.patientId)} />, sort: (a: Appointment) => data.patientName(a.patientId) },
    { header: "Doctor", cell: (a: Appointment) => data.doctorName(a.doctorId), sort: (a: Appointment) => data.doctorName(a.doctorId) },
    { header: "Date", cell: (a: Appointment) => <span className="whitespace-nowrap">{data.date(a.date)}</span>, sort: (a: Appointment) => a.date + a.time },
    { header: "Time", cell: (a: Appointment) => <span className="whitespace-nowrap">{formatTime(a.time)}</span>, sort: (a: Appointment) => a.time },
    { header: "Duration", cell: (a: Appointment) => `${a.duration} min` },
    { header: "Type", cell: (a: Appointment) => a.type, sort: (a: Appointment) => a.type },
    {
      header: "Status", sort: (a: Appointment) => a.status,
      cell: (a: Appointment) => editableStatus ? (
        <select aria-label={`Status of ${a.id}`} disabled={busy} value={a.status} onChange={(e) => change(a.id, e.target.value as AppointmentStatus)} className="rounded-full bg-paper px-2 py-1 text-xs font-medium">
          {APPOINTMENT_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      ) : <StatusBadge status={a.status} />,
    },
    { header: "Payment", cell: (a: Appointment) => (!holdsSlot(a) && !data.paid.get(a.id) ? <span className="text-ink/40">—</span> : <StatusBadge status={paymentState(a, data.paid.get(a.id) ?? 0)} />) },
  ].filter((c) => c.header !== hide);
  return <DataTable label="Appointments" rows={rows} columns={columns} empty={empty} resetKey={resetKey} initialSort={{ column: "Date", desc: !ascending }} onRowClick={(a) => open({ kind: "appointment", id: a.id })} />;
}

const VIEWS = ["All", "Today", "Upcoming", "Completed", "Cancelled", "No-show"] as const;

export function Appointments() {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const initial = new URLSearchParams(window.location.search).get("view");
  const [view, setView] = useState<(typeof VIEWS)[number]>(VIEWS.find((v) => v === initial) ?? "All");
  const [q, setQ] = useState("");
  const [doctor, setDoctor] = useState("");
  const [date, setDate] = useState("");

  const rows = db.appointments.filter((a) => {
    if (view === "Today" && a.date !== today) return false;
    if (view === "Upcoming" && !(a.date >= today && (a.status === "Scheduled" || a.status === "Confirmed"))) return false;
    if ((view === "Completed" || view === "Cancelled" || view === "No-show") && a.status !== view) return false;
    return (!doctor || a.doctorId === doctor) && (!date || a.date === date) && `${data.patientName(a.patientId)} ${data.doctorName(a.doctorId)} ${a.id}`.toLowerCase().includes(q.trim().toLowerCase());
  });

  return (
    <>
      <PageHeader title="Appointments" description={`${db.appointments.length} appointments · ${rows.length} shown`}
        actions={<>
          <Btn icon="download" disabled={!rows.length} onClick={() => downloadCsv("clinicflow-appointments.csv", ["ID", "Patient", "Doctor", "Date", "Time", "Duration", "Type", "Status", "Payment", "Fee"], rows.map((a) => [a.id, data.patientName(a.patientId), data.doctorName(a.doctorId), a.date, a.time, a.duration, a.type, a.status, paymentState(a, data.paid.get(a.id) ?? 0), a.fee]))}>Export CSV</Btn>
          <Btn variant="primary" icon="plus" onClick={() => open({ kind: "booking" })}>Book Appointment</Btn>
        </>} />
      <div className="mb-2"><Tabs label="Appointment view" tabs={VIEWS} value={view} onChange={setView} /></div>
      <Card>
        <Toolbar>
          <SearchBar value={q} onChange={setQ} placeholder="Search patient, doctor or ID" />
          <FilterDropdown label="Doctor" value={doctor} onChange={setDoctor} options={data.doctorOptions} />
          <DatePicker aria-label="Filter by date" className="!w-auto" value={date} onChange={(e) => setDate(e.target.value)} />
          {(q || doctor || date) && <Btn small variant="ghost" onClick={() => { setQ(""); setDoctor(""); setDate(""); }}>Clear filters</Btn>}
        </Toolbar>
        <AppointmentTable key={view} rows={rows} editableStatus ascending={view === "Upcoming" || view === "Today"} resetKey={view + q + doctor + date}
          empty={db.appointments.length ? <NoMatches /> : <EmptyState title="No appointments yet" action={<Btn onClick={() => open({ kind: "booking" })}>Book Appointment</Btn>} />} />
      </Card>
    </>
  );
}
