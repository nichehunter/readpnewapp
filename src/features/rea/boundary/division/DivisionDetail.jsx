"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function DivisionDetail({ divisionId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Division Details</h2>
            <p>View and manage division information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Division Detail Page</h3>

          <p>Division ID: {divisionId}</p>

          <Button type="primary" onClick={() => onEdit?.(divisionId)}>
            Edit Division
          </Button>
        </div>
      </div>
    </div>
  );
}
