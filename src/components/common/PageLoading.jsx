"use client";

import { Skeleton, Spin } from "antd";
import { LoadingOutlined } from "@ant-design/icons";

import "@/styles/components/page-loading.scss";

export default function PageLoading({
  title = "Loading Workspace",
  description = "Preparing your workspace, please wait...",
}) {
  return (
    <div className="rea-page-loading">
      <div className="rea-page-loading__header">
        <div className="rea-page-loading__heading">
          <Skeleton.Input
            active
            size="small"
            style={{ width: 180, height: 22 }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{ width: 280, height: 12 }}
          />
        </div>

        <Skeleton.Button active size="large" />
      </div>

      <div className="rea-page-loading__stats">
        {[1, 2, 3, 4].map((item) => (
          <div className="rea-page-loading__stat" key={item}>
            <Skeleton.Input
              active
              size="small"
              style={{ width: 95, height: 12 }}
            />

            <Skeleton.Input
              active
              size="large"
              style={{ width: 110, height: 28 }}
            />

            <Skeleton.Input
              active
              size="small"
              style={{ width: 70, height: 10 }}
            />
          </div>
        ))}
      </div>

      <div className="rea-page-loading__content">
        <div className="rea-page-loading__content-header">
          <Skeleton.Input
            active
            size="small"
            style={{ width: 160, height: 18 }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{ width: 220, height: 14 }}
          />
        </div>

        <div className="rea-page-loading__rows">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="rea-page-loading__row" key={index}>
              <Skeleton.Input active size="small" style={{ width: 45 }} />
              <Skeleton.Input active size="small" style={{ width: "55%" }} />
              <Skeleton.Input active size="small" style={{ width: 100 }} />
            </div>
          ))}
        </div>
      </div>

      <div className="rea-page-loading__indicator">
        <Spin indicator={<LoadingOutlined spin />} size="small" />

        <div>
          <h4>{title}</h4>
          <p>{description}</p>
        </div>
      </div>
    </div>
  );
}
