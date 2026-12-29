"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function VillageDetail({ villageId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Village Details</h2>
            <p>View and manage village information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Village Detail Page</h3>

          <p>Village ID: {villageId}</p>

          <Button type="primary" onClick={() => onEdit?.(villageId)}>
            Edit Village
          </Button>
        </div>
      </div>
    </div>
  );
}
