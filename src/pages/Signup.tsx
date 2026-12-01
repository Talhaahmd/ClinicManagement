import AuthCard from "../components/auth/AuthCard";
import AuthLayout from "../components/auth/AuthLayout";
import { signupWithInstagram } from "../services/authService";

const WORKSPACE = (
  <div className="glass rounded-3xl p-2.5 text-ink shadow-2xl shadow-black/20">
    <p className="px-2 pb-2 pt-1 text-xs font-semibold">Inside your workspace</p>
    <ul className="space-y-1.5">
      {[
        ["01", "Patients and records"],
        ["02", "Doctors and scheduling"],
        ["03", "Payments and expenses"],
      ].map(([n, label]) => (
        <li key={n} className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 text-[13px] font-medium">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-[10px] font-semibold text-lime">{n}</span>
          {label}
        </li>
      ))}
    </ul>
  </div>
);

export default function Signup() {
  return (
    <AuthLayout
      visual={{
        photoId: "1758691462863-9e1b8a863140",
        position: "68% 30%",
        headline: (
          <>
            One system.
            <br />
            <span className="font-serif font-normal italic tracking-[-0.02em] text-lime">Complete control.</span>
          </>
        ),
        text: "Spend less time managing your clinic and more time caring for patients.",
        card: WORKSPACE,
      }}
    >
      <AuthCard
        title="Start managing your clinic."
        description="Create your ClinicFlow workspace and bring your clinic operations into one place."
        buttonLabel="Sign up with Instagram"
        authenticate={signupWithInstagram}
        switchPrompt="Already have an account?"
        switchLabel="Log in"
        switchHref="/login"
      />
    </AuthLayout>
  );
}
