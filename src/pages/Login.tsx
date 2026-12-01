import AuthCard from "../components/auth/AuthCard";
import AuthLayout from "../components/auth/AuthLayout";
import { loginWithInstagram } from "../services/authService";

const APPOINTMENT = (
  <div className="glass rounded-3xl p-2.5 text-ink shadow-2xl shadow-black/20">
    <p className="px-2 pb-2 pt-1 text-xs font-semibold">Next appointment</p>
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3">
      <span className="grid h-10 w-10 place-items-center rounded-full bg-lime text-xs font-semibold" aria-hidden="true">
        BA
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold">Bilal Ahmed</span>
        <span className="block text-[11px] text-ink/55">11:00 AM · Dr. Omar Farooq</span>
      </span>
      <span className="rounded-full bg-mist px-2.5 py-1 text-[11px] font-medium">Sample</span>
    </div>
  </div>
);

export default function Login() {
  return (
    <AuthLayout
      visual={{
        photoId: "1758691462878-6edc3d3da1be",
        position: "40% 25%",
        headline: (
          <>
            Run your clinic.
            <br />
            Not your <span className="font-serif font-normal italic tracking-[-0.02em] text-lime">chaos.</span>
          </>
        ),
        text: "Patients, doctors, appointments and finances, together in one system.",
        card: APPOINTMENT,
      }}
    >
      <AuthCard
        title="Welcome back."
        description="Your clinic, your patients, your operations — everything in one place."
        buttonLabel="Continue with Instagram"
        authenticate={loginWithInstagram}
        switchPrompt="New to ClinicFlow?"
        switchLabel="Sign up"
        switchHref="/signup"
      />
    </AuthLayout>
  );
}
