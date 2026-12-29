"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

import "@/styles/components/form-layout.scss";

export default function FormPage({ title, description, onBack, children }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div className="rea-form-page__heading">
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>

          {onBack && (
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={onBack}
              className="rea-form-page__back"
            >
              Back to List
            </Button>
          )}
        </div>

        <div className="rea-form-page__content">{children}</div>
      </div>
    </div>
  );
}
