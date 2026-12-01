import { useState, type ReactNode } from "react";
import { deleteExpense } from "../../services/mockBackend/expenseService";
import { deletePayment, paymentState } from "../../services/mockBackend/paymentService";
import { bucketsBetween, chartBounds, expensesIn, financeSummary, groupTotals, inRange, rangeFor, revenueIn } from "../../services/mockBackend/reportService";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, type Appointment, type Expense, type Payment } from "../../services/mockBackend/types";
import { sum } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { downloadCsv } from "../files";
import { DataTable, NoMatches } from "../ui/DataTable";
import { BarChart, BreakdownBars } from "../ui/charts";
import { Drawer, useAction, useConfirm } from "../ui/overlays";
import { RangeFilter } from "../ui/RangeFilter";
import { Btn, Card, CardTitle, ChartCard, EmptyState, Facts, FilterDropdown, PageHeader, Person, SearchBar, StatCard, StatusBadge, Tabs, Toolbar } from "../ui/ui";
import { useData } from "../useData";

export function Finance() {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const [range, setRange] = useState(() => rangeFor("Last 30 Days", today));
  const s = financeSummary(db, range);
  const bounds = chartBounds(db, range);
  const buckets = bucketsBetween(bounds.from, bounds.to);
  const methods = PAYMENT_METHODS.map((m, i) => ({ name: m, color: ["#141413", "#a9c93f", "#8d897f", "#dcd9d1"][i], values: buckets.map((b) => sum(s.payments.filter((p) => p.method === m && inRange(p.date, b)), (p) => p.amount)) }));

  return (
    <>
      <PageHeader title="Financial Overview" description={range.preset === "All Time" ? "All recorded activity" : `${data.date(range.from)} – ${data.date(range.to)}`}
        actions={<><Btn onClick={() => open({ kind: "expense" })}>Add Expense</Btn><Btn variant="primary" onClick={() => open({ kind: "payment" })}>Record Payment</Btn></>} />
      <RangeFilter value={range} onChange={setRange} today={today} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard accent label="Total Revenue" value={data.money(s.revenue)} note="Patient payments recorded in this period" />
        <StatCard label="Payments Collected" value={s.payments.length} note={`transactions · average ${data.money(s.payments.length ? s.revenue / s.payments.length : 0)}`} />
        <StatCard label="Outstanding Receivables" value={data.money(s.outstanding)} note="Unpaid on completed visits dated in this period" />
        <StatCard label="Total Expenses" value={data.money(s.expenses)} />
        <StatCard label="Net Income" value={`${s.net < 0 ? "−" : ""}${data.money(Math.abs(s.net))}`} note="Revenue − expenses" />
      </div>
      <div className="mt-2 grid grid-cols-1 gap-2 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title="Revenue over time" hint="Revenue and expenses">
          <BarChart labels={buckets.map((b) => b.label)} format={data.money} height={240} series={[{ name: "Revenue", color: "#141413", values: buckets.map((b) => revenueIn(db, b)) }, { name: "Expenses", color: "#a9c93f", values: buckets.map((b) => expensesIn(db, b)) }]} />
        </ChartCard>
        <ChartCard title="Expense breakdown"><BreakdownBars format={data.money} items={groupTotals(db.expenses.filter((e) => inRange(e.date, range)), (e) => e.category, (e) => e.amount)} /></ChartCard>
        <ChartCard className="xl:col-span-2" title="Payment trends" hint="Collected by method"><BarChart labels={buckets.map((b) => b.label)} format={data.money} series={methods} /></ChartCard>
        <ChartCard title="Payment methods"><BreakdownBars format={data.money} items={groupTotals(s.payments, (p) => p.method, (p) => p.amount)} /></ChartCard>
      </div>
    </>
  );
}

export function PaymentTable({ rows, hidePatient, empty, resetKey }: { rows: Payment[]; hidePatient?: boolean; empty: ReactNode; resetKey?: string }) {
  const data = useData();
  const { open } = useDialogs();
  const confirm = useConfirm();
  const { run } = useAction();
  const [viewing, setViewing] = useState("");
  const appt = (p: Payment) => data.db.appointments.find((a) => a.id === p.appointmentId);
  const state = (p: Payment) => { const a = appt(p); return a ? paymentState(a, data.paid.get(a.id) ?? 0) : "Paid"; };
  const view = data.db.payments.find((p) => p.id === viewing);
  return (
    <>
      <DataTable<Payment> label="Payments" rows={rows} empty={empty} resetKey={resetKey} initialSort={{ column: "Date", desc: true }} onRowClick={(p) => setViewing(p.id)}
        columns={[
          { header: "Transaction", cell: (p) => <button type="button" className="font-medium underline underline-offset-2" onClick={() => setViewing(p.id)}>{p.id}</button>, sort: (p) => p.id },
          ...(hidePatient ? [] : [{ header: "Patient", cell: (p: Payment) => <Person name={data.patientName(p.patientId)} />, sort: (p: Payment) => data.patientName(p.patientId) }]),
          { header: "Appointment", cell: (p) => <button type="button" className="underline underline-offset-2" onClick={() => open({ kind: "appointment", id: p.appointmentId })}>{p.appointmentId}</button> },
          { header: "Doctor", cell: (p) => data.doctorName(appt(p)?.doctorId ?? ""), sort: (p) => data.doctorName(appt(p)?.doctorId ?? "") },
          { header: "Amount", align: "right", cell: (p) => <b className="whitespace-nowrap">{data.money(p.amount)}</b>, sort: (p) => p.amount },
          { header: "Method", cell: (p) => p.method, sort: (p) => p.method },
          { header: "Date", cell: (p) => <span className="whitespace-nowrap">{data.date(p.date)}</span>, sort: (p) => p.date + p.id },
          { header: "Appt. balance", cell: (p) => <StatusBadge status={state(p)} /> },
        ]} />
      {view && (
        <Drawer title={`Payment ${view.id}`} onClose={() => setViewing("")} footer={<>
          <Btn variant="ghost" className="mr-auto text-[#97201a]" onClick={async () => { if (await confirm({ title: "Delete this payment?", message: `${data.money(view.amount)} will be removed from revenue and the balance will reopen.`, confirmLabel: "Delete payment", danger: true }) && (await run(() => deletePayment(view.id), "Payment deleted."))) setViewing(""); }}>Delete</Btn>
          <Btn variant="primary" onClick={() => { setViewing(""); open({ kind: "payment", id: view.id }); }}>Edit payment</Btn>
        </>}>
          <Facts items={[["Patient", <a className="underline" href={`/app/patients/${view.patientId}`}>{data.patientName(view.patientId)}</a>], ["Appointment", view.appointmentId], ["Doctor", data.doctorName(appt(view)?.doctorId ?? "")], ["Amount", data.money(view.amount)], ["Method", view.method], ["Date", data.date(view.date)], ["Appointment balance", <StatusBadge status={state(view)} />], ["Notes", view.notes]]} />
        </Drawer>
      )}
    </>
  );
}

const PAY_TABS = ["Transactions", "Open balances"] as const;

export function Payments() {
  const data = useData();
  const { db } = data;
  const { open } = useDialogs();
  const [tab, setTab] = useState<(typeof PAY_TABS)[number]>(new URLSearchParams(window.location.search).get("tab") === "Open balances" ? "Open balances" : "Transactions");
  const [q, setQ] = useState("");
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [doctor, setDoctor] = useState("");
  const byId = new Map(db.appointments.map((a) => [a.id, a]));
  const matches = (patientId: string, extra: string) => `${data.patientName(patientId)} ${extra}`.toLowerCase().includes(q.trim().toLowerCase());
  const stateOf = (a?: Appointment) => (a ? paymentState(a, data.paid.get(a.id) ?? 0) : "Paid");

  const transactions = db.payments.filter((p) => matches(p.patientId, `${p.id} ${p.appointmentId}`) && (!method || p.method === method) && (!status || stateOf(byId.get(p.appointmentId)) === status) && (!doctor || byId.get(p.appointmentId)?.doctorId === doctor));
  const balances = db.appointments.filter((a) => a.status === "Completed" && a.fee > (data.paid.get(a.id) ?? 0) && matches(a.patientId, a.id) && (!status || stateOf(a) === status) && (!doctor || a.doctorId === doctor));

  const exportRows = () => tab === "Transactions"
    ? downloadCsv("clinicflow-payments.csv", ["Transaction", "Patient", "Appointment", "Doctor", "Amount", "Currency", "Method", "Date", "Appointment balance"], transactions.map((p) => [p.id, data.patientName(p.patientId), p.appointmentId, data.doctorName(byId.get(p.appointmentId)?.doctorId ?? ""), p.amount, db.settings.clinic.currency, p.method, p.date, stateOf(byId.get(p.appointmentId))]))
    : downloadCsv("clinicflow-balances.csv", ["Appointment", "Patient", "Doctor", "Date", "Fee", "Paid", "Due", "Status"], balances.map((a) => [a.id, data.patientName(a.patientId), data.doctorName(a.doctorId), a.date, a.fee, data.paid.get(a.id) ?? 0, a.fee - (data.paid.get(a.id) ?? 0), stateOf(a)]));

  return (
    <>
      <PageHeader title="Payments" description={tab === "Transactions" ? `${transactions.length} transactions · ${data.money(sum(transactions, (p) => p.amount))}` : `${balances.length} balances · ${data.money(sum(balances, (a) => a.fee - (data.paid.get(a.id) ?? 0)))} due`}
        actions={<><Btn icon="download" onClick={exportRows} disabled={!(tab === "Transactions" ? transactions : balances).length}>Export CSV</Btn><Btn variant="primary" icon="plus" onClick={() => open({ kind: "payment" })}>Record Payment</Btn></>} />
      <div className="mb-2"><Tabs label="Payment view" tabs={PAY_TABS} value={tab} onChange={(t) => { setTab(t); setStatus(""); }} /></div>
      <Card>
        <Toolbar>
          <SearchBar value={q} onChange={setQ} placeholder="Search patient or ID" />
          {tab === "Transactions" && <FilterDropdown label="Method" value={method} onChange={setMethod} options={PAYMENT_METHODS} />}
          <FilterDropdown label="Payment status" value={status} onChange={setStatus} options={tab === "Transactions" ? ["Paid", "Partial"] : ["Partial", "Unpaid"]} />
          <FilterDropdown label="Doctor" value={doctor} onChange={setDoctor} options={data.doctorOptions} />
        </Toolbar>
        {tab === "Transactions" ? (
          <PaymentTable rows={transactions} resetKey={q + method + status + doctor} empty={db.payments.length ? <NoMatches /> : <EmptyState title="No payments recorded" />} />
        ) : (
          <DataTable<Appointment> label="Open balances" rows={balances} resetKey={q + status + doctor} initialSort={{ column: "Date", desc: true }} onRowClick={(a) => open({ kind: "appointment", id: a.id })} empty={<EmptyState title="No open balances" text="Every completed visit that matches is fully paid." />}
            columns={[
              { header: "Appointment", cell: (a) => a.id, sort: (a) => a.id },
              { header: "Patient", cell: (a) => <Person name={data.patientName(a.patientId)} />, sort: (a) => data.patientName(a.patientId) },
              { header: "Doctor", cell: (a) => data.doctorName(a.doctorId) },
              { header: "Date", cell: (a) => data.date(a.date), sort: (a) => a.date },
              { header: "Fee", align: "right", cell: (a) => data.money(a.fee) },
              { header: "Due", align: "right", cell: (a) => <b>{data.money(a.fee - (data.paid.get(a.id) ?? 0))}</b>, sort: (a) => a.fee - (data.paid.get(a.id) ?? 0) },
              { header: "Status", cell: (a) => <StatusBadge status={stateOf(a)} /> },
              { header: "Action", cell: (a) => <Btn small variant="accent" onClick={() => open({ kind: "payment", appointmentId: a.id })}>Record Payment</Btn> },
            ]} />
        )}
      </Card>
    </>
  );
}

export function Expenses() {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const confirm = useConfirm();
  const { run } = useAction();
  const [range, setRange] = useState(() => rangeFor("All Time", today));
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const rows = db.expenses.filter((e) => inRange(e.date, range) && (!category || e.category === category) && `${e.name} ${e.description}`.toLowerCase().includes(q.trim().toLowerCase()));
  const remove = async (e: Expense) => { if (await confirm({ title: "Delete expense?", message: `${e.name} · ${data.money(e.amount)}. This can’t be undone.`, confirmLabel: "Delete expense", danger: true })) await run(() => deleteExpense(e.id), "Expense deleted."); };

  return (
    <>
      <PageHeader title="Expenses" description={`${rows.length} expenses · ${data.money(sum(rows, (e) => e.amount))}`}
        actions={<><Btn icon="download" disabled={!rows.length} onClick={() => downloadCsv("clinicflow-expenses.csv", ["Name", "Category", "Amount", "Currency", "Date", "Method", "Description"], rows.map((e) => [e.name, e.category, e.amount, db.settings.clinic.currency, e.date, e.method, e.description]))}>Export CSV</Btn><Btn variant="primary" icon="plus" onClick={() => open({ kind: "expense" })}>Add Expense</Btn></>} />
      <RangeFilter value={range} onChange={setRange} today={today} />
      <div className="grid grid-cols-1 gap-2 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <Toolbar><SearchBar value={q} onChange={setQ} placeholder="Search expenses" /><FilterDropdown label="Category" value={category} onChange={setCategory} options={EXPENSE_CATEGORIES} /></Toolbar>
          <DataTable<Expense> label="Expenses" rows={rows} resetKey={q + category + range.from + range.to} initialSort={{ column: "Date", desc: true }} onRowClick={(e) => open({ kind: "expense", id: e.id })}
            empty={db.expenses.length ? <NoMatches /> : <EmptyState title="No expenses yet" />}
            columns={[
              { header: "Expense", cell: (e) => <span className="font-semibold">{e.name}</span>, sort: (e) => e.name },
              { header: "Category", cell: (e) => e.category, sort: (e) => e.category },
              { header: "Amount", align: "right", cell: (e) => <b className="whitespace-nowrap">{data.money(e.amount)}</b>, sort: (e) => e.amount },
              { header: "Date", cell: (e) => <span className="whitespace-nowrap">{data.date(e.date)}</span>, sort: (e) => e.date },
              { header: "Method", cell: (e) => e.method },
              { header: "Actions", cell: (e) => <span className="inline-flex gap-1"><Btn small onClick={() => open({ kind: "expense", id: e.id })}>Edit</Btn><Btn small onClick={() => remove(e)}>Delete</Btn></span> },
            ]} />
        </Card>
        <Card className="self-start"><CardTitle title="By category" /><BreakdownBars format={data.money} items={groupTotals(rows, (e) => e.category, (e) => e.amount)} /></Card>
      </div>
    </>
  );
}
