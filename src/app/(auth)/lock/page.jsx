import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import AuthFooter from "@/components/auth/AuthFooter";
import AuthLogo from "@/components/auth/AuthLogo";
import LockForm from "@/features/auth/components/LockForm";

export const metadata = {
  title: "Session Locked | READP",
  description: "Securely unlock your READP workspace",
};

export default function LockPage() {
  return (
    <main className="rea-login">
      <section className="rea-login__brand">
        <AuthBrandPanel />
      </section>

      <section className="rea-login__right">
        <div className="rea-login__right-pattern" />

        <div className="rea-login__mobile-brand">
          <AuthLogo />
        </div>

        <div className="rea-login__card">
          <div className="rea-login__heading">
            <div className="rea-login__eyebrow">
              <span className="rea-login__eyebrow-line" />
              <span>SECURE WORKSPACE</span>
            </div>

            <h1>Session Locked</h1>

            <p>
              Your workspace has been secured due to inactivity. Verify your
              identity to continue working securely on the READP platform.
            </p>
          </div>

          <LockForm />

          <AuthFooter />
        </div>
      </section>
    </main>
  );
}
