/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  Alert,
  App,
  Button,
  Empty,
  Input,
  InputNumber,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Table,
  Tag,
  Tooltip,
  Upload,
} from "antd";

import {
  AppstoreOutlined,
  CheckCircleOutlined,
  CloudUploadOutlined,
  DeleteOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  FileExcelOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  SendOutlined,
} from "@ant-design/icons";

import * as XLSX from "xlsx";

import {
  createMaterial,
  updateMaterial,
  loadMaterials,
} from "@/services/executionService";

import {
  MATERIAL_UNITS,
  normalizeMaterialUnit,
  isValidMaterialUnit,
} from "@/constants/materialUnits";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/contractor/materialadd.scss";

const { TextArea } = Input;
const { Dragger } = Upload;

const DEFAULT_PAGE_SIZE = 20;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_IMPORT_ROWS = 10000;

const EDITABLE_STATUSES = ["draft", "returned", "rejected"];

const REQUIRED_HEADERS = [
  {
    key: "material_code",
    label: "Material Code",
  },
  {
    key: "material_name",
    label: "Material Name",
  },
  {
    key: "unit",
    label: "Unit",
  },
  {
    key: "required_quantity",
    label: "Required Quantity",
  },
];

const normalizeHeader = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

const normalizeCode = (value) =>
  String(value ?? "")
    .trim()
    .toUpperCase();

const normalizeText = (value) => String(value ?? "").trim();

const createRow = (data = {}) => ({
  rowKey: crypto.randomUUID(),
  material_code: "",
  material_name: "",
  unit: "",
  required_quantity: null,
  source: "manual",
  sourceRow: null,
  ...data,
});

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  const extract = (value) => {
    if (typeof value === "string") {
      return value;
    }

    if (Array.isArray(value)) {
      return value.map(extract).filter(Boolean).join(" ");
    }

    if (value && typeof value === "object") {
      return Object.entries(value)
        .map(([key, item]) => {
          const message = extract(item);

          return message ? `${key}: ${message}` : "";
        })
        .filter(Boolean)
        .join(" ");
    }

    return "";
  };

  return (
    extract(data) ||
    error?.message ||
    "Unable to process materials. Please try again."
  );
};

const getRowErrors = (row, codeCounts, existingCodes) => {
  const errors = {};

  const code = normalizeCode(row.material_code);
  const name = normalizeText(row.material_name);
  const unit = normalizeMaterialUnit(row.unit);

  const quantity = String(row.required_quantity ?? "").trim();

  if (!code) {
    errors.material_code = "Material code is required.";
  } else if (code.length > 100) {
    errors.material_code = "Maximum 100 characters.";
  } else if (existingCodes.has(code)) {
    errors.material_code = "Material code is already registered.";
  } else if ((codeCounts.get(code) || 0) > 1) {
    errors.material_code = "Duplicate material code.";
  }

  if (!name) {
    errors.material_name = "Material name is required.";
  } else if (name.length > 255) {
    errors.material_name = "Maximum 255 characters.";
  }

  if (!unit) {
    errors.unit = "Unit is required.";
  } else if (!isValidMaterialUnit(unit)) {
    errors.unit = "Select a valid material unit.";
  }

  if (!quantity) {
    errors.required_quantity = "Quantity is required.";
  } else if (!/^\d{1,15}(\.\d{1,3})?$/.test(quantity)) {
    errors.required_quantity = "Maximum 15 integer and 3 decimal digits.";
  } else if (Number(quantity) <= 0) {
    errors.required_quantity = "Quantity must be greater than zero.";
  }

  return errors;
};

const readMaterialFile = async (file) => {
  const buffer = await file.arrayBuffer();

  const workbook = XLSX.read(buffer, {
    type: "array",
    cellDates: false,
  });

  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    throw new Error("The uploaded file does not contain a worksheet.");
  }

  const worksheet = workbook.Sheets[sheetName];

  const rows = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: "",
    raw: false,
    blankrows: true,
  });

  if (!rows.length) {
    throw new Error("The uploaded file is empty.");
  }

  const headerIndex = rows.findIndex((row) =>
    row.some((value) => normalizeText(value) !== ""),
  );

  if (headerIndex === -1) {
    throw new Error("The uploaded file is empty.");
  }

  const headers = rows[headerIndex].map(normalizeHeader);

  const headerMap = {};
  const missingHeaders = [];

  REQUIRED_HEADERS.forEach((header) => {
    const expected = normalizeHeader(header.label);

    const matches = headers.reduce((indexes, value, index) => {
      if (value === expected) {
        indexes.push(index);
      }

      return indexes;
    }, []);

    if (matches.length > 1) {
      throw new Error(`Duplicate column: ${header.label}.`);
    }

    if (!matches.length) {
      missingHeaders.push(header.label);
    } else {
      headerMap[header.key] = matches[0];
    }
  });

  if (missingHeaders.length) {
    throw new Error(`Missing required columns: ${missingHeaders.join(", ")}.`);
  }

  const importedRows = [];

  rows.slice(headerIndex + 1).forEach((row, index) => {
    const isEmpty = row.every((value) => normalizeText(value) === "");

    if (isEmpty) return;

    importedRows.push(
      createRow({
        material_code: normalizeCode(row[headerMap.material_code]),

        material_name: normalizeText(row[headerMap.material_name]),

        unit: normalizeMaterialUnit(row[headerMap.unit]),

        required_quantity: normalizeText(
          row[headerMap.required_quantity],
        ).replace(/,/g, ""),

        source: "import",
        sourceRow: headerIndex + index + 2,
      }),
    );
  });

  if (!importedRows.length) {
    throw new Error("The uploaded file does not contain any material items.");
  }

  if (importedRows.length > MAX_IMPORT_ROWS) {
    throw new Error(
      `A maximum of ${MAX_IMPORT_ROWS.toLocaleString()} materials can be imported at once.`,
    );
  }

  return importedRows;
};

const downloadMaterialTemplate = () => {
  const workbook = XLSX.utils.book_new();

  const materialSheet = XLSX.utils.aoa_to_sheet([
    REQUIRED_HEADERS.map((item) => item.label),
  ]);

  materialSheet["!cols"] = [{ wch: 22 }, { wch: 45 }, { wch: 15 }, { wch: 24 }];

  materialSheet["!autofilter"] = {
    ref: "A1:D1",
  };

  const unitSheet = XLSX.utils.aoa_to_sheet([
    ["Unit Code", "Description"],
    ...MATERIAL_UNITS.map((item) => [item.value, item.label.split(" - ")[1]]),
  ]);

  unitSheet["!cols"] = [{ wch: 18 }, { wch: 30 }];

  const exampleSheet = XLSX.utils.aoa_to_sheet([
    REQUIRED_HEADERS.map((item) => item.label),
    ["POL-001", "Wooden Pole 9M", "EA", 500],
    ["TRF-001", "Transformer 100kVA", "EA", 20],
    ["CON-001", "AAC Conductor", "KM", 35],
    ["CBL-001", "Service Cable", "M", 2500],
  ]);

  exampleSheet["!cols"] = [{ wch: 22 }, { wch: 45 }, { wch: 15 }, { wch: 24 }];

  XLSX.utils.book_append_sheet(workbook, materialSheet, "Materials");

  XLSX.utils.book_append_sheet(workbook, unitSheet, "Allowed Units");

  XLSX.utils.book_append_sheet(workbook, exampleSheet, "Example");

  XLSX.writeFile(workbook, "material_import_template.xlsx");
};

const CellError = ({ message }) => {
  if (!message) return null;

  return <span className="ma-cell-error">{message}</span>;
};

export const MaterialAddModal = ({
  open = false,
  contractId,
  material = null,
  onClose,
  onSuccess,
}) => {
  const { modal } = App.useApp();

  const { showSuccess, showError } = useNotification();

  const { showLoading, hideLoading } = useGlobalLoading();

  const [items, setItems] = useState([]);
  const [existingCodes, setExistingCodes] = useState(new Set());

  const [remarks, setRemarks] = useState("");

  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  const [saving, setSaving] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [importError, setImportError] = useState(null);

  const [saveError, setSaveError] = useState(null);
  const [fileName, setFileName] = useState("");

  const [search, setSearch] = useState("");
  const [showInvalidOnly, setShowInvalidOnly] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);

  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [attempted, setAttempted] = useState(false);

  const [dirty, setDirty] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const savingRef = useRef(false);
  const importRequestRef = useRef(0);

  const materialId = material?.id;

  const isExisting = Boolean(materialId);

  const canEdit = !isExisting || EDITABLE_STATUSES.includes(material?.status);

  const disabled =
    loading || importing || Boolean(saving) || Boolean(loadError) || !canEdit;

  useEffect(() => {
    if (!open) return;

    setItems([]);
    setExistingCodes(new Set());
    setRemarks(material?.remarks || "");

    setFileName("");
    setSearch("");
    setShowInvalidOnly(false);
    setCurrentPage(1);
    setPageSize(DEFAULT_PAGE_SIZE);

    setLoadError(null);
    setImportError(null);
    setSaveError(null);
    setAttempted(false);
    setDirty(false);
    setImporting(false);

    importRequestRef.current += 1;

    return () => {
      importRequestRef.current += 1;
    };
  }, [open, contractId, materialId, material?.remarks]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const fetchExistingMaterials = async () => {
      if (!contractId) {
        setLoadError("Contract ID is required.");
        setLoading(false);
        return;
      }

      if (!isExisting) {
        setExistingCodes(new Set());
        setLoading(false);
        return;
      }

      setLoading(true);
      setLoadError(null);

      try {
        const codes = new Set();

        let offset = 0;
        const limit = 100;

        while (!cancelled) {
          const response = await loadMaterials({
            contractId,
            limit,
            offset,
            ordering: "id",
          });

          if (cancelled) return;

          if (String(response?.material?.id) !== String(materialId)) {
            throw new Error(
              "The material register has changed. Close this modal and refresh the material list.",
            );
          }

          if (!EDITABLE_STATUSES.includes(response.material.status)) {
            throw new Error("The material register is no longer editable.");
          }

          const results = Array.isArray(response?.results)
            ? response.results
            : [];

          results.forEach((item) => {
            const code = normalizeCode(item.material_code);

            if (code) {
              codes.add(code);
            }
          });

          offset += results.length;

          const count = Number(response?.count);

          if (Number.isFinite(count) && offset >= count) {
            break;
          }

          if (!response?.next) {
            break;
          }

          if (!results.length) {
            throw new Error("Unable to retrieve all existing material codes.");
          }
        }

        if (!cancelled) {
          setExistingCodes(codes);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchExistingMaterials();

    return () => {
      cancelled = true;
    };
  }, [open, contractId, materialId, isExisting, refreshKey]);

  const codeCounts = useMemo(() => {
    const counts = new Map();

    items.forEach((item) => {
      const code = normalizeCode(item.material_code);

      if (code) {
        counts.set(code, (counts.get(code) || 0) + 1);
      }
    });

    return counts;
  }, [items]);

  const validation = useMemo(() => {
    const errors = new Map();

    let validCount = 0;
    let invalidCount = 0;

    items.forEach((item) => {
      const rowErrors = getRowErrors(item, codeCounts, existingCodes);

      errors.set(item.rowKey, rowErrors);

      if (Object.keys(rowErrors).length) {
        invalidCount += 1;
      } else {
        validCount += 1;
      }
    });

    return {
      errors,
      validCount,
      invalidCount,
    };
  }, [items, codeCounts, existingCodes]);

  const summary = useMemo(
    () => ({
      total: items.length,

      imported: items.filter((item) => item.source === "import").length,

      manual: items.filter((item) => item.source === "manual").length,

      valid: validation.validCount,

      invalid: validation.invalidCount,
    }),
    [items, validation],
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const rowErrors = validation.errors.get(item.rowKey);

      if (showInvalidOnly && !Object.keys(rowErrors || {}).length) {
        return false;
      }

      if (!query) return true;

      return [
        item.material_code,
        item.material_name,
        item.unit,
        item.required_quantity,
      ].some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(query),
      );
    });
  }, [items, search, showInvalidOnly, validation]);

  const lastPage = Math.max(1, Math.ceil(filteredItems.length / pageSize));

  const activePage = Math.min(currentPage, lastPage);

  const paginatedItems = useMemo(() => {
    const start = (activePage - 1) * pageSize;

    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, activePage, pageSize]);

  const markChanged = () => {
    setDirty(true);
    setSaveError(null);
  };

  const handleDownloadTemplate = () => {
    try {
      downloadMaterialTemplate();
    } catch (error) {
      showError("Download Failed", getErrorMessage(error));
    }
  };

  const handleImport = async (file) => {
    if (disabled) {
      return Upload.LIST_IGNORE;
    }

    setImportError(null);

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (!["xlsx", "xls", "csv"].includes(extension)) {
      setImportError("Only Excel and CSV files are supported.");

      return Upload.LIST_IGNORE;
    }

    if (file.size > MAX_FILE_SIZE) {
      setImportError("The uploaded file must not exceed 10 MB.");

      return Upload.LIST_IGNORE;
    }

    const requestId = ++importRequestRef.current;

    setImporting(true);

    try {
      const importedItems = await readMaterialFile(file);

      if (requestId !== importRequestRef.current) {
        return Upload.LIST_IGNORE;
      }

      if (items.length + importedItems.length > MAX_IMPORT_ROWS) {
        throw new Error(
          `The material list cannot exceed ${MAX_IMPORT_ROWS.toLocaleString()} rows.`,
        );
      }

      setItems((previous) => [...previous, ...importedItems]);

      setFileName(file.name);
      setSearch("");
      setShowInvalidOnly(false);
      setCurrentPage(1);
      setAttempted(true);

      markChanged();

      showSuccess(
        "File Imported",
        `${importedItems.length.toLocaleString()} materials imported. Review and correct any validation errors before saving.`,
      );
    } catch (error) {
      if (requestId === importRequestRef.current) {
        setImportError(getErrorMessage(error));
      }
    } finally {
      if (requestId === importRequestRef.current) {
        setImporting(false);
      }
    }

    return Upload.LIST_IGNORE;
  };

  const handleAddRow = () => {
    if (disabled) return;

    if (items.length >= MAX_IMPORT_ROWS) {
      showError(
        "Material Limit",
        `A maximum of ${MAX_IMPORT_ROWS.toLocaleString()} materials is allowed.`,
      );

      return;
    }

    setItems((previous) => [createRow(), ...previous]);

    setSearch("");
    setShowInvalidOnly(false);
    setCurrentPage(1);

    markChanged();
  };

  const handleUpdateRow = (rowKey, field, value) => {
    setItems((previous) =>
      previous.map((item) =>
        item.rowKey === rowKey
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    );

    markChanged();
  };

  const handleRemoveRow = (rowKey) => {
    setItems((previous) => previous.filter((item) => item.rowKey !== rowKey));

    markChanged();
  };

  const handleClearItems = () => {
    modal.confirm({
      title: "Clear Material List?",
      content:
        "All materials currently added to this modal will be removed. Existing registered materials will not be affected.",

      okText: "Clear Materials",
      cancelText: "Cancel",
      okButtonProps: {
        danger: true,
      },

      onOk: () => {
        setItems([]);
        setFileName("");
        setImportError(null);
        setSearch("");
        setShowInvalidOnly(false);
        setCurrentPage(1);
        setAttempted(false);

        markChanged();
      },
    });
  };

  const handlePaginationChange = (page, size) => {
    if (size !== pageSize) {
      setPageSize(size);
      setCurrentPage(1);
      return;
    }

    setCurrentPage(page);
  };

  const validateMaterials = () => {
    setAttempted(true);
    setSaveError(null);

    if (!contractId) {
      showError("Validation Error", "Contract ID is required.");

      return false;
    }

    if (!canEdit) {
      showError(
        "Validation Error",
        "This material register cannot be modified.",
      );

      return false;
    }

    if (!items.length) {
      showError("Validation Error", "Add or import at least one material.");

      return false;
    }

    if (validation.invalidCount > 0) {
      setSearch("");
      setShowInvalidOnly(true);
      setCurrentPage(1);

      showError(
        "Invalid Materials",
        `Please correct ${validation.invalidCount} invalid material row(s) before continuing.`,
      );

      return false;
    }

    return true;
  };

  const buildPayload = (status) => ({
    ...(!isExisting
      ? {
          contract: contractId,
        }
      : {}),

    status,

    remarks: remarks.trim() || null,

    items: items.map((item) => ({
      material_code: normalizeCode(item.material_code),

      material_name: normalizeText(item.material_name),

      unit: normalizeMaterialUnit(item.unit),

      required_quantity: String(item.required_quantity).trim(),
    })),
  });

  const saveMaterials = async (status) => {
    if (savingRef.current || disabled || !validateMaterials()) {
      return;
    }

    const isSubmitting = status === "submitted";

    savingRef.current = true;
    setSaving(status);
    setSaveError(null);

    showLoading({
      title: isSubmitting ? "Submitting Materials" : "Saving Materials",

      description: isSubmitting
        ? "Submitting the material register to the Contract Manager. Please wait..."
        : "Saving material requirements. Please wait...",
    });

    let response;

    try {
      const payload = buildPayload(status);

      response = isExisting
        ? await updateMaterial(materialId, payload)
        : await createMaterial(payload);
    } catch (error) {
      const message = getErrorMessage(error);

      setSaveError(message);

      showError("Unable to Save Materials", message);

      return;
    } finally {
      savingRef.current = false;
      setSaving(null);
      hideLoading();
    }

    setDirty(false);

    showSuccess(
      isSubmitting ? "Materials Submitted" : "Draft Saved",

      response?.message ||
        (isSubmitting
          ? "Material register submitted successfully."
          : "Materials saved successfully."),
    );

    onSuccess?.(response);
    onClose?.();
  };

  const handleSubmit = () => {
    if (!validateMaterials()) return;

    modal.confirm({
      title: "Submit Material Register?",

      icon: <ExclamationCircleOutlined />,

      content: isExisting
        ? `You are adding ${items.length} new material(s). The entire material register will be submitted to the Contract Manager for approval.`
        : `You are submitting ${items.length} material(s) to the Contract Manager for approval.`,

      okText: "Submit Materials",
      cancelText: "Cancel",

      onOk: () => saveMaterials("submitted"),
    });
  };

  const handleClose = () => {
    if (savingRef.current || importing) return;

    if (!dirty) {
      onClose?.();
      return;
    }

    modal.confirm({
      title: "Discard Unsaved Changes?",

      content: "Your imported materials and unsaved changes will be lost.",

      okText: "Discard Changes",
      cancelText: "Continue Editing",

      okButtonProps: {
        danger: true,
      },

      onOk: () => {
        setDirty(false);
        onClose?.();
      },
    });
  };

  const getCellError = (record, field) => {
    if (!attempted && record.source !== "import") {
      return undefined;
    }

    return validation.errors.get(record.rowKey)?.[field];
  };

  const columns = [
    {
      title: "#",
      key: "index",
      width: 55,
      align: "center",

      render: (_, record, index) => (
        <Tooltip
          title={
            record.sourceRow
              ? `Excel row ${record.sourceRow}`
              : "Manually added"
          }
        >
          <span className="ma-row-index">
            {(activePage - 1) * pageSize + index + 1}
          </span>
        </Tooltip>
      ),
    },

    {
      title: (
        <span>
          Material Code
          <span className="ma-required"> *</span>
        </span>
      ),

      dataIndex: "material_code",
      key: "material_code",
      width: 200,

      render: (value, record) => {
        const error = getCellError(record, "material_code");

        return (
          <div className="ma-table-field">
            <Input
              value={value}
              placeholder="Material code"
              maxLength={100}
              disabled={disabled}
              status={error ? "error" : undefined}
              aria-label="Material code"
              onChange={(event) =>
                handleUpdateRow(
                  record.rowKey,
                  "material_code",
                  event.target.value.toUpperCase(),
                )
              }
            />

            <CellError message={error} />
          </div>
        );
      },
    },

    {
      title: (
        <span>
          Material Name
          <span className="ma-required"> *</span>
        </span>
      ),

      dataIndex: "material_name",
      key: "material_name",
      width: 350,

      render: (value, record) => {
        const error = getCellError(record, "material_name");

        return (
          <div className="ma-table-field">
            <Input
              value={value}
              placeholder="Material name"
              maxLength={255}
              disabled={disabled}
              status={error ? "error" : undefined}
              aria-label="Material name"
              onChange={(event) =>
                handleUpdateRow(
                  record.rowKey,
                  "material_name",
                  event.target.value,
                )
              }
            />

            <CellError message={error} />
          </div>
        );
      },
    },

    {
      title: (
        <span>
          Unit
          <span className="ma-required"> *</span>
        </span>
      ),

      dataIndex: "unit",
      key: "unit",
      width: 190,

      render: (value, record) => {
        const error = getCellError(record, "unit");

        const validUnit = isValidMaterialUnit(value);

        return (
          <div className="ma-table-field">
            <Select
              showSearch
              allowClear
              optionFilterProp="label"
              placeholder="Select unit"
              value={validUnit ? value : undefined}
              options={MATERIAL_UNITS}
              disabled={disabled}
              status={error ? "error" : undefined}
              aria-label="Material unit"
              onChange={(unit) =>
                handleUpdateRow(record.rowKey, "unit", unit || "")
              }
            />

            {value && !validUnit && (
              <span className="ma-invalid-unit">Imported unit: {value}</span>
            )}

            <CellError message={error} />
          </div>
        );
      },
    },

    {
      title: (
        <span>
          Required Quantity
          <span className="ma-required"> *</span>
        </span>
      ),

      dataIndex: "required_quantity",
      key: "required_quantity",
      width: 210,

      render: (value, record) => {
        const error = getCellError(record, "required_quantity");

        const numericValue = /^\d+(\.\d+)?$/.test(String(value ?? ""));

        return (
          <div className="ma-table-field">
            <InputNumber
              stringMode
              controls={false}
              min="0.001"
              max="999999999999999.999"
              step="0.001"
              value={numericValue ? value : null}
              placeholder="Enter quantity"
              disabled={disabled}
              status={error ? "error" : undefined}
              aria-label="Required quantity"
              onChange={(quantity) =>
                handleUpdateRow(record.rowKey, "required_quantity", quantity)
              }
            />

            {value && !numericValue && (
              <span className="ma-invalid-unit">Imported value: {value}</span>
            )}

            <CellError message={error} />
          </div>
        );
      },
    },

    {
      title: "Status",
      key: "validation",
      width: 95,
      align: "center",

      render: (_, record) => {
        const errors = validation.errors.get(record.rowKey);

        const invalid = Object.keys(errors || {}).length > 0;

        return invalid ? (
          <Tooltip title={Object.values(errors || {}).join(" ")}>
            <Tag color="error">Invalid</Tag>
          </Tooltip>
        ) : (
          <Tag color="success">Valid</Tag>
        );
      },
    },

    {
      title: "",
      key: "actions",
      width: 55,
      align: "center",

      render: (_, record) => (
        <Tooltip title="Remove material">
          <Button
            type="text"
            danger
            size="small"
            icon={<DeleteOutlined />}
            disabled={disabled}
            aria-label="Remove material"
            onClick={() => handleRemoveRow(record.rowKey)}
          />
        </Tooltip>
      ),
    },
  ];

  return (
    <Modal
      open={open}
      centered
      width={1380}
      className="material-add-modal"
      onCancel={handleClose}
      mask={{ closable: false }}
      keyboard={!saving && !importing}
      closable={!saving && !importing}
      title={
        <div className="ma-modal-header">
          <div className="ma-modal-icon">
            <AppstoreOutlined />
          </div>

          <div>
            <h3>
              {isExisting
                ? "Add Contract Materials"
                : "Register Contract Materials"}
            </h3>

            <p>
              Import material requirements or manually add materials to this
              contract.
            </p>
          </div>
        </div>
      }
      footer={
        <div className="ma-footer">
          <div className="ma-footer-info">
            <CheckCircleOutlined />

            <span>
              <strong>{summary.valid.toLocaleString()}</strong> of{" "}
              {summary.total.toLocaleString()} materials ready
            </span>
          </div>

          <div className="ma-footer-actions">
            <Button
              onClick={handleClose}
              disabled={Boolean(saving) || importing}
            >
              Cancel
            </Button>

            <Button
              icon={<SaveOutlined />}
              disabled={disabled || !items.length}
              loading={saving === "draft"}
              onClick={() => saveMaterials("draft")}
            >
              Save Draft
            </Button>

            <Button
              type="primary"
              icon={<SendOutlined />}
              disabled={disabled || !items.length}
              loading={saving === "submitted"}
              onClick={handleSubmit}
            >
              Submit Materials
            </Button>
          </div>
        </div>
      }
    >
      <div className="ma-body">
        {loading ? (
          <div className="ma-loading">
            <Skeleton active paragraph={{ rows: 10 }} />
          </div>
        ) : loadError ? (
          <Alert
            type="error"
            showIcon
            title="Unable to Load Materials"
            description={loadError}
            action={
              <Button
                size="small"
                icon={<ReloadOutlined />}
                onClick={() => setRefreshKey((previous) => previous + 1)}
              >
                Retry
              </Button>
            }
          />
        ) : !canEdit ? (
          <Alert
            type="warning"
            showIcon
            title="Material Register Locked"
            description="Only draft or returned material registers can be modified."
          />
        ) : (
          <>
            {isExisting && (
              <div className="ma-register">
                <div className="ma-register-info">
                  <span>Material Register</span>

                  <strong>{material.reference_number}</strong>
                </div>

                <div className="ma-register-info">
                  <span>Existing Materials</span>

                  <strong>{existingCodes.size.toLocaleString()}</strong>
                </div>

                <Tag
                  color={material.status === "draft" ? "default" : "warning"}
                >
                  {String(material.status || "").toUpperCase()}
                </Tag>
              </div>
            )}

            <div className="ma-import-section">
              <div className="ma-template">
                <div className="ma-template-icon">
                  <FileExcelOutlined />
                </div>

                <div className="ma-template-content">
                  <h4>Material Import Template</h4>

                  <p>
                    Download the Excel template containing all required columns,
                    supported units and example materials.
                  </p>
                </div>

                <Button
                  icon={<DownloadOutlined />}
                  onClick={handleDownloadTemplate}
                  disabled={Boolean(saving)}
                >
                  Download Template
                </Button>
              </div>

              <Dragger
                className="ma-upload"
                accept=".xlsx,.xls,.csv"
                multiple={false}
                showUploadList={false}
                beforeUpload={handleImport}
                disabled={disabled}
              >
                <div className="ma-upload-icon">
                  <CloudUploadOutlined />
                </div>

                <h4>
                  {importing
                    ? "Processing material file..."
                    : "Click or drag material file here"}
                </h4>

                <p>Excel or CSV file, maximum 10 MB</p>
              </Dragger>

              {fileName && (
                <div className="ma-imported-file">
                  <FileExcelOutlined />

                  <span>{fileName}</span>

                  <Tag color="success">Imported</Tag>
                </div>
              )}

              {importError && (
                <Alert
                  type="error"
                  showIcon
                  title="Import Failed"
                  description={importError}
                />
              )}
            </div>

            <div className="ma-summary">
              <div className="ma-summary-card">
                <span>Total Materials</span>

                <strong>{summary.total.toLocaleString()}</strong>
              </div>

              <div className="ma-summary-card">
                <span>Imported</span>

                <strong>{summary.imported.toLocaleString()}</strong>
              </div>

              <div className="ma-summary-card">
                <span>Manual Entries</span>

                <strong>{summary.manual.toLocaleString()}</strong>
              </div>

              <div className="ma-summary-card ma-summary-valid">
                <span>Valid Materials</span>

                <strong>{summary.valid.toLocaleString()}</strong>
              </div>

              <div className="ma-summary-card ma-summary-invalid">
                <span>Invalid Materials</span>

                <strong>{summary.invalid.toLocaleString()}</strong>
              </div>
            </div>

            {summary.invalid > 0 && (
              <Alert
                type="warning"
                showIcon
                title={`${summary.invalid} material row(s) require correction`}
                description="Complete all required fields, select valid units and correct duplicate material codes before saving."
              />
            )}

            <div className="ma-workspace">
              <div className="ma-table-toolbar">
                <div className="ma-table-heading">
                  <h4>Material Items</h4>

                  <span>
                    {filteredItems.length.toLocaleString()} of{" "}
                    {items.length.toLocaleString()} materials
                  </span>
                </div>

                <div className="ma-table-actions">
                  <Input
                    className="ma-search"
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Search materials..."
                    value={search}
                    disabled={Boolean(saving)}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setCurrentPage(1);
                    }}
                  />

                  <Button
                    type={showInvalidOnly ? "primary" : "default"}
                    danger={showInvalidOnly}
                    disabled={!summary.invalid && !showInvalidOnly}
                    onClick={() => {
                      setShowInvalidOnly((previous) => !previous);

                      setCurrentPage(1);
                    }}
                  >
                    {showInvalidOnly ? "Show All" : "Invalid Only"}
                  </Button>

                  {items.length > 0 && (
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      disabled={disabled}
                      onClick={handleClearItems}
                    >
                      Clear
                    </Button>
                  )}

                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    disabled={disabled}
                    onClick={handleAddRow}
                  >
                    Add Material
                  </Button>
                </div>
              </div>

              <Table
                className="ma-table"
                rowKey="rowKey"
                columns={columns}
                dataSource={paginatedItems}
                pagination={false}
                size="small"
                scroll={{
                  x: 1155,
                  y: 340,
                }}
                rowClassName={(record) => {
                  const errors = validation.errors.get(record.rowKey);

                  return Object.keys(errors || {}).length
                    ? "ma-invalid-row"
                    : "";
                }}
                locale={{
                  emptyText: (
                    <div className="ma-table-empty">
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={
                          items.length
                            ? "No matching materials."
                            : "Import a file or add materials manually."
                        }
                      />

                      {!items.length && (
                        <Button
                          icon={<PlusOutlined />}
                          disabled={disabled}
                          onClick={handleAddRow}
                        >
                          Add Material
                        </Button>
                      )}
                    </div>
                  ),
                }}
              />

              {filteredItems.length > 0 && (
                <div className="ma-pagination">
                  <span>
                    Showing {(activePage - 1) * pageSize + 1} –{" "}
                    {Math.min(activePage * pageSize, filteredItems.length)} of{" "}
                    {filteredItems.length.toLocaleString()}
                  </span>

                  <Pagination
                    current={activePage}
                    pageSize={pageSize}
                    total={filteredItems.length}
                    showSizeChanger
                    pageSizeOptions={[10, 20, 50, 100]}
                    size="small"
                    showLessItems
                    onChange={handlePaginationChange}
                  />
                </div>
              )}
            </div>

            <div className="ma-remarks">
              <label htmlFor="material-register-remarks">
                Remarks
                <span>Optional</span>
              </label>

              <TextArea
                id="material-register-remarks"
                rows={2}
                value={remarks}
                disabled={disabled}
                placeholder="Enter any additional remarks about the material register..."
                onChange={(event) => {
                  setRemarks(event.target.value);
                  markChanged();
                }}
              />
            </div>

            {saveError && (
              <Alert
                type="error"
                showIcon
                title="Unable to Save Materials"
                description={saveError}
              />
            )}
          </>
        )}
      </div>
    </Modal>
  );
};
