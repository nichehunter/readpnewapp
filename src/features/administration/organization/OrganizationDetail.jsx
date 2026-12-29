"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function OrganizationDetail({ organizationId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Organization Details</h2>
            <p>View and manage organization information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Organization Detail Page</h3>

          <p>Organization ID: {organizationId}</p>

          <Button type="primary" onClick={() => onEdit?.(organizationId)}>
            Edit Organization
          </Button>
        </div>
      </div>
    </div>
  );
}
