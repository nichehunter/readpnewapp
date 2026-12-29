import "@/styles/auth/login.scss";
import "@/styles/auth/otp.scss";
import "@/styles/auth/password.scss";
import "@/styles/auth/reset.scss";

export default function AuthLayout({ children }) {
  return <div className="rea-auth-layout">{children}</div>;
}
