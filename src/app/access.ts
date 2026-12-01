/**
 * DEMO MODE. Authentication isn't connected, so the app is reachable only
 * through this development-only switch. It is not a login: no identity exists.
 *
 * Production builds don't include the app at all (see Root.tsx).
 * TODO(integration): when real sign-in works, replace these checks with
 * `await getCurrentUser()` from services/authService, enforce access on the
 * server, and send new signups to /onboarding/clinic.
 */
const KEY = "clinicflow_demo_session";

export const demoAvailable = import.meta.env.DEV;
export const hasDemoSession = () => demoAvailable && localStorage.getItem(KEY) === "1";
export const startDemoSession = () => localStorage.setItem(KEY, "1");
export const endDemoSession = () => localStorage.removeItem(KEY);
