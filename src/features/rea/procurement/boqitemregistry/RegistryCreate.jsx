"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  Alert,
  Button,
  Input,
  Select,
  Table,
  Tabs,
  Tag,
  Upload,
  Space,
  Typography,
  Popconfirm,
  Dropdown,
} from "antd";
import {
  BookOutlined,
  SaveOutlined,
  UploadOutlined,
  DownloadOutlined,
  DeleteOutlined,
  PlusOutlined,
  DownOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createBOQItemRegistry } from "@/services/procurementService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";
import "@/styles/digital/procurement/registrycreate.scss";

const LIST_URL = "/procurement/boqitemregistry";

const itemTypeOptions = [
  { value: "material", label: "Material / Equipment" },
  { value: "preliminary", label: "Preliminary" },
  { value: "work", label: "Other Construction Work" },
  { value: "service", label: "Service / Testing" },
  { value: "provisional", label: "Provisional Sum" },
  { value: "other", label: "Other" },
];

const unitOptions = [
  { value: "Ea", label: "Each (Ea)" },
  { value: "Pcs", label: "Piece (Pcs)" },
  { value: "Set", label: "Set (Set)" },
  { value: "Pair", label: "Pair (Pair)" },
  { value: "Kit", label: "Kit (Kit)" },
  { value: "mm", label: "Millimetre (mm)" },
  { value: "cm", label: "Centimetre (cm)" },
  { value: "m", label: "Metre (m)" },
  { value: "km", label: "Kilometre (km)" },
  { value: "m2", label: "Square Metre (m²)" },
  { value: "km2", label: "Square Kilometre (km²)" },
  { value: "ha", label: "Hectare (ha)" },
  { value: "m3", label: "Cubic Metre (m³)" },
  { value: "L", label: "Litre (L)" },
  { value: "mL", label: "Millilitre (mL)" },
  { value: "g", label: "Gram (g)" },
  { value: "kg", label: "Kilogram (kg)" },
  { value: "t", label: "Tonne (t)" },
  { value: "W", label: "Watt (W)" },
  { value: "kW", label: "Kilowatt (kW)" },
  { value: "MW", label: "Megawatt (MW)" },
  { value: "kVA", label: "Kilovolt-Ampere (kVA)" },
  { value: "MVA", label: "Megavolt-Ampere (MVA)" },
  { value: "V", label: "Volt (V)" },
  { value: "kV", label: "Kilovolt (kV)" },
  { value: "A", label: "Ampere (A)" },
  { value: "Wh", label: "Watt-Hour (Wh)" },
  { value: "kWh", label: "Kilowatt-Hour (kWh)" },
  { value: "MWh", label: "Megawatt-Hour (MWh)" },
  { value: "MJ", label: "Megajoule (MJ)" },
  { value: "GJ", label: "Gigajoule (GJ)" },
  { value: "hr", label: "Hour (hr)" },
  { value: "day", label: "Day (day)" },
  { value: "week", label: "Week (week)" },
  { value: "month", label: "Month (month)" },
  { value: "year", label: "Year (year)" },
  { value: "LS", label: "Lump Sum (LS)" },
  { value: "Lot", label: "Lot (Lot)" },
  { value: "Point", label: "Point (Point)" },
  { value: "Conn", label: "Connection (Conn)" },
  { value: "Test", label: "Test (Test)" },
  { value: "Visit", label: "Visit (Visit)" },
];

const typeValues = new Set(itemTypeOptions.map((o) => o.value));
const unitValues = new Set(unitOptions.map((o) => o.value));
const REQUIRED_COLUMNS = ["name", "item_type", "unit"];
const COLUMNS = ["name", "item_type", "unit", "description"];
const MAX_ROWS = 5000;

const clean = (value) => String(value ?? "").trim();
const normalizeHeader = (value) =>
  clean(value).toLowerCase().replace(/\s+/g, "_");
const emptyRow = (key, excelRow = null) => ({
  key,
  excelRow,
  name: "",
  item_type: "",
  unit: "",
  description: "",
});

function validateRow(row) {
  const errors = {};
  if (!clean(row.name)) errors.name = "Name is required";
  else if (clean(row.name).length < 3) errors.name = "Minimum 3 characters";
  else if (clean(row.name).length > 255) errors.name = "Maximum 255 characters";
  if (!clean(row.item_type)) errors.item_type = "Item type is required";
  else if (!typeValues.has(clean(row.item_type)))
    errors.item_type = "Invalid item type code";
  if (!clean(row.unit)) errors.unit = "Unit is required";
  else if (!unitValues.has(clean(row.unit))) errors.unit = "Invalid unit code";
  return errors;
}

function downloadWorkbook() {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      name: "Concrete Pole",
      item_type: "material",
      unit: "Ea",
      description: "Distribution concrete pole",
    },
    {
      name: "MV Conductor",
      item_type: "material",
      unit: "km",
      description: "",
    },
    {
      name: "Site Mobilization",
      item_type: "mobilization",
      unit: "LS",
      description: "",
    },
  ];
  const dataSheet = XLSX.utils.json_to_sheet(sample, { header: COLUMNS });
  dataSheet["!cols"] = [{ wch: 38 }, { wch: 20 }, { wch: 14 }, { wch: 55 }];
  XLSX.utils.book_append_sheet(wb, dataSheet, "BOQ Items");
  const typeSheet = XLSX.utils.json_to_sheet(
    itemTypeOptions.map(({ value, label }) => ({
      code: value,
      description: label,
    })),
  );
  typeSheet["!cols"] = [{ wch: 22 }, { wch: 35 }];
  XLSX.utils.book_append_sheet(wb, typeSheet, "Item Types");
  const unitSheet = XLSX.utils.json_to_sheet(
    unitOptions.map(({ value, label }) => ({
      code: value,
      description: label,
    })),
  );
  unitSheet["!cols"] = [{ wch: 18 }, { wch: 38 }];
  XLSX.utils.book_append_sheet(wb, unitSheet, "Units");
  XLSX.writeFile(wb, "READP_BOQ_Item_Registry_Template.xlsx");
}

function downloadReferenceList(options, sheetName, fileName) {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.json_to_sheet(
    options.map(({ value, label }) => ({ code: value, description: label })),
  );
  sheet["!cols"] = [{ wch: 20 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  XLSX.writeFile(workbook, fileName);
}

const downloadMenuItems = [
  { key: "template", label: "BOQ Import Template" },
  { key: "units", label: "Unit Reference List" },
  { key: "types", label: "Item Type Reference List" },
];

function getApiError(error) {
  const data = error?.response?.data;
  if (typeof data === "string") return data;
  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.error === "string") return data.error;
  if (typeof data?.message === "string") return data.message;
  if (Array.isArray(data)) {
    const first = data.find(Boolean);
    if (first && typeof first === "object") {
      const key = Object.keys(first)[0];
      return `Import failed: ${key}: ${[].concat(first[key] ?? []).join(", ")}`;
    }
  }
  if (data && typeof data === "object") {
    const key = Object.keys(data)[0];
    if (key) return `${key}: ${[].concat(data[key] ?? []).join(", ")}`;
  }
  return "Unable to save BOQ items. Please try again.";
}

const manualSchema = Yup.object({
  name: Yup.string().trim().required("This field is required.").min(3).max(255),
  item_type: Yup.string()
    .oneOf([...typeValues])
    .required("This field is required."),
  unit: Yup.string()
    .oneOf([...unitValues])
    .required("This field is required."),
  description: Yup.string().trim().nullable(),
});

export default function RegistryCreate() {
  const router = useRouter();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [mode, setMode] = useState("manual");
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [savingBulk, setSavingBulk] = useState(false);

  const handleDownload = ({ key }) => {
    if (key === "template") downloadWorkbook();
    if (key === "units") {
      downloadReferenceList(unitOptions, "Units", "READP_BOQ_Units.xlsx");
    }
    if (key === "types") {
      downloadReferenceList(
        itemTypeOptions,
        "Item Types",
        "READP_BOQ_Item_Types.xlsx",
      );
    }
  };

  const formik = useFormik({
    initialValues: { name: "", item_type: "", unit: "", description: "" },
    validationSchema: manualSchema,
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values, { setSubmitting }) => {
      showLoading({
        title: "Creating BOQ Item",
        description: "Please wait while we save your BOQ item.",
      });
      try {
        await createBOQItemRegistry({
          name: clean(values.name),
          item_type: values.item_type,
          unit: values.unit,
          description: clean(values.description),
        });
        showSuccess(
          "BOQ Item Created",
          "The BOQ item has been created successfully.",
        );
        router.push(LIST_URL);
      } catch (error) {
        showError("Error", getApiError(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const checkedRows = useMemo(
    () => rows.map((row) => ({ ...row, errors: validateRow(row) })),
    [rows],
  );
  const invalidCount = checkedRows.filter(
    (row) => Object.keys(row.errors).length > 0,
  ).length;
  const validCount = checkedRows.length - invalidCount;

  const updateRow = (key, field, value) => {
    setRows((previous) =>
      previous.map((row) =>
        row.key === key ? { ...row, [field]: value } : row,
      ),
    );
  };

  const readFile = async (file) => {
    setFileError("");
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!["csv", "xlsx"].includes(extension)) {
      setFileError("Only .csv and .xlsx files are supported.");
      return false;
    }
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", raw: true });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error("The workbook has no worksheets.");
      const matrix = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        defval: "",
        blankrows: false,
      });
      if (!matrix.length) throw new Error("The file is empty.");
      const headers = matrix[0].map(normalizeHeader);
      const missing = REQUIRED_COLUMNS.filter(
        (column) => !headers.includes(column),
      );
      if (missing.length)
        throw new Error(`Missing required columns: ${missing.join(", ")}`);
      const duplicates = headers.filter(
        (header, index) => header && headers.indexOf(header) !== index,
      );
      if (duplicates.length)
        throw new Error(
          `Duplicate column headers: ${[...new Set(duplicates)].join(", ")}`,
        );
      const parsed = matrix
        .slice(1)
        .map((cells, index) => {
          const values = Object.fromEntries(
            COLUMNS.map((column) => [
              column,
              clean(cells[headers.indexOf(column)]),
            ]),
          );
          return { ...emptyRow(index + 1, index + 2), ...values };
        })
        .filter((row) => COLUMNS.some((column) => row[column]));
      if (!parsed.length) throw new Error("The file contains no BOQ items.");
      if (parsed.length > MAX_ROWS)
        throw new Error(`Maximum ${MAX_ROWS} items per import.`);
      setRows(parsed);
      setFileName(file.name);
    } catch (error) {
      setFileError(error?.message || "Unable to read the selected file.");
      setRows([]);
      setFileName("");
    }
    return false; // prevent Ant Design Upload from uploading automatically
  };

  const saveBulk = async () => {
    if (!rows.length || invalidCount || savingBulk) return;
    setSavingBulk(true);
    showLoading({
      title: "Importing BOQ Items",
      description: `Saving ${rows.length} registry items.`,
    });
    try {
      const payload = checkedRows.map(
        ({ name, item_type, unit, description }) => ({
          name: clean(name),
          item_type: clean(item_type),
          unit: clean(unit),
          description: clean(description),
        }),
      );
      await createBOQItemRegistry(payload);
      showSuccess(
        "Import Successful",
        `${payload.length} BOQ items created successfully.`,
      );
      router.push(LIST_URL);
    } catch (error) {
      showError("Import Failed", getApiError(error));
    } finally {
      hideLoading();
      setSavingBulk(false);
    }
  };

  const fieldInput = (row, field) => {
    const error = row.errors[field];
    if (field === "item_type" || field === "unit") {
      const options = field === "item_type" ? itemTypeOptions : unitOptions;
      const invalidValue =
        row[field] && !options.some((option) => option.value === row[field]);
      return (
        <div>
          <Select
            showSearch
            allowClear
            optionFilterProp="label"
            style={{ width: "100%", minWidth: 145 }}
            status={error ? "error" : undefined}
            value={row[field] || undefined}
            options={
              invalidValue
                ? [
                    {
                      value: row[field],
                      label: `${row[field]} (invalid)`,
                      disabled: true,
                    },
                    ...options,
                  ]
                : options
            }
            onChange={(value) => updateRow(row.key, field, value ?? "")}
            placeholder={field === "unit" ? "Select unit" : "Select type"}
            disabled={savingBulk}
          />
          {error && (
            <Typography.Text type="danger" style={{ fontSize: 11 }}>
              {error}
            </Typography.Text>
          )}
        </div>
      );
    }
    return (
      <div>
        <Input
          value={row[field]}
          status={error ? "error" : undefined}
          onChange={(event) => updateRow(row.key, field, event.target.value)}
          placeholder={field === "name" ? "Item name" : "Optional description"}
          disabled={savingBulk}
        />
        {error && (
          <Typography.Text type="danger" style={{ fontSize: 11 }}>
            {error}
          </Typography.Text>
        )}
      </div>
    );
  };

  const columns = [
    {
      title: "#",
      width: 68,
      render: (_, row, index) => row.excelRow ?? index + 1,
    },
    {
      title: "Item Name *",
      dataIndex: "name",
      width: 245,
      render: (_, row) => fieldInput(row, "name"),
    },
    {
      title: "Item Type *",
      dataIndex: "item_type",
      width: 210,
      render: (_, row) => fieldInput(row, "item_type"),
    },
    {
      title: "Unit *",
      dataIndex: "unit",
      width: 180,
      render: (_, row) => fieldInput(row, "unit"),
    },
    {
      title: "Description",
      dataIndex: "description",
      width: 260,
      render: (_, row) => fieldInput(row, "description"),
    },
    {
      title: "Validation",
      width: 115,
      render: (_, row) =>
        Object.keys(row.errors).length ? (
          <Tag color="red">Invalid</Tag>
        ) : (
          <Tag color="green">Valid</Tag>
        ),
    },
    {
      title: "",
      width: 65,
      render: (_, row) => (
        <Button
          type="text"
          danger
          icon={<DeleteOutlined />}
          disabled={savingBulk}
          onClick={() =>
            setRows((previous) =>
              previous.filter((item) => item.key !== row.key),
            )
          }
        />
      ),
    },
  ];

  const manualContent = (
    <section className="rea-dictionary-create__card">
      <div className="rea-dictionary-create__card-header">
        <div className="rea-dictionary-create__card-icon">
          <BookOutlined />
        </div>
        <div>
          <h3>BOQ Item Fields</h3>
          <p>Provide the basic information for the BOQ item.</p>
        </div>
      </div>
      <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
        <div className="rea-form__field">
          {[
            {
              field: "name",
              label: "BOQ Item Name",
              hint: "Enter name for the BOQ item.",
            },
            {
              field: "item_type",
              label: "Item Type",
              hint: "Select the item type for the BOQ item.",
            },
            {
              field: "unit",
              label: "Unit Measure",
              hint: "Select the unit measurement for the BOQ item.",
            },
            {
              field: "description",
              label: "Description",
              hint: "Enter item description (optional).",
            },
          ].map(({ field, label, hint }) => (
            <div className="row g-3 align-items-start mb-3" key={field}>
              <div className="col-12 col-md-4">
                <div className="rea-form__label">
                  <label htmlFor={field}>
                    {label}
                    {field !== "description" && (
                      <span className="required">*</span>
                    )}
                  </label>
                  <p>{hint}</p>
                </div>
              </div>
              <div className="col-12 col-md-8">
                <div className="rea-form__control">
                  {field === "item_type" || field === "unit" ? (
                    <Select
                      id={field}
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder={
                        field === "unit" ? "Select unit" : "Select item type"
                      }
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={field === "unit" ? unitOptions : itemTypeOptions}
                      value={formik.values[field] || undefined}
                      disabled={formik.isSubmitting}
                      onChange={(value) =>
                        formik.setFieldValue(field, value ?? "")
                      }
                      onBlur={() => formik.setFieldTouched(field, true)}
                      status={
                        formik.touched[field] && formik.errors[field]
                          ? "error"
                          : undefined
                      }
                    />
                  ) : field === "description" ? (
                    <Input.TextArea
                      id={field}
                      name={field}
                      size="large"
                      rows={3}
                      placeholder="Enter item description"
                      className="rea-form__input"
                      value={formik.values[field]}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched[field] && formik.errors[field]
                          ? "error"
                          : undefined
                      }
                    />
                  ) : (
                    <Input
                      id={field}
                      name={field}
                      size="large"
                      placeholder="Enter BOQ item name"
                      maxLength={255}
                      className="rea-form__input"
                      value={formik.values[field]}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched[field] && formik.errors[field]
                          ? "error"
                          : undefined
                      }
                    />
                  )}
                  {formik.touched[field] && formik.errors[field] && (
                    <div className="rea-form__error">
                      {formik.errors[field]}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="rea-dictionary-create__actions">
          <Button
            htmlType="button"
            onClick={() => router.push(LIST_URL)}
            disabled={formik.isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            icon={<SaveOutlined />}
            loading={formik.isSubmitting}
            className="rea-dictionary-create__submit"
          >
            Save
          </Button>
        </div>
      </form>
    </section>
  );

  const bulkContent = (
    <section className="rea-dictionary-create__card rea-boq-bulk__card">
      <div className="rea-dictionary-create__card-header rea-boq-bulk__header">
        <div className="rea-boq-bulk__heading">
          <div className="rea-dictionary-create__card-icon">
            <UploadOutlined />
          </div>
          <div>
            <h3>Bulk Import BOQ Items</h3>
            <p>Upload CSV or Excel, review and correct items before saving.</p>
          </div>
        </div>
        <Space wrap className="rea-boq-bulk__toolbar">
          <Dropdown
            menu={{ items: downloadMenuItems, onClick: handleDownload }}
            trigger={["click"]}
            disabled={savingBulk}
          >
            <Button icon={<DownloadOutlined />} disabled={savingBulk}>
              Download <DownOutlined />
            </Button>
          </Dropdown>
          <Upload
            accept=".csv,.xlsx"
            maxCount={1}
            showUploadList={false}
            beforeUpload={readFile}
            disabled={savingBulk}
          >
            <Button type="primary" icon={<UploadOutlined />}>
              Select CSV / Excel
            </Button>
          </Upload>
          <Button
            icon={<PlusOutlined />}
            disabled={savingBulk || rows.length >= MAX_ROWS}
            onClick={() =>
              setRows((previous) => [
                ...previous,
                emptyRow(Math.max(0, ...previous.map((r) => r.key)) + 1),
              ])
            }
          >
            Add Row
          </Button>
        </Space>
      </div>
      <div className="rea-boq-bulk__body">
        {fileError && (
          <Alert
            type="error"
            showIcon
            title={fileError}
            style={{ marginBottom: 16 }}
          />
        )}
        {rows.length > 0 && (
          <>
            <Space wrap style={{ marginBottom: 12 }}>
              {fileName && (
                <Typography.Text type="secondary">
                  File: {fileName}
                </Typography.Text>
              )}
              <Tag>Total: {rows.length}</Tag>
              <Tag color="green">Valid: {validCount}</Tag>
              <Tag color={invalidCount ? "red" : "default"}>
                Invalid: {invalidCount}
              </Tag>
            </Space>
            <div className="rea-boq-bulk__table">
              <Table
                rowKey="key"
                dataSource={checkedRows}
                columns={columns}
                size="small"
                scroll={{ x: 1143 }}
                pagination={{
                  pageSize: 10,
                  showSizeChanger: true,
                  pageSizeOptions: [10, 25, 50, 100],
                }}
              />
            </div>
            {invalidCount > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginTop: 12 }}
                title="Correct all invalid rows before submitting."
              />
            )}
          </>
        )}
        <div
          className="rea-dictionary-create__actions"
          style={{ marginTop: 20 }}
        >
          <Button onClick={() => router.push(LIST_URL)} disabled={savingBulk}>
            Cancel
          </Button>
          <Popconfirm
            title="Clear imported items?"
            onConfirm={() => {
              setRows([]);
              setFileName("");
              setFileError("");
            }}
            disabled={!rows.length || savingBulk}
          >
            <Button disabled={!rows.length || savingBulk}>Clear Table</Button>
          </Popconfirm>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={savingBulk}
            disabled={!rows.length || invalidCount > 0}
            onClick={saveBulk}
          >
            Save {rows.length || ""} Items
          </Button>
        </div>
      </div>
    </section>
  );

  return (
    <FormPage
      title="New BOQ Item"
      description="Create BOQ registry items manually or import multiple items from Excel/CSV."
      onBack={() => router.push(LIST_URL)}
    >
      <div
        className={`rea-dictionary-create ${mode === "bulk" ? "rea-boq-bulk" : ""}`}
      >
        <Tabs
          activeKey={mode}
          onChange={setMode}
          items={[
            { key: "manual", label: "Manual Entry", children: manualContent },
            { key: "bulk", label: "Bulk Import", children: bulkContent },
          ]}
        />
      </div>
    </FormPage>
  );
}
