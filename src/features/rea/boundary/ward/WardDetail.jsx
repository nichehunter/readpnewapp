"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function WardDetail({ wardId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Ward Details</h2>
            <p>View and manage ward information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Ward Detail Page</h3>

          <p>Ward ID: {wardId}</p>

          <Button type="primary" onClick={() => onEdit?.(wardId)}>
            Edit Ward
          </Button>
        </div>
      </div>
    </div>
  );
}
