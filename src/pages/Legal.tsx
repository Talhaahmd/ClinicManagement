import { Button, LogoMark } from "../components/brand";

const TITLES = { terms: "Terms of Service", privacy: "Privacy Policy" };

/* TODO: replace with the real, legally reviewed documents before launch. */
export default function Legal({ doc }: { doc: keyof typeof TITLES }) {
  return (
    <main className="grid min-h-[100svh] place-items-center bg-paper p-3">
      <div className="rise w-full max-w-[560px] rounded-3xl bg-white p-6 sm:p-10">
        <LogoMark />
        <h1 className="mt-8 text-4xl font-medium leading-none tracking-[-0.05em] sm:text-5xl">{TITLES[doc]}</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink/65">
          This document hasn’t been published yet. It will be available here before ClinicFlow accepts accounts.
        </p>
        <div className="mt-8 flex flex-wrap gap-2">
          <Button href="/signup">Back to sign up</Button>
          <a href="/login" className="rounded-full bg-paper px-5 py-3 text-sm font-medium hover:bg-mist">
            Back to login
          </a>
        </div>
      </div>
    </main>
  );
}
