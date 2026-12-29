import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import AuthFooter from "@/components/auth/AuthFooter";
import AuthLogo from "@/components/auth/AuthLogo";
import ChangePasswordForm from "@/features/auth/components/ChangePasswordForm";
import AuthGuard from "@/features/auth/components/AuthGuard";
import { AUTH_STAGES } from "@/store/authStore";

export const metadata = {
  title: "Change Password | READP",
  description: "Update your account password securely",
};

export default function ChangePasswordPage() {
  return (
    <AuthGuard allowedStage={AUTH_STAGES.CHANGE_PASSWORD}>
      <main className="rea-login rea-change-password-page">
        {/* Left branding */}
        <section className="rea-login__brand">
          <AuthBrandPanel />
        </section>

        {/* Right form */}
        <section className="rea-login__right">
          <div className="rea-login__mobile-brand">
            <AuthLogo />
          </div>

          <div className="rea-login__card rea-password-card">
            <div className="rea-password-card__header">
              <div className="rea-password-card__icon">
                <svg
                  width="29"
                  height="29"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="5" y="10" width="14" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  <path d="m10 15 1.5 1.5L14.5 13" />
                </svg>
              </div>

              <div className="rea-password-card__eyebrow">ACCOUNT SECURITY</div>

              <h1>Change your password</h1>

              <p>
                {`Protect your account by setting a strong, secure password. Choose
              a password you haven't used before.`}
              </p>
            </div>

            <ChangePasswordForm />

            <AuthFooter />
          </div>
        </section>
      </main>
    </AuthGuard>
  );
}
