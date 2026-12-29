"use client";

import { Spin } from "antd";
import "@/styles/components/global-loading.scss";

export default function GlobalLoading({
  loading = false,
  title = "Processing Request",
  description = "Please wait while we complete your request.",
}) {
  if (!loading) return null;

  return (
    <div
      className="rea-global-loading"
      role="status"
      aria-live="polite"
      aria-label={title}
    >
      <div className="rea-global-loading__content">
        <Spin size="large" />

        <div className="rea-global-loading__text">
          <h3>{title}</h3>
          <p>{description}</p>
        </div>
      </div>
    </div>
  );
}
