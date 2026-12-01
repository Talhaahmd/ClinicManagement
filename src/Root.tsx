import { lazy, Suspense, useEffect } from "react";
import App from "./App";
import AuthCallback from "./pages/AuthCallback";
import Legal from "./pages/Legal";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import { navigate, usePath } from "./router";

/* The application is only reachable in development Demo Mode (see app/access.ts). */
const ClinicApp = import.meta.env.DEV ? lazy(() => import("./app/AppRoot")) : null;
const isAppPath = (path: string) => path === "/app" || path.startsWith("/app/") || path.startsWith("/onboarding/");

/* Until authentication exists, production visitors are sent to the login screen. */
function ToLogin() {
  useEffect(() => navigate("/login", true), []);
  return null;
}

const ROUTES: Record<string, { title: string; element: () => React.ReactNode }> = {
  "/": { title: "ClinicFlow — Clinic Management, Simplified", element: () => <App /> },
  "/login": { title: "Log in — ClinicFlow", element: () => <Login /> },
  "/signup": { title: "Sign up — ClinicFlow", element: () => <Signup /> },
  "/auth/instagram/callback": { title: "Connecting Instagram — ClinicFlow", element: () => <AuthCallback /> },
  "/terms": { title: "Terms of Service — ClinicFlow", element: () => <Legal doc="terms" /> },
  "/privacy": { title: "Privacy Policy — ClinicFlow", element: () => <Legal doc="privacy" /> },
};

export default function Root() {
  const path = usePath();
  if (isAppPath(path)) {
    if (!ClinicApp) return <ToLogin />;
    return (
      <Suspense fallback={<div className="min-h-dvh bg-paper" />}>
        <ClinicApp path={path} />
      </Suspense>
    );
  }
  return <SiteRoute path={path} />;
}

function SiteRoute({ path }: { path: string }) {
  const route = ROUTES[path] ?? ROUTES["/"];

  useEffect(() => {
    document.title = route.title;
  }, [route]);

  return <div key={path}>{route.element()}</div>;
}
