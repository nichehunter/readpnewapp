"use client";

import { useState } from "react";

import { Alert, Button, Table, Tag, Upload } from "antd";

import {
  DeleteOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  ImportOutlined,
  InboxOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

import { createItemKey, createPoint } from "../utils";

dayjs.extend(customParseFormat);

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_RECORDS = 5000;

const HEADERS = [
  "beneficiary_type",
  "name",
  "gender",
  "dob",
  "idtype",
  "idnumber",
  "phone_number",
  "email",
  "street",
  "address",
  "boundary_id",
  "regnumber",
  "doe",
  "owner",
  "connection_type",
  "serial_number",
  "connection_date",
  "latitude",
  "longitude",
];

const ALLOWED = {
  beneficiary_type: ["individual", "company", "institution"],

  gender: ["male", "female", "other"],

  idtype: [
    "nida",
    "driving_licence",
    "voter_id",
    "passport",
    "birth_certificate",
  ],

  owner: [
    "government",
    "local_government",
    "council",
    "ngo",
    "private_company",
    "other",
  ],

  connection_type: ["single", "three", "other"],
};

const ALIASES = {
  public_institution: "institution",
  single_phase: "single",
  three_phase: "three",
  driving_license: "driving_licence",
  national_id: "nida",
};

const TEXT_LIMITS = {
  name: 150,
  idnumber: 150,
  phone_number: 20,
  email: 150,
  street: 50,
  address: 150,
  regnumber: 150,
  serial_number: 100,
};

const normalizeCode = (value) => {
  const code = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  return ALIASES[code] || code;
};

const optionalText = (value) => String(value ?? "").trim() || null;

const parseDate = (value, date1904 = false) => {
  if (value == null || value === "") return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;

    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "number") {
    const base = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);

    const date = new Date(base + Math.floor(value) * 86400000);

    return Number.isNaN(date.getTime())
      ? null
      : date.toISOString().slice(0, 10);
  }

  const parsed = dayjs(
    String(value).trim(),
    ["YYYY-MM-DD", "DD/MM/YYYY", "DD-MM-YYYY"],
    true,
  );

  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : null;
};

const readCell = (cell) => {
  const value = cell.value;

  if (value == null) return "";

  if (value instanceof Date) return value;

  if (typeof value === "object") {
    if ("result" in value) {
      return value.result ?? "";
    }

    if (Array.isArray(value.richText)) {
      return value.richText.map((item) => item.text).join("");
    }

    return value.text || cell.text || "";
  }

  return value;
};

const validateRecord = (data, rowNumber, workDate, date1904) => {
  const errors = [];

  const type = normalizeCode(data.beneficiary_type);
  const gender = normalizeCode(data.gender);
  const idtype = normalizeCode(data.idtype);
  const owner = normalizeCode(data.owner);

  const connectionType = normalizeCode(data.connection_type);

  const name = optionalText(data.name);
  const serialNumber = optionalText(data.serial_number);

  const connectionDate = parseDate(data.connection_date, date1904);

  const dob = parseDate(data.dob, date1904);
  const doe = parseDate(data.doe, date1904);

  if (!ALLOWED.beneficiary_type.includes(type)) {
    errors.push("Invalid beneficiary type.");
  }

  if (!name) {
    errors.push("Name is required.");
  }

  if (type === "individual") {
    if (!ALLOWED.gender.includes(gender)) {
      errors.push("Valid gender is required.");
    }

    if (idtype && !ALLOWED.idtype.includes(idtype)) {
      errors.push("Invalid identification type.");
    }

    if (idtype && !optionalText(data.idnumber)) {
      errors.push("Identification number is required.");
    }

    if (optionalText(data.idnumber) && !idtype) {
      errors.push("Identification type is required.");
    }

    if (data.dob && !dob) {
      errors.push("Invalid date of birth.");
    }

    if (dob && dayjs(dob).isAfter(dayjs(), "day")) {
      errors.push("Date of birth cannot be in the future.");
    }
  }

  if (type === "institution") {
    if (!ALLOWED.owner.includes(owner)) {
      errors.push("Valid institution owner is required.");
    }
  }

  if (type !== "individual") {
    if (data.doe && !doe) {
      errors.push("Invalid establishment date.");
    }

    if (doe && dayjs(doe).isAfter(dayjs(), "day")) {
      errors.push("Establishment date cannot be in the future.");
    }
  }

  if (!ALLOWED.connection_type.includes(connectionType)) {
    errors.push("Invalid connection type.");
  }

  if (!serialNumber) {
    errors.push("Meter serial number is required.");
  }

  if (!connectionDate) {
    errors.push("Valid connection date is required.");
  } else if (
    dayjs(connectionDate).isAfter(dayjs(), "day") ||
    dayjs(connectionDate).isAfter(dayjs(workDate), "day")
  ) {
    errors.push("Connection date cannot exceed the work date.");
  }

  for (const [field, limit] of Object.entries(TEXT_LIMITS)) {
    if (String(data[field] ?? "").trim().length > limit) {
      errors.push(`${field} exceeds ${limit} characters.`);
    }
  }

  const email = optionalText(data.email);

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push("Invalid email address.");
  }

  // Excel can corrupt long numeric identification numbers.
  if (
    typeof data.idnumber === "number" &&
    !Number.isSafeInteger(data.idnumber)
  ) {
    errors.push("Identification number must be stored as Excel text.");
  }

  let point = null;

  try {
    point = createPoint(data.longitude, data.latitude);

    if (!point) {
      errors.push("Latitude and longitude are required.");
    }
  } catch {
    errors.push("Invalid geographic coordinates.");
  }

  const boundary = optionalText(data.boundary_id);

  const entityData = {
    name,
    phone_number: optionalText(data.phone_number),
    email,
    boundary,
  };

  if (type === "individual") {
    Object.assign(entityData, {
      gender,
      dob,
      idtype: idtype || null,
      idnumber: optionalText(data.idnumber),
      street: optionalText(data.street),
    });
  }

  if (type === "company") {
    Object.assign(entityData, {
      doe,
      regnumber: optionalText(data.regnumber),
      address: optionalText(data.address),
    });
  }

  if (type === "institution") {
    Object.assign(entityData, {
      doe,
      owner,
      address: optionalText(data.address),
    });
  }

  return {
    _key: createItemKey(),
    rowNumber,
    name,
    type,
    serialNumber,
    errors,

    record: {
      _key: createItemKey(),
      [`${type}_data`]: entityData,
      connection_type: connectionType,
      serial_number: serialNumber,
      date: connectionDate,
      point,
    },
  };
};

export default function BeneficiaryExcelUpload({
  workDate,
  existingItems = [],
  onImport,
  disabled,
}) {
  const [rows, setRows] = useState([]);
  const [filename, setFilename] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  const existingSerials = new Set(
    existingItems.map((item) =>
      String(item.serial_number || "")
        .trim()
        .toLowerCase(),
    ),
  );

  const serialCounts = new Map();

  rows.forEach((row) => {
    const serial = row.serialNumber?.toLowerCase();

    if (serial) {
      serialCounts.set(serial, (serialCounts.get(serial) || 0) + 1);
    }
  });

  const previewRows = rows.map((row) => {
    const errors = [...row.errors];

    const serial = row.serialNumber?.toLowerCase();

    if (serial && existingSerials.has(serial)) {
      errors.push("Meter already added to work progress.");
    }

    if (serial && serialCounts.get(serial) > 1) {
      errors.push("Duplicate meter number in Excel.");
    }

    return {
      ...row,
      errors,
    };
  });

  const validRows = previewRows.filter((row) => row.errors.length === 0);

  const invalidRows = previewRows.filter((row) => row.errors.length > 0);

  const downloadTemplate = async () => {
    setDownloading(true);
    setError("");

    try {
      const ExcelJS = await import("exceljs");

      const workbook = new ExcelJS.Workbook();

      const worksheet = workbook.addWorksheet("Beneficiaries");

      worksheet.columns = HEADERS.map((header) => ({
        header,
        key: header,
        width: header === "name" ? 30 : header === "idnumber" ? 26 : 22,
      }));

      worksheet.views = [
        {
          state: "frozen",
          ySplit: 1,
        },
      ];

      worksheet.getRow(1).height = 26;

      worksheet.getRow(1).eachCell((cell) => {
        cell.font = {
          bold: true,
          color: { argb: "FFFFFFFF" },
        };

        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF6AA32F" },
        };

        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
        };
      });

      worksheet.autoFilter = {
        from: "A1",
        to: "S1",
      };

      [
        "idnumber",
        "phone_number",
        "serial_number",
        "regnumber",
        "boundary_id",
      ].forEach((key) => {
        worksheet.getColumn(key).numFmt = "@";
      });

      ["dob", "doe", "connection_date"].forEach((key) => {
        worksheet.getColumn(key).numFmt = "yyyy-mm-dd";
      });

      ["latitude", "longitude"].forEach((key) => {
        worksheet.getColumn(key).numFmt = "0.0000000";
      });

      Object.entries(ALLOWED).forEach(([key, values]) => {
        const column = worksheet.getColumn(key).letter;

        worksheet.dataValidations.add(
          `${column}2:${column}${MAX_RECORDS + 1}`,
          {
            type: "list",
            allowBlank: true,
            formulae: [`"${values.join(",")}"`],
            showErrorMessage: true,
            errorTitle: "Invalid value",
            error: "Select a value from the list.",
          },
        );
      });

      const instructions = workbook.addWorksheet("Instructions");

      instructions.columns = [
        { header: "Field", key: "field", width: 28 },
        { header: "Instructions", key: "description", width: 85 },
      ];

      instructions.getRow(1).font = { bold: true };

      instructions.addRows([
        {
          field: "beneficiary_type",
          description: "Required: individual, company or institution.",
        },
        {
          field: "name",
          description: "Required for all beneficiaries.",
        },
        {
          field: "gender",
          description: "Required for individuals: male, female or other.",
        },
        {
          field: "dob",
          description: "Optional date of birth. Use YYYY-MM-DD.",
        },
        {
          field: "idtype",
          description:
            "nida, driving_licence, voter_id, passport, birth_certificate.",
        },
        {
          field: "idnumber",
          description: "Required when idtype is supplied. Keep as text.",
        },
        {
          field: "owner",
          description: "Required for institutions. Select from dropdown.",
        },
        {
          field: "doe",
          description: "Optional date of establishment. Use YYYY-MM-DD.",
        },
        {
          field: "boundary_id",
          description: "Optional existing administrative unit ID.",
        },
        {
          field: "connection_type",
          description: "Required: single, three or other.",
        },
        {
          field: "serial_number",
          description: "Required unique meter serial number. Keep as text.",
        },
        {
          field: "connection_date",
          description: "Required connection date. Use YYYY-MM-DD.",
        },
        {
          field: "latitude",
          description: "Required decimal latitude between -90 and 90.",
        },
        {
          field: "longitude",
          description: "Required decimal longitude between -180 and 180.",
        },
      ]);

      const buffer = await workbook.xlsx.writeBuffer();

      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = URL.createObjectURL(blob);

      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = "beneficiary_connection_template.xlsx";

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Unable to generate Excel template.");
    } finally {
      setDownloading(false);
    }
  };

  const handleUpload = async (file) => {
    setError("");

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Only .xlsx Excel files are supported.");
      return Upload.LIST_IGNORE;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Excel file must not exceed 10 MB.");
      return Upload.LIST_IGNORE;
    }

    setLoading(true);
    setRows([]);
    setFilename("");

    try {
      const ExcelJS = await import("exceljs");

      const workbook = new ExcelJS.Workbook();

      await workbook.xlsx.load(await file.arrayBuffer());

      const worksheet =
        workbook.getWorksheet("Beneficiaries") || workbook.worksheets[0];

      if (!worksheet) {
        throw new Error("Excel worksheet is empty.");
      }

      if (worksheet.rowCount > MAX_RECORDS + 1) {
        throw new Error(
          `A maximum of ${MAX_RECORDS} rows is allowed per file.`,
        );
      }

      const headerMap = {};

      worksheet.getRow(1).eachCell((cell, index) => {
        const header = normalizeCode(cell.text);

        if (headerMap[header]) {
          throw new Error(`Duplicate column: ${header}.`);
        }

        headerMap[header] = index;
      });

      const requiredHeaders = [
        "beneficiary_type",
        "name",
        "connection_type",
        "serial_number",
        "connection_date",
        "latitude",
        "longitude",
      ];

      const missing = requiredHeaders.filter((header) => !headerMap[header]);

      if (missing.length) {
        throw new Error(`Missing columns: ${missing.join(", ")}.`);
      }

      const parsedRows = [];

      worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        if (rowNumber === 1) return;

        const data = {};

        HEADERS.forEach((header) => {
          const column = headerMap[header];

          data[header] = column ? readCell(row.getCell(column)) : "";
        });

        const isEmpty = Object.values(data).every(
          (value) => value == null || String(value).trim() === "",
        );

        if (isEmpty) return;

        parsedRows.push(
          validateRecord(
            data,
            rowNumber,
            workDate,
            workbook.properties.date1904,
          ),
        );
      });

      if (!parsedRows.length) {
        throw new Error("The Excel file contains no beneficiary records.");
      }

      setRows(parsedRows);
      setFilename(file.name);
    } catch (error) {
      setError(error.message || "Unable to read the Excel file.");
    } finally {
      setLoading(false);
    }

    return Upload.LIST_IGNORE;
  };

  const handleImport = () => {
    if (!validRows.length || invalidRows.length) return;

    const imported = onImport(validRows.map((row) => row.record));

    if (imported !== false) {
      setRows([]);
      setFilename("");
      setError("");
    }
  };

  const columns = [
    {
      title: "Row",
      dataIndex: "rowNumber",
      width: 60,
    },
    {
      title: "Beneficiary",
      dataIndex: "name",
      render: (value, record) => (
        <div className="wpm-table-item">
          <strong>{value || "Missing name"}</strong>
          <span>{record.type || "Unknown"}</span>
        </div>
      ),
    },
    {
      title: "Meter Number",
      dataIndex: "serialNumber",
      render: (value) => value || "—",
    },
    {
      title: "Status",
      width: 100,
      render: (_, record) => (
        <Tag color={record.errors.length ? "red" : "green"}>
          {record.errors.length ? "Invalid" : "Valid"}
        </Tag>
      ),
    },
    {
      title: "Validation",
      dataIndex: "errors",
      render: (errors) =>
        errors.length ? (
          <div className="wpm-excel-errors">
            {errors.map((message, index) => (
              <span key={index}>{message}</span>
            ))}
          </div>
        ) : (
          "—"
        ),
    },
    {
      title: "",
      width: 45,
      render: (_, record) => (
        <Button
          type="text"
          danger
          disabled={disabled || loading}
          icon={<DeleteOutlined />}
          onClick={() =>
            setRows((previous) =>
              previous.filter((row) => row._key !== record._key),
            )
          }
        />
      ),
    },
  ];

  return (
    <div className="wpm-installation-form">
      <div className="wpm-excel-header">
        <div className="wpm-section-heading">
          <h3>Import Beneficiaries</h3>
          <p>
            Download the template, complete the connection information and
            upload the Excel file.
          </p>
        </div>

        <Button
          icon={<DownloadOutlined />}
          loading={downloading}
          disabled={disabled}
          onClick={downloadTemplate}
        >
          Download Template
        </Button>
      </div>

      <Upload.Dragger
        accept=".xlsx"
        multiple={false}
        disabled={disabled || loading}
        beforeUpload={handleUpload}
        showUploadList={false}
        className="wpm-upload"
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>

        <p className="ant-upload-text">
          {loading
            ? "Reading beneficiary records..."
            : "Click or drag Excel file to upload"}
        </p>

        <p className="ant-upload-hint">
          XLSX format. Maximum 10 MB and 5,000 records.
        </p>
      </Upload.Dragger>

      {filename && (
        <div className="wpm-excel-filename">
          <FileExcelOutlined />
          <span>{filename}</span>
        </div>
      )}

      {error && (
        <Alert
          type="error"
          showIcon
          description={error}
          className="wpm-error"
        />
      )}

      {rows.length > 0 && (
        <>
          <div className="wpm-excel-summary">
            <div className="wpm-excel-stat">
              <span>Total Records</span>
              <strong>{rows.length}</strong>
            </div>

            <div className="wpm-excel-stat wpm-excel-stat--valid">
              <span>Valid Records</span>
              <strong>{validRows.length}</strong>
            </div>

            <div className="wpm-excel-stat wpm-excel-stat--invalid">
              <span>Invalid Records</span>
              <strong>{invalidRows.length}</strong>
            </div>
          </div>

          {invalidRows.length > 0 && (
            <Alert
              type="warning"
              showIcon
              description="Correct the invalid records in Excel and upload again, or remove them from the preview before importing."
              className="wpm-error"
            />
          )}

          <Table
            rowKey="_key"
            size="small"
            columns={columns}
            dataSource={previewRows}
            pagination={{
              pageSize: 10,
              hideOnSinglePage: true,
            }}
            scroll={{ x: 850 }}
          />

          <div className="wpm-installation-actions">
            <Button
              disabled={disabled || loading}
              onClick={() => {
                setRows([]);
                setFilename("");
                setError("");
              }}
            >
              Clear Preview
            </Button>

            {invalidRows.length > 0 && (
              <Button
                danger
                disabled={disabled || loading}
                onClick={() =>
                  setRows((previous) =>
                    previous.filter(
                      (row) =>
                        !invalidRows.some(
                          (invalid) => invalid._key === row._key,
                        ),
                    ),
                  )
                }
              >
                Remove Invalid
              </Button>
            )}

            <Button
              type="primary"
              icon={<ImportOutlined />}
              disabled={
                disabled ||
                loading ||
                !validRows.length ||
                invalidRows.length > 0
              }
              onClick={handleImport}
            >
              Import {validRows.length} Beneficiaries
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
