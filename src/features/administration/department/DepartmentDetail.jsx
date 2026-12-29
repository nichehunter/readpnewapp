"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function DepartmentDetail({ departmentId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Department Details</h2>
            <p>View and manage department information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Department Detail Page</h3>

          <p>Department ID: {departmentId}</p>

          <Button type="primary" onClick={() => onEdit?.(departmentId)}>
            Edit Department
          </Button>
        </div>
      </div>
    </div>
  );
}
