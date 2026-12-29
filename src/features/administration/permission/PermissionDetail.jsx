"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function PermissionDetail({ permissionId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Permission Details</h2>
            <p>View and manage permission information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Permission Detail Page</h3>

          <p>Permission ID: {permissionId}</p>

          <Button type="primary" onClick={() => onEdit?.(permissionId)}>
            Edit Permission
          </Button>
        </div>
      </div>
    </div>
  );
}
