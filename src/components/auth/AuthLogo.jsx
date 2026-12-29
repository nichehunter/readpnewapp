import Image from "next/image";

export default function AuthLogo({ compact = false }) {
  return (
    <div className={`rea-auth-logo ${compact ? "is-compact" : ""}`}>
      <div className="rea-auth-logo__image">
        <Image
          src="/images/logo.png"
          alt="Rural Energy Agency logo"
          width={72}
          height={72}
          priority
          className="rea-auth-logo__img"
        />
      </div>

      <div className="rea-auth-logo__text">
        <strong>Rural Energy Agency</strong>
        <span>REA Digital Platform</span>
      </div>
    </div>
  );
}
