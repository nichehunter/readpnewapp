"use client";

import { Button } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";

export default function DictionaryDetail({ dictionaryId, onBack, onEdit }) {
  return (
    <div className="rea-form-page">
      <div className="rea-form-page__card">
        <div className="rea-form-page__header">
          <div>
            <h2>Dictionary Details</h2>
            <p>View and manage dictionary information.</p>
          </div>

          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>
            Back to List
          </Button>
        </div>

        <div className="rea-form-page__content">
          <h3>This is the Dictionary Detail Page</h3>

          <p>Dictionary ID: {dictionaryId}</p>

          <Button type="primary" onClick={() => onEdit?.(dictionaryId)}>
            Edit Dictionary
          </Button>
        </div>
      </div>
    </div>
  );
}
