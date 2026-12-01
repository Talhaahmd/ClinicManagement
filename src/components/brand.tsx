import type { ReactNode } from "react";

/* Logo, arrow and pill button shared by the landing page and auth screens. */

export function Arrow({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <path d="M3 13 13 3M5 3h8v8" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#141413" />
      <path
        d="M7 17h5l3-7 4 13 2-6h4"
        fill="none"
        stroke="#d8f26e"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Button({
  children,
  onClick,
  href,
  tone = "dark",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  tone?: "dark" | "light" | "lime" | "ghost";
  className?: string;
}) {
  const tones = {
    dark: "bg-ink text-white hover:bg-black",
    light: "bg-white text-ink hover:bg-paper",
    lime: "bg-lime text-ink hover:bg-[#e4fa86]",
    ghost: "border border-white/50 text-white hover:bg-white/15",
  };
  const cls = `group inline-flex items-center justify-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 text-sm font-medium whitespace-nowrap transition-colors duration-300 ${tones[tone]} ${className}`;
  const inner = (
    <>
      {children}
      <span
        className={`grid h-8 w-8 place-items-center rounded-full transition-transform duration-300 group-hover:rotate-45 ${
          tone === "dark" ? "bg-white text-ink" : tone === "ghost" ? "bg-white/20" : "bg-ink text-white"
        }`}
      >
        <Arrow />
      </span>
    </>
  );
  return href ? (
    <a href={href} className={cls}>
      {inner}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}
