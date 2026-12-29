"use client";

import { useState } from "react";

import { Alert, Button, Popconfirm, Table, Tag } from "antd";

import {
  DeleteOutlined,
  FileExcelOutlined,
  UserAddOutlined,
} from "@ant-design/icons";

import BeneficiaryManualForm from "./BeneficiaryManualForm";
import BeneficiaryExcelUpload from "./BeneficiaryExcelUpload";

const CONNECTION_LABELS = {
  single: "Single Phase",
  three: "Three Phase",
  other: "Other",
};

const getBeneficiaryName = (record) =>
  record.individual_data?.name ||
  record.company_data?.name ||
  record.institution_data?.name ||
  "Unknown";

const getBeneficiaryType = (record) => {
  if (record.individual_data) return "Individual";
  if (record.company_data) return "Company";
  if (record.institution_data) return "Institution";

  return "Unknown";
};

export default function BeneficiaryInstallationItems({
  contractId,
  locationId,
  workDate,
  items = [],
  onChange,
  lookups,
  disabled,
}) {
  const [mode, setMode] = useState("manual");
  const [error, setError] = useState("");

  const handleAdd = (record) => {
    setError("");

    const serial = record.serial_number?.trim().toLowerCase();

    if (
      items.some((item) => item.serial_number?.trim().toLowerCase() === serial)
    ) {
      setError("This meter serial number already exists.");
      return false;
    }

    onChange((previous) => [...previous, record]);

    return true;
  };

  const handleImport = (records) => {
    setError("");

    const serialNumbers = new Set(
      items.map((item) => item.serial_number.trim().toLowerCase()),
    );

    for (const record of records) {
      const serial = record.serial_number.trim().toLowerCase();

      if (serialNumbers.has(serial)) {
        setError(`Duplicate meter serial number: ${record.serial_number}.`);

        return false;
      }

      serialNumbers.add(serial);
    }

    onChange((previous) => [...previous, ...records]);

    return true;
  };

  const columns = [
    {
      title: "Beneficiary",
      key: "beneficiary",
      render: (_, record) => (
        <div className="wpm-table-item">
          <strong>{getBeneficiaryName(record)}</strong>
          <span>{getBeneficiaryType(record)}</span>
        </div>
      ),
    },
    {
      title: "Connection",
      dataIndex: "connection_type",
      render: (value) => (
        <Tag color={value === "three" ? "blue" : "green"}>
          {CONNECTION_LABELS[value] || value}
        </Tag>
      ),
    },
    {
      title: "Meter Number",
      dataIndex: "serial_number",
    },
    {
      title: "Connection Date",
      dataIndex: "date",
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
    <div className="wpm-installation">
      <div className="wpm-section-heading">
        <h3>Beneficiary Connection</h3>
        <p>
          Register connected individuals, companies and institutions manually or
          through Excel upload.
        </p>
      </div>

      <div className="wpm-beneficiary-modes">
        <button
          type="button"
          disabled={disabled}
          className={`wpm-mode-card ${
            mode === "manual" ? "wpm-mode-card--selected" : ""
          }`}
          onClick={() => setMode("manual")}
        >
          <UserAddOutlined />

          <div>
            <strong>Manual Registration</strong>
            <span>Register individual beneficiary records.</span>
          </div>
        </button>

        <button
          type="button"
          disabled={disabled}
          className={`wpm-mode-card ${
            mode === "excel" ? "wpm-mode-card--selected" : ""
          }`}
          onClick={() => setMode("excel")}
        >
          <FileExcelOutlined />

          <div>
            <strong>Excel Upload</strong>
            <span>Import multiple beneficiary records.</span>
          </div>
        </button>
      </div>

      {mode === "manual" ? (
        <BeneficiaryManualForm
          contractId={contractId}
          locationId={locationId}
          workDate={workDate}
          lookups={lookups}
          onAdd={handleAdd}
          disabled={disabled}
        />
      ) : (
        <BeneficiaryExcelUpload
          workDate={workDate}
          existingItems={items}
          lookups={lookups}
          onImport={handleImport}
          disabled={disabled}
        />
      )}

      {error && (
        <Alert
          type="error"
          showIcon
          description={error}
          className="wpm-error"
        />
      )}

      <div className="wpm-items-heading">
        <h3>Registered Beneficiaries</h3>

        <div className="wpm-items-heading-actions">
          <span>{items.length} beneficiaries</span>

          {items.length > 0 && (
            <Popconfirm
              title="Remove all beneficiaries?"
              description="All beneficiary records added to this work will be removed."
              onConfirm={() => onChange([])}
              okText="Remove"
              cancelText="Cancel"
            >
              <Button type="text" danger size="small" disabled={disabled}>
                Clear All
              </Button>
            </Popconfirm>
          )}
        </div>
      </div>

      <Table
        rowKey="_key"
        size="small"
        columns={columns}
        dataSource={items}
        pagination={{
          pageSize: 10,
          hideOnSinglePage: true,
        }}
        scroll={{ x: 650 }}
        locale={{
          emptyText: "No beneficiaries registered yet.",
        }}
      />
    </div>
  );
}
