import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import AuthFooter from "@/components/auth/AuthFooter";
import AuthLogo from "@/components/auth/AuthLogo";
import OTPForm from "@/features/auth/components/OTPForm";
import AuthGuard from "@/features/auth/components/AuthGuard";
import { AUTH_STAGES } from "@/store/authStore";

export const metadata = {
  title: "Verify OTP | READP",
  description: "Secure account verification",
};

export default function VerifyOTPPage() {
  return (
    <AuthGuard allowedStage={AUTH_STAGES.OTP_VERIFICATION}>
      <main className="rea-login rea-otp-page">
        <section className="rea-login__brand">
          <AuthBrandPanel />
        </section>

        <section className="rea-login__right">
          <div className="rea-login__mobile-brand">
            <AuthLogo />
          </div>

          <div className="rea-login__card rea-otp-card">
            <div className="rea-otp-card__icon">
              <span className="rea-otp-card__icon-inner">
                <svg
                  width="31"
                  height="31"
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
                  <circle cx="12" cy="15" r="1" />
                  <path d="M12 16v2" />
                </svg>
              </span>
            </div>

            <div className="rea-otp-card__heading">
              <span className="rea-otp-card__eyebrow">
                TWO-FACTOR AUTHENTICATION
              </span>

              <h1>Verify your identity</h1>

              <p>
                {`We've sent a 6-character verification code to your registered
              email address. Enter the code below to continue.`}
              </p>
            </div>

            <OTPForm />

            <AuthFooter />
          </div>
        </section>
      </main>
    </AuthGuard>
  );
}
