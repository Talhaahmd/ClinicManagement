/**
 * ClinicFlow authentication service — PLACEHOLDER.
 *
 * Every auth action in the UI goes through this file, so connecting Instagram
 * later should not require changes to the screens.
 *
 * Nothing here authenticates anyone. No method may return `success` until a
 * backend has verified the user and created a session.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * SECURITY: this file ships to the browser. Never put an Instagram app secret,
 * a Zernio API key or an access token here, or in any VITE_* variable (Vite
 * copies those into the public JavaScript bundle).
 *
 * IDENTITY vs. DATA: these are two separate steps.
 *   1. Sign-in   — Instagram OAuth proves who the user is.
 *   2. Data link — Zernio connects that Instagram account to your Zernio
 *                  workspace so your SERVER can read supported data. Zernio's
 *                  documented connect flow is not a login system, and its
 *                  redirect query parameters (accountId, username…) must never
 *                  be trusted as proof of identity.
 * ────────────────────────────────────────────────────────────────────────────
 */

export const instagramAuthConfig = {
  // TODO(integration): Instagram App ID / Client ID — set VITE_INSTAGRAM_APP_ID.
  appId: import.meta.env.VITE_INSTAGRAM_APP_ID ?? "",
  // TODO(integration): Redirect URI — set VITE_INSTAGRAM_REDIRECT_URI. It must
  // match the Meta app settings exactly and point to /auth/instagram/callback.
  redirectUri: import.meta.env.VITE_INSTAGRAM_REDIRECT_URI ?? "",
  // TODO(integration): OAuth authorization URL, from Meta's current
  // "Instagram API with Instagram Login" documentation.
  authorizeUrl: import.meta.env.VITE_INSTAGRAM_AUTHORIZE_URL ?? "",
  // TODO(integration): Your backend, which does the token exchange and sessions.
  apiBaseUrl: import.meta.env.VITE_AUTH_API_BASE_URL ?? "",
};

export type AuthIntent = "login" | "signup";

export type User = {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
};

export type AuthResult =
  | { status: "not_configured"; message: string }
  | { status: "error"; message: string }
  | { status: "success"; user: User };

const NOT_CONFIGURED: AuthResult = {
  status: "not_configured",
  message: "Instagram authentication has not been configured yet, so you are not signed in. No Instagram data was requested.",
};

/** Placeholder latency so the loading state can be seen. Remove when real. */
const placeholderDelay = () => new Promise<void>((resolve) => setTimeout(resolve, 900));

async function startInstagramAuth(_intent: AuthIntent): Promise<AuthResult> {
  await placeholderDelay();
  // TODO(integration): Start OAuth.
  //   a. Ask your backend to create a random, single-use `state` value tied to
  //      this browser and to `_intent`.
  //   b. Redirect to instagramAuthConfig.authorizeUrl with the app ID,
  //      redirect URI, response_type=code, the scopes you need and `state`.
  //   The page then leaves, so keep the returned promise pending.
  return NOT_CONFIGURED;
}

export const loginWithInstagram = () => startInstagramAuth("login");

export const signupWithInstagram = () => startInstagramAuth("signup");

export async function handleInstagramCallback(params: URLSearchParams): Promise<AuthResult> {
  await placeholderDelay();

  if (params.has("error")) {
    return {
      status: "error",
      message: "Instagram authorization was cancelled or didn’t complete. You are not signed in.",
    };
  }

  // TODO(integration): Authentication callback and token exchange.
  //   a. Send `code` and `state` to your backend over HTTPS.
  //   b. The backend verifies `state`, then exchanges `code` for a token using
  //      the app secret. This must happen on the server only.
  // TODO(integration): Session management — the backend sets an HttpOnly,
  //   Secure, SameSite cookie. Don't keep tokens in localStorage.
  // TODO(integration): After sign-in, have the backend start the Zernio account
  //   connection and data import (server-side ZERNIO_API_KEY).
  // TODO(integration): after a first-time signup, send the user to
  //   /onboarding/clinic; returning users go to /app/dashboard (app/access.ts).
  // Return `success` only with a user your backend has verified.
  return NOT_CONFIGURED;
}

export async function getCurrentUser(): Promise<User | null> {
  // TODO(integration): User profile retrieval — e.g. GET `${apiBaseUrl}/me`
  // with `credentials: "include"`.
  return null;
}

export async function logout(): Promise<void> {
  // TODO(integration): Call your backend to destroy the session and clear its cookie.
}
