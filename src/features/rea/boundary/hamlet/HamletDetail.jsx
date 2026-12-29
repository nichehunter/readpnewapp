"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function HamletDetail({ hamletId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Hamlet Details</h2>
            <p>View and manage hamlet information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Hamlet Detail Page</h3>

          <p>Hamlet ID: {hamletId}</p>

          <Button type="primary" onClick={() => onEdit?.(hamletId)}>
            Edit Hamlet
          </Button>
        </div>
      </div>
    </div>
  );
}
