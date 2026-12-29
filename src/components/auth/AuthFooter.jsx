"use client";

import { LockOutlined } from "@ant-design/icons";

export default function AuthFooter() {
  return (
    <footer className="rea-auth-footer">
      <div className="rea-auth-footer__security">
        <LockOutlined />
        <span>Secure and protected access</span>
      </div>

      <p>
        © {new Date().getFullYear()} Rural Energy Agency. All rights reserved.
      </p>
    </footer>
  );
}
