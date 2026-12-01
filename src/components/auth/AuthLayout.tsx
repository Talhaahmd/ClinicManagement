import type { ReactNode } from "react";
import { Arrow, LogoMark } from "../brand";

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1800&q=80`;

export type AuthVisual = {
  photoId: string;
  position: string;
  headline: ReactNode;
  text: string;
  card: ReactNode;
};

function Wordmark() {
  return (
    <a href="/" className="flex items-center gap-2.5" aria-label="ClinicFlow home">
      <LogoMark />
      <span className="leading-none">
        <span className="block text-[19px] font-semibold tracking-[-0.04em]">ClinicFlow</span>
        <span className="mt-1 block text-[10px] opacity-60">Clinic Management, Simplified</span>
      </span>
    </a>
  );
}

/** Two cards on desktop (editorial photo + form), stacked on smaller screens. */
export default function AuthLayout({ visual, children }: { visual: AuthVisual; children: ReactNode }) {
  return (
    <div className="grid min-h-[100svh] grid-cols-1 content-start gap-1.5 p-1.5 lg:grid-cols-[1.15fr_1fr] lg:content-stretch">
      <aside
        className="relative flex min-h-[250px] flex-col justify-between overflow-hidden rounded-3xl bg-[#3b4747] bg-cover text-white sm:min-h-[320px] lg:sticky lg:top-1.5 lg:h-[calc(100svh-12px)] lg:min-h-[640px]"
        style={{ backgroundImage: `url("${photo(visual.photoId)}")`, backgroundPosition: visual.position }}
      >
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_12_12/0.88)_0%,rgb(10_12_12/0.4)_50%,rgb(10_12_12/0.2)_75%,rgb(10_12_12/0.55)_100%)]" />
        <div className="relative flex items-start justify-between gap-4 p-4 sm:p-6">
          <div className="rounded-2xl bg-white/90 py-2 pl-2 pr-4 text-ink backdrop-blur-md">
            <Wordmark />
          </div>
        </div>

        <div className="relative p-5 sm:p-7 lg:p-10">
          <div className="drift mb-8 hidden w-[300px] lg:ml-auto lg:block [@media(max-height:759px)]:!hidden">{visual.card}</div>
          <p className="text-[clamp(2.1rem,4.6vw,5.2rem)] font-medium leading-[0.94] tracking-[-0.058em]">{visual.headline}</p>
          <p className="mt-4 hidden max-w-md text-[15px] leading-relaxed text-white/75 sm:block">{visual.text}</p>
        </div>
      </aside>

      <main className="flex flex-col rounded-3xl bg-paper p-2 sm:p-5">
        <div className="flex justify-end">
          <a href="/" className="group flex items-center gap-2 rounded-full px-3 py-2 text-[13px] font-medium transition-colors hover:bg-white">
            <Arrow className="h-3 w-3 -rotate-[135deg] transition-transform group-hover:-translate-x-0.5" />
            Back to home
          </a>
        </div>
        <div className="flex flex-1 items-center justify-center py-3 sm:py-8">{children}</div>
        <p className="px-3 pb-2 pt-3 text-center text-[11px] text-ink/50">
          © {new Date().getFullYear()} ClinicFlow. Sample data shown for illustration.
        </p>
      </main>
    </div>
  );
}
