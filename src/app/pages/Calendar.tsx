import { useState } from "react";
import { APPOINTMENT_STATUSES, type Appointment } from "../../services/mockBackend/types";
import { addDays, addMonths, endOfMonth, formatTime, fromMinutes, nowIn, startOfMonth, startOfWeek, toMinutes, weekday } from "../../services/mockBackend/utils";
import { useDialogs } from "../actions";
import { useToast } from "../ui/overlays";
import { Btn, Card, DatePicker, EmptyState, FilterDropdown, Icon, PageHeader, StatusBadge, Tabs, Toolbar } from "../ui/ui";
import { useData } from "../useData";

const DOCTOR_COLORS = ["#d8f26e", "#f3dccb", "#d5e5df", "#e4ddee", "#fbe3a6", "#cfe0f1", "#f4d3da", "#dfe3c8"];
const VIEWS = ["month", "week", "day"] as const;
type View = (typeof VIEWS)[number];
const HOUR = 72; // px

function useCalendar() {
  const data = useData();
  const color = (doctorId: string) => DOCTOR_COLORS[Math.max(0, data.db.doctors.findIndex((d) => d.id === doctorId)) % DOCTOR_COLORS.length];
  const look = (a: Appointment) => ({
    style: { background: a.status === "Cancelled" || a.status === "No-show" ? "#fff" : color(a.doctorId), borderLeftColor: a.status === "Completed" ? "#141413" : a.status === "Confirmed" ? "#4f6b00" : "#a8a49a" },
    className: `border border-ink/10 !border-l-[3px] ${a.status === "Cancelled" || a.status === "No-show" ? "line-through opacity-65" : ""}`,
  });
  const label = (a: Appointment) => `${formatTime(a.time)}, ${data.patientName(a.patientId)} with ${data.doctorName(a.doctorId)}, ${a.status}`;
  return { data, color, look, label };
}

/** Places overlapping appointments side by side. */
function lanes(items: Appointment[]) {
  const placed: { a: Appointment; lane: number; of: number }[] = [];
  let group: typeof placed = [];
  let groupEnd = 0;
  let ends: number[] = [];
  const flush = () => { group.forEach((g) => (g.of = ends.length)); group = []; ends = []; };
  for (const a of [...items].sort((x, y) => x.time.localeCompare(y.time))) {
    const start = toMinutes(a.time);
    if (start >= groupEnd) flush();
    let lane = ends.findIndex((end) => end <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = start + a.duration;
    groupEnd = Math.max(groupEnd, start + a.duration);
    const entry = { a, lane, of: 1 };
    group.push(entry);
    placed.push(entry);
  }
  flush();
  return placed;
}

function TimeGrid({ days, items, onSlot }: { days: string[]; items: Appointment[]; onSlot: (date: string, time: string) => void }) {
  const { data, look, label } = useCalendar();
  const { open } = useDialogs();
  const rules = data.db.settings.appointments;
  const first = Math.floor(Math.min(toMinutes(rules.openTime), ...items.map((a) => toMinutes(a.time))) / 60);
  const last = Math.ceil(Math.max(toMinutes(rules.closeTime), ...items.map((a) => toMinutes(a.time) + a.duration)) / 60);
  const halves = Array.from({ length: (last - first) * 2 }, (_, i) => first * 60 + i * 30);
  const now = nowIn(data.db.settings.clinic.timezone);
  // Give each day enough width for the busiest overlap.
  const byDay = days.map((d) => lanes(items.filter((a) => a.date === d)));
  const widths = byDay.map((list) => Math.max(1, ...list.map((l) => l.of)));
  const minWidth = 52 + widths.reduce((t, w) => t + Math.max(110, w * 76), 0);
  const columns = `52px ${widths.map((w) => `minmax(${Math.max(110, w * 76)}px, ${w}fr)`).join(" ")}`;

  return (
    <div className="max-h-[68dvh] overflow-auto rounded-2xl border border-ink/10" tabIndex={0} aria-label="Calendar time grid">
      <div style={{ minWidth: days.length > 1 ? minWidth : undefined }}>
        <div className="sticky top-0 z-20 grid border-b border-ink/10 bg-white" style={{ gridTemplateColumns: columns }}>
          <span />
          {days.map((d) => <p key={d} className={`border-l border-ink/8 py-2 text-center text-xs font-semibold ${d === data.today ? "bg-[#f1fbce]" : ""}`}>{data.date(d, { weekday: "short", day: "numeric", month: "short" })}</p>)}
        </div>
        <div className="grid" style={{ gridTemplateColumns: columns }}>
          <div>{halves.map((m) => <p key={m} className="pr-1.5 text-right text-[10px] text-ink/45" style={{ height: HOUR / 2 }}>{m % 60 === 0 ? formatTime(fromMinutes(m)).replace(":00", "") : ""}</p>)}</div>
          {days.map((d, i) => (
            <div key={d} className="relative border-l border-ink/8">
              {halves.map((m) => {
                const time = fromMinutes(m);
                const past = d < now.date || (d === now.date && time < now.time);
                const closed = !rules.workingDays[weekday(d)] || time < rules.openTime || time >= rules.closeTime;
                return <button key={m} type="button" disabled={past || closed} onClick={() => onSlot(d, time)} aria-label={`Book ${data.date(d)} at ${formatTime(time)}`}
                  className={`block w-full border-b text-[10px] text-transparent ${m % 60 ? "border-ink/10" : "border-ink/[0.04]"} ${past || closed ? "cursor-default bg-ink/[0.025]" : "hover:bg-[#eef8cf] hover:text-ink/60 focus-visible:text-ink"}`} style={{ height: HOUR / 2 }}>+ Book {formatTime(time)}</button>;
              })}
              {byDay[i].map(({ a, lane, of }) => {
                const l = look(a);
                return (
                  <button key={a.id} type="button" onClick={() => open({ kind: "appointment", id: a.id })} aria-label={label(a)} title={label(a)}
                    className={`absolute z-10 overflow-hidden rounded-lg px-1.5 py-0.5 text-left text-[11px] leading-tight hover:z-[15] hover:shadow-md ${l.className}`}
                    style={{ ...l.style, top: ((toMinutes(a.time) - first * 60) / 60) * HOUR + 1, height: Math.max(20, (a.duration / 60) * HOUR - 2), left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}>
                    {(a.duration / 60) * HOUR < 34 ? (
                      <span className="block truncate"><b>{data.patientName(a.patientId)}</b> · {formatTime(a.time)}</span>
                    ) : (<>
                      <b className="block truncate">{data.patientName(a.patientId)}</b>
                      <span className="block truncate text-ink/65">{formatTime(a.time)} · {data.doctorName(a.doctorId)}</span>
                    </>)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Agenda({ days, items, onBook }: { days: string[]; items: Appointment[]; onBook: (date: string) => void }) {
  const { data, look, label } = useCalendar();
  const { open } = useDialogs();
  // A month agenda lists only days with bookings, plus today.
  const shown = days.length > 7 ? days.filter((d) => d === data.today || items.some((a) => a.date === d)) : days;
  if (!shown.length) return <EmptyState title="No appointments in this period" />;
  return (
    <ul className="space-y-3">
      {shown.map((d) => {
        const list = items.filter((a) => a.date === d).sort((a, b) => a.time.localeCompare(b.time));
        return (
          <li key={d}>
            <div className="mb-1.5 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold">{data.date(d, { weekday: "long", day: "numeric", month: "short" })}{d === data.today && <span className="ml-2 rounded-full bg-lime px-2 py-0.5 text-[10px]">Today</span>}</h3>
              {d >= data.today && <Btn small icon="plus" onClick={() => onBook(d)}>Book</Btn>}
            </div>
            {list.length ? <ul className="space-y-1.5">{list.map((a) => {
              const l = look(a);
              return <li key={a.id}><button type="button" aria-label={label(a)} onClick={() => open({ kind: "appointment", id: a.id })} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left ${l.className}`} style={l.style}>
                <span className="w-16 shrink-0 text-[11px] font-semibold">{formatTime(a.time)}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold">{data.patientName(a.patientId)}</span><span className="block truncate text-[11px] text-ink/65">{data.doctorName(a.doctorId)}</span></span>
                <StatusBadge status={a.status} />
              </button></li>;
            })}</ul> : <p className="rounded-xl bg-paper px-3 py-2 text-xs text-ink/50">No appointments</p>}
          </li>
        );
      })}
    </ul>
  );
}

export function CalendarPage() {
  const { data, color, look, label } = useCalendar();
  const { db, today } = data;
  const { open } = useDialogs();
  const toast = useToast();
  const [view, setView] = useState<View>(db.settings.account.calendarView);
  const [anchor, setAnchor] = useState(today);
  const [doctor, setDoctor] = useState(() => new URLSearchParams(window.location.search).get("doctor") ?? "");
  const [status, setStatus] = useState("");

  const monthStart = startOfMonth(anchor);
  const periodDays = view === "day" ? [anchor]
    : view === "week" ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i))
    : Array.from({ length: Number(endOfMonth(anchor).slice(8)) }, (_, i) => addDays(monthStart, i));
  const gridStart = startOfWeek(monthStart);
  const cells = Array.from({ length: Math.ceil((weekday(monthStart) + periodDays.length) / 7) * 7 }, (_, i) => addDays(gridStart, i));

  const filtered = db.appointments.filter((a) => (!doctor || a.doctorId === doctor) && (!status || a.status === status));
  const visible = view === "month" ? cells : periodDays;
  const items = filtered.filter((a) => a.date >= visible[0] && a.date <= visible[visible.length - 1]);
  const inPeriod = items.filter((a) => periodDays.includes(a.date));

  const move = (direction: 1 | -1) => setAnchor(view === "month" ? addMonths(anchor, direction) : addDays(anchor, direction * (view === "week" ? 7 : 1)));
  const book = (date: string, time?: string) => {
    if (date < today) return toast("That date is in the past.", true);
    open({ kind: "booking", date, time, doctorId: doctor || undefined });
  };
  const title = view === "day" ? data.date(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : view === "week" ? `${data.date(periodDays[0], { day: "numeric", month: "short" })} – ${data.date(periodDays[6])}`
    : data.date(anchor, { month: "long", year: "numeric" });

  return (
    <>
      <PageHeader title="Calendar" description={`${inPeriod.length} appointments in view`} actions={<Btn variant="primary" icon="plus" onClick={() => open({ kind: "booking", date: anchor >= today ? anchor : undefined, doctorId: doctor || undefined })}>Book Appointment</Btn>} />
      <Card>
        <Toolbar>
          <div className="flex items-center gap-1.5">
            <Btn aria-label="Previous period" onClick={() => move(-1)}><Icon name="left" className="h-4 w-4" /></Btn>
            <Btn onClick={() => setAnchor(today)}>Today</Btn>
            <Btn aria-label="Next period" onClick={() => move(1)}><Icon name="right" className="h-4 w-4" /></Btn>
          </div>
          <DatePicker aria-label="Go to date" className="!w-auto" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} />
          <FilterDropdown label="Doctor" value={doctor} onChange={setDoctor} options={data.doctorOptions} />
          <FilterDropdown label="Status" value={status} onChange={setStatus} options={APPOINTMENT_STATUSES} />
          <div className="sm:ml-auto"><Tabs label="Calendar view" tabs={VIEWS} value={view} onChange={setView} /></div>
        </Toolbar>
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.025em]" aria-live="polite">{title}</h2>

        <div className="md:hidden"><Agenda days={periodDays} items={inPeriod} onBook={(d) => book(d)} /></div>
        <div className="hidden md:block">
          {view === "month" ? (
            <div className="overflow-hidden rounded-2xl border border-ink/10">
              <div className="grid grid-cols-7 border-b border-ink/10 text-center text-[11px] font-semibold text-ink/50">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <p key={d} className="py-2">{d}</p>)}</div>
              <div className="grid grid-cols-7">
                {cells.map((d) => {
                  const list = items.filter((a) => a.date === d).sort((a, b) => a.time.localeCompare(b.time));
                  return (
                    <div key={d} className={`flex min-h-[112px] min-w-0 flex-col gap-1 border-b border-r border-ink/8 p-1.5 ${d.slice(0, 7) !== anchor.slice(0, 7) ? "bg-paper/70 text-ink/40" : ""}`}>
                      <div className="flex items-center justify-between">
                        <button type="button" onClick={() => { setAnchor(d); setView("day"); }} aria-label={`Open ${data.date(d)}`} className={`grid h-6 min-w-6 place-items-center rounded-full text-xs font-semibold hover:bg-mist ${d === today ? "!bg-ink text-white" : ""}`}>{Number(d.slice(8))}</button>
                        {d >= today && <button type="button" onClick={() => book(d)} aria-label={`Book on ${data.date(d)}`} className="grid h-6 w-6 place-items-center rounded-full text-ink/40 hover:bg-lime hover:text-ink"><Icon name="plus" className="h-3.5 w-3.5" /></button>}
                      </div>
                      {list.slice(0, 3).map((a) => {
                        const l = look(a);
                        return <button key={a.id} type="button" aria-label={label(a)} title={label(a)} onClick={() => open({ kind: "appointment", id: a.id })} className={`truncate rounded-md px-1.5 py-0.5 text-left text-[10px] text-ink ${l.className}`} style={l.style}><b>{a.time}</b> {data.patientName(a.patientId)} · {data.doctorName(a.doctorId).replace("Dr. ", "")}</button>;
                      })}
                      {list.length > 3 && <button type="button" onClick={() => { setAnchor(d); setView("day"); }} className="text-left text-[10px] font-semibold underline">+{list.length - 3} more</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : <TimeGrid days={periodDays} items={inPeriod} onSlot={book} />}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-ink/60">
          {db.doctors.map((d) => <button key={d.id} type="button" aria-pressed={doctor === d.id} onClick={() => setDoctor(doctor === d.id ? "" : d.id)} className={`flex items-center gap-1.5 ${doctor === d.id ? "font-bold text-ink" : ""}`}><i className="h-3 w-3 rounded border border-ink/15" style={{ background: color(d.id) }} />{d.name}</button>)}
        </div>
        <p className="mt-2 text-[11px] text-ink/45">Colour shows the doctor. Left edge: black completed, green confirmed, grey scheduled. Struck through: cancelled or no-show.</p>
      </Card>
    </>
  );
}
