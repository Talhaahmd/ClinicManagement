import type { AuthResult } from "../../services/authService";

const COPY = {
  not_configured: { title: "Instagram isn’t connected yet", tone: "bg-lime" },
  error: { title: "We couldn’t continue with Instagram", tone: "border border-[#b42318]/30 bg-[#fdf0ee]" },
  success: { title: "Signed in", tone: "bg-ink text-white" },
};

/** Branded inline feedback for every authentication outcome. */
export default function AuthMessage({ result, preview = false }: { result: AuthResult; preview?: boolean }) {
  const { title, tone } = COPY[result.status];
  return (
    <div role={result.status === "error" ? "alert" : "status"} className={`rise rounded-2xl p-4 text-left ${tone}`}>
      {preview && (
        <p className="mb-2 inline-block rounded-full border border-current/30 px-2.5 py-0.5 text-[11px] font-semibold">
          Design preview — not a real result
        </p>
      )}
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 text-[13px] leading-relaxed opacity-75">
        {result.status === "success" ? `Welcome, @${result.user.username}. Opening your workspace…` : result.message}
      </p>
    </div>
  );
}
