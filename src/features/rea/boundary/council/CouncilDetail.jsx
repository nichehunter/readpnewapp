"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function CouncilDetail({ councilId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Council Details</h2>
            <p>View and manage council information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Council Detail Page</h3>

          <p>Council ID: {councilId}</p>

          <Button type="primary" onClick={() => onEdit?.(councilId)}>
            Edit Council
          </Button>
        </div>
      </div>
    </div>
  );
}
