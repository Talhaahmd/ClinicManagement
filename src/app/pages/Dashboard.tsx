import { useState } from "react";
import { navigate } from "../../router";
import { availability } from "../../services/mockBackend/doctorService";
import { outstandingFor } from "../../services/mockBackend/paymentService";
import { revenueIn, expensesIn } from "../../services/mockBackend/reportService";
import { addDays, addMonths, endOfMonth, formatStamp, formatTime, startOfMonth, startOfWeek, sum } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { BarChart } from "../ui/charts";
import { Btn, Card, CardTitle, ChartCard, EmptyState, PageHeader, Person, StatCard, StatusBadge, Tabs } from "../ui/ui";
import { useData } from "../useData";

const more = (href: string, label = "View all") => <a href={href} className="text-xs font-semibold underline underline-offset-2">{label}</a>;
const signed = (n: number, suffix: string) => `${n > 0 ? "+" : ""}${n} ${suffix}`;

export function Dashboard() {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const [period, setPeriod] = useState<"Daily" | "Weekly" | "Monthly">("Daily");

  const todays = db.appointments.filter((a) => a.date === today).sort((a, b) => a.time.localeCompare(b.time));
  const live = todays.filter((a) => a.status !== "Cancelled");
  const lastWeek = db.appointments.filter((a) => a.date === addDays(today, -7) && a.status !== "Cancelled").length;
  const month = { from: startOfMonth(today), to: today };
  // Compare month-to-date with the same days of last month.
  const prevStart = addMonths(today, -1);
  const prevDay = `${prevStart.slice(0, 8)}${today.slice(8)}`;
  const prev = { from: prevStart, to: prevDay > endOfMonth(prevStart) ? endOfMonth(prevStart) : prevDay };
  const revenue = revenueIn(db, month);
  const prevRevenue = revenueIn(db, prev);
  const revenueChange = prevRevenue ? Math.round(((revenue - prevRevenue) / prevRevenue) * 100) : 0;
  const newThisMonth = db.patients.filter((p) => p.registeredOn >= month.from).length;
  const outstanding = outstandingFor(db, db.appointments);
  const newLeads = db.leads.filter((l) => l.status === "New");
  const leadsThisWeek = db.leads.filter((l) => l.receivedAt.slice(0, 10) > addDays(today, -7)).length;
  const leadsPriorWeek = db.leads.filter((l) => l.receivedAt.slice(0, 10) <= addDays(today, -7) && l.receivedAt.slice(0, 10) > addDays(today, -14)).length;
  const active = db.doctors.filter((d) => d.status === "Active").length;

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const buckets = period === "Daily"
    ? Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)).map((d) => ({ label: data.date(d, { day: "numeric", month: "short" }), from: d, to: d }))
    : period === "Weekly"
      ? Array.from({ length: 8 }, (_, i) => addDays(startOfWeek(today), (i - 7) * 7)).map((d) => ({ label: data.date(d, { day: "numeric", month: "short" }), from: d, to: addDays(d, 6) }))
      : Array.from({ length: 6 }, (_, i) => addMonths(today, i - 5)).map((d) => ({ label: data.date(d, { month: "short" }), from: d, to: endOfMonth(d) }));

  const unconfirmed = db.appointments.filter((a) => a.status === "Scheduled" && a.date >= today && a.date <= addDays(today, 1));
  const stale = db.appointments.filter((a) => (a.status === "Scheduled" || a.status === "Confirmed") && a.date < today);
  const followUps = db.leads.filter((l) => l.followUpDate && l.followUpDate <= today && !l.patientId && l.status !== "Lost");
  const owing = db.appointments.filter((a) => a.status === "Completed" && a.fee > (data.paid.get(a.id) ?? 0));
  const attention = [
    followUps.length && { href: "/app/instagram-leads?filter=due", text: `${followUps.length} lead follow-up${followUps.length > 1 ? "s" : ""} due` },
    newLeads.length && { href: "/app/instagram-leads?status=New", text: `${newLeads.length} new inquir${newLeads.length > 1 ? "ies" : "y"} waiting for a reply` },
    unconfirmed.length && { href: "/app/appointments?view=Upcoming", text: `${unconfirmed.length} appointment${unconfirmed.length > 1 ? "s" : ""} to confirm today or tomorrow` },
    stale.length && { href: "/app/appointments", text: `${stale.length} past appointment${stale.length > 1 ? "s" : ""} still need an outcome` },
    owing.length && { href: "/app/payments?tab=Open%20balances", text: `${owing.length} completed visits with a balance (${data.money(outstanding)})` },
  ].filter(Boolean) as { href: string; text: string }[];

  return (
    <>
      <PageHeader title="Dashboard" description={`${db.settings.clinic.name} · ${data.date(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`} />
      <div className="mb-2 flex flex-wrap gap-2">
        <Btn variant="primary" icon="plus" onClick={() => open({ kind: "patient" })}>Add Patient</Btn>
        <Btn icon="plus" onClick={() => open({ kind: "doctor" })}>Add Doctor</Btn>
        <Btn variant="accent" icon="calendar" onClick={() => open({ kind: "booking" })}>Book Appointment</Btn>
        <Btn icon="expenses" onClick={() => open({ kind: "expense" })}>Add Expense</Btn>
        <Btn icon="calendar" onClick={() => navigate("/app/calendar")}>View Calendar</Btn>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total Patients" value={db.patients.length} href="/app/patients" change={{ delta: newThisMonth, text: `${newThisMonth} new this month` }} />
        <StatCard label="Today’s Appointments" value={live.length} href="/app/appointments?view=Today" note={`${live.filter((a) => a.status === "Completed").length} completed`} change={{ delta: live.length - lastWeek, text: signed(live.length - lastWeek, "vs last week") }} />
        <StatCard label="Active Doctors" value={active} href="/app/doctors" note={`of ${db.doctors.length} on the team`} />
        <StatCard accent label="Revenue This Month" value={data.money(revenue)} href="/app/finance" note={`Expenses ${data.money(expensesIn(db, month))}`} change={prevRevenue ? { delta: revenueChange, text: `${Math.abs(revenueChange)}% vs same days last month` } : undefined} />
        <StatCard label="Outstanding Payments" value={data.money(outstanding)} href="/app/payments?tab=Open%20balances" note={`${owing.length} completed visits unpaid or partial`} />
        <StatCard label="New Instagram Leads" value={newLeads.length} href="/app/instagram-leads?status=New" note="Demo data" change={{ delta: leadsThisWeek - leadsPriorWeek, text: `${leadsThisWeek} received in 7 days` }} />
      </div>

      <div className="mt-2 grid grid-cols-1 gap-2 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardTitle title="Today’s Schedule" hint={`${todays.length} appointments`} action={more("/app/appointments?view=Today")} />
          {todays.length ? (
            <ul className="max-h-[420px] divide-y divide-ink/6 overflow-y-auto">
              {todays.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => open({ kind: "appointment", id: a.id })} className="grid w-full grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-2 rounded-xl px-1 py-2.5 text-left hover:bg-paper sm:grid-cols-[78px_minmax(0,1fr)_minmax(0,1fr)_100px_90px]">
                    <span className="text-xs font-semibold tabular-nums">{formatTime(a.time)}</span>
                    <span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{data.patientName(a.patientId)}</span><span className="block truncate text-[11px] text-ink/50 sm:hidden">{data.doctorName(a.doctorId)} · {a.type}</span></span>
                    <span className="hidden truncate text-xs text-ink/65 sm:block">{data.doctorName(a.doctorId)}</span>
                    <span className="hidden truncate text-xs text-ink/65 sm:block">{a.type}</span>
                    <span className="justify-self-end"><StatusBadge status={a.status} /></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="Nothing booked today" action={<Btn onClick={() => open({ kind: "booking", date: today })}>Book an appointment</Btn>} />}
        </Card>
        <Card>
          <CardTitle title="Needs your attention" />
          {attention.length ? (
            <ul className="space-y-1.5">{attention.map((item) => <li key={item.text}><a href={item.href} className="flex items-center gap-3 rounded-2xl bg-paper p-3 text-[13px] font-medium hover:bg-mist"><span className="h-2 w-2 shrink-0 rounded-full bg-ink" />{item.text}</a></li>)}</ul>
          ) : <EmptyState title="All clear" text="No follow-ups, confirmations or balances need action." />}
        </Card>

        <ChartCard title="Appointment Overview" hint="Last 7 days">
          <BarChart labels={week.map((d) => data.date(d, { weekday: "short" }))} series={[
            { name: "Completed", color: "#141413", values: week.map((d) => db.appointments.filter((a) => a.date === d && a.status === "Completed").length) },
            { name: "Upcoming", color: "#b5d63d", values: week.map((d) => db.appointments.filter((a) => a.date === d && (a.status === "Scheduled" || a.status === "Confirmed")).length) },
            { name: "Missed", color: "#d9d6ce", values: week.map((d) => db.appointments.filter((a) => a.date === d && (a.status === "Cancelled" || a.status === "No-show")).length) },
          ]} />
        </ChartCard>
        <ChartCard className="xl:col-span-2" title="Revenue Overview" hint={`Recorded payments: ${data.money(sum(buckets, (b) => revenueIn(db, b)))}`} action={<Tabs label="Revenue period" tabs={["Daily", "Weekly", "Monthly"] as const} value={period} onChange={setPeriod} />}>
          <BarChart labels={buckets.map((b) => b.label)} format={data.money} series={[{ name: "Revenue", color: "#141413", values: buckets.map((b) => revenueIn(db, b)) }]} />
        </ChartCard>

        <Card>
          <CardTitle title="Recent Patients" action={more("/app/patients")} />
          {db.patients.length ? <ul className="space-y-1">{[...db.patients].sort((a, b) => b.registeredOn.localeCompare(a.registeredOn) || b.id.localeCompare(a.id)).slice(0, 5).map((p) => (
            <li key={p.id}><a href={`/app/patients/${p.id}`} className="flex items-center justify-between gap-2 rounded-xl p-1.5 hover:bg-paper"><Person name={p.name} sub={p.source} /><span className="shrink-0 text-[11px] text-ink/50">{data.date(p.registeredOn, { day: "numeric", month: "short" })}</span></a></li>
          ))}</ul> : <EmptyState title="No patients yet" />}
        </Card>
        <Card>
          <CardTitle title="Incoming Leads" hint="Mock Instagram inquiries" action={more("/app/instagram-leads")} />
          {db.leads.length ? <ul className="space-y-1">{[...db.leads].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)).slice(0, 5).map((l) => (
            <li key={l.id}><button type="button" onClick={() => open({ kind: "lead", id: l.id })} className="flex w-full items-center justify-between gap-2 rounded-xl p-1.5 text-left hover:bg-paper"><Person name={l.name} sub={l.inquiry} /><span className="shrink-0 text-right"><StatusBadge status={l.status === "Converted to Patient" ? "Completed" : l.status} /><span className="mt-1 block text-[10px] text-ink/45">{formatStamp(l.receivedAt)}</span></span></button></li>
          ))}</ul> : <EmptyState title="No leads yet" />}
        </Card>
        <Card>
          <CardTitle title="Doctor Availability" hint="Right now" action={more("/app/doctors")} />
          {db.doctors.length ? <ul className="max-h-[300px] space-y-1 overflow-y-auto">{db.doctors.map((d) => {
            const now = availability(db, d);
            return <li key={d.id}><a href={`/app/doctors/${d.id}`} className="flex items-center justify-between gap-2 rounded-xl p-1.5 hover:bg-paper"><Person name={d.name} photo={d.photo} sub={now.detail || d.specialty} /><StatusBadge status={now.state} /></a></li>;
          })}</ul> : <EmptyState title="No doctors yet" action={<Btn onClick={() => open({ kind: "doctor" })}>Add doctor</Btn>} />}
        </Card>
      </div>
    </>
  );
}
