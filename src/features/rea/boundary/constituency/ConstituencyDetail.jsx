"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function ConstituencyDetail({ constituencyId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Constituency Details</h2>
            <p>View and manage constituency information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Constituency Detail Page</h3>

          <p>Constituency ID: {constituencyId}</p>

          <Button type="primary" onClick={() => onEdit?.(constituencyId)}>
            Edit Constituency
          </Button>
        </div>
      </div>
    </div>
  );
}
