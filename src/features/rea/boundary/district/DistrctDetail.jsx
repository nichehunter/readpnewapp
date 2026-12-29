"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function DistrictDetail({ districtId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>District Details</h2>
            <p>View and manage district information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the District Detail Page</h3>

          <p>District ID: {districtId}</p>

          <Button type="primary" onClick={() => onEdit?.(districtId)}>
            Edit District
          </Button>
        </div>
      </div>
    </div>
  );
}
