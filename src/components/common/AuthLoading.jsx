"use client";

import { Spin } from "antd";
import { ThunderboltFilled } from "@ant-design/icons";

import "@/styles/components/auth-loading.scss";

export default function AuthLoading() {
  return (
    <div className="rea-auth-loading">
      <div className="rea-auth-loading__content">
        <div className="rea-auth-loading__brand">
          <ThunderboltFilled />
        </div>

        <h2>REA Digital Platform</h2>

        <p>Energising Rural Transformation</p>

        <Spin size="large" />

        <span>Preparing your workspace...</span>
      </div>
    </div>
  );
}
