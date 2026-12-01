import { useState } from "react";
import { bucketsBetween, chartBounds, doctorReport, financeSummary, groupTotals, inRange, rangeFor, revenueIn, expensesIn } from "../../services/mockBackend/reportService";
import { outstandingFor } from "../../services/mockBackend/paymentService";
import { leadStats } from "../../services/mockBackend/leadService";
import { downloadCsv } from "../files";
import { DataTable } from "../ui/DataTable";
import { BarChart, BreakdownBars } from "../ui/charts";
import { RangeFilter } from "../ui/RangeFilter";
import { Btn, Card, CardTitle, ChartCard, EmptyState, PageHeader, StatCard, Tabs } from "../ui/ui";
import { useData } from "../useData";

const REPORTS = ["Patients", "Appointments", "Doctors", "Financial", "Instagram Growth"] as const;

export function Reports() {
  const data = useData();
  const { db, today } = data;
  const [report, setReport] = useState<(typeof REPORTS)[number]>("Patients");
  const [range, setRange] = useState(() => rangeFor("Last 30 Days", today));

  const bounds = chartBounds(db, range);
  const buckets = bucketsBetween(bounds.from, bounds.to);
  const labels = buckets.map((b) => b.label);
  const appointments = db.appointments.filter((a) => inRange(a.date, range));
  const newPatients = db.patients.filter((p) => inRange(p.registeredOn, range));
  const registered = db.patients.filter((p) => p.registeredOn <= (range.to < today ? range.to : today));
  // Returning = seen in this period and has more than one completed visit by its end.
  const returning = new Set(appointments.filter((a) => a.status === "Completed" && db.appointments.some((o) => o.id !== a.id && o.patientId === a.patientId && o.status === "Completed" && o.date + o.time < a.date + a.time)).map((a) => a.patientId));
  const count = (s: string) => appointments.filter((a) => a.status === s).length;
  const finance = financeSummary(db, range);
  const doctors = doctorReport(db, range).map((r) => ({ ...r, id: r.doctor.id }));
  const leads = db.leads.filter((l) => inRange(l.receivedAt, range));
  const stats = leadStats(leads);
  // "Contacted" = anyone the clinic has replied to or moved past New.
  const contacted = leads.filter((l) => l.status !== "New" && (l.status !== "Lost" || l.messages.some((m) => m.from === "clinic"))).length;
  const leadIds = new Set(leads.map((l) => l.id));
  const fromInstagram = db.appointments.filter((a) => a.leadId && leadIds.has(a.leadId));
  const statGrid = "grid grid-cols-2 gap-2 lg:grid-cols-4";
  const chartGrid = "mt-2 grid grid-cols-1 gap-2 xl:grid-cols-2";

  return (
    <>
      <PageHeader title="Reports" description="Calculated from your demo records" />
      <div className="mb-2"><Tabs label="Report" tabs={REPORTS} value={report} onChange={setReport} /></div>
      <RangeFilter value={range} onChange={setRange} today={today} />

      {report === "Patients" && (<>
        <div className={statGrid}><StatCard label="Total patients" value={registered.length} note="Registered by end of period" /><StatCard accent label="New patients" value={newPatients.length} /><StatCard label="Returning patients" value={returning.size} note="Had an earlier completed visit" /><StatCard label="Active patients" value={db.patients.filter((p) => p.status === "Active").length} note="Current" /></div>
        <div className={chartGrid}>
          <ChartCard title="New patients over time"><BarChart labels={labels} series={[{ name: "New", color: "#141413", values: buckets.map((b) => db.patients.filter((p) => inRange(p.registeredOn, b)).length) }]} /></ChartCard>
          <ChartCard title="Patient source" hint="New patients in this period"><BreakdownBars items={groupTotals(newPatients, (p) => p.source)} /></ChartCard>
        </div>
      </>)}

      {report === "Appointments" && (<>
        <div className={statGrid}><StatCard accent label="Total appointments" value={appointments.length} /><StatCard label="Completed" value={count("Completed")} /><StatCard label="Cancelled" value={count("Cancelled")} /><StatCard label="No-show" value={count("No-show")} /></div>
        <div className={chartGrid}>
          <ChartCard title="Appointment trends"><BarChart labels={labels} series={[{ name: "All", color: "#d9d6ce", values: buckets.map((b) => db.appointments.filter((a) => inRange(a.date, b)).length) }, { name: "Completed", color: "#141413", values: buckets.map((b) => db.appointments.filter((a) => inRange(a.date, b) && a.status === "Completed").length) }]} /></ChartCard>
          <ChartCard title="Status mix"><BreakdownBars items={groupTotals(appointments, (a) => a.status)} /></ChartCard>
          <ChartCard title="Appointment types"><BreakdownBars items={groupTotals(appointments, (a) => a.type)} /></ChartCard>
        </div>
      </>)}

      {report === "Doctors" && (<>
        <div className={chartGrid}>
          <ChartCard title="Appointments per doctor"><BreakdownBars items={doctors.filter((d) => d.appointments).map((d) => ({ label: d.doctor.name, value: d.appointments })).sort((a, b) => b.value - a.value)} /></ChartCard>
          <ChartCard title="Revenue per doctor"><BreakdownBars format={data.money} items={doctors.filter((d) => d.revenue).map((d) => ({ label: d.doctor.name, value: d.revenue })).sort((a, b) => b.value - a.value)} /></ChartCard>
        </div>
        <Card className="mt-2">
          <CardTitle title="Doctor performance" hint="Utilization = booked minutes ÷ scheduled minutes in the period, using current schedules" action={<Btn small icon="download" disabled={!doctors.length} onClick={() => downloadCsv("clinicflow-doctor-report.csv", ["Doctor", "Appointments", "Patients", "Revenue", "Utilization %"], doctors.map((d) => [d.doctor.name, d.appointments, d.patients, d.revenue, d.utilization]))}>Export CSV</Btn>} />
          <DataTable label="Doctor performance" rows={doctors} empty={<EmptyState title="No doctors yet" />} columns={[
            { header: "Doctor", cell: (d) => <a className="font-semibold underline underline-offset-2" href={`/app/doctors/${d.id}`}>{d.doctor.name}</a>, sort: (d) => d.doctor.name },
            { header: "Appointments", align: "right", cell: (d) => d.appointments, sort: (d) => d.appointments },
            { header: "Patients", align: "right", cell: (d) => d.patients, sort: (d) => d.patients },
            { header: "Revenue", align: "right", cell: (d) => data.money(d.revenue), sort: (d) => d.revenue },
            { header: "Utilization", align: "right", cell: (d) => `${d.utilization}%`, sort: (d) => d.utilization },
          ]} />
        </Card>
      </>)}

      {report === "Financial" && (<>
        <div className={statGrid}><StatCard accent label="Revenue" value={data.money(finance.revenue)} /><StatCard label="Expenses" value={data.money(finance.expenses)} /><StatCard label="Net income" value={`${finance.net < 0 ? "−" : ""}${data.money(Math.abs(finance.net))}`} /><StatCard label="Outstanding payments" value={data.money(finance.outstanding)} note={`All time: ${data.money(outstandingFor(db, db.appointments))}`} /></div>
        <div className={chartGrid}>
          <ChartCard title="Revenue vs expenses"><BarChart labels={labels} format={data.money} series={[{ name: "Revenue", color: "#141413", values: buckets.map((b) => revenueIn(db, b)) }, { name: "Expenses", color: "#a9c93f", values: buckets.map((b) => expensesIn(db, b)) }]} /></ChartCard>
          <ChartCard title="Payment methods"><BreakdownBars format={data.money} items={groupTotals(finance.payments, (p) => p.method, (p) => p.amount)} /></ChartCard>
          <ChartCard title="Expense categories"><BreakdownBars format={data.money} items={groupTotals(db.expenses.filter((e) => inRange(e.date, range)), (e) => e.category, (e) => e.amount)} /></ChartCard>
        </div>
      </>)}

      {report === "Instagram Growth" && (<>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-5"><StatCard label="Incoming leads" value={stats.total} note="Demo data" /><StatCard label="Leads contacted" value={contacted} /><StatCard label="Appointments from Instagram" value={fromInstagram.length} note="Booked for converted leads" /><StatCard label="Converted to patients" value={stats.converted} /><StatCard accent label="Conversion rate" value={`${stats.conversionRate}%`} note="Of leads received in period" /></div>
        <div className={chartGrid}>
          <ChartCard title="Leads over time"><BarChart labels={labels} series={[{ name: "Received", color: "#d9d6ce", values: buckets.map((b) => db.leads.filter((l) => inRange(l.receivedAt, b)).length) }, { name: "Converted", color: "#141413", values: buckets.map((b) => db.leads.filter((l) => inRange(l.receivedAt, b) && l.patientId).length) }]} /></ChartCard>
          <ChartCard title="Leads by status"><BreakdownBars items={groupTotals(leads, (l) => l.status)} /></ChartCard>
          <ChartCard title="Leads by source"><BreakdownBars items={groupTotals(leads, (l) => l.source)} /></ChartCard>
        </div>
      </>)}
    </>
  );
}
