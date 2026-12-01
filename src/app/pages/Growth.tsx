import { Fragment, useEffect, useState } from "react";
import { addDemoReply, conversations, markRead } from "../../services/mockBackend/inboxService";
import { leadStats, setLeadStatus, assignLead, simulateInquiry } from "../../services/mockBackend/leadService";
import { saveSettings } from "../../services/mockBackend/settingsService";
import { LEAD_SOURCES, LEAD_STATUSES, type IntegrationSettings, type Lead, type LeadStatus } from "../../services/mockBackend/types";
import { formatStamp } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { LeadPanel } from "../drawers";
import { downloadCsv } from "../files";
import { DataTable, NoMatches } from "../ui/DataTable";
import { useAction } from "../ui/overlays";
import { Btn, Card, CardTitle, EmptyState, FilterDropdown, FormField, FormGrid, Icon, Input, Notice, PageHeader, PatientAvatar, Person, SearchBar, Select, StatCard, StatusBadge, Textarea, Toggle, Toolbar } from "../ui/ui";
import { useData } from "../useData";

const MockNotice = () => <Notice tone="demo"><b>Demo data.</b> Instagram isn’t connected. These inquiries and messages are mock records until the Zernio integration is set up.</Notice>;

export function InstagramLeads() {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const { busy, run } = useAction();
  const params = new URLSearchParams(window.location.search);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [staff, setStaff] = useState("");
  const [source, setSource] = useState("");
  const [due, setDue] = useState(params.get("filter") === "due");
  const stats = leadStats(db.leads);

  const rows = db.leads.filter((l) => `${l.name} ${l.username} ${l.inquiry}`.toLowerCase().includes(q.trim().toLowerCase()) &&
    (!status || l.status === status) && (!staff || (staff === "none" ? !l.staffId : l.staffId === staff)) && (!source || l.source === source) &&
    (!due || (!!l.followUpDate && l.followUpDate <= today && !l.patientId && l.status !== "Lost")));

  const change = (l: Lead, next: LeadStatus) => next === "Converted to Patient" ? open({ kind: "patient", leadId: l.id }) : void run(() => setLeadStatus(l.id, next), `Lead marked ${next}.`);

  return (
    <>
      <PageHeader title="Instagram Leads" description="Potential patient inquiries"
        actions={<><Btn icon="download" disabled={!rows.length} onClick={() => downloadCsv("clinicflow-leads.csv", ["Name", "Username", "Inquiry", "Received", "Source", "Assigned", "Status", "Follow-up"], rows.map((l) => [l.name, l.username, l.inquiry, l.receivedAt, l.source, data.staffName(l.staffId), l.status, l.followUpDate]))}>Export CSV</Btn><Btn variant="primary" icon="plus" onClick={() => open({ kind: "newLead" })}>Add lead</Btn></>} />
      <MockNotice />
      <div className="my-2 grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total Leads" value={stats.total} /><StatCard label="New Leads" value={stats.fresh} /><StatCard label="Contacted" value={stats.contacted} />
        <StatCard label="Converted" value={stats.converted} /><StatCard label="Lost" value={stats.lost} /><StatCard accent label="Conversion Rate" value={`${stats.conversionRate}%`} note="Converted ÷ all leads" />
      </div>
      <Card>
        <Toolbar>
          <SearchBar value={q} onChange={setQ} placeholder="Search name, username or inquiry" />
          <FilterDropdown label="Status" value={status} onChange={setStatus} options={LEAD_STATUSES} />
          <FilterDropdown label="Staff" value={staff} onChange={setStaff} options={[{ value: "none", label: "Unassigned" }, ...data.staffOptions]} />
          <FilterDropdown label="Source" value={source} onChange={setSource} options={[...LEAD_SOURCES, "Unknown"]} />
          <label className="flex items-center gap-1.5 text-xs font-medium"><input type="checkbox" className="accent-ink" checked={due} onChange={(e) => setDue(e.target.checked)} />Follow-up due</label>
        </Toolbar>
        <DataTable<Lead> label="Instagram leads" rows={rows} resetKey={q + status + staff + source + due} initialSort={{ column: "Received", desc: true }} onRowClick={(l) => open({ kind: "lead", id: l.id })}
          empty={db.leads.length ? <NoMatches /> : <EmptyState title="No leads yet" text="Add one manually, or simulate an inquiry from the integration page." />}
          columns={[
            { header: "Name", cell: (l) => <button type="button" onClick={() => open({ kind: "lead", id: l.id })}><Person name={l.name} sub={`@${l.username}`} /></button>, sort: (l) => l.name },
            { header: "Profile", cell: () => <span className="text-[11px] text-ink/40" title="Available after the integration is connected">Not linked</span> },
            { header: "Inquiry", cell: (l) => <span className="block max-w-[230px] truncate" title={l.inquiry}>{l.inquiry}</span> },
            { header: "Received", cell: (l) => <span className="whitespace-nowrap">{formatStamp(l.receivedAt)}</span>, sort: (l) => l.receivedAt },
            { header: "Source", cell: (l) => l.source, sort: (l) => l.source },
            { header: "Assigned", sort: (l) => data.staffName(l.staffId), cell: (l) => <select aria-label={`Assign ${l.name}`} disabled={busy} value={l.staffId} onChange={(e) => run(() => assignLead(l.id, e.target.value), "Lead assignment saved.")} className="max-w-[140px] rounded-lg bg-paper px-2 py-1 text-xs"><option value="">Unassigned</option>{db.staff.filter((s) => s.status === "Active" || s.id === l.staffId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select> },
            { header: "Status", sort: (l) => l.status, cell: (l) => l.patientId ? <StatusBadge status={l.status} /> : <select aria-label={`Status of ${l.name}`} disabled={busy} value={l.status} onChange={(e) => change(l, e.target.value as LeadStatus)} className="max-w-[150px] rounded-full bg-paper px-2 py-1 text-xs font-medium">{LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}</select> },
          ]} />
      </Card>
    </>
  );
}

export function Inbox() {
  const { db } = useData();
  const { run, busy } = useAction();
  const [selected, setSelected] = useState(() => new URLSearchParams(window.location.search).get("lead") ?? "");
  const [pane, setPane] = useState<"list" | "chat" | "info">(selected ? "chat" : "list");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [reply, setReply] = useState("");
  const all = conversations(db);
  const list = all.filter((l) => `${l.name} ${l.username}`.toLowerCase().includes(q.toLowerCase()) && (!status || l.status === status));
  const lead = db.leads.find((l) => l.id === selected) ?? (window.innerWidth >= 768 ? list[0] : undefined);

  // Opening a conversation (not just auto-showing it) marks it read.
  useEffect(() => { if (selected) markRead(selected); }, [selected, lead?.messages.length]);

  const choose = (id: string) => { setSelected(id); setPane("chat"); setReply(""); };

  return (
    <>
      <PageHeader title="Lead Inbox" description="Simulated conversations" />
      <MockNotice />
      <div className="mt-2 grid min-h-[560px] grid-cols-1 gap-2 md:h-[calc(100dvh-245px)] md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_320px]">
        <section aria-label="Conversations" className={`min-h-0 flex-col rounded-3xl bg-white p-2 md:flex ${pane === "list" ? "flex" : "hidden"}`}>
          <div className="space-y-1.5 p-1"><Input type="search" aria-label="Search conversations" placeholder="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} /><Select aria-label="Filter by status" placeholder="All statuses" options={LEAD_STATUSES} value={status} onChange={(e) => setStatus(e.target.value)} /></div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {list.map((l) => {
              const last = l.messages.at(-1);
              return (
                <li key={l.id}>
                  <button type="button" aria-current={lead?.id === l.id} onClick={() => choose(l.id)} className={`flex w-full gap-2.5 rounded-2xl p-2.5 text-left ${lead?.id === l.id ? "bg-paper" : "hover:bg-paper/60"}`}>
                    <PatientAvatar name={l.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><span className={`truncate text-[13px] ${l.unread ? "font-bold" : "font-semibold"}`}>{l.name}</span>{l.unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#7fa30c]" aria-label="Unread" />}</span>
                      <span className="block truncate text-[11px] text-ink/45">@{l.username}</span>
                      <span className={`block truncate text-xs ${l.unread ? "font-medium" : "text-ink/60"}`}>{last?.text ?? l.inquiry}</span>
                      <span className="mt-1 flex items-center justify-between gap-1"><StatusBadge status={l.status} /><span className="shrink-0 text-[10px] text-ink/40">{formatStamp(last?.at ?? l.receivedAt)}</span></span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!list.length && <EmptyState title="No conversations" />}
        </section>

        <section aria-label="Conversation" className={`min-h-[520px] min-w-0 flex-col rounded-3xl bg-white md:flex md:min-h-0 ${pane === "chat" ? "flex" : "hidden"} ${pane === "info" ? "md:!hidden xl:!flex" : ""}`}>
          {lead ? (
            <>
              <header className="flex items-center gap-2 border-b border-ink/8 p-3">
                <Btn small className="md:hidden" aria-label="Back to conversations" onClick={() => setPane("list")}><Icon name="left" className="h-3.5 w-3.5" /></Btn>
                <div className="min-w-0 flex-1"><Person name={lead.name} sub={`@${lead.username} · mock conversation`} /></div>
                <StatusBadge status={lead.status} />
                <Btn small className="xl:hidden" onClick={() => setPane("info")}>Details</Btn>
              </header>
              <ol className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                {lead.messages.map((m) => (
                  <li key={m.id} className={`max-w-[82%] ${m.from === "clinic" ? "ml-auto text-right" : ""}`}>
                    <p className={`inline-block whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2.5 text-left text-[13px] ${m.from === "clinic" ? "rounded-br-md bg-ink text-white" : "rounded-bl-md bg-mist"}`}>{m.text}</p>
                    <p className="mt-0.5 text-[10px] text-ink/40">{formatStamp(m.at)}</p>
                  </li>
                ))}
              </ol>
              <form className="border-t border-ink/8 p-3" onSubmit={async (e) => { e.preventDefault(); if (await run(() => addDemoReply(lead.id, reply), "Saved to the demo thread. Nothing was sent to Instagram.")) { setReply(""); setSelected(lead.id); } }}>
                <Textarea aria-label="Demo reply" rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Draft a reply (demo only, not delivered)" />
                <div className="mt-2 flex items-center justify-between gap-2"><span className="text-[11px] text-ink/50">Replies are not sent</span><Btn type="submit" variant="primary" small loading={busy} disabled={!reply.trim()}>Save demo reply</Btn></div>
              </form>
            </>
          ) : <div className="m-auto p-6"><EmptyState title="Select a conversation" /></div>}
        </section>

        <aside aria-label="Lead information" className={`min-h-0 overflow-y-auto rounded-3xl bg-white p-4 xl:block ${pane === "info" ? "block" : "hidden"}`}>
          {pane === "info" && <Btn small className="mb-3 xl:hidden" onClick={() => setPane("chat")}>← Back to conversation</Btn>}
          {lead ? <LeadPanel key={lead.id + lead.followUpDate} lead={lead} /> : <EmptyState title="No lead selected" />}
        </aside>
      </div>
    </>
  );
}

const WORKFLOW = ["Instagram DM / Comment", "Zernio Automation", "ClinicFlow Lead Inbox", "Staff Follow-up", "Appointment Booking", "Patient Registration"];

export function InstagramIntegration() {
  const data = useData();
  const { db } = data;
  const { busy, run } = useAction();
  const [settings, setSettings] = useState<IntegrationSettings>(db.settings.integration);
  const [message, setMessage] = useState("");
  const dirty = JSON.stringify(settings) !== JSON.stringify(db.settings.integration);
  useEffect(() => setSettings(db.settings.integration), [JSON.stringify(db.settings.integration)]);
  const set = <K extends keyof IntegrationSettings>(k: K, v: IntegrationSettings[K]) => setSettings((s) => ({ ...s, [k]: v }));

  return (
    <>
      <PageHeader title="Instagram Integration" description="Zernio setup · not connected" />
      <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
        <section className="rounded-3xl bg-ink p-5 text-white sm:p-7 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-lime"><Icon name="instagram" className="h-6 w-6" /></span>
            <StatusBadge status="Not Connected" />
          </div>
          <h2 className="mt-5 text-3xl font-medium tracking-[-0.04em]">Instagram Lead Capture</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/70">Capture incoming Instagram inquiries and organize potential patients directly inside ClinicFlow.</p>
          <p className="mt-3 text-[11px] text-white/45">Possible states: Not Connected · Setup Incomplete · Connected · Connection Error. What gets captured will depend on the connected account and supported Zernio capabilities.</p>
        </section>

        <Card>
          <CardTitle title="Step 1 — Connect Instagram" />
          <Btn variant="primary" icon="instagram" onClick={() => setMessage("Instagram integration is not configured yet. Zernio credentials and connection settings will be added later.")}>Connect Instagram Account</Btn>
          <div aria-live="polite">{message && <div className="rise mt-3"><Notice tone="demo">{message}</Notice></div>}</div>
        </Card>

        <Card>
          <CardTitle title="Step 2 — Zernio Configuration" hint="Demo-only placeholders" />
          <FormGrid>
            <FormField label="Zernio API Key" hint="Not accepted here. Add it on your server later."><Input disabled value="" placeholder="Server-side only" /></FormField>
            <FormField label="Instagram Account (mock label)" hint="A name only. Nothing is verified."><Input value={settings.mockAccountLabel} onChange={(e) => set("mockAccountLabel", e.target.value)} placeholder="@yourclinic" /></FormField>
            <FormField label="Webhook URL" hint="Placeholder. No endpoint exists yet." wide><Input readOnly value="https://your-backend.example.com/webhooks/zernio" /></FormField>
            <FormField label="Connection Status" wide><Input readOnly value="Not Connected" /></FormField>
          </FormGrid>
        </Card>

        <Card className="xl:col-span-2">
          <CardTitle title="Step 3 — Lead Capture Workflow" hint="Planned flow" />
          <ol className="flex flex-col items-stretch gap-1 2xl:flex-row 2xl:items-center">
            {WORKFLOW.map((s, i) => (
              <Fragment key={s}>
                <li className={`flex-1 rounded-2xl px-3 py-3 text-center text-xs font-semibold ${i === 2 ? "bg-lime" : "bg-paper"}`}>{s}</li>
                {i < WORKFLOW.length - 1 && <li aria-hidden="true" className="text-center text-ink/40 2xl:-rotate-90">↓</li>}
              </Fragment>
            ))}
          </ol>
        </Card>

        <Card>
          <CardTitle title="Integration Settings" hint="Saved to demo storage" />
          <div className="divide-y divide-ink/8">
            <Toggle label="Automatically create lead from new inquiry" checked={settings.autoCreate} onChange={(v) => set("autoCreate", v)} />
            <Toggle label="Notify staff when new leads arrive" hint="In-app notification. Also requires New Instagram lead in notification settings." checked={settings.notifyStaff} onChange={(v) => set("notifyStaff", v)} />
            <Toggle label="Lead source tracking" checked={settings.sourceTracking} onChange={(v) => set("sourceTracking", v)} />
            <Toggle label="Auto-create follow-up task" hint="Sets a follow-up for the next day" checked={settings.autoFollowUp} onChange={(v) => set("autoFollowUp", v)} />
          </div>
          <div className="mt-2"><FormGrid>
            <FormField label="Default lead status"><Select options={["New", "Contacted", "Follow-up"]} value={settings.defaultStatus} onChange={(e) => set("defaultStatus", e.target.value as LeadStatus)} /></FormField>
            <FormField label="Assign incoming leads to"><Select options={data.staffOptions} placeholder="Unassigned" value={settings.assignStaffId} onChange={(e) => set("assignStaffId", e.target.value)} /></FormField>
          </FormGrid></div>
          <Btn variant="primary" className="mt-4" loading={busy} disabled={!dirty} onClick={() => run(() => saveSettings("integration", settings), "Integration settings saved.")}>Save settings</Btn>
          <div className="mt-4 rounded-2xl border border-dashed border-ink/20 p-3">
            <p className="text-[13px] font-semibold">Try your settings</p>
            <p className="mt-0.5 text-xs text-ink/55">Creates a fake inquiry locally using the saved settings. No Instagram or Zernio request is made.</p>
            <Btn small variant="accent" className="mt-2" disabled={busy || dirty} onClick={async () => {
              const result = await run(() => simulateInquiry());
              if (result) setMessage(result.value ? `Demo inquiry from ${result.value.name} added to the Lead Inbox.` : "Demo inquiry received but no lead was created because automatic creation is off.");
            }}>Simulate demo inquiry</Btn>
            {dirty && <p className="mt-1 text-[11px] text-ink/50">Save your changes first.</p>}
          </div>
        </Card>

        <Card>
          <CardTitle title="Integration Activity" hint="Demo Activity — not from Instagram" action={<a className="text-xs font-semibold underline" href="/app/instagram-leads">View leads</a>} />
          {db.activity.length ? <ul className="max-h-[520px] space-y-1.5 overflow-y-auto">{db.activity.map((a) => <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl bg-paper px-3 py-2.5 text-xs"><span><b className="mr-1.5 rounded bg-lime px-1.5 py-0.5 text-[10px]">DEMO</b>{a.text}</span><span className="shrink-0 text-[10px] text-ink/45">{formatStamp(a.at)}</span></li>)}</ul> : <EmptyState title="No demo activity yet" />}
        </Card>
      </div>
    </>
  );
}
