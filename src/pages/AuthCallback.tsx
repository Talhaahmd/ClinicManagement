import { useEffect, useState } from "react";
import AuthMessage from "../components/auth/AuthMessage";
import { Button, LogoMark } from "../components/brand";
import { handleInstagramCallback, type AuthResult } from "../services/authService";

/** Where Instagram returns the user. It only reports what the service verifies. */
export default function AuthCallback() {
  const [result, setResult] = useState<AuthResult | null>(null);
  // Read once: the query is cleared below, and effects run twice in StrictMode.
  const [params] = useState(() => new URLSearchParams(window.location.search));

  useEffect(() => {
    let active = true;
    // Don't leave an authorization code in the address bar or browser history.
    window.history.replaceState({}, "", window.location.pathname);
    handleInstagramCallback(params)
      .catch((): AuthResult => ({ status: "error", message: "We couldn’t finish connecting to Instagram. Please try again." }))
      .then((next) => active && setResult(next));
    return () => {
      active = false;
    };
  }, [params]);

  return (
    <main className="grid min-h-[100svh] place-items-center bg-paper p-3">
      <div className="rise w-full max-w-[440px] rounded-3xl bg-white p-6 sm:p-9">
        <LogoMark />
        <h1 className="mt-8 text-4xl font-medium leading-none tracking-[-0.05em]">Instagram connection</h1>
        <div className="mt-6" aria-live="polite">
          {result ? (
            <AuthMessage result={result} />
          ) : (
            <p className="flex items-center gap-3 rounded-2xl bg-paper p-4 text-sm">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-ink" aria-hidden="true" />
              Checking your Instagram response…
            </p>
          )}
        </div>
        {result && result.status !== "success" && (
          <Button href="/login" className="mt-6">
            Back to login
          </Button>
        )}
      </div>
    </main>
  );
}
