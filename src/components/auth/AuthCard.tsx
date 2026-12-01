import { useEffect, useRef, useState } from "react";
import { demoAvailable, startDemoSession } from "../../app/access";
import { navigate } from "../../router";
import type { AuthResult } from "../../services/authService";
import { LogoMark } from "../brand";
import AuthMessage from "./AuthMessage";
import InstagramAuthButton from "./InstagramAuthButton";
import { readPreview } from "./preview";

export default function AuthCard({
  title,
  description,
  buttonLabel,
  authenticate,
  switchPrompt,
  switchLabel,
  switchHref,
}: {
  title: string;
  description: string;
  buttonLabel: string;
  authenticate: () => Promise<AuthResult>;
  switchPrompt: string;
  switchLabel: string;
  switchHref: string;
}) {
  const [preview] = useState(readPreview);
  const [loading, setLoading] = useState(preview?.loading ?? false);
  const [result, setResult] = useState<AuthResult | null>(preview?.result ?? null);
  const [isPreview, setIsPreview] = useState(Boolean(preview?.result));
  const mounted = useRef(true);
  const busy = useRef(false);

  useEffect(() => {
    mounted.current = true;
    // Returning with the browser's Back button from Instagram can restore the
    // page from cache mid-request; make sure the button isn't stuck.
    const reset = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      busy.current = false;
      setLoading(false);
    };
    window.addEventListener("pageshow", reset);
    return () => {
      mounted.current = false;
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  const start = async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setResult(null);
    setIsPreview(false);
    let next: AuthResult;
    try {
      next = await authenticate();
    } catch {
      next = { status: "error", message: "Something went wrong while contacting Instagram. Check your connection and try again." };
    }
    busy.current = false;
    if (!mounted.current) return;
    // DEVELOPMENT ONLY: until Instagram is connected, the button opens the demo
    // portal. This is not a sign-in, and production builds never take this path.
    // TODO(integration): remove once authenticate() can return a real success.
    if (demoAvailable && next.status === "not_configured") {
      startDemoSession();
      navigate("/app/dashboard");
      return;
    }
    setLoading(false);
    setResult(next);
  };

  return (
    <div className="rise w-full max-w-[440px] rounded-3xl bg-white p-5 shadow-2xl shadow-ink/5 sm:p-9">
      <div className="flex items-center gap-2">
        <LogoMark className="h-8 w-8" />
        <span className="text-[15px] font-semibold tracking-[-0.03em]">ClinicFlow</span>
      </div>

      <h1 className="mt-8 text-[clamp(2.4rem,4vw,3.25rem)] font-medium leading-[0.98] tracking-[-0.055em]">{title}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink/60">{description}</p>

      <div className="mt-8">
        <InstagramAuthButton label={buttonLabel} loading={loading} onClick={start} describedBy="instagram-note" />
        <p id="instagram-note" className="mt-3 text-center text-xs leading-relaxed text-ink/55">
          {demoAvailable
            ? "Instagram isn’t connected yet. This opens the demo portal with sample data."
            : "Securely connect your Instagram account to continue."}
        </p>
        <div aria-live="polite" className={result ? "mt-4" : ""}>
          {result && <AuthMessage result={result} preview={isPreview} />}
        </div>
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-ink/55">
        By continuing, you agree to ClinicFlow’s{" "}
        <a href="/terms" className="font-medium text-ink underline underline-offset-2">
          Terms of Service
        </a>{" "}
        and{" "}
        <a href="/privacy" className="font-medium text-ink underline underline-offset-2">
          Privacy Policy
        </a>
        .
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper py-2 pl-4 pr-2">
        <p className="text-[13px] text-ink/65">{switchPrompt}</p>
        <a href={switchHref} className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold transition-colors hover:bg-ink hover:text-white">
          {switchLabel}
        </a>
      </div>
    </div>
  );
}
