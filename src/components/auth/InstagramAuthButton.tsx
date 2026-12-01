import { Arrow } from "../brand";

function InstagramGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5.5" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.2" cy="6.8" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function InstagramAuthButton({
  label,
  loading,
  onClick,
  describedBy,
}: {
  label: string;
  loading: boolean;
  onClick: () => void;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-busy={loading}
      aria-describedby={describedBy}
      className="group flex min-h-14 w-full items-center justify-between gap-3 rounded-full bg-ink p-2 text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-black hover:shadow-xl hover:shadow-ink/20 active:translate-y-0 disabled:cursor-wait disabled:opacity-75 disabled:hover:translate-y-0 disabled:hover:shadow-none"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/12">
        <InstagramGlyph />
      </span>
      <span className="text-[15px] font-medium">{loading ? "Connecting…" : label}</span>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform duration-300 group-enabled:group-hover:rotate-45">
        {loading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-ink motion-reduce:animate-none" aria-hidden="true" />
        ) : (
          <Arrow />
        )}
      </span>
    </button>
  );
}
