import { useState } from "react";
import { setAppointmentStatus } from "../services/mockBackend/appointmentService";
import { addLeadNote, assignLead, clearFollowUp, deleteLead, scheduleFollowUp, setLeadStatus } from "../services/mockBackend/leadService";
import { paymentState, paymentsFor, remainingOn } from "../services/mockBackend/paymentService";
import { PERMISSIONS } from "../services/mockBackend/staffService";
import { LEAD_STATUSES, type AppointmentStatus, type Lead, type LeadStatus } from "../services/mockBackend/types";
import { formatStamp, formatTime } from "../services/mockBackend/utils";
import { useDialogs } from "./actions";
import { Drawer, useAction, useConfirm } from "./ui/overlays";
import { Btn, DatePicker, EmptyState, Facts, FormField, Notice, Person, Select, StatusBadge, Textarea } from "./ui/ui";
import { useData } from "./useData";

/** Shared status change with a confirmation for the destructive ones. */
export function useAppointmentStatus() {
  const data = useData();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const change = async (id: string, status: AppointmentStatus) => {
    if (status === "Cancelled" || status === "No-show") {
      const paid = data.paid.get(id) ?? 0;
      const ok = await confirm({
        title: status === "Cancelled" ? "Cancel this appointment?" : "Mark as no-show?",
        message: <>The time slot is released.{paid > 0 && <> <b>{data.money(paid)}</b> already paid stays counted as revenue. Delete the payment if it was refunded.</>}{status === "Cancelled" && <p className="mt-2 text-xs">{data.db.settings.appointments.cancellationPolicy}</p>}</>,
        confirmLabel: status === "Cancelled" ? "Cancel appointment" : "Mark no-show",
        danger: true,
      });
      if (!ok) return;
    }
    await run(() => setAppointmentStatus(id, status), `Appointment marked ${status}.`);
  };
  return { busy, change };
}

export function AppointmentDrawer({ id }: { id: string }) {
  const data = useData();
  const { open, close } = useDialogs();
  const { busy, change } = useAppointmentStatus();
  const a = data.db.appointments.find((x) => x.id === id);
  if (!a) return <Drawer title="Appointment" onClose={close}><EmptyState title="Appointment not found" /></Drawer>;
  const patient = data.patient(a.patientId);
  const paid = data.paid.get(a.id) ?? 0;
  const closed = a.status === "Cancelled" || a.status === "No-show";
  const remaining = remainingOn(data.db, a.id);
  const future = a.date > data.today;
  return (
    <Drawer title={`Appointment ${a.id}`} subtitle={`${data.date(a.date, { weekday: "long", day: "numeric", month: "long" })} · ${formatTime(a.time)}`} onClose={close}>
      <div className="mb-3 flex flex-wrap gap-2"><StatusBadge status={a.status} /><StatusBadge status={paymentState(a, paid)} /></div>
      <div className="rounded-2xl bg-paper p-3">
        <a href={`/app/patients/${a.patientId}`} className="flex items-center justify-between gap-2">
          <Person name={data.patientName(a.patientId)} sub={`${a.patientId} · ${patient?.phone ?? ""}`} />
          <span className="text-xs font-semibold underline">Profile</span>
        </a>
      </div>
      <Facts items={[["Doctor", <a className="underline" href={`/app/doctors/${a.doctorId}`}>{data.doctorName(a.doctorId)}</a>], ["Date", data.date(a.date)], ["Time", `${formatTime(a.time)} · ${a.duration} min`], ["Type", a.type], ["Reason", a.reason], ["Notes", a.notes], ["Fee", data.money(a.fee)], ["Paid", data.money(paid)], [a.status === "Completed" ? "Balance due" : "Left to pay", closed ? "—" : data.money(remaining)]]} />
      {paymentsFor(data.db, { appointmentId: a.id }).map((p) => (
        <p key={p.id} className="mt-1 flex justify-between rounded-xl bg-paper px-3 py-2 text-xs"><span>{p.id} · {p.method} · {data.date(p.date)}</span><b>{data.money(p.amount)}</b></p>
      ))}
      <h3 className="mb-2 mt-5 text-xs font-semibold">Actions</h3>
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => open({ kind: "booking", editId: a.id })}>Edit</Btn>
        <Btn variant="accent" disabled={closed || remaining === 0} onClick={() => open({ kind: "payment", appointmentId: a.id })}>Record payment</Btn>
        <Btn disabled={busy || a.status === "Confirmed" || a.status === "Completed"} onClick={() => change(a.id, "Confirmed")}>Mark confirmed</Btn>
        <Btn variant="primary" disabled={busy || a.status === "Completed" || future || closed} onClick={() => change(a.id, "Completed")}>Mark completed</Btn>
        <Btn disabled={busy || closed || a.status === "Completed" || future} onClick={() => change(a.id, "No-show")}>Mark no-show</Btn>
        <Btn disabled={busy || a.status === "Cancelled" || a.status === "Completed"} onClick={() => change(a.id, "Cancelled")}>Cancel appointment</Btn>
        {(closed || a.status === "Completed") && <Btn className="col-span-2" disabled={busy} onClick={() => change(a.id, "Scheduled")}>Reopen as scheduled</Btn>}
      </div>
      {future && <p className="mt-2 text-[11px] text-ink/50">Completed and No-show become available on the appointment date.</p>}
    </Drawer>
  );
}

/** Lead details and actions, shared by the drawer and the inbox side panel. */
export function LeadPanel({ lead, showConversation }: { lead: Lead; showConversation?: boolean }) {
  const data = useData();
  const { open } = useDialogs();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const [note, setNote] = useState("");
  const [date, setDate] = useState(lead.followUpDate);
  const converted = !!lead.patientId;
  const book = () => (converted ? open({ kind: "booking", patientId: lead.patientId }) : open({ kind: "patient", leadId: lead.id, thenBook: true }));

  const changeStatus = (status: LeadStatus) => {
    if (status === "Converted to Patient") open({ kind: "patient", leadId: lead.id });
    else void run(() => setLeadStatus(lead.id, status), `Lead marked ${status}.`);
  };

  return (
    <div className="space-y-4">
      <Person name={lead.name} sub={`@${lead.username}`} />
      <Facts items={[["Instagram profile", <span className="text-ink/50">Link available after integration</span>], ["Source", lead.source], ["Received", formatStamp(lead.receivedAt)], ["Phone", lead.phone], ...(converted ? [["Patient record", <a className="underline" href={`/app/patients/${lead.patientId}`}>{data.patientName(lead.patientId)} ({lead.patientId})</a>] as [string, React.ReactNode]] : [])]} />
      {showConversation && (
        <div>
          <h3 className="mb-1.5 text-xs font-semibold">Original inquiry</h3>
          <p className="rounded-2xl bg-paper p-3 text-[13px]">{lead.inquiry}</p>
          <h3 className="mb-1.5 mt-3 text-xs font-semibold">Conversation preview <span className="font-normal text-ink/50">· mock data</span></h3>
          <div className="space-y-1.5">
            {lead.messages.slice(-4).map((m) => <p key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${m.from === "clinic" ? "ml-auto bg-ink text-white" : "bg-mist"}`}>{m.text}</p>)}
          </div>
          <a href={`/app/inbox?lead=${lead.id}`} className="mt-1.5 inline-block text-xs font-semibold underline">Open in Lead Inbox</a>
        </div>
      )}
      <FormField label="Status" hint={converted ? "Converted leads stay linked to their patient." : undefined}>
        <Select options={LEAD_STATUSES} value={lead.status} disabled={converted || busy} onChange={(e) => changeStatus(e.target.value as LeadStatus)} />
      </FormField>
      <FormField label="Assigned staff">
        <Select options={data.staffOptions} placeholder="Unassigned" value={lead.staffId} disabled={busy} onChange={(e) => run(() => assignLead(lead.id, e.target.value), "Lead assignment saved.")} />
      </FormField>
      <div>
        <FormField label="Follow-up date" hint={lead.followUpDate ? `Scheduled for ${data.date(lead.followUpDate)}` : "None scheduled"}>
          <DatePicker value={date} min={data.today} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <div className="mt-2 flex gap-2">
          <Btn small disabled={!date || busy} onClick={() => run(() => scheduleFollowUp(lead.id, date), "Follow-up scheduled.")}>Schedule follow-up</Btn>
          {lead.followUpDate && <Btn small disabled={busy} onClick={async () => { if (await run(() => clearFollowUp(lead.id), "Follow-up cleared.")) setDate(""); }}>Clear</Btn>}
        </div>
      </div>
      <div>
        <h3 className="mb-1.5 text-xs font-semibold">Notes</h3>
        {lead.notes.length ? lead.notes.map((n) => <p key={n.id} className="mb-1.5 rounded-xl bg-paper px-3 py-2 text-xs">{n.text}<span className="mt-0.5 block text-[10px] text-ink/45">{formatStamp(n.createdAt)}</span></p>) : <p className="text-xs text-ink/45">No notes yet.</p>}
        <Textarea aria-label="New note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a follow-up note" />
        <Btn small className="mt-1.5" disabled={!note.trim() || busy} onClick={async () => { if (await run(() => addLeadNote(lead.id, note), "Note added.")) setNote(""); }}>Add note</Btn>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-ink/8 pt-3">
        <Btn disabled={busy || converted || lead.status === "Contacted"} onClick={() => changeStatus("Contacted")}>Mark contacted</Btn>
        <Btn variant="accent" onClick={book}>Book appointment</Btn>
        <Btn variant="primary" disabled={converted} onClick={() => open({ kind: "patient", leadId: lead.id })}>{converted ? "Converted" : "Convert to patient"}</Btn>
        <Btn disabled={busy || converted || lead.status === "Lost"} onClick={() => changeStatus("Lost")}>Mark lost</Btn>
        {!converted && (
          <Btn variant="ghost" className="col-span-2 text-[#97201a]" onClick={async () => { if (await confirm({ title: "Delete this lead?", message: "Its notes and demo conversation will be removed.", confirmLabel: "Delete lead", danger: true })) await run(() => deleteLead(lead.id), "Lead deleted."); }}>Delete lead</Btn>
        )}
      </div>
      {!converted && <p className="text-[11px] text-ink/50">Booking first asks you to create or link the patient record.</p>}
    </div>
  );
}

export function LeadDrawer({ id }: { id: string }) {
  const { db } = useData();
  const { close } = useDialogs();
  const lead = db.leads.find((l) => l.id === id);
  return (
    <Drawer title="Lead detail" subtitle="Instagram data shown here is demo data" onClose={close}>
      {lead ? <LeadPanel key={lead.id + lead.followUpDate} lead={lead} showConversation /> : <EmptyState title="Lead not found" />}
    </Drawer>
  );
}

export function StaffDrawer({ id }: { id: string }) {
  const data = useData();
  const { open, close } = useDialogs();
  const s = data.db.staff.find((x) => x.id === id);
  if (!s) return <Drawer title="Staff profile" onClose={close}><EmptyState title="Not found" /></Drawer>;
  const leads = data.db.leads.filter((l) => l.staffId === id);
  return (
    <Drawer title="Staff profile" onClose={close} footer={<Btn variant="primary" onClick={() => open({ kind: "staff", id })}>Edit profile</Btn>}>
      <div className="mb-3"><Person name={s.name} sub={s.role} /></div>
      <Facts items={[["Status", <StatusBadge status={s.status} />], ["Email", s.email], ["Phone", s.phone], ["Department", s.department], ["Join date", data.date(s.joinDate)], ["Assigned leads", leads.length]]} />
      <h3 className="mb-2 mt-5 text-xs font-semibold">Planned permissions for {s.role}</h3>
      <ul className="flex flex-wrap gap-1.5">{PERMISSIONS[s.role].map((p) => <li key={p} className="rounded-full bg-paper px-3 py-1 text-xs">{p}</li>)}</ul>
      <div className="mt-3"><Notice tone="demo">Demo mode: permissions are shown for planning and aren’t enforced yet.</Notice></div>
    </Drawer>
  );
}
