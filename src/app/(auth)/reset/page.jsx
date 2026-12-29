import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import AuthFooter from "@/components/auth/AuthFooter";
import AuthLogo from "@/components/auth/AuthLogo";
import ResetPasswordForm from "@/features/auth/components/ResetPasswordForm";

export const metadata = {
  title: "Reset Password | READP",
  description: "Recover access to your REA account",
};

export default function ResetPasswordPage() {
  return (
    <main className="rea-login rea-reset-page">
      <section className="rea-login__brand">
        <AuthBrandPanel />
      </section>

      <section className="rea-login__right">
        <div className="rea-login__mobile-brand">
          <AuthLogo />
        </div>

        <div className="rea-login__card rea-reset-card">
          <div className="rea-reset-card__header">
            <div className="rea-reset-card__icon">
              <span className="rea-reset-card__icon-inner">
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="4" y="10" width="16" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 7.8-1.2" />
                  <path d="M16 3v4h4" />
                  <path d="M20 7a6 6 0 0 0-4-4" />
                  <circle cx="12" cy="15" r="1" />
                  <path d="M12 16v2" />
                </svg>
              </span>
            </div>

            <div className="rea-reset-card__eyebrow">ACCOUNT RECOVERY</div>

            <h1>Forgot your password?</h1>

            <p>
              {`No worries. Enter your registered email address and we'll send you
              a verification code to help you securely reset your password.`}
            </p>
          </div>

          <ResetPasswordForm />

          <AuthFooter />
        </div>
      </section>
    </main>
  );
}
