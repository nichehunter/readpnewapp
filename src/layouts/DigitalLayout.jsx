"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import Sidebar from "./Sidebar";
import Header from "./Header";

import { useAppStore } from "@/store/appStore";

import "@/styles/digital/layout.scss";

export default function DigitalLayout({ children }) {
  const pathname = usePathname();

  const collapsed = useAppStore((state) => state.sidebarCollapsed);

  const closeMobileSidebar = useAppStore((state) => state.closeMobileSidebar);

  useEffect(() => {
    closeMobileSidebar();
  }, [pathname, closeMobileSidebar]);

  return (
    <div
      className={[
        "rea-digital",
        collapsed ? "rea-digital--collapsed" : "",
      ].join(" ")}
    >
      <Sidebar />

      <div className="rea-digital__workspace">
        <Header />

        <main className="rea-digital__main" id="main-content">
          <div className="rea-digital__content">{children}</div>
        </main>
      </div>
    </div>
  );
}
