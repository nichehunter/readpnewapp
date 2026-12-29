import AuthBrandPanel from "@/components/auth/AuthBrandPanel";
import AuthFooter from "@/components/auth/AuthFooter";
import AuthLogo from "@/components/auth/AuthLogo";
import LoginForm from "@/features/auth/components/LoginForm";

export const metadata = {
  title: "Sign In | READP",
  description: "Secure access to REA GIS Energy Platform",
};

export default function LoginPage() {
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
              <span>SECURE PORTAL ACCESS</span>
            </div>

            <h1>Welcome back</h1>

            <p>
              Sign in to your account to manage energy projects, monitor
              progress, and access your workspace.
            </p>
          </div>

          <LoginForm />

          <AuthFooter />
        </div>
      </section>
    </main>
  );
}
