"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  ArrowLeftOutlined,
  HomeOutlined,
  ThunderboltFilled,
  EnvironmentOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";

import "@/styles/pages/not-found.scss";

export default function NotFound() {
  const router = useRouter();

  return (
    <main className="rea-not-found">
      <div className="rea-not-found__glow rea-not-found__glow--one" />
      <div className="rea-not-found__glow rea-not-found__glow--two" />

      <header className="rea-not-found__header">
        <Link href="/" className="rea-not-found__brand">
          <div className="rea-not-found__brand-icon">
            <ThunderboltFilled />
          </div>

          <div className="rea-not-found__brand-text">
            <strong>REA</strong>
            <span>GIS Energy Platform</span>
          </div>
        </Link>

        <span className="rea-not-found__header-label">
          Energising Rural Transformation
        </span>
      </header>

      <section className="rea-not-found__content">
        <div className="rea-not-found__illustration">
          <div className="rea-not-found__orbit rea-not-found__orbit--outer" />
          <div className="rea-not-found__orbit rea-not-found__orbit--inner" />

          <span className="rea-not-found__orbit-dot rea-not-found__orbit-dot--one" />
          <span className="rea-not-found__orbit-dot rea-not-found__orbit-dot--two" />

          <div className="rea-not-found__number">
            4
            <span className="rea-not-found__zero">
              <ThunderboltFilled />
            </span>
            4
          </div>

          <div className="rea-not-found__floating-icon rea-not-found__floating-icon--location">
            <EnvironmentOutlined />
          </div>

          <div className="rea-not-found__floating-icon rea-not-found__floating-icon--shield">
            <SafetyCertificateOutlined />
          </div>

          <div className="rea-not-found__ground">
            <span />
            <span />
            <span />
          </div>
        </div>

        <div className="rea-not-found__eyebrow">
          <span className="rea-not-found__eyebrow-dot" />
          ERROR 404 · PAGE NOT FOUND
        </div>

        <h1>
          Looks like you&apos;ve gone
          <br />
          <span>off the grid.</span>
        </h1>

        <p className="rea-not-found__description">
          The page you&apos;re looking for doesn&apos;t exist, has been moved,
          or is temporarily unavailable. Let&apos;s get you back on track.
        </p>

        <div className="rea-not-found__actions">
          <Link
            href="/dashboard"
            className="rea-not-found__button rea-not-found__button--primary"
          >
            <HomeOutlined />
            Go to Dashboard
          </Link>

          <button
            type="button"
            onClick={() => router.back()}
            className="rea-not-found__button rea-not-found__button--secondary"
          >
            <ArrowLeftOutlined />
            Go Back
          </button>
        </div>

        <div className="rea-not-found__help">
          Need assistance? <span>Contact your system administrator.</span>
        </div>
      </section>

      <footer className="rea-not-found__footer">
        <span>
          © {new Date().getFullYear()} Rural Energy Agency. All rights reserved.
        </span>

        <span className="rea-not-found__footer-status">
          <span className="rea-not-found__status-dot" />
          REA GIS Energy Platform
        </span>
      </footer>
    </main>
  );
}
