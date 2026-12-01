import { useState, type FormEvent, type ReactNode } from "react";
import { navigate } from "../../router";
import { resetDemoData, restoreSeedData, STORAGE_KEY } from "../../services/mockBackend/database";
import { restartOnboarding, saveSettings } from "../../services/mockBackend/settingsService";
import { CLINIC_TYPES, CURRENCIES, TIMEZONES, WEEKDAYS, type Database, type NotificationKind } from "../../services/mockBackend/types";
import { endDemoSession } from "../access";
import { resizeImage } from "../files";
import { useAction, useConfirm, useToast } from "../ui/overlays";
import { Btn, Card, CardTitle, FormField, FormGrid, Input, Notice, PageHeader, Select, StatusBadge, Tabs, Textarea, Toggle } from "../ui/ui";
import { useData } from "../useData";

const TABS = ["Clinic Profile", "Appointments", "Notifications", "Integrations", "Account", "Demo Data"] as const;

type Settings = Database["settings"];

/** A section with its own draft; nothing is stored until Save. */
function SettingsForm<K extends keyof Settings>({ section, title, children }: { section: K; title: string; children: (v: Settings[K], set: (patch: Partial<Settings[K]>) => void) => ReactNode }) {
  const { db } = useData();
  const { busy, run } = useAction();
  const [value, setValue] = useState<Settings[K]>(db.settings[section]);
  const dirty = JSON.stringify(value) !== JSON.stringify(db.settings[section]);
  return (
    <Card>
      <CardTitle title={title} />
      <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void run(() => saveSettings(section, value), "Settings saved."); }}>
        {children(value, (patch) => setValue((v) => ({ ...v, ...patch })))}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Btn type="submit" variant="primary" loading={busy} disabled={!dirty}>Save changes</Btn>
          {dirty && <><Btn onClick={() => setValue(db.settings[section])}>Discard</Btn><span className="text-xs text-ink/50">Unsaved changes</span></>}
        </div>
      </form>
    </Card>
  );
}

const NOTIFICATIONS: [NotificationKind, string][] = [["newPatient", "New patient"], ["newLead", "New Instagram lead"], ["appointmentBooked", "Appointment booked"], ["appointmentCancelled", "Appointment cancelled"], ["paymentReceived", "Payment received"], ["followUpReminder", "Follow-up reminder"]];

export function Settings() {
  const { db } = useData();
  const confirm = useConfirm();
  const toast = useToast();
  const requested = new URLSearchParams(window.location.search).get("tab");
  const [tab, setTab] = useState<(typeof TABS)[number]>(TABS.find((t) => t === requested) ?? "Clinic Profile");
  // Remounts the section forms after a data reset so drafts don't go stale.
  const [version, setVersion] = useState(0);

  const wipe = async (kind: "reset" | "restore") => {
    const ok = await confirm(kind === "reset"
      ? { title: "Reset demo data?", message: "Removes every patient, doctor, appointment, lead, payment, expense and staff record, and restores default settings. You’ll have an empty clinic.", confirmLabel: "Reset to empty", danger: true }
      : { title: "Restore seed data?", message: "Replaces everything, including your changes, with the original sample clinic.", confirmLabel: "Restore sample data", danger: true });
    if (!ok) return;
    try {
      if (kind === "reset") resetDemoData();
      else restoreSeedData();
      setVersion((v) => v + 1);
      toast(kind === "reset" ? "Demo data reset. The clinic is now empty." : "Sample data restored.");
    } catch (e) {
      toast((e as Error).message, true);
    }
  };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="mb-2"><Tabs label="Settings section" tabs={TABS} value={tab} onChange={setTab} /></div>
      <div className="max-w-4xl" key={version}>
        {tab === "Clinic Profile" && (
          <SettingsForm section="clinic" title="Clinic profile">{(v, set) => (
            <FormGrid>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                {v.logo ? <img src={v.logo} alt="Clinic logo" className="h-14 w-14 rounded-2xl bg-paper object-contain" /> : <span className="grid h-14 w-14 place-items-center rounded-2xl bg-paper text-xs text-ink/40">Logo</span>}
                <label className="text-xs font-medium">Upload logo<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block text-xs" onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { set({ logo: await resizeImage(f) }); } catch (err) { toast((err as Error).message, true); } }} /></label>
                {v.logo && <Btn small onClick={() => set({ logo: "" })}>Remove</Btn>}
              </div>
              <FormField label="Clinic name" required><Input value={v.name} onChange={(e) => set({ name: e.target.value })} /></FormField>
              <FormField label="Clinic type"><Select options={CLINIC_TYPES} value={v.type} onChange={(e) => set({ type: e.target.value })} /></FormField>
              <FormField label="Phone"><Input value={v.phone} onChange={(e) => set({ phone: e.target.value })} /></FormField>
              <FormField label="Email"><Input type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} /></FormField>
              <FormField label="Address" wide><Input value={v.address} onChange={(e) => set({ address: e.target.value })} /></FormField>
              <FormField label="Website" wide><Input type="url" value={v.website} onChange={(e) => set({ website: e.target.value })} /></FormField>
              <FormField label="Description" wide><Textarea value={v.description} onChange={(e) => set({ description: e.target.value })} /></FormField>
              <FormField label="Currency" hint="Changes the label only. Amounts aren’t converted."><Select options={CURRENCIES} value={v.currency} onChange={(e) => set({ currency: e.target.value })} /></FormField>
              <FormField label="Timezone" hint="Decides what counts as today."><Select options={TIMEZONES} value={v.timezone} onChange={(e) => set({ timezone: e.target.value })} /></FormField>
            </FormGrid>
          )}</SettingsForm>
        )}
        {tab === "Appointments" && (
          <SettingsForm section="appointments" title="Appointment settings">{(v, set) => (
            <FormGrid>
              <FormField label="Default appointment duration (min)" hint="Used for new doctors"><Input type="number" value={v.defaultDuration} onChange={(e) => set({ defaultDuration: Number(e.target.value) })} /></FormField>
              <FormField label="Buffer between appointments (min)"><Input type="number" min={0} value={v.buffer} onChange={(e) => set({ buffer: Number(e.target.value) })} /></FormField>
              <FormField label={`Default consultation fee (${db.settings.clinic.currency})`}><Input type="number" min={0} value={v.defaultFee} onChange={(e) => set({ defaultFee: Number(e.target.value) })} /></FormField>
              <FormField label="Booking window (days ahead)"><Input type="number" min={1} max={365} value={v.bookingWindowDays} onChange={(e) => set({ bookingWindowDays: Number(e.target.value) })} /></FormField>
              <FormField label="Clinic opens"><Input type="time" value={v.openTime} onChange={(e) => set({ openTime: e.target.value })} /></FormField>
              <FormField label="Clinic closes"><Input type="time" value={v.closeTime} onChange={(e) => set({ closeTime: e.target.value })} /></FormField>
              <fieldset className="sm:col-span-2"><legend className="mb-1.5 text-xs font-medium">Booking availability (working days)</legend>
                <div className="flex flex-wrap gap-1.5">{WEEKDAYS.map((d, i) => <label key={d} className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium ${v.workingDays[i] ? "bg-ink text-white" : "bg-paper"}`}><input type="checkbox" className="sr-only" checked={v.workingDays[i]} onChange={(e) => set({ workingDays: v.workingDays.map((x, j) => (j === i ? e.target.checked : x)) })} />{d}</label>)}</div>
              </fieldset>
              <FormField label="Cancellation policy" hint="Shown when staff cancel an appointment" wide><Textarea value={v.cancellationPolicy} onChange={(e) => set({ cancellationPolicy: e.target.value })} /></FormField>
            </FormGrid>
          )}</SettingsForm>
        )}
        {tab === "Notifications" && (
          <SettingsForm section="notifications" title="In-app notifications">{(v, set) => (
            <><Notice tone="demo">Demo mode: these control the bell menu only. No email, SMS or push messages are sent.</Notice>
              <div className="divide-y divide-ink/8">{NOTIFICATIONS.map(([k, label]) => <Toggle key={k} label={label} checked={v[k]} onChange={(on) => set({ [k]: on } as Partial<Settings["notifications"]>)} />)}</div></>
          )}</SettingsForm>
        )}
        {tab === "Integrations" && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Card><CardTitle title="Instagram / Zernio" action={<StatusBadge status="Not Connected" />} /><p className="mb-4 text-[13px] text-ink/60">Lead capture from Instagram into your Lead Inbox.</p><Btn variant="primary" onClick={() => navigate("/app/integrations/instagram")}>Open setup</Btn></Card>
            <Card><CardTitle title="Future integrations" /><p className="text-[13px] leading-relaxed text-ink/60">No other integrations are available in this demo, and none are connected.</p></Card>
          </div>
        )}
        {tab === "Account" && (
          <div className="space-y-2">
            <SettingsForm section="account" title="Profile and preferences">{(v, set) => (
              <FormGrid>
                <FormField label="Name"><Input value={v.name} onChange={(e) => set({ name: e.target.value })} /></FormField>
                <FormField label="Email"><Input type="email" value={v.email} onChange={(e) => set({ email: e.target.value })} /></FormField>
                <FormField label="Rows per table page"><Select options={["5", "10", "20", "50"]} value={String(v.pageSize)} onChange={(e) => set({ pageSize: Number(e.target.value) })} /></FormField>
                <FormField label="Default calendar view"><Select options={["month", "week", "day"]} value={v.calendarView} onChange={(e) => set({ calendarView: e.target.value as Settings["account"]["calendarView"] })} /></FormField>
              </FormGrid>
            )}</SettingsForm>
            <Card><CardTitle title="Session" hint="Demo Mode. You aren’t signed in to any account." /><Btn onClick={() => { endDemoSession(); navigate("/login"); }}>Log out of demo</Btn></Card>
          </div>
        )}
        {tab === "Demo Data" && (
          <div className="space-y-2">
            <Card>
              <CardTitle title="Demo controls" hint={`Stored in this browser under ${STORAGE_KEY}`} />
              <Notice tone="demo">Use fictional information only. Browser storage isn’t a secure place for real patient records.</Notice>
              <div className="mt-4 flex flex-wrap gap-2"><Btn variant="danger" onClick={() => wipe("reset")}>Reset Demo Data</Btn><Btn onClick={() => wipe("restore")}>Restore Seed Data</Btn></div>
              <p className="mt-2 text-xs text-ink/55"><b>Reset</b> gives you an empty clinic. <b>Restore</b> brings back the sample clinic.</p>
            </Card>
            <Card><CardTitle title="Onboarding preview" hint="What new clinics will see once signup is connected" /><div className="flex flex-wrap gap-2"><Btn variant="primary" onClick={() => navigate("/onboarding/clinic")}>{db.onboarding.completed || !db.onboarding.draft ? "Open onboarding" : "Resume onboarding"}</Btn><Btn onClick={() => { restartOnboarding(); navigate("/onboarding/clinic"); }}>Start onboarding over</Btn></div></Card>
          </div>
        )}
      </div>
    </>
  );
}
