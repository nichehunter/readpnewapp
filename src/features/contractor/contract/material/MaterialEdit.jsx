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
} from "antd";

import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  SendOutlined,
  UndoOutlined,
} from "@ant-design/icons";

import { loadMaterials, updateMaterial } from "@/services/executionService";

import {
  MATERIAL_UNITS,
  normalizeMaterialUnit,
  isValidMaterialUnit,
} from "@/constants/materialUnits";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/contractor/materialadd.scss";

const { TextArea } = Input;

const DEFAULT_PAGE_SIZE = 20;
const FETCH_PAGE_SIZE = 100;

const EDITABLE_STATUSES = ["draft", "returned", "rejected"];

const EDITABLE_FIELDS = [
  "material_code",
  "material_name",
  "unit",
  "required_quantity",
];

const STATUS_COLORS = {
  draft: "default",
  submitted: "processing",
  approved: "success",
  returned: "warning",
  rejected: "error",
  under_review: "processing",
  cancelled: "default",
};

const normalizeCode = (value) =>
  String(value ?? "")
    .trim()
    .toUpperCase();

const normalizeText = (value) => String(value ?? "").trim();

const normalizeQuantity = (value) => {
  const quantity = String(value ?? "").trim();

  if (!/^\d+(\.\d+)?$/.test(quantity)) {
    return quantity;
  }

  const [integer, decimal = ""] = quantity.split(".");

  const normalizedInteger = integer.replace(/^0+(?=\d)/, "") || "0";

  const normalizedDecimal = decimal.replace(/0+$/, "");

  return normalizedDecimal
    ? `${normalizedInteger}.${normalizedDecimal}`
    : normalizedInteger;
};

const normalizeField = (field, value) => {
  switch (field) {
    case "material_code":
      return normalizeCode(value);

    case "material_name":
      return normalizeText(value);

    case "unit":
      return normalizeMaterialUnit(value);

    case "required_quantity":
      return normalizeQuantity(value);

    default:
      return value;
  }
};

const quantityToInteger = (value) => {
  const quantity = normalizeQuantity(value);

  if (!/^\d+(\.\d{1,3})?$/.test(quantity)) {
    return null;
  }

  const [integer, decimal = ""] = quantity.split(".");

  return BigInt(integer) * 1000n + BigInt(decimal.padEnd(3, "0"));
};

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === "") {
    return "0";
  }

  const quantity = normalizeQuantity(value);

  if (!/^-?\d+(\.\d+)?$/.test(quantity)) {
    return String(value);
  }

  const [integer, decimal] = quantity.split(".");

  const formattedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return decimal ? `${formattedInteger}.${decimal}` : formattedInteger;
};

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

const hasMaterialTransactions = (item) => {
  return (
    Number(item.delivered_quantity || 0) > 0 ||
    Number(item.used_quantity || 0) > 0
  );
};

const getChangedFields = (item, original) => {
  if (!original) return {};

  const changes = {};

  EDITABLE_FIELDS.forEach((field) => {
    const currentValue = normalizeField(field, item[field]);

    const originalValue = normalizeField(field, original[field]);

    if (currentValue !== originalValue) {
      changes[field] = currentValue;
    }
  });

  return changes;
};

const getRowErrors = (item, codeCounts, original) => {
  const errors = {};

  const code = normalizeCode(item.material_code);

  const name = normalizeText(item.material_name);

  const unit = normalizeMaterialUnit(item.unit);

  const quantity = String(item.required_quantity ?? "").trim();

  if (!code) {
    errors.material_code = "Material code is required.";
  } else if (code.length > 100) {
    errors.material_code = "Maximum 100 characters.";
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
  } else {
    const requiredQuantity = quantityToInteger(quantity);

    const deliveredQuantity =
      quantityToInteger(item.delivered_quantity || "0") ?? 0n;

    const usedQuantity = quantityToInteger(item.used_quantity || "0") ?? 0n;

    const minimumQuantity =
      deliveredQuantity > usedQuantity ? deliveredQuantity : usedQuantity;

    if (requiredQuantity === null || requiredQuantity <= 0n) {
      errors.required_quantity = "Quantity must be greater than zero.";
    } else if (requiredQuantity < minimumQuantity) {
      errors.required_quantity =
        "Quantity cannot be less than delivered or used quantity.";
    }
  }

  if (original && hasMaterialTransactions(original)) {
    ["material_code", "material_name", "unit"].forEach((field) => {
      if (
        normalizeField(field, item[field]) !==
        normalizeField(field, original[field])
      ) {
        errors[field] = "Cannot modify a material with recorded transactions.";
      }
    });
  }

  return errors;
};

const CellError = ({ message }) => {
  if (!message) return null;

  return <span className="ma-cell-error">{message}</span>;
};

export const MaterialEditModal = ({
  open = false,
  contractId,
  material = null,
  onClose,
  onSuccess,
}) => {
  const { modal } = App.useApp();

  const { showSuccess, showError } = useNotification();

  const { showLoading, hideLoading } = useGlobalLoading();

  const [register, setRegister] = useState(null);

  const [items, setItems] = useState([]);

  const [originalItems, setOriginalItems] = useState([]);

  const [deletedIds, setDeletedIds] = useState(new Set());

  const [remarks, setRemarks] = useState("");

  const [originalRemarks, setOriginalRemarks] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);

  const [loadError, setLoadError] = useState(null);

  const [saveError, setSaveError] = useState(null);

  const [search, setSearch] = useState("");

  const [viewMode, setViewMode] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);

  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [refreshKey, setRefreshKey] = useState(0);

  const savingRef = useRef(false);

  const materialId = material?.id;

  const canEdit =
    Boolean(register?.id) && EDITABLE_STATUSES.includes(register?.status);

  const disabled = loading || Boolean(saving) || Boolean(loadError) || !canEdit;

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const fetchMaterials = async () => {
      setLoading(true);
      setLoadError(null);
      setSaveError(null);

      setRegister(null);
      setItems([]);
      setOriginalItems([]);
      setDeletedIds(new Set());

      setRemarks("");
      setOriginalRemarks("");

      setSearch("");
      setViewMode("all");
      setCurrentPage(1);
      setPageSize(DEFAULT_PAGE_SIZE);

      try {
        if (!contractId || !materialId) {
          throw new Error("Contract and material register are required.");
        }

        const loadedItems = [];
        const loadedIds = new Set();

        let loadedRegister = null;
        let offset = 0;

        while (!cancelled) {
          const response = await loadMaterials({
            contractId,
            limit: FETCH_PAGE_SIZE,
            offset,
            ordering: "material_name,id",
          });

          if (cancelled) return;

          if (
            !response?.material ||
            String(response.material.id) !== String(materialId)
          ) {
            throw new Error(
              "The material register could not be found or has changed.",
            );
          }

          if (!EDITABLE_STATUSES.includes(response.material.status)) {
            throw new Error("This material register is no longer editable.");
          }

          loadedRegister = response.material;

          if (!Array.isArray(response.results)) {
            throw new Error("Invalid material list response.");
          }

          const results = response.results;

          results.forEach((item) => {
            const id = String(item.id);

            if (loadedIds.has(id)) {
              throw new Error(
                "The material list changed while loading. Please reload the register.",
              );
            }

            loadedIds.add(id);

            loadedItems.push({
              ...item,

              material_code: String(item.material_code ?? ""),

              material_name: String(item.material_name ?? ""),

              unit: String(item.unit ?? ""),

              required_quantity: String(item.required_quantity ?? ""),
            });
          });

          offset += results.length;

          const count = Number(response.count);

          if (Number.isFinite(count) && offset >= count) {
            break;
          }

          if (!response.next) {
            if (Number.isFinite(count) && offset < count) {
              throw new Error("Not all material items could be loaded.");
            }

            break;
          }

          if (!results.length) {
            throw new Error("Unable to retrieve the remaining material items.");
          }
        }

        if (cancelled) return;

        const initialRemarks = loadedRegister?.remarks || "";

        setRegister(loadedRegister);

        setItems(
          loadedItems.map((item) => ({
            ...item,
          })),
        );

        setOriginalItems(
          loadedItems.map((item) => ({
            ...item,
          })),
        );

        setRemarks(initialRemarks);
        setOriginalRemarks(initialRemarks);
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

    fetchMaterials();

    return () => {
      cancelled = true;
    };
  }, [open, contractId, materialId, refreshKey]);

  const originalMap = useMemo(() => {
    return new Map(originalItems.map((item) => [String(item.id), item]));
  }, [originalItems]);

  const activeItems = useMemo(() => {
    return items.filter((item) => !deletedIds.has(String(item.id)));
  }, [items, deletedIds]);

  const codeCounts = useMemo(() => {
    const counts = new Map();

    activeItems.forEach((item) => {
      const code = normalizeCode(item.material_code);

      if (code) {
        counts.set(code, (counts.get(code) || 0) + 1);
      }
    });

    return counts;
  }, [activeItems]);

  const validation = useMemo(() => {
    const errors = new Map();

    let validCount = 0;
    let invalidCount = 0;

    activeItems.forEach((item) => {
      const id = String(item.id);

      const rowErrors = getRowErrors(item, codeCounts, originalMap.get(id));

      errors.set(id, rowErrors);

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
  }, [activeItems, codeCounts, originalMap]);

  const changedItems = useMemo(() => {
    const changes = new Map();

    activeItems.forEach((item) => {
      const id = String(item.id);

      const changedFields = getChangedFields(item, originalMap.get(id));

      if (Object.keys(changedFields).length) {
        changes.set(id, changedFields);
      }
    });

    return changes;
  }, [activeItems, originalMap]);

  const remarksChanged = remarks.trim() !== originalRemarks.trim();

  const hasChanges =
    changedItems.size > 0 || deletedIds.size > 0 || remarksChanged;

  const summary = {
    total: originalItems.length,
    remaining: activeItems.length,
    modified: changedItems.size,
    deleted: deletedIds.size,
    invalid: validation.invalidCount,
    valid: validation.validCount,
  };

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const id = String(item.id);

      const isDeleted = deletedIds.has(id);

      const isModified = changedItems.has(id);

      const isInvalid = Object.keys(validation.errors.get(id) || {}).length > 0;

      if (viewMode === "all" && isDeleted) {
        return false;
      }

      if (viewMode === "modified" && (!isModified || isDeleted)) {
        return false;
      }

      if (viewMode === "deleted" && !isDeleted) {
        return false;
      }

      if (viewMode === "invalid" && (!isInvalid || isDeleted)) {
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
  }, [items, deletedIds, changedItems, validation, search, viewMode]);

  const lastPage = Math.max(1, Math.ceil(filteredItems.length / pageSize));

  const activePage = Math.min(currentPage, lastPage);

  const paginatedItems = useMemo(() => {
    const start = (activePage - 1) * pageSize;

    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, activePage, pageSize]);

  const handleUpdateRow = (id, field, value) => {
    if (disabled) return;

    setItems((previous) =>
      previous.map((item) =>
        String(item.id) === String(id)
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    );

    setSaveError(null);
  };

  const handleDeleteRow = (record) => {
    if (disabled) return;

    if (hasMaterialTransactions(record)) {
      showError(
        "Unable to Remove Material",
        "Materials with deliveries or usage cannot be removed.",
      );

      return;
    }

    if (activeItems.length <= 1) {
      showError(
        "Material Required",
        "The material register must contain at least one material.",
      );

      return;
    }

    modal.confirm({
      title: "Remove Material?",

      content: (
        <div>
          <p>
            Remove <strong>{record.material_name}</strong> from the material
            register?
          </p>

          <p>
            The material will only be removed permanently after saving or
            submitting.
          </p>
        </div>
      ),

      okText: "Remove Material",
      cancelText: "Cancel",

      okButtonProps: {
        danger: true,
      },

      onOk: () => {
        setDeletedIds((previous) => {
          const next = new Set(previous);

          next.add(String(record.id));

          return next;
        });

        setSaveError(null);
      },
    });
  };

  const handleRestoreRow = (id) => {
    if (disabled) return;

    setDeletedIds((previous) => {
      const next = new Set(previous);

      next.delete(String(id));

      return next;
    });

    setSaveError(null);
  };

  const handleResetRow = (id) => {
    if (disabled) return;

    const original = originalMap.get(String(id));

    if (!original) return;

    setItems((previous) =>
      previous.map((item) =>
        String(item.id) === String(id)
          ? {
              ...original,
            }
          : item,
      ),
    );

    setSaveError(null);
  };

  const handleResetAll = () => {
    if (!hasChanges || disabled) return;

    modal.confirm({
      title: "Reset All Changes?",

      content:
        "All modifications and pending deletions will be discarded. The original material list will be restored.",

      okText: "Reset Changes",
      cancelText: "Cancel",

      onOk: () => {
        setItems(
          originalItems.map((item) => ({
            ...item,
          })),
        );

        setDeletedIds(new Set());

        setRemarks(originalRemarks);

        setSearch("");
        setViewMode("all");
        setCurrentPage(1);
        setSaveError(null);
      },
    });
  };

  const handleReload = () => {
    if (disabled && !loadError) return;

    const reload = () => {
      setRefreshKey((previous) => previous + 1);
    };

    if (!hasChanges) {
      reload();
      return;
    }

    modal.confirm({
      title: "Reload Material Register?",

      content:
        "Your unsaved changes will be discarded and the latest materials will be loaded from the server.",

      okText: "Reload",
      cancelText: "Cancel",

      onOk: reload,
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

  const handleViewModeChange = (value) => {
    setViewMode(value);
    setCurrentPage(1);
  };

  const validateMaterials = () => {
    setSaveError(null);

    if (!contractId || !materialId) {
      showError(
        "Validation Error",
        "Contract and material register are required.",
      );

      return false;
    }

    if (!canEdit) {
      showError(
        "Validation Error",
        "This material register cannot be modified.",
      );

      return false;
    }

    if (!activeItems.length) {
      showError(
        "Validation Error",
        "The material register must contain at least one material.",
      );

      return false;
    }

    if (validation.invalidCount > 0) {
      setSearch("");
      setViewMode("invalid");
      setCurrentPage(1);

      showError(
        "Invalid Materials",
        `Please correct ${validation.invalidCount} invalid material row(s).`,
      );

      return false;
    }

    return true;
  };

  const buildPayload = (status) => {
    const payload = {
      status,
    };

    const updatedItems = [];

    changedItems.forEach((fields, id) => {
      updatedItems.push({
        id,
        ...fields,
      });
    });

    deletedIds.forEach((id) => {
      updatedItems.push({
        id,
        _delete: true,
      });
    });

    if (updatedItems.length) {
      payload.items = updatedItems;
    }

    if (remarksChanged) {
      payload.remarks = remarks.trim() || null;
    }

    return payload;
  };

  const saveMaterials = async (status) => {
    if (savingRef.current || disabled || !validateMaterials()) {
      return;
    }

    if (status === "draft" && !hasChanges && register.status === "draft") {
      return;
    }

    const isSubmitting = status === "submitted";

    savingRef.current = true;

    setSaving(status);
    setSaveError(null);

    showLoading({
      title: isSubmitting ? "Submitting Materials" : "Updating Materials",

      description: isSubmitting
        ? "Submitting the material register to the Contract Manager. Please wait..."
        : "Saving material changes. Please wait...",
    });

    let response;

    try {
      const payload = buildPayload(status);

      response = await updateMaterial(materialId, payload);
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

    showSuccess(
      isSubmitting ? "Materials Submitted" : "Materials Updated",

      response?.message ||
        (isSubmitting
          ? "Material register submitted successfully."
          : "Material register updated successfully."),
    );

    onSuccess?.(response);
    onClose?.();
  };

  const handleSubmit = () => {
    if (disabled || !validateMaterials()) {
      return;
    }

    modal.confirm({
      title: "Submit Material Register?",

      icon: <ExclamationCircleOutlined />,

      content: (
        <div>
          <p>
            The material register will be submitted to the Contract Manager for
            approval.
          </p>

          <p>
            Total materials: <strong>{activeItems.length}</strong>
          </p>

          <p>
            Modified materials: <strong>{changedItems.size}</strong>
          </p>

          <p>
            Removed materials: <strong>{deletedIds.size}</strong>
          </p>

          <p>
            You will not be able to modify the register while it is awaiting
            approval.
          </p>
        </div>
      ),

      okText: "Submit Materials",
      cancelText: "Cancel",

      onOk: () => saveMaterials("submitted"),
    });
  };

  const handleClose = () => {
    if (savingRef.current) return;

    if (!hasChanges) {
      onClose?.();
      return;
    }

    modal.confirm({
      title: "Discard Unsaved Changes?",

      content:
        "Your material modifications and pending deletions will be lost.",

      okText: "Discard Changes",
      cancelText: "Continue Editing",

      okButtonProps: {
        danger: true,
      },

      onOk: () => {
        onClose?.();
      },
    });
  };

  const getCellError = (record, field) => {
    return validation.errors.get(String(record.id))?.[field];
  };

  const isFieldDisabled = (record, field) => {
    if (disabled || deletedIds.has(String(record.id))) {
      return true;
    }

    if (
      ["material_code", "material_name", "unit"].includes(field) &&
      hasMaterialTransactions(record)
    ) {
      return true;
    }

    return false;
  };

  const columns = [
    {
      title: "#",
      key: "index",
      width: 50,
      align: "center",

      render: (_, record, index) => (
        <span className="ma-row-index">
          {(activePage - 1) * pageSize + index + 1}
        </span>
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
      width: 180,

      render: (value, record) => {
        const error = getCellError(record, "material_code");

        return (
          <div className="ma-table-field">
            <Input
              value={value}
              maxLength={100}
              placeholder="Material code"
              aria-label="Material code"
              disabled={isFieldDisabled(record, "material_code")}
              status={error ? "error" : undefined}
              onChange={(event) =>
                handleUpdateRow(
                  record.id,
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
      width: 300,

      render: (value, record) => {
        const error = getCellError(record, "material_name");

        return (
          <div className="ma-table-field">
            <Input
              value={value}
              maxLength={255}
              placeholder="Material name"
              aria-label="Material name"
              disabled={isFieldDisabled(record, "material_name")}
              status={error ? "error" : undefined}
              onChange={(event) =>
                handleUpdateRow(record.id, "material_name", event.target.value)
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
      width: 180,

      render: (value, record) => {
        const error = getCellError(record, "unit");

        const normalizedUnit = normalizeMaterialUnit(value);

        const validUnit = isValidMaterialUnit(normalizedUnit);

        return (
          <div className="ma-table-field">
            <Select
              showSearch
              allowClear
              optionFilterProp="label"
              placeholder="Select unit"
              aria-label="Material unit"
              value={validUnit ? normalizedUnit : undefined}
              options={MATERIAL_UNITS}
              disabled={isFieldDisabled(record, "unit")}
              status={error ? "error" : undefined}
              onChange={(unit) =>
                handleUpdateRow(record.id, "unit", unit || "")
              }
            />

            {value && !validUnit && (
              <span className="ma-invalid-unit">Current unit: {value}</span>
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
      width: 175,

      render: (value, record) => {
        const error = getCellError(record, "required_quantity");

        const original = originalMap.get(String(record.id));

        const quantityChanged =
          normalizeQuantity(value) !==
          normalizeQuantity(original?.required_quantity);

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
              aria-label="Required quantity"
              disabled={isFieldDisabled(record, "required_quantity")}
              status={error ? "error" : undefined}
              onChange={(quantity) =>
                handleUpdateRow(record.id, "required_quantity", quantity)
              }
            />

            {quantityChanged && (
              <span className="ma-invalid-unit">
                Previous: {formatQuantity(original?.required_quantity)}
              </span>
            )}

            <CellError message={error} />
          </div>
        );
      },
    },

    {
      title: "Delivered",
      dataIndex: "delivered_quantity",
      key: "delivered_quantity",
      width: 95,
      align: "right",

      render: (value) => (
        <span className="ma-row-index">{formatQuantity(value)}</span>
      ),
    },

    {
      title: "Used",
      dataIndex: "used_quantity",
      key: "used_quantity",
      width: 90,
      align: "right",

      render: (value) => (
        <span className="ma-row-index">{formatQuantity(value)}</span>
      ),
    },

    {
      title: "Status",
      key: "status",
      width: 100,
      align: "center",

      render: (_, record) => {
        const id = String(record.id);

        if (deletedIds.has(id)) {
          return <Tag color="error">Removed</Tag>;
        }

        const errors = validation.errors.get(id);

        if (Object.keys(errors || {}).length) {
          return (
            <Tooltip title={Object.values(errors || {}).join(" ")}>
              <Tag color="error">Invalid</Tag>
            </Tooltip>
          );
        }

        if (changedItems.has(id)) {
          return <Tag color="processing">Modified</Tag>;
        }

        return <Tag color="default">Unchanged</Tag>;
      },
    },

    {
      title: "",
      key: "actions",
      width: 85,
      align: "center",

      render: (_, record) => {
        const id = String(record.id);

        const isDeleted = deletedIds.has(id);

        const isModified = changedItems.has(id);

        const hasTransactions = hasMaterialTransactions(record);

        if (isDeleted) {
          return (
            <Tooltip title="Restore material">
              <Button
                type="text"
                size="small"
                icon={<UndoOutlined />}
                disabled={disabled}
                aria-label="Restore material"
                onClick={() => handleRestoreRow(id)}
              />
            </Tooltip>
          );
        }

        return (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 4,
            }}
          >
            {isModified && (
              <Tooltip title="Reset material changes">
                <Button
                  type="text"
                  size="small"
                  icon={<UndoOutlined />}
                  disabled={disabled}
                  aria-label="Reset material"
                  onClick={() => handleResetRow(id)}
                />
              </Tooltip>
            )}

            <Tooltip
              title={
                hasTransactions
                  ? "Material has recorded transactions"
                  : "Remove material"
              }
            >
              <Button
                type="text"
                danger
                size="small"
                icon={<DeleteOutlined />}
                disabled={disabled || hasTransactions}
                aria-label="Remove material"
                onClick={() => handleDeleteRow(record)}
              />
            </Tooltip>
          </div>
        );
      },
    },
  ];

  return (
    <Modal
      open={open}
      centered
      width={1380}
      className="material-add-modal"
      onCancel={handleClose}
      maskClosable={false}
      keyboard={!saving}
      closable={!saving}
      title={
        <div className="ma-modal-header">
          <div className="ma-modal-icon">
            <EditOutlined />
          </div>

          <div>
            <h3>Edit Contract Materials</h3>

            <p>
              Update existing material requirements and submit the material
              register for approval.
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
              {summary.remaining.toLocaleString()} materials ready
            </span>
          </div>

          <div className="ma-footer-actions">
            <Button disabled={Boolean(saving)} onClick={handleClose}>
              Cancel
            </Button>

            <Button
              icon={<SaveOutlined />}
              loading={saving === "draft"}
              disabled={
                disabled ||
                !activeItems.length ||
                (!hasChanges && register?.status === "draft")
              }
              onClick={() => saveMaterials("draft")}
            >
              Save Draft
            </Button>

            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={saving === "submitted"}
              disabled={disabled || !activeItems.length}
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
            <Skeleton
              active
              title={{ width: "35%" }}
              paragraph={{ rows: 12 }}
            />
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
                onClick={handleReload}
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
            <div className="ma-register">
              <div className="ma-register-info">
                <span>Material Register</span>

                <strong>{register.reference_number}</strong>
              </div>

              <div className="ma-register-info">
                <span>Registered Materials</span>

                <strong>{summary.total.toLocaleString()}</strong>
              </div>

              <div className="ma-register-info">
                <span>Register Status</span>

                <Tag
                  color={STATUS_COLORS[register.status] || "default"}
                  style={{ margin: 0 }}
                >
                  {String(register.status || "")
                    .replace(/_/g, " ")
                    .toUpperCase()}
                </Tag>
              </div>

              <div
                style={{
                  marginLeft: "auto",
                }}
              >
                <Tooltip title="Reload materials">
                  <Button
                    icon={<ReloadOutlined />}
                    disabled={disabled}
                    onClick={handleReload}
                  >
                    Refresh
                  </Button>
                </Tooltip>
              </div>
            </div>

            {["returned", "rejected"].includes(register.status) && (
              <Alert
                type="warning"
                showIcon
                title="Correction Required"
                description="The material register has been returned for correction. Review the material requirements before submitting again."
              />
            )}

            <div className="ma-summary">
              <div className="ma-summary-card">
                <span>Registered Materials</span>

                <strong>{summary.total.toLocaleString()}</strong>
              </div>

              <div className="ma-summary-card">
                <span>Remaining Materials</span>

                <strong>{summary.remaining.toLocaleString()}</strong>
              </div>

              <div className="ma-summary-card ma-summary-valid">
                <span>Modified Materials</span>

                <strong>{summary.modified.toLocaleString()}</strong>
              </div>

              <div className="ma-summary-card ma-summary-invalid">
                <span>Removed Materials</span>

                <strong>{summary.deleted.toLocaleString()}</strong>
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
                description="Complete all required fields, correct duplicate material codes and select valid units before saving."
              />
            )}

            <div className="ma-workspace">
              <div className="ma-table-toolbar">
                <div className="ma-table-heading">
                  <h4>Material Items</h4>

                  <span>
                    {filteredItems.length.toLocaleString()} materials displayed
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

                  <Select
                    value={viewMode}
                    style={{
                      width: 160,
                    }}
                    disabled={Boolean(saving)}
                    onChange={handleViewModeChange}
                    options={[
                      {
                        value: "all",
                        label: `All Materials (${summary.remaining})`,
                      },
                      {
                        value: "modified",
                        label: `Modified (${summary.modified})`,
                      },
                      {
                        value: "deleted",
                        label: `Removed (${summary.deleted})`,
                      },
                      {
                        value: "invalid",
                        label: `Invalid (${summary.invalid})`,
                      },
                    ]}
                  />

                  <Button
                    icon={<UndoOutlined />}
                    disabled={disabled || !hasChanges}
                    onClick={handleResetAll}
                  >
                    Reset Changes
                  </Button>
                </div>
              </div>

              <Table
                className="ma-table"
                rowKey="id"
                columns={columns}
                dataSource={paginatedItems}
                pagination={false}
                size="small"
                scroll={{
                  x: 1255,
                  y: 420,
                }}
                rowClassName={(record) => {
                  const id = String(record.id);

                  if (deletedIds.has(id)) {
                    return "ma-invalid-row";
                  }

                  const errors = validation.errors.get(id);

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
                          search
                            ? "No matching materials."
                            : viewMode === "modified"
                              ? "No modified materials."
                              : viewMode === "deleted"
                                ? "No removed materials."
                                : viewMode === "invalid"
                                  ? "No invalid materials."
                                  : "No materials available."
                        }
                      />

                      {(search || viewMode !== "all") && (
                        <Button
                          size="small"
                          onClick={() => {
                            setSearch("");
                            setViewMode("all");
                            setCurrentPage(1);
                          }}
                        >
                          Show All Materials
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
                    {filteredItems.length.toLocaleString()} materials
                  </span>

                  <Pagination
                    current={activePage}
                    pageSize={pageSize}
                    total={filteredItems.length}
                    showSizeChanger
                    pageSizeOptions={[10, 20, 50, 100]}
                    size="small"
                    showLessItems
                    disabled={Boolean(saving)}
                    onChange={handlePaginationChange}
                  />
                </div>
              )}
            </div>

            <div className="ma-remarks">
              <label htmlFor="material-edit-remarks">
                Remarks
                <span>Optional</span>
              </label>

              <TextArea
                id="material-edit-remarks"
                rows={2}
                value={remarks}
                disabled={disabled}
                placeholder="Enter additional remarks about the material register..."
                onChange={(event) => {
                  setRemarks(event.target.value);

                  setSaveError(null);
                }}
              />
            </div>

            {hasChanges && (
              <Alert
                type="info"
                showIcon
                title="Unsaved Changes"
                description={`${summary.modified} modified material(s), ${summary.deleted} removed material(s)${
                  remarksChanged ? " and updated remarks" : ""
                }. Save as draft or submit to apply these changes.`}
              />
            )}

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
