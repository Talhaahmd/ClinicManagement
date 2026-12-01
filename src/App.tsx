import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { Arrow, Button, LogoMark } from "./components/brand";

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const unsplash = (id: string, w: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

type Photo = { src: string; width: number; height: number };

const PHOTOS = {
  hero: { src: unsplash("1758691462878-6edc3d3da1be", 2400), width: 2400, height: 1350 },
  system: { src: unsplash("1758691462863-9e1b8a863140", 2400), width: 2400, height: 1350 },
  closing: unsplash("1631217868264-e5b90bb7e133", 2400),
};

const NAV = [
  { label: "Platform", href: "#platform" },
  { label: "Patient Management", href: "#patients" },
  { label: "Doctors & Appointments", href: "#doctors" },
  { label: "Financials", href: "#financials" },
];

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

/**
 * Masked-image effect: every `[data-mask]` card inside the container shows its
 * own slice of one photograph, so the gaps between cards read as cuts through
 * a single image. Offsets use offsetTop/Left so reveal transforms don't skew
 * the alignment. Below the desktop breakpoint the cards stack, so each one
 * falls back to an ordinary cover crop.
 */
function useMaskedImage(ref: RefObject<HTMLElement | null>, photo: Photo, focusX = 0.5, focusY = 0.5) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;

    const paint = () => {
      const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-mask]"));
      const desktop = window.matchMedia("(min-width: 1024px)").matches;
      const { offsetWidth: w, offsetHeight: h } = root;
      const scale = Math.max(w / photo.width, h / photo.height);
      const bw = photo.width * scale;
      const bh = photo.height * scale;

      for (const card of cards) {
        card.style.backgroundImage = `url("${photo.src}")`;
        if (!desktop) {
          card.style.backgroundSize = "cover";
          card.style.backgroundPosition = card.dataset.mask || "center";
          continue;
        }
        let x = 0;
        let y = 0;
        let node: HTMLElement | null = card;
        while (node && node !== root) {
          x += node.offsetLeft;
          y += node.offsetTop;
          node = node.offsetParent as HTMLElement | null;
        }
        card.style.backgroundSize = `${bw}px ${bh}px`;
        card.style.backgroundPosition = `${(w - bw) * focusX - x}px ${(h - bh) * focusY - y}px`;
      }
    };

    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(root);
    root.querySelectorAll("[data-mask]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ref, photo, focusX, focusY]);
}

function useInView<T extends HTMLElement>(threshold = 0.12) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen] as const;
}

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

function Reveal({
  children,
  delay = 0,
  className = "",
  id,
  show,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  id?: string;
  /** Force the trigger (used by the hero, which waits for the splash). */
  show?: boolean;
}) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const visible = show ?? seen;
  return (
    <div
      ref={ref}
      id={id}
      className={`reveal ${visible ? "is-in" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function Avatar({ name, tone = "bg-mist", className = "h-8 w-8 text-[11px]" }: { name: string; tone?: string; className?: string }) {
  const initials = name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
  return (
    <span className={`grid shrink-0 place-items-center rounded-full font-semibold text-ink ${tone} ${className}`} aria-hidden="true">
      {initials}
    </span>
  );
}

const STATUS_STYLES: Record<string, string> = {
  "Checked in": "bg-lime",
  "In consultation": "bg-ink text-white",
  Confirmed: "bg-mist",
  Pending: "border border-dashed border-ink/35",
  New: "bg-lime",
  Contacted: "bg-mist",
  Booked: "bg-ink text-white",
  Converted: "border border-ink/30",
};

function Chip({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium leading-none whitespace-nowrap ${STATUS_STYLES[status] ?? "bg-mist"}`}>
      {status}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Splash                                                              */
/* ------------------------------------------------------------------ */

function Splash({ onDone }: { onDone: () => void }) {
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 200 : 1500;
    const start = Date.now();
    // An interval (not rAF) keeps counting if the tab opens in the background.
    const timer = window.setInterval(() => {
      const t = Math.min((Date.now() - start) / duration, 1);
      setCount(Math.round((1 - Math.pow(1 - t, 2.2)) * 100));
      if (t === 1) {
        window.clearInterval(timer);
        setLeaving(true);
      }
    }, 16);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(onDone, 750);
    return () => window.clearTimeout(timer);
  }, [leaving, onDone]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col justify-between bg-white p-6 transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] sm:p-10 ${
        leaving ? "-translate-y-full delay-100" : ""
      }`}
      role="status"
      aria-label="Loading ClinicFlow"
    >
      <p className="text-xs text-ink/50">Your clinic. One system. Complete control.</p>
      <div className="rise flex items-center justify-center gap-3">
        <LogoMark className="h-10 w-10 sm:h-12 sm:w-12" />
        <span className="text-4xl font-semibold tracking-[-0.05em] sm:text-6xl">ClinicFlow</span>
      </div>
      <div>
        <div className="flex items-end justify-between">
          <p className="text-xs text-ink/50">Clinic Management, Simplified</p>
          <p className="text-7xl font-medium leading-[0.8] tracking-[-0.06em] tabular-nums sm:text-9xl" aria-hidden="true">
            {count}
          </p>
        </div>
        <div className="mt-6 h-px bg-ink/10">
          <div className="h-px bg-ink" style={{ width: `${count}%` }} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Navbar                                                              */
/* ------------------------------------------------------------------ */

function Navbar() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const bar = "absolute left-1/2 h-[1.5px] w-5 -translate-x-1/2 bg-current transition-all duration-500";

  return (
    <>
      <header className="glass fixed inset-x-0 top-0 z-50 h-[68px]">
        <div className="flex h-full items-center justify-between gap-4 px-3 sm:px-5">
          <a href="#top" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
            <LogoMark />
            <span className="leading-none">
              <span className="block text-[19px] font-semibold tracking-[-0.04em]">ClinicFlow</span>
              <span className="mt-1 block text-[10px] text-ink/55">Clinic Management, Simplified</span>
            </span>
          </a>

          <nav className="hidden items-center gap-1 rounded-full bg-paper p-1 lg:flex" aria-label="Main">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="rounded-full px-3 py-2 text-[13px] whitespace-nowrap transition-colors hover:bg-white xl:px-4">
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-1 lg:flex">
            <a href="/login" className="rounded-full px-4 py-2.5 text-sm font-medium whitespace-nowrap hover:bg-paper">
              Log in
            </a>
            <Button href="/signup">Get Started</Button>
          </div>

          <button
            type="button"
            className="relative h-11 w-11 rounded-full bg-ink text-white lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            <span className={`${bar} ${open ? "top-[21px] rotate-45" : "top-[16px]"}`} />
            <span className={`${bar} top-[21px] ${open ? "opacity-0" : ""}`} />
            <span className={`${bar} ${open ? "top-[21px] -rotate-45" : "top-[26px]"}`} />
          </button>
        </div>
      </header>

      <div
        id="mobile-menu"
        className={`fixed inset-x-0 bottom-0 top-[68px] z-40 flex flex-col justify-between overflow-y-auto bg-white p-4 transition-[clip-path,visibility] duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] lg:hidden ${
          open ? "visible [clip-path:inset(0_0_0_0)]" : "invisible [clip-path:inset(0_0_100%_0)]"
        }`}
      >
        <nav aria-label="Mobile">
          {NAV.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => {
                // Release the scroll lock before the browser follows the anchor.
                document.body.style.overflow = "";
                setOpen(false);
              }}
              className={`flex items-center justify-between border-b border-ink/10 py-5 text-[28px] font-medium tracking-[-0.04em] transition-all duration-500 sm:text-4xl ${
                open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
              }`}
              style={{ transitionDelay: open ? `${180 + i * 70}ms` : "0ms" }}
            >
              {item.label}
              <Arrow className="h-5 w-5" />
            </a>
          ))}
        </nav>
        <div className="grid grid-cols-2 gap-2 pt-6">
          <a href="/login" className="rounded-full bg-mist py-3 text-center text-sm font-medium">
            Log in
          </a>
          <Button href="/signup">Get Started</Button>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Section 1 — Hero                                                    */
/* ------------------------------------------------------------------ */

const TODAY = [
  { time: "10:30", patient: "Ayesha Khan", doctor: "Dr. Sana Malik", status: "In consultation" },
  { time: "11:00", patient: "Bilal Ahmed", doctor: "Dr. Omar Farooq", status: "Checked in" },
  { time: "11:30", patient: "Hira Siddiqui", doctor: "Dr. Sana Malik", status: "Confirmed" },
];

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl bg-white p-3">
      <p className="text-[11px] text-ink/55">{label}</p>
      <p className="mt-1 text-2xl font-medium leading-none tracking-[-0.04em] tabular-nums">{value}</p>
      <p className="mt-1.5 text-[10px] text-ink/45">{note}</p>
    </div>
  );
}

function Hero({ ready }: { ready: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useMaskedImage(ref, PHOTOS.hero, 0.5, 0.35);

  return (
    <section
      ref={ref}
      id="top"
      className="relative flex flex-col gap-1.5 px-1.5 pb-1.5 pt-[74px] lg:h-[100svh] lg:max-h-[1100px] lg:min-h-[720px]"
      aria-label="ClinicFlow overview"
    >
      {/* Main image card */}
      <div
        data-mask="62% center"
        className="relative flex min-h-[560px] flex-1 flex-col justify-end overflow-hidden rounded-3xl bg-[#3b4747] lg:min-h-0"
      >
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_12_12/0.82)_0%,rgb(10_12_12/0.35)_48%,transparent_75%)]" />
        <div className="absolute inset-y-0 left-0 hidden w-3/5 bg-linear-to-r from-black/35 to-transparent lg:block" />

        {/* Live clinic console */}
        <Reveal show={ready} delay={500} className="absolute right-4 top-4 hidden w-[336px] lg:block xl:right-6 xl:top-6">
          <div className="glass rounded-3xl p-2.5 shadow-2xl shadow-black/20">
            <div className="flex items-center justify-between px-2 pb-2.5 pt-1">
              <p className="text-xs font-semibold">Today at your clinic</p>
              <p className="flex items-center gap-1.5 text-[11px] text-ink/55">
                <span className="h-1.5 w-1.5 rounded-full bg-[#6a8f10]" /> Sample data
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Stat label="Today’s Appointments" value="24" note="17 completed" />
              <Stat label="Active Doctors" value="06" note="Working today" />
              <Stat label="New Patients" value="12" note="Registered today" />
              <Stat label="Total Patients" value="1,284" note="In your records" />
            </div>
            <div className="mt-1.5 flex items-end justify-between rounded-2xl bg-ink p-3 text-white">
              <div>
                <p className="text-[11px] text-white/60">Revenue Today</p>
                <p className="mt-1 text-2xl font-medium leading-none tracking-[-0.04em]">PKR 85,000</p>
              </div>
              <div className="flex h-9 items-end gap-1" aria-hidden="true">
                {[55, 65, 45, 80, 62, 72, 100].map((h, i) => (
                  <span key={i} className={`w-1.5 rounded-full ${i === 6 ? "bg-lime" : "bg-white/25"}`} style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
            <ul className="mt-1.5 hidden divide-y divide-ink/8 rounded-2xl bg-white px-3 [@media(min-height:860px)]:block">
              {TODAY.map((row) => (
                <li key={row.time} className="flex items-center gap-2.5 py-2.5">
                  <span className="w-9 text-[11px] font-semibold tabular-nums">{row.time}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{row.patient}</span>
                    <span className="block truncate text-[10px] text-ink/50">{row.doctor}</span>
                  </span>
                  <Chip status={row.status} />
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <Reveal show={ready} delay={850} className="absolute bottom-6 right-4 hidden lg:block xl:bottom-auto xl:right-[392px] xl:top-6">
          <a href="#instagram" className="glass drift flex w-[250px] items-center gap-3 rounded-2xl p-3 shadow-xl shadow-black/20">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-sm font-semibold text-lime">7</span>
            <span>
              <span className="block text-xs font-semibold">New Instagram inquiries</span>
              <span className="mt-0.5 block text-[11px] text-ink/55">“Do you have a slot this week?”</span>
            </span>
          </a>
        </Reveal>

        <div className="relative p-5 text-white sm:p-8 lg:p-10">
          <Reveal show={ready} delay={150}>
            <p className="mb-4 inline-block rounded-full border border-white/35 bg-white/10 px-3.5 py-1.5 text-xs backdrop-blur-md">
              Clinic management software for private, dental and specialist practices
            </p>
          </Reveal>
          <Reveal show={ready} delay={250}>
            <h1 className="text-[clamp(3.1rem,9.2vw,8.4rem)] font-medium leading-[0.9] tracking-[-0.062em]">
              Run your clinic.
              <br />
              Not your{" "}
              <span className="font-serif font-normal italic tracking-[-0.02em] text-lime">chaos.</span>
            </h1>
          </Reveal>
        </div>
      </div>

      {/* Mobile and tablet: the same console as a compact strip */}
      <Reveal show={ready} delay={350} className="lg:hidden">
        <div className="rounded-3xl bg-paper p-1.5">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            <Stat label="Today’s Appointments" value="24" note="17 completed" />
            <Stat label="Active Doctors" value="06" note="Working today" />
            <Stat label="New Patients" value="12" note="Registered today" />
            <Stat label="Total Patients" value="1,284" note="In your records" />
          </div>
          <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
            <div className="rounded-2xl bg-ink p-3 text-white">
              <p className="text-[11px] text-white/60">Revenue Today</p>
              <p className="mt-1 text-2xl font-medium tracking-[-0.04em]">PKR 85,000</p>
            </div>
            <a href="#instagram" className="rounded-2xl bg-lime p-3">
              <p className="text-[11px] text-ink/65">New Instagram inquiries</p>
              <p className="mt-1 text-2xl font-medium tracking-[-0.04em]">07</p>
            </a>
          </div>
          <p className="px-2 py-1.5 text-[10px] text-ink/45">Sample data</p>
        </div>
      </Reveal>

      {/* Bottom row: three cuts of the same photograph */}
      <div className="grid-cols-1 grid gap-1.5 md:grid-cols-2 lg:grid-cols-[1.25fr_0.85fr_1fr]">
        <Reveal show={ready} delay={400} className="md:col-span-2 lg:col-span-1">
          <div data-mask="center" className="relative h-full overflow-hidden rounded-3xl bg-[#2c3333]">
            <div className="absolute inset-0 bg-black/60" />
            <div className="relative p-5 text-white lg:p-6">
              <p className="text-lg font-medium leading-tight tracking-[-0.025em] xl:text-xl">Your clinic. One system. Complete control.</p>
              <p className="mt-2 max-w-md text-[13px] leading-relaxed text-white/75">
                Manage patients, doctors, appointments, finances, and incoming patient inquiries without juggling multiple tools.
              </p>
            </div>
          </div>
        </Reveal>
        <Reveal show={ready} delay={500}>
          <div className="flex h-full flex-col justify-center gap-2 rounded-3xl bg-paper p-5 sm:flex-row sm:items-center lg:flex-col lg:items-stretch xl:flex-row xl:items-center">
            <Button href="/signup" className="justify-between">
              Get Started
            </Button>
            <Button href="#platform" tone="light" className="justify-between">
              Explore ClinicFlow
            </Button>
          </div>
        </Reveal>
        <Reveal show={ready} delay={600}>
          <div className="flex h-full flex-col justify-between gap-4 rounded-3xl bg-lime p-5 lg:p-6">
            <p className="text-[13px] font-medium">One connected record, from booking to payment</p>
            <ol className="flex items-center text-xs font-semibold">
              {[
                ["Patients", "#patients"],
                ["Scheduling", "#scheduling"],
                ["Finances", "#financials"],
              ].map(([label, href], i) => (
                <li key={label} className={`flex items-center ${i ? "flex-1" : ""}`}>
                  {i > 0 && <span className="flow-line relative mx-1.5 h-px min-w-3 flex-1 overflow-hidden bg-ink/25" aria-hidden="true" />}
                  <a href={href} className="rounded-full bg-ink px-3 py-2 text-white transition-transform hover:-translate-y-0.5">
                    {label}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Section 2 — Clinic management system                                */
/* ------------------------------------------------------------------ */

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white p-3 text-ink shadow-2xl shadow-black/25 sm:p-4 ${className}`}>{children}</div>;
}

const PATIENT_TABS = {
  History: [
    ["Conditions", "Seasonal asthma"],
    ["Allergies", "Penicillin"],
    ["Blood group", "B+"],
  ],
  Visits: [
    ["12 Nov", "Follow-up · Dr. Sana Malik"],
    ["03 Sep", "Consultation · Dr. Sana Malik"],
    ["18 Jun", "First visit · Dr. Omar Farooq"],
  ],
  Treatment: [
    ["Plan", "Inhaler review, 6 weeks"],
    ["Note", "Prefers evening slots"],
    ["Next visit", "24 Dec, 5:30 PM"],
  ],
};

function PatientPreview() {
  const [tab, setTab] = useState<keyof typeof PATIENT_TABS>("Visits");
  return (
    <Panel>
      <div className="flex items-center gap-3">
        <Avatar name="Ayesha Khan" tone="bg-lime" className="h-11 w-11 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">Ayesha Khan</p>
          <p className="truncate text-[11px] text-ink/50">34 yrs · +92 3XX XXXXXXX · ID P-0482</p>
        </div>
        <Chip status="In consultation" />
      </div>
      <div className="mt-3 flex gap-1 rounded-full bg-paper p-1" role="group" aria-label="Patient record view">
        {(Object.keys(PATIENT_TABS) as (keyof typeof PATIENT_TABS)[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`flex-1 rounded-full py-1.5 text-xs font-medium transition-colors ${tab === key ? "bg-ink text-white" : "hover:bg-white"}`}
          >
            {key}
          </button>
        ))}
      </div>
      <dl key={tab} className="rise mt-1 divide-y divide-ink/8">
        {PATIENT_TABS[tab].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2.5 text-xs">
            <dt className="text-ink/50">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DOCTORS = [
  { name: "Dr. Sana Malik", specialty: "General Physician", hours: "9 AM – 5 PM", days: [1, 1, 1, 1, 1, 0, 0], patients: 146 },
  { name: "Dr. Omar Farooq", specialty: "Dentist", hours: "11 AM – 7 PM", days: [1, 0, 1, 0, 1, 1, 0], patients: 98 },
  { name: "Dr. Mehwish Raza", specialty: "Dermatologist", hours: "2 PM – 8 PM", days: [0, 1, 0, 1, 0, 1, 0], patients: 87 },
];

function DoctorPreview() {
  const [selected, setSelected] = useState(0);
  const doctor = DOCTORS[selected];
  return (
    <Panel>
      <div className="space-y-1" role="group" aria-label="Choose a doctor">
        {DOCTORS.map((d, i) => (
          <button
            key={d.name}
            type="button"
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
            className={`flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition-colors ${selected === i ? "bg-paper" : "hover:bg-paper/60"}`}
          >
            <Avatar name={d.name} tone={selected === i ? "bg-lime" : "bg-mist"} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold">{d.name}</span>
              <span className="block truncate text-[11px] text-ink/50">{d.specialty}</span>
            </span>
            <span className="text-[11px] text-ink/60 whitespace-nowrap">{d.patients} patients</span>
          </button>
        ))}
      </div>
      <div className="mt-3 border-t border-ink/8 pt-3">
        <div className="flex justify-between text-[11px]">
          <span className="font-semibold">Weekly availability</span>
          <span className="text-ink/55">{doctor.hours}</span>
        </div>
        <ul className="mt-2 grid grid-cols-7 gap-1">
          {DAYS.map((day, i) => (
            <li
              key={day}
              className={`rounded-lg py-2 text-center text-[10px] font-medium transition-colors duration-300 ${doctor.days[i] ? "bg-ink text-white" : "bg-paper text-ink/35"}`}
              aria-label={`${day}: ${doctor.days[i] ? "available" : "off"}`}
            >
              {day}
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

const SLOTS = ["10:00", "11:00", "12:00", "1:00"];
const BOOKINGS = [
  { col: 0, row: 0, span: 1, name: "A. Khan", tone: "bg-lime" },
  { col: 0, row: 2, span: 2, name: "H. Siddiqui", tone: "bg-mist" },
  { col: 1, row: 1, span: 1, name: "B. Ahmed", tone: "bg-ink text-white" },
  { col: 1, row: 3, span: 1, name: "Z. Ali", tone: "bg-lime" },
  { col: 2, row: 0, span: 2, name: "F. Noor", tone: "bg-mist" },
  { col: 2, row: 2, span: 1, name: "Pending", tone: "border border-dashed border-ink/35" },
];

function SchedulePreview() {
  return (
    <Panel>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold">Tuesday schedule</p>
        <p className="text-[11px] text-ink/55">24 appointments</p>
      </div>
      <div className="mt-3 grid grid-cols-[34px_repeat(3,minmax(0,1fr))] grid-rows-[auto_repeat(4,38px)] gap-1">
        {["Dr. Malik", "Dr. Farooq", "Dr. Raza"].map((d, i) => (
          <p key={d} className="truncate pb-1 text-center text-[10px] font-medium text-ink/55" style={{ gridColumn: i + 2, gridRow: 1 }}>
            {d}
          </p>
        ))}
        {SLOTS.map((slot, i) => (
          <p key={slot} className="text-[10px] tabular-nums text-ink/40" style={{ gridColumn: 1, gridRow: i + 2 }}>
            {slot}
          </p>
        ))}
        {SLOTS.map((slot, row) =>
          [0, 1, 2].map((col) => <span key={slot + col} className="rounded-lg bg-paper/70" style={{ gridColumn: col + 2, gridRow: row + 2 }} />),
        )}
        {BOOKINGS.map((b) => (
          <p
            key={b.name}
            className={`z-10 truncate rounded-lg px-2 py-1.5 text-[11px] font-medium ${b.tone}`}
            style={{ gridColumn: b.col + 2, gridRow: `${b.row + 2} / span ${b.span}` }}
          >
            {b.name}
          </p>
        ))}
      </div>
    </Panel>
  );
}

function OperationsPreview() {
  const load = [3, 5, 7, 6, 2, 4, 6, 5, 3];
  return (
    <Panel>
      <div className="grid grid-cols-4 gap-1.5">
        {[
          ["Completed", "17"],
          ["Waiting", "03"],
          ["Upcoming", "04"],
          ["Doctors in", "06"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-paper p-2.5">
            <p className="truncate text-[10px] text-ink/55">{k}</p>
            <p className="mt-1 text-xl font-medium leading-none tracking-[-0.04em]">{v}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[11px] font-semibold">Patient visits by hour</p>
      <div className="mt-2 flex h-20 items-end gap-1.5">
        {load.map((v, i) => (
          <div key={i} className="flex h-full flex-1 flex-col justify-end">
            <span className={`rounded-md ${i === 2 ? "bg-ink" : "bg-mist"}`} style={{ height: `${(v / 7) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-ink/40">
        <span>9 AM</span>
        <span>Busiest: 11 AM</span>
        <span>5 PM</span>
      </div>
    </Panel>
  );
}

const MODULES = [
  {
    id: "patients",
    n: "01",
    title: "Patient Management",
    text: "Profiles, contacts, medical history, visits, notes and treatment records in one patient database.",
    span: "lg:col-span-7",
    Preview: PatientPreview,
    mobile: "20% center",
  },
  {
    id: "doctors",
    n: "02",
    title: "Doctor Management",
    text: "Add doctors and set their specialties, working days, hours and assigned patients.",
    span: "lg:col-span-5",
    Preview: DoctorPreview,
    mobile: "60% center",
  },
  {
    id: "scheduling",
    n: "03",
    title: "Appointment Scheduling",
    text: "Book visits, assign doctors, update statuses and see what’s coming up.",
    span: "lg:col-span-5",
    Preview: SchedulePreview,
    mobile: "80% center",
  },
  {
    id: "operations",
    n: "04",
    title: "Clinic Operations",
    text: "A clear view of today’s activity across appointments, doctors and patients.",
    span: "lg:col-span-7",
    Preview: OperationsPreview,
    mobile: "40% center",
  },
];

function SectionHeading({ eyebrow, children, aside }: { eyebrow: string; children: ReactNode; aside: string }) {
  return (
    <div className="grid-cols-1 grid gap-6 px-3 py-16 sm:px-5 sm:py-24 lg:grid-cols-12 lg:items-end">
      <Reveal className="lg:col-span-9">
        <p className="mb-5 text-sm text-ink/55">{eyebrow}</p>
        <h2 className="max-w-[14ch] text-[clamp(2.6rem,6.6vw,6.2rem)] font-medium leading-[0.95] tracking-[-0.058em]">{children}</h2>
      </Reveal>
      <Reveal delay={150} className="lg:col-span-3">
        <p className="max-w-xs text-[15px] leading-relaxed text-ink/65">{aside}</p>
      </Reveal>
    </div>
  );
}

function SystemSection() {
  const ref = useRef<HTMLDivElement>(null);
  useMaskedImage(ref, PHOTOS.system, 0.5, 0.4);

  return (
    <section id="platform" className="scroll-mt-[68px]">
      <SectionHeading eyebrow="The clinic management system" aside="Four connected modules. Update a record once and your whole clinic works from it.">
        Everything your clinic needs. <span className="text-ink/35">Nothing scattered.</span>
      </SectionHeading>

      <div ref={ref} className="grid-cols-1 relative grid gap-1.5 px-1.5 lg:grid-cols-12">
        {MODULES.map(({ id, n, title, text, span, Preview, mobile }, i) => (
          <Reveal key={id} id={id} delay={(i % 2) * 120} className={`scroll-mt-[74px] ${span}`}>
            <article
              data-mask={mobile}
              className="relative flex h-full min-h-[600px] flex-col justify-between gap-24 overflow-hidden rounded-3xl bg-[#34403f] p-3 sm:p-5 lg:min-h-[680px] lg:p-7"
            >
              <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(8_10_10/0.78)_0%,rgb(8_10_10/0.2)_46%,rgb(8_10_10/0.5)_100%)]" />
              <header className="relative p-2 text-white lg:p-1">
                <p className="text-sm tabular-nums text-lime">{n}</p>
                <h3 className="mt-2 max-w-[11ch] text-[clamp(2.1rem,3.8vw,3.6rem)] font-medium leading-[0.98] tracking-[-0.05em]">{title}</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/80">{text}</p>
              </header>
              <div className={`relative w-full ${span === "lg:col-span-7" ? "mx-auto max-w-[540px] lg:mr-0" : "mx-auto max-w-[480px]"}`}>
                <Preview />
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Section 3A — Instagram to CRM                                       */
/* ------------------------------------------------------------------ */

const WORKFLOW = ["Instagram Inquiry", "ClinicFlow CRM", "Patient Lead", "Appointment", "Doctor Assignment"];

const STAGES = ["New", "Contacted", "Booked", "Converted"] as const;
type Stage = (typeof STAGES)[number];

const STAGE_ACTION: Record<Stage, string | null> = {
  New: "Mark as contacted",
  Contacted: "Book appointment",
  Booked: "Convert to patient record",
  Converted: null,
};

const INITIAL_LEADS: { id: number; name: string; ask: string; source: string; stage: Stage }[] = [
  { id: 1, name: "Maria Iqbal", ask: "Skin consultation", source: "Direct message", stage: "New" },
  { id: 2, name: "Usman Tariq", ask: "Teeth cleaning", source: "Post comment", stage: "Contacted" },
  { id: 3, name: "Sara Javed", ask: "General check-up", source: "Campaign", stage: "Booked" },
  { id: 4, name: "Hamza Sheikh", ask: "Follow-up question", source: "Direct message", stage: "Converted" },
];

function LeadBoard() {
  const [leads, setLeads] = useState(INITIAL_LEADS);
  const [filter, setFilter] = useState<Stage | "All">("All");
  const [selectedId, setSelectedId] = useState(1);
  const shown = leads.filter((l) => filter === "All" || l.stage === filter);
  const selected = shown.find((l) => l.id === selectedId) ?? shown[0];
  const action = selected ? STAGE_ACTION[selected.stage] : null;

  const advance = () => {
    if (!selected) return;
    const next = STAGES[STAGES.indexOf(selected.stage) + 1];
    if (!next) return;
    setLeads((all) => all.map((l) => (l.id === selected.id ? { ...l, stage: next } : l)));
    setSelectedId(selected.id);
    if (filter !== "All") setFilter(next);
  };

  const booked = leads.filter((l) => l.stage === "Booked" || l.stage === "Converted").length;

  return (
    <div className="flex h-full flex-col rounded-3xl bg-white p-3 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-2 px-1">
        <div>
          <p className="text-[11px] text-ink/50">ClinicFlow · Interactive demo</p>
          <p className="text-xl font-semibold tracking-[-0.03em]">Patient leads</p>
        </div>
        <p className="text-xs text-ink/60">
          <b className="text-ink">{booked} of {leads.length}</b> reached an appointment
        </p>
      </div>

      <div className="mt-4 flex gap-1 overflow-x-auto rounded-full bg-paper p-1" role="group" aria-label="Filter leads by status">
        {(["All", ...STAGES] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={filter === s}
            onClick={() => setFilter(s)}
            className={`flex-1 rounded-full px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${filter === s ? "bg-ink text-white" : "hover:bg-white"}`}
          >
            {s} <span className="opacity-55">{s === "All" ? leads.length : leads.filter((l) => l.stage === s).length}</span>
          </button>
        ))}
      </div>

      <ul className="mt-2 min-h-[244px] space-y-1">
        {shown.map((lead) => (
          <li key={lead.id} className="rise">
            <button
              type="button"
              aria-pressed={selected?.id === lead.id}
              onClick={() => setSelectedId(lead.id)}
              className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-colors ${
                selected?.id === lead.id ? "border-ink/80" : "border-ink/8 hover:border-ink/30"
              }`}
            >
              <Avatar name={lead.name} className="h-9 w-9 text-xs" tone={selected?.id === lead.id ? "bg-lime" : "bg-mist"} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{lead.name}</span>
                <span className="block truncate text-[11px] text-ink/50">
                  {lead.ask} · {lead.source}
                </span>
              </span>
              <Chip status={lead.stage} />
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="rounded-2xl bg-paper p-6 text-center text-sm text-ink/55">No leads in this stage.</li>}
      </ul>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper p-3">
        <p className="text-xs text-ink/65" aria-live="polite">
          {!selected
            ? "Choose another stage to see leads."
            : action
              ? `Next step for ${selected.name}`
              : `${selected.name} is now a patient record.`}
        </p>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setLeads(INITIAL_LEADS);
              setFilter("All");
              setSelectedId(1);
            }}
            className="rounded-full px-3 py-2 text-xs font-medium hover:bg-white"
          >
            Reset
          </button>
          {action && (
            <button type="button" onClick={advance} className="rounded-full bg-ink px-4 py-2 text-xs font-medium text-white hover:bg-black">
              {action}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Conversation() {
  const [ref, seen] = useInView<HTMLDivElement>(0.4);
  const messages = [
    { mine: false, text: "Hi! I saw your post. Do you do skin consultations?" },
    { mine: true, text: "Yes, we do. Would you like to book a visit?" },
    { mine: false, text: "Yes please. Is Thursday evening possible?" },
    { mine: true, text: "Dr. Raza has 5:30 PM free. Shall I hold it?" },
  ];
  return (
    <div ref={ref} className="mx-auto flex h-full w-full max-w-[380px] flex-col rounded-[2.25rem] bg-ink p-2 lg:max-w-none">
      <div className="flex flex-1 flex-col rounded-[1.8rem] bg-white p-3.5">
        <div className="flex items-center gap-2.5 border-b border-ink/8 pb-3">
          <span className="rounded-full bg-[conic-gradient(from_200deg,#f9a13a,#e1306c,#8a3ab9,#f9a13a)] p-[2px]">
            <Avatar name="Maria Iqbal" tone="bg-white" />
          </span>
          <div>
            <p className="text-[13px] font-semibold leading-tight">maria.iqbal</p>
            <p className="text-[11px] text-ink/50">Instagram direct · Sample</p>
          </div>
        </div>
        <ol className="flex flex-1 flex-col justify-end gap-2 py-4">
          {messages.map((m, i) => (
            <li
              key={m.text}
              className={`max-w-[84%] rounded-[20px] px-3.5 py-2.5 text-[13px] leading-snug transition-all duration-500 ${
                m.mine ? "self-end rounded-br-md bg-ink text-white" : "self-start rounded-bl-md bg-mist"
              } ${seen ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
              style={{ transitionDelay: `${300 + i * 450}ms` }}
            >
              {m.text}
            </li>
          ))}
        </ol>
        <div className="rounded-2xl bg-lime p-3">
          <p className="text-xs font-semibold">Lead added to ClinicFlow</p>
          <p className="mt-0.5 text-[11px] text-ink/65">Maria Iqbal · Skin consultation</p>
        </div>
      </div>
    </div>
  );
}

const IG_FEATURES = [
  ["Capture", "Instagram leads through supported Zernio integrations and workflows."],
  ["Centralize", "Keep incoming patient inquiries in one place."],
  ["Track", "See new leads and where each one stands."],
  ["Convert", "Turn inquiries into patient records."],
  ["Follow up", "Stay in touch with prospective patients."],
  ["Measure", "Know which leads become appointments."],
];

function InstagramFeature() {
  return (
    <div id="instagram" className="scroll-mt-[74px] rounded-3xl bg-mist p-3 sm:p-6 lg:p-10">
      <Reveal className="grid gap-4 px-2 pt-4 lg:grid-cols-12 lg:items-end lg:px-0 lg:pt-0">
        <h3 className="max-w-[15ch] text-[clamp(2.2rem,4.8vw,4.4rem)] font-medium leading-[0.98] tracking-[-0.052em] lg:col-span-8">
          Every Instagram inquiry. <span className="font-serif font-normal italic tracking-[-0.02em]">Inside your clinic.</span>
        </h3>
        <p className="max-w-sm text-[15px] leading-relaxed text-ink/65 lg:col-span-4">
          Patients reach out through DMs, comments, posts and campaigns. Through Zernio, ClinicFlow brings supported inquiries and lead events into your CRM.
        </p>
      </Reveal>

      <Reveal delay={100} className="mt-8">
        <ol className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-0" aria-label="Lead workflow">
          {WORKFLOW.map((step, i) => (
            <li key={step} className="flex flex-col md:flex-1 md:flex-row md:items-center md:last:flex-none">
              <span className={`rounded-full px-4 py-2.5 text-center text-xs font-semibold md:whitespace-nowrap md:px-2.5 xl:px-4 ${i === 0 ? "bg-ink text-white" : "bg-white"}`}>
                {step}
              </span>
              {i < WORKFLOW.length - 1 && (
                <span className="flow-line relative mx-auto mt-1.5 h-3 w-px overflow-hidden bg-ink/25 md:mx-1 md:mt-0 md:h-px md:w-auto md:min-w-2 md:flex-1" aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>
      </Reveal>

      <div className="grid-cols-1 mt-6 grid gap-3 lg:grid-cols-[360px_minmax(0,1fr)]">
        <Reveal delay={100}>
          <Conversation />
        </Reveal>
        <Reveal delay={220}>
          <LeadBoard />
        </Reveal>
      </div>

      <ul className="mt-8 grid gap-x-8 px-2 sm:grid-cols-2 lg:grid-cols-3 lg:px-0">
        {IG_FEATURES.map(([title, text], i) => (
          <li key={title}>
            <Reveal delay={(i % 3) * 90} className="h-full border-t border-ink/15 py-4">
              <p className="text-base font-semibold tracking-[-0.02em]">{title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink/60">{text}</p>
            </Reveal>
          </li>
        ))}
      </ul>
      <p className="mt-4 px-2 text-xs leading-relaxed text-ink/55 lg:px-0">
        The Instagram integration depends on your connected account and the capabilities Zernio supports. Not every DM, comment or Instagram event is captured automatically. Instagram is a trademark of Meta Platforms, Inc.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section 3B — Financials                                             */
/* ------------------------------------------------------------------ */

/* Fictional sample figures in PKR. Revenue = collected + outstanding, and the
   doctor split and daily trend both add up to the revenue shown. */
const FINANCE = {
  Daily: {
    period: "Today",
    trendTitle: "Last 7 working days",
    revenue: 85000,
    collected: 71500,
    outstanding: 13500,
    expenses: 31000,
    trend: [68000, 74000, 59000, 81000, 70000, 75000, 85000],
    spend: [27000, 29000, 22000, 30000, 24000, 25000, 31000],
    labels: ["D1", "D2", "D3", "D4", "D5", "D6", "Today"],
    doctors: [28000, 23000, 17000, 17000],
    funnel: [24, 17, 17, 14],
  },
  Weekly: {
    period: "This week",
    trendTitle: "Last 6 weeks",
    revenue: 512000,
    collected: 448000,
    outstanding: 64000,
    expenses: 188000,
    trend: [438000, 461000, 452000, 497000, 486000, 512000],
    spend: [171000, 176000, 169000, 183000, 180000, 188000],
    labels: ["W1", "W2", "W3", "W4", "W5", "Now"],
    doctors: [171000, 138000, 112000, 91000],
    funnel: [132, 118, 118, 103],
  },
  Monthly: {
    period: "This month",
    trendTitle: "Last 6 months",
    revenue: 2140000,
    collected: 1904000,
    outstanding: 236000,
    expenses: 790000,
    trend: [1620000, 1740000, 1690000, 1880000, 1970000, 2140000],
    spend: [668000, 702000, 691000, 744000, 761000, 790000],
    labels: ["M1", "M2", "M3", "M4", "M5", "Now"],
    doctors: [714000, 576000, 468000, 382000],
    funnel: [548, 487, 487, 431],
  },
};
type Range = keyof typeof FINANCE;

const DOCTOR_NAMES = ["Dr. Sana Malik", "Dr. Omar Farooq", "Dr. Mehwish Raza", "3 other doctors"];
const FUNNEL_LABELS = ["Appointments booked", "Visits completed", "Invoices raised", "Paid in full"];

const pkr = (n: number) => `PKR ${n.toLocaleString("en-US")}`;
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M` : `${Math.round(n / 1000)}K`);

function TrendChart({ range }: { range: Range }) {
  const data = FINANCE[range];
  const last = data.trend.length - 1;
  const [active, setActive] = useState(last);
  const index = Math.min(active, last);
  const max = Math.max(...data.trend) * 1.08;

  return (
    <div className="flex h-full flex-col rounded-3xl bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Revenue Trend</p>
          <p className="text-[11px] text-ink/50">{data.trendTitle}</p>
        </div>
        <div className="flex gap-4 text-[11px] text-ink/60">
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-sm bg-ink" /> Revenue
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-sm bg-[#a9c93f]" /> Expenses
          </span>
        </div>
      </div>
      <p className="mt-3 text-xs text-ink/60" aria-live="polite">
        <b className="text-ink">{data.labels[index]}</b> · Revenue {pkr(data.trend[index])} · Expenses {pkr(data.spend[index])}
      </p>
      <div className="mt-4 flex min-h-[220px] flex-1 items-stretch gap-1.5 sm:gap-3">
        {data.trend.map((value, i) => (
          <button
            key={`${range}-${i}`}
            type="button"
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => setActive(i)}
            aria-label={`${data.labels[i]}: revenue ${pkr(value)}, expenses ${pkr(data.spend[i])}`}
            className="flex min-w-0 flex-1 flex-col items-center gap-2"
          >
            <span className="flex w-full flex-1 items-end justify-center gap-0.5 sm:gap-1">
              <span
                className={`rise w-1/2 max-w-9 rounded-t-lg transition-colors ${i === index ? "bg-ink" : "bg-ink/20"}`}
                style={{ height: `${(value / max) * 100}%`, animationDelay: `${i * 50}ms` }}
              />
              <span
                className={`rise w-1/4 max-w-4 rounded-t-md transition-colors ${i === index ? "bg-[#a9c93f]" : "bg-[#a9c93f]/45"}`}
                style={{ height: `${(data.spend[i] / max) * 100}%`, animationDelay: `${i * 50 + 60}ms` }}
              />
            </span>
            <span className={`text-[10px] ${i === index ? "font-semibold" : "text-ink/45"}`}>{data.labels[i]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function FinanceFeature() {
  const [range, setRange] = useState<Range>("Monthly");
  const data = FINANCE[range];
  const margin = data.revenue - data.expenses;
  const rate = Math.round((data.collected / data.revenue) * 100);

  const kpis = [
    { label: `${range} Revenue`, value: data.revenue, note: "Total revenue billed", tone: "bg-lime" },
    { label: "Payments Collected", value: data.collected, note: `${rate}% of revenue received`, tone: "bg-white" },
    { label: "Outstanding Balance", value: data.outstanding, note: "Still to be paid", tone: "bg-white" },
    { label: "Expenses", value: data.expenses, note: `${pkr(margin)} left after expenses`, tone: "bg-white" },
  ];

  return (
    <div id="financials" className="mt-1.5 scroll-mt-[74px] rounded-3xl bg-ink p-3 sm:p-6 lg:p-10">
      <Reveal className="flex flex-col justify-between gap-6 px-2 pt-4 text-white md:flex-row md:items-end lg:px-0 lg:pt-0">
        <div>
          <h3 className="max-w-[13ch] text-[clamp(2.2rem,4.8vw,4.4rem)] font-medium leading-[0.98] tracking-[-0.052em]">
            Know where your clinic <span className="font-serif font-normal italic tracking-[-0.02em] text-lime">stands.</span>
          </h3>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/65">Revenue, payments and expenses, connected to the appointments behind them.</p>
        </div>
        <div className="self-start md:self-auto">
          <div className="flex gap-1 rounded-full bg-white/10 p-1" role="group" aria-label="Reporting period">
            {(Object.keys(FINANCE) as Range[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={range === key}
                onClick={() => setRange(key)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${range === key ? "bg-white text-ink" : "text-white hover:bg-white/10"}`}
              >
                {key}
              </button>
            ))}
          </div>
          <p className="mt-2 text-right text-[11px] text-white/45">{data.period} · Fictional sample data</p>
        </div>
      </Reveal>

      <Reveal delay={100} className="mt-8">
        <div className="grid grid-cols-1 gap-1.5 min-[480px]:grid-cols-2 lg:grid-cols-4">
          {kpis.map((k) => (
            <div key={k.label} className={`rounded-3xl p-4 sm:p-5 ${k.tone}`}>
              <p className="text-xs text-ink/60">{k.label}</p>
              <p key={range} className="rise mt-6 text-[clamp(1.5rem,2.5vw,2.4rem)] font-medium leading-none tracking-[-0.05em] tabular-nums">
                <span className="mr-1 text-[0.5em] tracking-normal">PKR</span>
                {k.value.toLocaleString("en-US")}
              </p>
              <p className="mt-3 text-[11px] text-ink/55">{k.note}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <div className="grid-cols-1 mt-1.5 grid gap-1.5 lg:grid-cols-12">
        <Reveal delay={100} className="lg:col-span-6">
          <TrendChart range={range} />
        </Reveal>

        <Reveal delay={180} className="lg:col-span-3">
          <div className="h-full rounded-3xl bg-white p-4 sm:p-5">
            <p className="text-sm font-semibold">Revenue by doctor</p>
            <p className="text-[11px] text-ink/50">{data.period}</p>
            <ul className="mt-5 space-y-4">
              {DOCTOR_NAMES.map((name, i) => (
                <li key={name}>
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="truncate font-medium">{name}</span>
                    <span className="tabular-nums text-ink/60">{short(data.doctors[i])}</span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-paper">
                    <div
                      className="h-2 rounded-full bg-ink transition-[width] duration-700"
                      style={{ width: `${(data.doctors[i] / data.doctors[0]) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <Reveal delay={260} className="lg:col-span-3">
          <div className="h-full rounded-3xl bg-paper p-4 sm:p-5">
            <p className="text-sm font-semibold">Appointment to revenue</p>
            <p className="text-[11px] text-ink/50">{data.period}</p>
            <ol className="mt-5 space-y-1.5">
              {FUNNEL_LABELS.map((label, i) => (
                <li key={label} className="relative overflow-hidden rounded-xl bg-white">
                  <span
                    className="absolute inset-y-0 left-0 bg-lime/70 transition-[width] duration-700"
                    style={{ width: `${(data.funnel[i] / data.funnel[0]) * 100}%` }}
                  />
                  <span className="relative flex items-center justify-between gap-2 px-3 py-3.5 text-xs">
                    <span className="font-medium">{label}</span>
                    <b className="tabular-nums">{data.funnel[i]}</b>
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[11px] text-ink/60">
              Average billed per completed visit: <b className="text-ink">{pkr(Math.round(data.revenue / data.funnel[1]))}</b>
            </p>
          </div>
        </Reveal>
      </div>
    </div>
  );
}

function GrowthSection() {
  return (
    <section id="growth">
      <SectionHeading eyebrow="Growth & financial control" aside="More than patient records: see where new patients come from and what your clinic earns.">
        From patient inquiries <span className="text-ink/35">to clinic revenue.</span>
      </SectionHeading>
      <div className="px-1.5">
        <InstagramFeature />
        <FinanceFeature />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing + footer                                                    */
/* ------------------------------------------------------------------ */

function Closing() {
  const style: CSSProperties = { backgroundImage: `url("${PHOTOS.closing}")` };
  return (
    <section className="p-1.5">
      <div
        className="relative flex min-h-[640px] flex-col justify-end overflow-hidden rounded-3xl bg-[#4a4038] bg-cover bg-[position:45%_20%] lg:min-h-[calc(100svh-80px)]"
        style={style}
        role="img"
        aria-label="A doctor smiling while talking with a patient"
      >
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(14_11_9/0.9)_0%,rgb(14_11_9/0.55)_50%,rgb(14_11_9/0.1)_85%)]" />
        <div className="relative p-5 text-white sm:p-10 lg:p-14">
          <Reveal>
            <h2 className="max-w-[18ch] text-[clamp(2.5rem,6.4vw,6rem)] font-medium leading-[0.96] tracking-[-0.056em]">
              Spend less time managing your clinic. <span className="font-serif font-normal italic tracking-[-0.02em] text-lime">More time caring for patients.</span>
            </h2>
          </Reveal>
          <Reveal delay={150} className="mt-8 flex flex-col justify-between gap-6 border-t border-white/25 pt-6 md:flex-row md:items-center">
            <p className="max-w-md text-base leading-relaxed text-white/85">Patients, doctors, appointments, inquiries, and finances — all connected in one place.</p>
            <div className="flex flex-col items-start gap-3 md:items-end">
              <Button tone="lime" href="/signup">
                Start Managing Your Clinic
              </Button>
              <p className="text-xs text-white/65">Built for modern clinics that want to operate smarter.</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="flex flex-col gap-6 px-3 py-8 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
      <a href="#top" className="flex items-center gap-2.5">
        <LogoMark className="h-8 w-8" />
        <span className="font-semibold tracking-[-0.03em]">ClinicFlow</span>
      </a>
      <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-ink/65" aria-label="Footer">
        {NAV.map((item) => (
          <a key={item.href} href={item.href} className="hover:text-ink">
            {item.label}
          </a>
        ))}
      </nav>
      <p className="text-xs text-ink/50">© {new Date().getFullYear()} ClinicFlow. All names and figures shown are fictional.</p>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

/* Plays once per page load, not again when returning from /login or /signup. */
let splashPlayed = false;

export default function App() {
  const [loading, setLoading] = useState(() => !splashPlayed);
  const finishLoading = useCallback(() => {
    splashPlayed = true;
    setLoading(false);
  }, []);

  useEffect(() => {
    // Warm the hero photo while the splash counts.
    new Image().src = PHOTOS.hero.src;
  }, []);

  return (
    <>
      {loading && <Splash onDone={finishLoading} />}
      <Navbar />
      <main>
        <Hero ready={!loading} />
        <SystemSection />
        <GrowthSection />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
