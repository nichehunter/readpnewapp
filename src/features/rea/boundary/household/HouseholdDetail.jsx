"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function HouseholdDetail({ householdId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Household Details</h2>
            <p>View and manage household information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Household Detail Page</h3>

          <p>Household ID: {householdId}</p>

          <Button type="primary" onClick={() => onEdit?.(householdId)}>
            Edit Household
          </Button>
        </div>
      </div>
    </div>
  );
}
