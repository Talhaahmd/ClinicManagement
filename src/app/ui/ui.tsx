import { useId, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from "react";

/* ── Icons: small custom line set, no icon library ───────────────────── */
const PATHS = {
  dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z",
  patients: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-3.5 2.7-6 6-6s6 2.500 6 6M16 5a3 3 0 0 1 0 6M18 14c2 .8 3 3 3 6",
  doctor: "M6 4v5a4 4 0 0 0 8 0V4M10 13v2a5 5 0 0 0 10 0v-1M20 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  appointments: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17.500 6.500h.01",
  inbox: "M4 5h16v14H4zM4 13h5l1.500 2.500h3L15 13h5",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4",
  finance: "M4 20V10M10 20V4M16 20v-7M21 20H3",
  payments: "M3 6h18v12H3zM3 10h18M7 15h4",
  expenses: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6",
  staff: "M4 7h16v13H4zM9 7V4h6v3M12 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9 18c.500-1.500 5.500-1.500 6 0",
  reports: "M5 3h10l4 4v14H5zM9 17v-4M12 17v-7M15 17v-2",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5",
  bell: "M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  menu: "M4 7h16M4 12h16M4 17h16",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  check: "M5 12l5 5 9-10",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-[18px] w-[18px]" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/* ── Buttons ─────────────────────────────────────────────────────────── */
const VARIANTS = {
  primary: "bg-ink text-white hover:bg-black",
  accent: "bg-lime text-ink hover:bg-[#cdea55]",
  secondary: "bg-white text-ink border border-ink/12 hover:border-ink/35",
  ghost: "text-ink hover:bg-mist",
  danger: "bg-[#b42318] text-white hover:bg-[#8f1c13]",
};

export function Btn({
  variant = "secondary", icon, loading, small, className = "", children, type = "button", disabled, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; icon?: IconName; loading?: boolean; small?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${small ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-[13px]"} ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {loading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/25 border-t-current" aria-hidden="true" /> : icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </button>
  );
}

/* ── Surfaces ────────────────────────────────────────────────────────── */
export const Card = ({ className = "", children }: { className?: string; children: ReactNode }) => (
  <section className={`min-w-0 rounded-3xl bg-white p-4 sm:p-5 ${className}`}>{children}</section>
);

export function CardTitle({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-ink/50">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export const ChartCard = ({ title, hint, action, children, className }: { title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <Card className={className}>
    <CardTitle title={title} hint={hint} action={action} />
    {children}
  </Card>
);

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 px-1 pb-4 pt-2">
      <div className="min-w-0">
        {back && (
          <a href={back.href} className="mb-2 inline-flex items-center gap-1 text-xs text-ink/55 hover:text-ink">
            <Icon name="left" className="h-3 w-3" /> {back.label}
          </a>
        )}
        <h1 className="text-[clamp(1.8rem,3.4vw,2.6rem)] font-medium leading-none tracking-[-0.045em]">{title}</h1>
        {description && <p className="mt-2 text-sm text-ink/55">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, note, change, accent, href }: { label: string; value: ReactNode; note?: string; change?: { delta: number; text: string; goodWhenUp?: boolean }; accent?: boolean; href?: string }) {
  const good = change && (change.delta === 0 ? null : change.delta > 0 === (change.goodWhenUp ?? true));
  const body = (
    <>
      <p className="text-xs text-ink/60">{label}</p>
      <p className="mt-3 break-words text-[clamp(1.35rem,2.1vw,1.9rem)] font-medium leading-none tracking-[-0.045em] tabular-nums">{value}</p>
      {change && (
        <p className={`mt-3 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${good === null ? "bg-ink/6" : good ? "bg-[#e6f4c4] text-[#3d5a00]" : "bg-[#fbe7e4] text-[#97201a]"}`}>
          {change.delta > 0 ? "▲" : change.delta < 0 ? "▼" : "●"} {change.text}
        </p>
      )}
      {note && <p className="mt-2 text-[11px] text-ink/50">{note}</p>}
    </>
  );
  const cls = `block min-w-0 rounded-3xl p-4 ${accent ? "bg-lime" : "bg-white"}`;
  return href ? <a href={href} className={`${cls} transition-shadow hover:shadow-lg hover:shadow-ink/8`}>{body}</a> : <div className={cls}>{body}</div>;
}

/* ── Status ──────────────────────────────────────────────────────────── */
const GOOD = "bg-[#e6f4c4] text-[#34500a]";
const NEUTRAL = "bg-mist text-ink/80";
const WARN = "bg-[#fdf0cf] text-[#6f4a00]";
const BAD = "bg-[#fbe7e4] text-[#97201a]";
const SOLID = "bg-ink text-white";
const STATUS: Record<string, string> = {
  Active: GOOD, Inactive: NEUTRAL, "On leave": WARN,
  Scheduled: WARN, Confirmed: SOLID, Completed: GOOD, Cancelled: BAD, "No-show": BAD,
  Paid: GOOD, Partial: WARN, Unpaid: BAD,
  New: "bg-lime", Contacted: NEUTRAL, "Follow-up": WARN, "Appointment Booked": SOLID, "Converted to Patient": GOOD, Lost: BAD,
  "Available now": GOOD, "In appointment": SOLID, "Later today": NEUTRAL, "Done today": NEUTRAL, "Off today": NEUTRAL,
  "Not Connected": NEUTRAL,
};
export const StatusBadge = ({ status }: { status: string }) => (
  <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium leading-none whitespace-nowrap ${STATUS[status] ?? NEUTRAL}`}>{status}</span>
);

export function PatientAvatar({ name, photo, size = "h-9 w-9 text-xs" }: { name: string; photo?: string; size?: string }) {
  const initials = name.replace(/^Dr\.\s*/, "").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const tones = ["bg-lime", "bg-mist", "bg-[#f3dccb]", "bg-[#d5e5df]", "bg-[#e4ddee]"];
  const tone = tones[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % tones.length];
  return photo ? (
    <img src={photo} alt="" referrerPolicy="no-referrer" className={`shrink-0 rounded-full object-cover bg-mist ${size}`} />
  ) : (
    <span className={`grid shrink-0 place-items-center rounded-full font-semibold ${tone} ${size}`} aria-hidden="true">{initials}</span>
  );
}

export const Person = ({ name, sub, photo }: { name: string; sub?: ReactNode; photo?: string }) => (
  <span className="flex min-w-0 items-center gap-2.5">
    <PatientAvatar name={name} photo={photo} />
    <span className="min-w-0 text-left">
      <span className="block truncate text-[13px] font-semibold">{name}</span>
      {sub && <span className="block truncate text-[11px] text-ink/50">{sub}</span>}
    </span>
  </span>
);

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/15 px-4 py-10 text-center">
      <p className="text-sm font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-ink/55">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-2" role="status" aria-label="Loading">
      <div className="h-12 w-64 rounded-2xl bg-mist" />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-3xl bg-white" />)}</div>
      <div className="h-80 rounded-3xl bg-white" />
    </div>
  );
}

export const Notice = ({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "demo" | "error" }) => (
  <div role={tone === "error" ? "alert" : "note"} className={`rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${tone === "demo" ? "bg-[#eef8cf]" : tone === "error" ? "bg-[#fbe7e4] text-[#7a1a14]" : "bg-paper"}`}>
    {children}
  </div>
);

/* ── Form controls ───────────────────────────────────────────────────── */
const CONTROL = "block w-full min-w-0 rounded-xl border border-transparent bg-paper px-3 py-2.5 text-base sm:text-[13px] font-normal focus:border-ink/40 focus:bg-white disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-[#b42318]";

export const Input = ({ className = "", ...p }: ComponentProps<"input">) => <input className={`${CONTROL} ${className}`} {...p} />;
export const Textarea = ({ className = "", ...p }: ComponentProps<"textarea">) => <textarea rows={3} className={`${CONTROL} ${className}`} {...p} />;
export const DatePicker = (p: ComponentProps<"input">) => <Input type="date" {...p} />;

type Option = string | { value: string; label: string };
export function Select({ options, placeholder, className = "", ...p }: ComponentProps<"select"> & { options: readonly Option[]; placeholder?: string }) {
  return (
    <select className={`${CONTROL} ${className}`} {...p}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => {
        const value = typeof o === "string" ? o : o.value;
        return <option key={value} value={value}>{typeof o === "string" ? o : o.label}</option>;
      })}
    </select>
  );
}

export function FormField({ label, error, hint, required, wide, children }: { label: string; error?: string; hint?: string; required?: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`block min-w-0 text-xs font-medium ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block">{label}{required && <span className="text-[#b42318]"> *</span>}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-[11px] text-[#b42318]">{error}</span> : hint && <span className="mt-1 block text-[11px] font-normal text-ink/50">{hint}</span>}
    </label>
  );
}

export const FormGrid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>;

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <p id={id} className="text-[13px] font-medium">{label}</p>
        {hint && <p className="text-xs text-ink/50">{hint}</p>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} onClick={() => onChange(!checked)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-ink" : "bg-ink/20"}`}>
        <span className={`absolute top-1 h-4 w-4 rounded-full transition-all ${checked ? "left-6 bg-lime" : "left-1 bg-white"}`} />
      </button>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly T[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-mist p-1" role="group" aria-label={label}>
      {tabs.map((t) => (
        <button key={t} type="button" aria-pressed={value === t} onClick={() => onChange(t)} className={`shrink-0 grow rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap capitalize ${value === t ? "bg-ink text-white" : "hover:bg-white"}`}>
          {t}
        </button>
      ))}
    </div>
  );
}

export function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block min-w-0 flex-1 basis-56">
      <span className="sr-only">{placeholder}</span>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
      <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="!pl-9" />
    </label>
  );
}

export function FilterDropdown({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly Option[] }) {
  return <Select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} options={options} placeholder={`${label}: All`} className="!w-auto max-w-full" />;
}

export const Toolbar = ({ children }: { children: ReactNode }) => <div className="mb-3 flex flex-wrap items-center gap-2">{children}</div>;

export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-ink/8">
      {items.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5 text-[13px]">
          <dt className="shrink-0 text-ink/50">{k}</dt>
          <dd className="min-w-0 break-words text-right font-medium">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}
