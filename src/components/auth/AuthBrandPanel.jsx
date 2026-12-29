"use client";

import {
  EnvironmentOutlined,
  BarChartOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";

import AuthLogo from "./AuthLogo";

const features = [
  {
    icon: <EnvironmentOutlined />,
    title: "GIS Intelligence",
    description: "Spatial insights for smarter energy planning",
    color: "green",
  },
  {
    icon: <BarChartOutlined />,
    title: "Project Monitoring",
    description: "Track implementation from start to completion",
    color: "gold",
  },
  {
    icon: <SafetyCertificateOutlined />,
    title: "Accountability",
    description: "Transparent oversight and performance tracking",
    color: "lime",
  },
];

export default function AuthBrandPanel() {
  return (
    <div className="rea-brand">
      <div className="rea-brand__overlay" />

      <div className="rea-brand__content">
        <header className="rea-brand__header">
          <AuthLogo />

          <p className="rea-brand__motto">Energising Rural Transformation</p>
        </header>

        <div className="rea-brand__main">
          <span className="rea-brand__accent" />

          <h2>
            Energising
            <br />
            Rural
            <br />
            <span>Transformation</span>
          </h2>

          <p className="rea-brand__description">
            A unified digital platform for planning, managing, monitoring, and
            delivering sustainable rural energy infrastructure.
          </p>

          <div className="rea-brand__features">
            {features.map((feature) => (
              <div className="rea-brand__feature" key={feature.title}>
                <div
                  className={`rea-brand__feature-icon rea-brand__feature-icon--${feature.color}`}
                >
                  {feature.icon}
                </div>

                <div className="rea-brand__feature-text">
                  <strong>{feature.title}</strong>
                  <span>{feature.description}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <footer className="rea-brand__footer">
          <span className="rea-brand__footer-line" />
          <span>Rural Energy Agency</span>
        </footer>
      </div>
    </div>
  );
}
