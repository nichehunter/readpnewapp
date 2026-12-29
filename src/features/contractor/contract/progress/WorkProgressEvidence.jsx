"use client";

import { useState } from "react";

import { Alert, Button, Input, Table, Upload } from "antd";

import {
  DeleteOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  InboxOutlined,
} from "@ant-design/icons";

import {
  PROGRESS_TYPES,
  createItemKey,
  fileToBase64,
  formatQuantity,
} from "./utils";

const FILE_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpeg",
  "image/png": "png",
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export default function WorkProgressEvidence({
  evidence,
  onChange,
  progressType,
  completedQuantity,
  totalItems,
  totalMaterials,
  workDate,
  disabled,
}) {
  const [error, setError] = useState("");

  const handleUpload = async (file) => {
    setError("");

    const fileType = FILE_TYPES[file.type];

    if (!fileType) {
      setError("Only PDF, JPEG and PNG files are allowed.");
      return Upload.LIST_IGNORE;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Each document must not exceed 10 MB.");
      return Upload.LIST_IGNORE;
    }

    try {
      const document = await fileToBase64(file);

      onChange((previous) => [
        ...previous,
        {
          _key: createItemKey(),
          filename: file.name,
          file_type: fileType,
          document,
          description: null,
        },
      ]);
    } catch {
      setError("Unable to read the selected document.");
    }

    return Upload.LIST_IGNORE;
  };

  const columns = [
    {
      title: "Document",
      dataIndex: "filename",
      render: (filename, record) => (
        <div className="wpm-file-name">
          {record.file_type === "pdf" ? (
            <FilePdfOutlined style={{ color: "#dc2626" }} />
          ) : (
            <FileImageOutlined style={{ color: "#2563eb" }} />
          )}

          <span>{filename}</span>
        </div>
      ),
    },
    {
      title: "Description",
      dataIndex: "description",
      render: (value, record) => (
        <Input
          size="small"
          value={value || ""}
          placeholder="Optional description"
          disabled={disabled}
          onChange={(event) => {
            const description = event.target.value;

            onChange((previous) =>
              previous.map((item) =>
                item._key === record._key ? { ...item, description } : item,
              ),
            );
          }}
        />
      ),
    },
    {
      title: "",
      width: 45,
      render: (_, record) => (
        <Button
          type="text"
          danger
          disabled={disabled}
          icon={<DeleteOutlined />}
          onClick={() =>
            onChange((previous) =>
              previous.filter((item) => item._key !== record._key),
            )
          }
        />
      ),
    },
  ];

  return (
    <div className="wpm-evidence">
      <div className="wpm-section-heading">
        <h3>Supporting Evidence</h3>
        <p>
          Attach photographs, reports or documents supporting the completed
          work.
        </p>
      </div>

      <Upload.Dragger
        multiple
        disabled={disabled}
        accept=".pdf,.jpg,.jpeg,.png"
        beforeUpload={handleUpload}
        showUploadList={false}
        className="wpm-upload"
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>

        <p className="ant-upload-text">Click or drag documents to upload</p>

        <p className="ant-upload-hint">
          PDF, JPEG or PNG. Maximum 10 MB per file.
        </p>
      </Upload.Dragger>

      {error && (
        <Alert
          type="error"
          showIcon
          description={error}
          className="wpm-error"
        />
      )}

      {evidence.length > 0 && (
        <Table
          className="wpm-items-table"
          rowKey="_key"
          size="small"
          columns={columns}
          dataSource={evidence}
          pagination={false}
          scroll={{ x: 450 }}
        />
      )}

      <div className="wpm-summary">
        <h3>Work Progress Summary</h3>

        <div className="wpm-summary-grid">
          <div>
            <span>Progress Type</span>
            <strong>{PROGRESS_TYPES[progressType]?.label}</strong>
          </div>

          <div>
            <span>Work Date</span>
            <strong>{workDate?.format("DD MMM YYYY") || "—"}</strong>
          </div>

          <div>
            <span>Completed Quantity</span>
            <strong className="wpm-summary-quantity">
              {formatQuantity(completedQuantity)}
            </strong>
          </div>

          <div>
            <span>Installation Items</span>
            <strong>{totalItems}</strong>
          </div>

          <div>
            <span>Material Records</span>
            <strong>{totalMaterials}</strong>
          </div>

          <div>
            <span>Evidence Documents</span>
            <strong>{evidence.length}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
