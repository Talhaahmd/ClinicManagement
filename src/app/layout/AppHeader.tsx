import { useEffect, useRef, useState, type ReactNode } from "react";
import { navigate } from "../../router";
import { markNotificationsRead } from "../../services/mockBackend/settingsService";
import { formatStamp } from "../../services/mockBackend/utils";
import { endDemoSession } from "../access";
import { useDialogs } from "../actions";
import { Btn, Icon, Input, PatientAvatar } from "../ui/ui";
import { useData } from "../useData";

function Menu({ button, label, children }: { button: ReactNode; label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className="relative grid h-10 w-10 place-items-center rounded-full bg-paper hover:bg-mist">{button}</button>
      {open && <div className="rise fixed right-2 top-16 z-40 max-h-[70dvh] w-[min(340px,calc(100vw-16px))] overflow-y-auto rounded-2xl border border-ink/10 bg-white p-2 shadow-2xl shadow-ink/15 sm:absolute sm:right-0 sm:top-12">{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function AppHeader({ onMenu }: { onMenu: () => void }) {
  const data = useData();
  const { db, today } = data;
  const { open } = useDialogs();
  const [query, setQuery] = useState("");
  const results = query.trim() ? db.patients.filter((p) => `${p.name} ${p.phone} ${p.id}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6) : [];
  const due = db.settings.notifications.followUpReminder ? db.leads.filter((l) => l.followUpDate && l.followUpDate <= today && l.status !== "Lost" && !l.patientId) : [];
  const unread = db.notifications.filter((n) => !n.read).length + due.length;
  const go = (href: string) => { setQuery(""); navigate(href); };

  return (
    <header className="sticky top-0 z-20 flex h-[64px] items-center gap-2 border-b border-ink/8 bg-white/90 px-3 backdrop-blur-md sm:px-5">
      <button type="button" onClick={onMenu} aria-label="Toggle navigation" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper hover:bg-mist"><Icon name="menu" /></button>
      <form role="search" className="relative min-w-0 max-w-sm flex-1" onSubmit={(e) => { e.preventDefault(); if (results[0]) go(`/app/patients/${results[0].id}`); }}>
        <Input type="search" aria-label="Find a patient" placeholder="Find a patient…" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery("")} />
        {query.trim() && (
          <ul className="absolute inset-x-0 top-12 z-40 rounded-2xl border border-ink/10 bg-white p-1.5 shadow-2xl shadow-ink/15">
            {results.map((p) => <li key={p.id}><button type="button" onClick={() => go(`/app/patients/${p.id}`)} className="block w-full truncate rounded-xl px-3 py-2 text-left text-[13px] hover:bg-paper"><b>{p.name}</b> <span className="text-ink/50">{p.id}</span></button></li>)}
            {!results.length && <li className="px-3 py-2 text-xs text-ink/50">No patients found</li>}
          </ul>
        )}
      </form>
      <div className="ml-auto flex items-center gap-2">
        <span className="rounded-full bg-lime px-2 py-1.5 text-[10px] font-semibold whitespace-nowrap md:px-3 md:text-[11px]" title="Sample data stored in this browser. No sign-in has taken place.">Demo<span className="hidden md:inline"> Mode · sample data</span></span>
        <Btn variant="primary" icon="plus" onClick={() => open({ kind: "booking" })} aria-label="Book appointment"><span className="hidden sm:inline">Book</span></Btn>
        <Menu label={`Notifications${unread ? `, ${unread} unread` : ""}`} button={<><Icon name="bell" />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-lime px-1 text-[10px] font-bold">{unread}</span>}</>}>
          {(close) => (
            <>
              <div className="flex items-center justify-between px-2 py-1"><p className="text-sm font-semibold">Notifications</p><Btn small variant="ghost" onClick={() => markNotificationsRead()}>Mark all read</Btn></div>
              {due.map((l) => <a key={l.id} href={`/app/inbox?lead=${l.id}`} onClick={close} className="block rounded-xl bg-[#fdf0cf] px-3 py-2 text-xs"><b>Follow-up due:</b> {l.name} · {data.date(l.followUpDate)}</a>)}
              {db.notifications.slice(0, 12).map((n) => <a key={n.id} href={n.href} onClick={close} className={`mt-1 block rounded-xl px-3 py-2 text-xs hover:bg-paper ${n.read ? "text-ink/55" : "font-medium"}`}>{n.text}<span className="block text-[10px] font-normal text-ink/45">{formatStamp(n.at)}</span></a>)}
              {!due.length && !db.notifications.length && <p className="px-3 py-6 text-center text-xs text-ink/50">You’re all caught up.</p>}
            </>
          )}
        </Menu>
        <Menu label="Account menu" button={<PatientAvatar name={db.settings.account.name} size="h-10 w-10 text-xs" />}>
          {(close) => (
            <>
              <div className="px-3 py-2"><p className="text-sm font-semibold">{db.settings.account.name}</p><p className="text-xs text-ink/50">{db.settings.account.role} · demo profile</p></div>
              <a href="/app/settings?tab=Account" onClick={close} className="block rounded-xl px-3 py-2 text-[13px] hover:bg-paper">Account settings</a>
              <a href="/onboarding/clinic" onClick={close} className="block rounded-xl px-3 py-2 text-[13px] hover:bg-paper">Preview onboarding</a>
              <a href="/" onClick={close} className="block rounded-xl px-3 py-2 text-[13px] hover:bg-paper">Marketing website</a>
              <button type="button" onClick={() => { endDemoSession(); navigate("/login"); }} className="block w-full rounded-xl px-3 py-2 text-left text-[13px] hover:bg-paper">Log out of demo</button>
            </>
          )}
        </Menu>
      </div>
    </header>
  );
}
