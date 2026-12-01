import type { AuthResult } from "../../services/authService";

/**
 * Development-only way to review UI states the placeholder can't produce:
 * /login?preview=loading | not_configured | error | success
 * `import.meta.env.DEV` is false in production builds, so a visitor can never
 * make the live site display a success message.
 */
export function readPreview(): { loading: boolean; result: AuthResult | null } | null {
  if (!import.meta.env.DEV) return null;
  const state = new URLSearchParams(window.location.search).get("preview");
  if (state === "loading") return { loading: true, result: null };
  if (state === "not_configured")
    return { loading: false, result: { status: "not_configured", message: "Instagram authentication has not been configured yet." } };
  if (state === "error")
    return { loading: false, result: { status: "error", message: "Something went wrong while contacting Instagram. Please try again." } };
  if (state === "success")
    return { loading: false, result: { status: "success", user: { id: "preview", username: "sample_clinic" } } };
  return null;
}
