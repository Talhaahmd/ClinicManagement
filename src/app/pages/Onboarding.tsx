import { useState } from "react";
import { LogoMark } from "../../components/brand";
import { navigate } from "../../router";
import { useDb } from "../../services/mockBackend/database";
import { finishOnboarding, freshDraft, onboardingStepError, restartOnboarding, saveOnboarding } from "../../services/mockBackend/settingsService";
import { CLINIC_TYPES, WEEKDAYS, type OnboardingDraft } from "../../services/mockBackend/types";
import { ScheduleEditor } from "../forms/ScheduleEditor";
import { useAction } from "../ui/overlays";
import { Btn, FormField, FormGrid, Icon, Input, Notice, Select } from "../ui/ui";

const STEPS = ["Clinic information", "First doctor", "Appointment settings", "Instagram setup", "Finish setup"];

export function Onboarding() {
  const db = useDb();
  const { busy, run } = useAction();
  const [done, setDone] = useState(false);
  const [draft, setDraft] = useState<OnboardingDraft>(() => db.onboarding.draft ?? freshDraft(db));
  const [step, setStep] = useState(() => (db.onboarding.completed && !db.onboarding.draft ? 1 : db.onboarding.step));
  const [error, setError] = useState("");

  /** Every change is saved, so a refresh resumes exactly here. */
  const update = (next: OnboardingDraft, nextStep = step) => {
    setDraft(next);
    setError("");
    saveOnboarding(nextStep, next);
  };
  const go = (to: number, patch: Partial<OnboardingDraft> = {}) => {
    const next = { ...draft, ...patch };
    if (to > step) {
      const problem = onboardingStepError(step, next);
      if (problem) return setError(problem);
    }
    setStep(to);
    update(next, to);
    window.scrollTo({ top: 0 });
  };
  const section = <K extends "clinic" | "doctor" | "hours">(key: K, patch: Partial<OnboardingDraft[K]>) => update({ ...draft, [key]: { ...draft[key], ...patch } });

  const finish = async (destination: string) => {
    setDone(true);
    if (await run(() => finishOnboarding(draft), "Clinic setup saved.")) navigate(destination);
    else setDone(false);
  };

  const checklist: [string, boolean, string][] = [
    ["Clinic profile", !onboardingStepError(1, draft), draft.clinic.name],
    ["First doctor", !draft.doctorSkipped && !onboardingStepError(2, draft), draft.doctorSkipped ? "Skipped" : draft.doctor.name],
    ["Appointment settings", !onboardingStepError(3, draft), `${draft.hours.defaultDuration} min · ${draft.hours.openTime}–${draft.hours.closeTime}`],
    ["Instagram lead capture", false, draft.instagram === "setup" ? "Not connected · setup pending" : "Not connected · skipped for now"],
  ];

  return (
    <main className="min-h-dvh bg-paper p-1.5">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-1.5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="rounded-3xl bg-ink p-5 text-white lg:sticky lg:top-1.5 lg:h-[calc(100dvh-12px)]">
          <div className="flex items-center gap-2.5"><LogoMark /><span className="font-semibold tracking-[-0.03em]">ClinicFlow</span></div>
          <p className="mt-4 inline-block rounded-full bg-lime px-3 py-1 text-[11px] font-semibold text-ink">Development preview</p>
          <p className="mt-4 text-2xl font-medium leading-tight tracking-[-0.04em] lg:text-3xl">Set up your clinic.</p>
          <ol className="mt-5 flex gap-1.5 lg:block lg:space-y-1">
            {STEPS.map((s, i) => (
              <li key={s} aria-current={step === i + 1 ? "step" : undefined} className={`flex flex-1 items-center gap-3 border-t-2 pt-2 lg:rounded-2xl lg:border-0 lg:p-2.5 ${step === i + 1 ? "border-lime lg:bg-white/10" : i + 1 < step ? "border-white/70" : "border-white/20 text-white/45"}`}>
                <span className={`hidden h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold lg:grid ${i + 1 < step ? "bg-lime text-ink" : "bg-white/10"}`}>{i + 1 < step ? <Icon name="check" className="h-3.5 w-3.5" /> : i + 1}</span>
                <span className="sr-only text-[13px] lg:not-sr-only">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs leading-relaxed text-white/50">Progress saves automatically in this browser. Nothing is created online.</p>
          <a href="/app/dashboard" className="mt-3 inline-block text-xs font-semibold underline">Save and exit to dashboard</a>
        </aside>

        <section className="rounded-3xl bg-white p-4 sm:p-8">
          <p className="text-xs text-ink/50">Step {step} of 5</p>
          <h1 className="mt-1 text-3xl font-medium tracking-[-0.045em] sm:text-4xl">{STEPS[step - 1]}</h1>
          <div className="mt-6 space-y-4">
            {step === 1 && (
              <FormGrid>
                <FormField label="Clinic name" required><Input value={draft.clinic.name} onChange={(e) => section("clinic", { name: e.target.value })} /></FormField>
                <FormField label="Clinic type"><Select options={CLINIC_TYPES} value={draft.clinic.type} onChange={(e) => section("clinic", { type: e.target.value })} /></FormField>
                <FormField label="Phone" required><Input type="tel" value={draft.clinic.phone} onChange={(e) => section("clinic", { phone: e.target.value })} /></FormField>
                <FormField label="Email" required><Input type="email" value={draft.clinic.email} onChange={(e) => section("clinic", { email: e.target.value })} /></FormField>
                <FormField label="Address" required wide><Input value={draft.clinic.address} onChange={(e) => section("clinic", { address: e.target.value })} /></FormField>
              </FormGrid>
            )}
            {step === 2 && (
              <>
                <FormGrid>
                  <FormField label="Doctor name"><Input value={draft.doctor.name} onChange={(e) => update({ ...draft, doctorSkipped: false, doctor: { ...draft.doctor, name: e.target.value } })} placeholder="Dr. Full Name" /></FormField>
                  <FormField label="Specialty"><Input value={draft.doctor.specialty} onChange={(e) => section("doctor", { specialty: e.target.value })} /></FormField>
                  <FormField label={`Consultation fee (${db.settings.clinic.currency})`}><Input type="number" min={0} value={draft.doctor.fee} onChange={(e) => section("doctor", { fee: e.target.value })} /></FormField>
                </FormGrid>
                <h2 className="text-sm font-semibold">Working hours</h2>
                <ScheduleEditor value={draft.doctor.schedule} onChange={(schedule) => section("doctor", { schedule })} />
                <p className="text-xs text-ink/50">The clinic phone and a placeholder email are used for this doctor. Edit them later under Doctors.</p>
              </>
            )}
            {step === 3 && (
              <>
                <FormGrid>
                  <FormField label="Default appointment duration"><Select options={["15", "20", "30", "45", "60"].map((v) => ({ value: v, label: `${v} minutes` }))} value={String(draft.hours.defaultDuration)} onChange={(e) => section("hours", { defaultDuration: Number(e.target.value) })} /></FormField>
                  <span className="hidden sm:block" />
                  <FormField label="Clinic opens"><Input type="time" value={draft.hours.openTime} onChange={(e) => section("hours", { openTime: e.target.value })} /></FormField>
                  <FormField label="Clinic closes"><Input type="time" value={draft.hours.closeTime} onChange={(e) => section("hours", { closeTime: e.target.value })} /></FormField>
                </FormGrid>
                <fieldset><legend className="mb-1.5 text-xs font-medium">Working days</legend><div className="flex flex-wrap gap-1.5">{WEEKDAYS.map((d, i) => <label key={d} className={`cursor-pointer rounded-full px-3 py-2 text-xs font-medium ${draft.hours.workingDays[i] ? "bg-ink text-white" : "bg-paper"}`}><input type="checkbox" className="sr-only" checked={draft.hours.workingDays[i]} onChange={(e) => section("hours", { workingDays: draft.hours.workingDays.map((x, j) => (j === i ? e.target.checked : x)) })} />{d}</label>)}</div></fieldset>
              </>
            )}
            {step === 4 && (
              <div className="rounded-3xl bg-paper p-5">
                <Icon name="instagram" className="h-8 w-8" />
                <p className="mt-4 max-w-lg text-lg leading-snug tracking-[-0.02em]">ClinicFlow can centralize Instagram inquiries and help your clinic turn conversations into appointments.</p>
                <div className="mt-4"><Notice tone="demo">Instagram stays <b>not connected</b> until the Zernio setup is completed. Capture will depend on your account and supported Zernio capabilities.</Notice></div>
              </div>
            )}
            {step === 5 && (
              <>
                <ul className="space-y-2">{checklist.map(([label, ok, detail]) => <li key={label} className="flex items-center gap-3 rounded-2xl border border-ink/10 p-3"><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${ok ? "bg-lime" : "bg-mist text-ink/40"}`}>{ok ? <Icon name="check" className="h-4 w-4" /> : "–"}</span><span className="min-w-0"><span className="block text-[13px] font-semibold">{label}</span><span className="block truncate text-xs text-ink/55">{detail}</span></span></li>)}</ul>
                <p className="text-xs text-ink/50">Finishing saves the clinic profile, doctor, working hours and settings to the demo database.</p>
              </>
            )}
            {error && <Notice tone="error">{error}</Notice>}
          </div>

          <div className="mt-8 flex flex-wrap gap-2 border-t border-ink/8 pt-4">
            {step > 1 && <Btn onClick={() => go(step - 1)} disabled={busy}>Back</Btn>}
            <Btn variant="ghost" className="mr-auto" disabled={busy} onClick={() => { restartOnboarding(); setDraft(freshDraft(db)); setStep(1); setError(""); }}>Start over</Btn>
            {step === 2 && <><Btn onClick={() => go(3, { doctorSkipped: true })}>Skip for now</Btn><Btn variant="primary" onClick={() => go(3, { doctorSkipped: false })}>Add doctor and continue</Btn></>}
            {(step === 1 || step === 3) && <Btn variant="primary" onClick={() => go(step + 1)}>Continue</Btn>}
            {step === 4 && <><Btn onClick={() => go(5, { instagram: "skipped" })}>Skip for now</Btn><Btn variant="primary" onClick={() => go(5, { instagram: "setup" })}>Set Up Instagram</Btn></>}
            {step === 5 && <>{draft.instagram === "setup" && <Btn loading={done && busy} onClick={() => finish("/app/integrations/instagram")}>Finish and open Instagram setup</Btn>}<Btn variant="primary" loading={done && busy} onClick={() => finish("/app/dashboard")}>Go to Dashboard</Btn></>}
          </div>
        </section>
      </div>
    </main>
  );
}
