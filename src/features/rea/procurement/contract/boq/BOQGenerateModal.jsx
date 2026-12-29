/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Input,
  InputNumber,
  Modal,
  Empty,
  Popconfirm,
  Spin,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  FileAddOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import {
  createContractBOQ,
  updateContractBOQ,
  generateContractBOQ,
  loadContractBOQData,
  loadContractBOQAvailableItems,
  updateContractBOQStatus,
} from "@/services/procurementService";
import useNotification from "@/hooks/useNotification";
import "@/styles/digital/procurement/contractboqgeneratemodalspreadsheet.scss";
import "@/styles/digital/procurement/contractboqreadonly.scss";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

const { Text } = Typography;

const SECTION_ROW_TYPE = "section";

const SOURCE_FIELDS = {
  registry: "registry_item",
  milestone: "location_milestone",
  activity: "location_activity",
};

const sourceKey = (row) => {
  const field = SOURCE_FIELDS[row.source_type];
  const value = field ? row[field] : null;
  const id = value && typeof value === "object" ? value.id : value;
  return field && id ? `${row.source_type}:${id}` : null;
};

const CURRENCY_OPTIONS = [
  { value: "TZS", label: "TZS - Tanzanian Shilling" },
  { value: "USD", label: "USD - US Dollar" },
  { value: "EUR", label: "EUR - Euro" },
  { value: "GBP", label: "GBP - British Pound" },
  { value: "KES", label: "KES - Kenyan Shilling" },
  { value: "UGX", label: "UGX - Ugandan Shilling" },
];

const EDITABLE_FIELDS = [
  "original_quantity",
  "original_supply_unit_rate",
  "original_installation_unit_rate",
];

const number = (value) => Number(value || 0);

const money = (value) =>
  new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const amount = (row) =>
  number(row.current_quantity ?? row.original_quantity) *
  (number(row.current_supply_unit_rate ?? row.original_supply_unit_rate) +
    number(
      row.current_installation_unit_rate ?? row.original_installation_unit_rate,
    ));

// Extract only a trailing parenthesized location in WORKS rows.
// The stored BOQ description is never modified.
function workRowDisplay(row, category) {
  const raw = String(row.description || "");
  if (category !== "works" || row.row_type === SECTION_ROW_TYPE) {
    return { description: raw, location: "" };
  }
  const match = raw.match(/\s*\(([^()]*)\)\s*$/);
  if (!match) return { description: raw, location: "" };
  return {
    description: raw.slice(0, match.index).trim(),
    location: match[1].trim(),
  };
}

// Location first, then MV, LV, transformer, single-phase, three-phase, others.
const WORKS_PRIORITY = [
  ["mv", "medium voltage"],
  ["lv", "low voltage"],
  ["transformer"],
  ["single phase", "single-phase", "1 phase", "1-phase"],
  ["three phase", "three-phase", "3 phase", "3-phase"],
];

function getWorksPriority(row) {
  const text = workRowDisplay(row, "works").description.toLowerCase();
  const matches = (term) =>
    term === "mv" || term === "lv"
      ? new RegExp(`\\b${term}\\b`, "i").test(text)
      : text.includes(term);
  const index = WORKS_PRIORITY.findIndex((terms) => terms.some(matches));
  return index === -1 ? WORKS_PRIORITY.length : index;
}

// Display-only ordering: keep section boundaries and saved rows unchanged.
function displayScheduleRows(sheet) {
  const rows = numberSheetRows(sheet.rows || []);
  if (sheet.category !== "works") return rows;

  const result = [];
  let pending = [];
  const flush = () => {
    pending.sort((a, b) => {
      const da = workRowDisplay(a, "works");
      const db = workRowDisplay(b, "works");
      const byLocation = da.location.localeCompare(db.location, undefined, {
        sensitivity: "base",
        numeric: true,
      });
      if (byLocation) return byLocation;
      const byType = getWorksPriority(a) - getWorksPriority(b);
      if (byType) return byType;
      return da.description.localeCompare(db.description, undefined, {
        sensitivity: "base",
        numeric: true,
      });
    });
    result.push(...pending);
    pending = [];
  };
  rows.forEach((row) => {
    if (row.row_type === SECTION_ROW_TYPE) {
      flush();
      result.push(row);
    } else {
      pending.push(row);
    }
  });
  flush();
  return numberSheetRows(result);
}

// Insert virtual section subtotal rows only when a sheet has multiple sections.
// Never include these rows in API saves or grand total calculations.
function getRowsWithSectionTotals(sheet) {
  const rows = displayScheduleRows(sheet);
  if (rows.filter((row) => row.row_type === SECTION_ROW_TYPE).length <= 1) {
    return rows;
  }

  const result = [];
  let section = null;
  let subtotal = 0;
  const flush = () => {
    if (!section) return;
    result.push({
      _key: `subtotal-${section._key}`,
      row_type: "section_total",
      description: `Section ${section.item_number} Total`,
      section_amount: subtotal,
    });
  };
  rows.forEach((row) => {
    if (row.row_type === SECTION_ROW_TYPE) {
      flush();
      section = row;
      subtotal = 0;
    } else {
      subtotal += amount(row);
    }
    result.push(row);
  });
  flush();
  return result;
}

const formatMoneyByCurrency = (totals, currency, zero = false) =>
  Object.entries(totals)
    .map(
      ([code, total]) =>
        `${total == null ? "Unavailable" : money(zero ? 0 : total)} ${code}`,
    )
    .join(" | ") || `${money(0)} ${currency || "TZS"}`;

const PAYMENT_STATUS = {
  unpaid: { label: "Unpaid", color: "default" },
  partially_paid: { label: "Partially Paid", color: "warning" },
  fully_paid: { label: "Fully Paid", color: "success" },
};
const paymentLabel = (row) =>
  PAYMENT_STATUS[row.payment_status]?.label || "Unavailable";
const paymentQuantity = (value) =>
  value == null || value === "" ? "—" : formatThousands(value);

const uid = () => `ui-${Math.random().toString(36).slice(2)}-${Date.now()}`;

const formatThousands = (value) => {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const [integer, decimal] = String(value).split(".");

  const formattedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return decimal !== undefined
    ? `${formattedInteger}.${decimal}`
    : formattedInteger;
};

function errorText(error) {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.detail || data?.message || data?.error) {
    return String(data.detail || data.message || data.error);
  }

  if (data && typeof data === "object") {
    const [field, messages] = Object.entries(data)[0] || [];

    if (field) {
      return `${field}: ${
        Array.isArray(messages) ? messages.join(", ") : JSON.stringify(messages)
      }`;
    }
  }

  return error?.message || "Request failed. Please try again.";
}

function createDefaultSection() {
  return {
    _key: uid(),
    row_type: SECTION_ROW_TYPE,
    item_number: "A",
    source_type: null,
    registry_item: null,
    location_milestone: null,
    location_activity: null,
    measurement_method: null,
    description: "Section A",
    unit: null,
    remarks: "",
    original_quantity: null,
    current_quantity: null,
    original_supply_unit_rate: null,
    current_supply_unit_rate: null,
    original_installation_unit_rate: null,
    current_installation_unit_rate: null,
  };
}

function prepareSchedules(schedules, isExisting = false) {
  return schedules.map((schedule) => {
    const rows = (schedule.rows || []).map((row) => {
      const isSection = row.row_type === SECTION_ROW_TYPE;

      return {
        ...row,
        _key: uid(),

        ...(isSection
          ? {
              original_quantity: null,
              current_quantity: null,

              original_supply_unit_rate: null,
              current_supply_unit_rate: null,

              original_installation_unit_rate: null,
              current_installation_unit_rate: null,
            }
          : {
              current_quantity: isExisting
                ? row.current_quantity
                : row.original_quantity,

              current_supply_unit_rate: isExisting
                ? row.current_supply_unit_rate
                : String(number(row.original_supply_unit_rate)),

              current_installation_unit_rate: isExisting
                ? row.current_installation_unit_rate
                : String(number(row.original_installation_unit_rate)),
            }),
      };
    });

    // Every schedule starts with Section A.
    if (!isExisting && rows[0]?.row_type !== SECTION_ROW_TYPE) {
      rows.unshift(createDefaultSection());
    }

    return {
      ...schedule,
      _key: uid(),
      rows,
    };
  });
}

// Section headings are A-Z.
// Items restart at 001 under each section.
// Items before the first section use 001, 002, etc.
function numberSheetRows(rows) {
  let sectionIndex = 0;
  let itemIndex = 0;
  let prefix = "";

  return rows.map((row) => {
    if (row.row_type === SECTION_ROW_TYPE) {
      sectionIndex += 1;

      if (sectionIndex > 26) {
        throw new Error("A sheet can contain at most 26 sections (A-Z).");
      }

      prefix = String.fromCharCode(64 + sectionIndex);
      itemIndex = 0;

      return {
        ...row,
        item_number: prefix,
      };
    }

    itemIndex += 1;

    return {
      ...row,
      item_number: `${prefix}${String(itemIndex).padStart(3, "0")}`,
    };
  });
}

function normalizeForSave(preview) {
  return {
    ...(preview.id ? { id: preview.id } : {}),
    contract: preview.contract,
    title: preview.title,
    version: preview.version || 1,
    remarks: preview.remarks || "",
    schedules: preview.schedules.map((schedule, scheduleIndex) => {
      const { _key, rows, ...rest } = schedule;

      return {
        ...rest,
        sequence: scheduleIndex + 1,
        code: schedule.id
          ? schedule.code
          : `SCH-${String(scheduleIndex + 1).padStart(3, "0")}`,
        rows: numberSheetRows(rows).map((row, index) => {
          const {
            _key: rowKey,
            paid_quantity,
            unpaid_quantity,
            paid_amount,
            paid_gross_amount,
            payment_percentage,
            payment_status,
            ...clean
          } = row;
          const isSection = clean.row_type === SECTION_ROW_TYPE;
          const sourceType = isSection ? null : clean.source_type;
          const source = {
            source_type: sourceType,
            registry_item:
              sourceType === "registry" ? clean.registry_item || null : null,
            location_milestone:
              sourceType === "milestone"
                ? clean.location_milestone || null
                : null,
            location_activity:
              sourceType === "activity"
                ? clean.location_activity || null
                : null,
          };

          if (isSection) {
            return {
              ...clean,
              ...source,
              sequence: index + 1,
              item_number: clean.item_number,
              measurement_method: null,
              unit: null,
              original_quantity: null,
              current_quantity: null,
              original_supply_unit_rate: null,
              current_supply_unit_rate: null,
              original_installation_unit_rate: null,
              current_installation_unit_rate: null,
            };
          }

          const quantity =
            clean.original_quantity === null ||
            clean.original_quantity === undefined ||
            clean.original_quantity === ""
              ? null
              : String(clean.original_quantity);
          const supply = String(number(clean.original_supply_unit_rate));
          const installation = String(
            number(clean.original_installation_unit_rate),
          );

          return {
            ...clean,
            ...source,
            sequence: index + 1,
            item_number: clean.item_number,
            original_quantity: quantity,
            current_quantity: quantity,
            original_supply_unit_rate: supply,
            current_supply_unit_rate: supply,
            original_installation_unit_rate: installation,
            current_installation_unit_rate: installation,
          };
        }),
      };
    }),
  };
}

export const BOQGenerateModal = ({
  open,
  contractId,
  boqId = null,
  onClose,
  onSaved,
}) => {
  const { showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [preview, setPreview] = useState(null);
  const [summary, setSummary] = useState(null);
  const [activeSchedule, setActiveSchedule] = useState(0);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [candidateItems, setCandidateItems] = useState([]);
  const [selectedCandidateKeys, setSelectedCandidateKeys] = useState([]);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [dirty, setDirty] = useState(false);

  const isExisting = Boolean(boqId);
  const currentStatus = preview?.status || "draft";
  const canEdit = !isExisting || currentStatus === "draft";
  const paymentRows = (preview?.schedules || []).flatMap((sheet) =>
    (sheet.rows || []).filter((row) => row.row_type !== SECTION_ROW_TYPE),
  );
  const hasStartedPayment = paymentRows.some(
    (row) =>
      number(row.paid_quantity) > 0 ||
      number(row.paid_gross_amount) > 0 ||
      number(row.paid_amount) > 0 ||
      ["partially_paid", "fully_paid"].includes(row.payment_status),
  );
  const paymentInformationAvailable =
    paymentRows.length > 0 &&
    paymentRows.every(
      (row) =>
        row.paid_quantity != null &&
        row.paid_quantity !== "" &&
        Number.isFinite(Number(row.paid_quantity)) &&
        row.paid_gross_amount != null &&
        row.paid_gross_amount !== "" &&
        Number.isFinite(Number(row.paid_gross_amount)) &&
        Object.hasOwn(PAYMENT_STATUS, row.payment_status),
    );
  const canSupersede =
    isExisting &&
    currentStatus === "approved" &&
    paymentInformationAvailable &&
    !hasStartedPayment;
  const STATUS_ACTIONS = {
    draft: ["submitted"],
    rejected: ["submitted"],
    submitted: ["approved", "rejected"],
    approved: canSupersede ? ["superseded"] : [],
    superseded: [],
  };
  const statusActions = isExisting ? STATUS_ACTIONS[currentStatus] || [] : [];

  const generate = useCallback(async () => {
    if (!contractId) return;

    setGenerating(true);

    showLoading({
      title: "Generate Contract BoQ",
      description: "Generating Contract BoQ with its schedules.",
    });

    try {
      const response = await generateContractBOQ({
        contract: contractId,
      });

      if (!Array.isArray(response?.preview?.schedules)) {
        throw new Error("The API did not return BOQ schedules.");
      }

      setPreview({
        ...response.preview,
        schedules: prepareSchedules(response.preview.schedules),
      });

      setSummary(response.summary || null);
      setActiveSchedule(0);
      setDirty(false);
    } catch (error) {
      showError("Unable to generate BOQ", errorText(error));
    } finally {
      setGenerating(false);
      hideLoading();
    }
  }, [contractId, showError]);

  useEffect(() => {
    if (!open || !boqId) return;
    let cancelled = false;
    setLoadingExisting(true);
    setPreview(null);
    setSummary(null);
    setActiveSchedule(0);
    loadContractBOQData(boqId)
      .then((response) => {
        if (cancelled) return;
        const body = response?.data ?? response;
        const data = body?.preview ?? body;
        if (!data || !Array.isArray(data.schedules)) {
          throw new Error("The BOQ response does not contain schedules.");
        }
        setPreview({
          ...data,
          id: data.id || boqId,
          contract:
            typeof data.contract === "object"
              ? data.contract.id
              : data.contract || contractId,
          schedules: prepareSchedules(data.schedules, true),
        });
        setSummary(body?.summary || null);
        setDirty(false);
      })
      .catch((error) => {
        if (!cancelled) showError("Unable to load BOQ", errorText(error));
      })
      .finally(() => {
        if (!cancelled) setLoadingExisting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, boqId, contractId]);

  const changeStatus = async (nextStatus) => {
    if (nextStatus === "superseded" && !canSupersede) {
      showError(
        "Unable to supersede BOQ",
        hasStartedPayment
          ? "This BOQ has already received payments. Use a BOQ adjustment or addendum instead."
          : "Payment information must be available before superseding this BOQ.",
      );
      return;
    }
    if (!boqId || changingStatus || !statusActions.includes(nextStatus)) return;
    if (dirty) {
      showError(
        "Unsaved changes",
        "Save your draft changes before changing BOQ status.",
      );
      return;
    }
    setChangingStatus(true);
    showLoading({
      title: "Changing BOQ Status",
      description: "Changing the status of the BOQ.",
    });
    try {
      await updateContractBOQStatus(boqId, { status: nextStatus });
      setPreview((previous) =>
        previous ? { ...previous, status: nextStatus } : previous,
      );
      onSaved?.();
    } catch (error) {
      showError("Unable to change BOQ status", errorText(error));
    } finally {
      setChangingStatus(false);
      hideLoading();
    }
  };

  const schedules = preview?.schedules || [];
  const selected = schedules[activeSchedule];

  const availableCandidates = useMemo(() => {
    if (!selected) return [];

    const used = new Set(
      schedules.flatMap((sheet) => sheet.rows.map(sourceKey).filter(Boolean)),
    );
    const seen = new Set();

    return candidateItems.reduce((items, candidate) => {
      const key = sourceKey(candidate);
      if (!key || used.has(key) || seen.has(key)) return items;
      seen.add(key);
      items.push({ key, row: candidate });
      return items;
    }, []);
  }, [candidateItems, schedules, selected]);

  const filteredCandidates = availableCandidates.filter(({ row }) =>
    `${row.description || ""} ${row.source_type || ""}`
      .toLowerCase()
      .includes(candidateSearch.trim().toLowerCase()),
  );

  const numberedRows = useMemo(
    () => (selected ? numberSheetRows(selected.rows) : []),
    [selected],
  );

  const totals = useMemo(
    () =>
      schedules.map((sheet) =>
        sheet.rows.reduce(
          (sum, row) =>
            sum + (row.row_type === SECTION_ROW_TYPE ? 0 : amount(row)),
          0,
        ),
      ),
    [schedules],
  );

  const totalsByCurrency = schedules.reduce((result, sheet, index) => {
    const currency = sheet.currency || "TZS";
    result[currency] = (result[currency] || 0) + totals[index];
    return result;
  }, {});

  const paidTotalsByCurrency = schedules.reduce((result, sheet) => {
    const currency = sheet.currency || "TZS";
    const rows = sheet.rows.filter((row) => row.row_type !== SECTION_ROW_TYPE);
    const missing =
      !canEdit &&
      rows.some(
        (row) => row.paid_gross_amount == null || row.paid_gross_amount === "",
      );
    result[currency] =
      missing || result[currency] === null
        ? null
        : (result[currency] || 0) +
          (canEdit
            ? 0
            : rows.reduce(
                (sum, row) => sum + number(row.paid_gross_amount),
                0,
              ));
    return result;
  }, {});
  const balanceByCurrency = Object.fromEntries(
    Object.entries(totalsByCurrency).map(([currency, total]) => [
      currency,
      paidTotalsByCurrency[currency] == null
        ? null
        : total - paidTotalsByCurrency[currency],
    ]),
  );

  const downloadExcel = async () => {
    if (!preview || !schedules.length) return;
    try {
      // Install once: npm install xlsx
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      const takenNames = new Set();
      const allCurrencies = Object.entries(totalsByCurrency);

      schedules.forEach((sheet, index) => {
        const isWorks = sheet.category === "works";
        const headers = [
          "Item No.",
          "Description",
          ...(isWorks ? ["Location"] : []),
          "Unit",
          "Quantity",
          ...(!canEdit ? ["Paid Qty", "Unpaid Qty", "Payment Status"] : []),
          "Supply Unit Rate",
          "Installation Unit Rate",
          "Amount",
        ];
        const columnCount = headers.length;
        const data = [
          [preview.title || "Contract Bill of Quantities"],
          [`Schedule: ${sheet.title || sheet.code || index + 1}`],
          [`Currency: ${sheet.currency || "TZS"}`],
          [],
          headers,
        ];
        const displayRows = getRowsWithSectionTotals(sheet);
        const sectionRows = [];
        displayRows.forEach((row) => {
          if (row.row_type === "section_total") {
            sectionRows.push(data.length);
            data.push([
              "",
              row.description,
              ...Array(columnCount - 3).fill(""),
              row.section_amount,
            ]);
            return;
          }
          const { description, location } = workRowDisplay(row, sheet.category);
          if (row.row_type === SECTION_ROW_TYPE) {
            sectionRows.push(data.length);
            data.push([row.item_number, description]);
            return;
          }
          data.push([
            row.item_number,
            description,
            ...(isWorks ? [location] : []),
            row.unit || "",
            (row.current_quantity ?? row.original_quantity) == null
              ? null
              : number(row.current_quantity ?? row.original_quantity),
            ...(!canEdit
              ? [
                  row.paid_quantity == null ? null : number(row.paid_quantity),
                  row.unpaid_quantity == null
                    ? null
                    : number(row.unpaid_quantity),
                  paymentLabel(row),
                ]
              : []),
            number(
              row.current_supply_unit_rate ?? row.original_supply_unit_rate,
            ),
            number(
              row.current_installation_unit_rate ??
                row.original_installation_unit_rate,
            ),
            amount(row),
          ]);
        });
        data.push([]);
        const totalRowIndex = data.length;
        data.push([
          "Schedule total",
          ...Array(columnCount - 2).fill(""),
          totals[index],
        ]);
        data.push([]);
        data.push([
          "Current Value",
          formatMoneyByCurrency(totalsByCurrency, sheet.currency),
        ]);
        data.push([
          "Paid Value",
          formatMoneyByCurrency(paidTotalsByCurrency, sheet.currency),
        ]);
        data.push([
          "Balance",
          formatMoneyByCurrency(balanceByCurrency, sheet.currency),
        ]);

        const ws = XLSX.utils.aoa_to_sheet(data);
        ws["!cols"] = [
          { wch: 13 },
          { wch: 70 },
          ...(isWorks ? [{ wch: 30 }] : []),
          { wch: 12 },
          { wch: 16 },
          ...(!canEdit ? [{ wch: 16 }, { wch: 16 }, { wch: 20 }] : []),
          { wch: 22 },
          { wch: 25 },
          { wch: 22 },
        ];
        ws["!autofilter"] = {
          ref: XLSX.utils.encode_range({
            s: { r: 4, c: 0 },
            e: { r: 4, c: columnCount - 1 },
          }),
        };
        const q = isWorks ? 4 : 3;
        const quantityColumns = canEdit ? [q] : [q, q + 1, q + 2];
        const numericColumns = [
          ...quantityColumns,
          ...[0, 1, 2].map((i) => q + (canEdit ? 1 : 4) + i),
        ];
        for (let r = 5; r < totalRowIndex; r += 1) {
          if (sectionRows.includes(r)) continue;
          numericColumns.forEach((c) => {
            const address = XLSX.utils.encode_cell({ r, c });
            if (ws[address]?.t === "n") {
              ws[address].z = quantityColumns.includes(c)
                ? "#,##0.000"
                : "#,##0.00";
            }
          });
        }
        const totalCell = XLSX.utils.encode_cell({
          r: totalRowIndex,
          c: columnCount - 1,
        });
        if (ws[totalCell]) ws[totalCell].z = "#,##0.00";
        ws["!freeze"] = { xSplit: 0, ySplit: 5 };

        // Excel limits worksheet names to 31 characters and forbids special characters.
        const base =
          String(sheet.title || sheet.code || `Schedule ${index + 1}`)
            .replace(/[\\/?*\[\]:]/g, "-")
            .slice(0, 31) || `Schedule ${index + 1}`;
        let name = base;
        let suffix = 2;
        while (takenNames.has(name.toLowerCase())) {
          const extra = ` (${suffix++})`;
          name = base.slice(0, 31 - extra.length) + extra;
        }
        takenNames.add(name.toLowerCase());
        XLSX.utils.book_append_sheet(workbook, ws, name);
      });

      const filename = String(
        preview.reference_number || preview.title || "contract-boq",
      )
        .replace(/[^a-z0-9_-]+/gi, "-")
        .slice(0, 80);
      XLSX.writeFile(workbook, `${filename || "contract-boq"}.xlsx`);
    } catch (error) {
      showError(
        "Unable to export BOQ",
        error?.message || "Excel export failed.",
      );
    }
  };

  const editSheet = (sheetIndex, updater) => {
    if (!canEdit) return;
    setDirty(true);
    setPreview((previous) => {
      if (!previous) return previous;

      const next = [...previous.schedules];

      next[sheetIndex] = updater(next[sheetIndex]);

      return {
        ...previous,
        schedules: next,
      };
    });
  };

  const editRow = (rowIndex, field, value) =>
    editSheet(activeSchedule, (sheet) => ({
      ...sheet,
      rows: sheet.rows.map((row, index) => {
        if (index !== rowIndex) return row;

        const newValue = value === "" || value === undefined ? null : value;

        const updatedRow = {
          ...row,
          [field]: newValue,
        };

        if (field === "original_quantity") {
          updatedRow.current_quantity = newValue;
        }

        if (field === "original_supply_unit_rate") {
          updatedRow.current_supply_unit_rate = String(number(newValue));
        }

        if (field === "original_installation_unit_rate") {
          updatedRow.current_installation_unit_rate = String(number(newValue));
        }

        return updatedRow;
      }),
    }));

  const removeRow = (rowIndex) => {
    // Keep the mandatory first section in every schedule.
    if (rowIndex === 0) return;
    editSheet(activeSchedule, (sheet) => ({
      ...sheet,
      rows: sheet.rows.filter((_, index) => index !== rowIndex),
    }));
  };

  const insertSection = () => {
    if (
      selected.rows.filter((row) => row.row_type === SECTION_ROW_TYPE).length >=
      26
    ) {
      showError("Section limit", "A sheet supports sections A through Z only.");
      return;
    }

    editSheet(activeSchedule, (sheet) => ({
      ...sheet,
      rows: [
        ...sheet.rows,
        {
          _key: uid(),
          row_type: SECTION_ROW_TYPE,
          source_type: null,
          registry_item: null,
          location_milestone: null,
          location_activity: null,
          measurement_method: null,
          description: "New Section",
          unit: null,
          remarks: "",
          original_quantity: null,
          current_quantity: null,
          original_supply_unit_rate: null,
          current_supply_unit_rate: null,
          original_installation_unit_rate: null,
          current_installation_unit_rate: null,
        },
      ],
    }));
  };

  // Load eligible source-backed items for the currently selected schedule.
  // The API may exclude persisted BOQ rows; local filtering also excludes
  // rows added to the workbook but not yet saved.
  const openItemPicker = async () => {
    if (!canEdit || !selected || !preview?.contract) return;

    setItemPickerOpen(true);
    setSelectedCandidateKeys([]);
    setCandidateSearch("");
    setCandidateItems([]);
    setLoadingCandidates(true);

    try {
      const response = await loadContractBOQAvailableItems({
        contract: preview.contract,
        category: selected.category,
        ...(boqId ? { boq: boqId } : {}),
      });

      const results = response?.results;
      if (!Array.isArray(results)) {
        throw new Error(
          "The available-items API did not return a results array.",
        );
      }

      setCandidateItems(
        results.map((item) => ({
          ...item,
          row_type: "item",
          // The API must provide these values from the actual source models.
          // Do not invent quantity, unit, or measurement method defaults.
          original_quantity: item.original_quantity ?? null,
          original_supply_unit_rate: item.original_supply_unit_rate ?? null,
          original_installation_unit_rate:
            item.original_installation_unit_rate ?? null,
          current_quantity:
            item.current_quantity ?? item.original_quantity ?? null,
          current_supply_unit_rate:
            item.current_supply_unit_rate ??
            item.original_supply_unit_rate ??
            null,
          current_installation_unit_rate:
            item.current_installation_unit_rate ??
            item.original_installation_unit_rate ??
            null,
        })),
      );
    } catch (error) {
      setItemPickerOpen(false);
      showError("Unable to load available BOQ items", errorText(error));
    } finally {
      setLoadingCandidates(false);
    }
  };

  const addSelectedItems = () => {
    const chosen = availableCandidates.filter(({ key }) =>
      selectedCandidateKeys.includes(key),
    );

    if (!chosen.length) return;

    // Only source identity is mandatory when selecting an item.
    const invalid = chosen.find(({ row }) => !sourceKey(row));

    if (invalid) {
      showError(
        "Invalid source item",
        "The selected item must reference a valid registry item, milestone, or activity.",
      );
      return;
    }

    editSheet(activeSchedule, (sheet) => ({
      ...sheet,
      rows: [
        ...sheet.rows,
        ...chosen.map(({ row }) => ({
          ...row,
          id: undefined,

          registry_item:
            row.source_type === "registry"
              ? (row.registry_item?.id ?? row.registry_item)
              : null,

          location_milestone:
            row.source_type === "milestone"
              ? (row.location_milestone?.id ?? row.location_milestone)
              : null,

          location_activity:
            row.source_type === "activity"
              ? (row.location_activity?.id ?? row.location_activity)
              : null,

          _key: uid(),
          item_number: null,

          description: row.description || "",
          unit: row.unit || "",
          measurement_method: row.measurement_method || null,

          original_quantity: row.original_quantity ?? null,
          current_quantity: row.original_quantity ?? null,

          original_supply_unit_rate: row.original_supply_unit_rate ?? null,
          current_supply_unit_rate: row.original_supply_unit_rate ?? null,

          original_installation_unit_rate:
            row.original_installation_unit_rate ?? null,
          current_installation_unit_rate:
            row.original_installation_unit_rate ?? null,
        })),
      ],
    }));

    setItemPickerOpen(false);
    setSelectedCandidateKeys([]);
  };

  const moveRow = (from, to) => {
    if (from === 0 || to <= 0 || to >= selected.rows.length) return;

    editSheet(activeSchedule, (sheet) => {
      const rows = [...sheet.rows];

      rows.splice(to, 0, rows.splice(from, 1)[0]);

      return {
        ...sheet,
        rows,
      };
    });
  };

  const moveToSection = (rowIndex, sectionKey) =>
    editSheet(activeSchedule, (sheet) => {
      const rows = [...sheet.rows];

      const [item] = rows.splice(rowIndex, 1);

      if (sectionKey === "unsectioned") {
        // Section A must stay first; place the item directly below it.
        rows.splice(1, 0, item);
      } else {
        const sectionIndex = rows.findIndex((row) => row._key === sectionKey);

        if (sectionIndex === -1) return sheet;

        let insertAt = sectionIndex + 1;

        while (
          insertAt < rows.length &&
          rows[insertAt].row_type !== SECTION_ROW_TYPE
        ) {
          insertAt++;
        }

        rows.splice(insertAt, 0, item);
      }

      return {
        ...sheet,
        rows,
      };
    });

  const close = () => {
    if (generating || saving || changingStatus) return;

    setPreview(null);
    setSummary(null);
    setActiveSchedule(0);
    setItemPickerOpen(false);
    setDirty(false);

    onClose?.();
  };

  const save = async () => {
    if (!preview || saving || !canEdit) return;

    if (!preview.title?.trim()) {
      return showError("Missing title", "Enter the BOQ title.");
    }

    for (const sheet of schedules) {
      for (const row of sheet.rows) {
        if (!row.description?.trim()) {
          return showError(
            "Missing description",
            `Complete all descriptions in ${sheet.title}.`,
          );
        }

        if (row.row_type === SECTION_ROW_TYPE) {
          continue;
        }

        const sourceFields = {
          registry: "registry_item",
          milestone: "location_milestone",
          activity: "location_activity",
        };
        const expectedField = sourceFields[row.source_type];

        if (!expectedField || !row[expectedField]) {
          return showError(
            "Missing BOQ source",
            `Select a valid registry item, milestone, or activity for ${row.description}.`,
          );
        }

        if (
          Object.values(sourceFields).some(
            (field) => field !== expectedField && Boolean(row[field]),
          )
        ) {
          return showError(
            "Invalid BOQ source",
            `${row.description} contains conflicting source references.`,
          );
        }

        if (!row.unit?.trim()) {
          return showError(
            "Missing unit",
            `Enter the unit for ${row.description}.`,
          );
        }

        const quantity = number(row.original_quantity);

        const supplyRate = number(row.original_supply_unit_rate);

        const installationRate = number(row.original_installation_unit_rate);

        // Quantity is required.
        if (
          row.original_quantity === null ||
          row.original_quantity === undefined ||
          row.original_quantity === "" ||
          !Number.isFinite(quantity) ||
          quantity <= 0
        ) {
          return showError(
            "Invalid quantity",
            `Enter a quantity greater than zero for ${row.description}.`,
          );
        }

        // Rates cannot be negative.
        if (
          !Number.isFinite(supplyRate) ||
          !Number.isFinite(installationRate) ||
          supplyRate < 0 ||
          installationRate < 0
        ) {
          return showError(
            "Invalid rate",
            `Supply and installation rates cannot be negative for ${row.description}.`,
          );
        }

        // Either supply or installation rate is required.
        if (supplyRate === 0 && installationRate === 0) {
          return showError(
            "Missing unit rate",
            `Enter at least one rate (supply or installation) for ${row.description}.`,
          );
        }
      }
    }

    setSaving(true);

    showLoading({
      title: isExisting ? "Updating Contract BoQ" : "Creating Contract BoQ",
      description: isExisting
        ? "Saving draft BOQ changes."
        : "Submitting BOQ details.",
    });

    try {
      if (isExisting) {
        const missingScheduleId = schedules.find((sheet) => !sheet.id);
        if (missingScheduleId) {
          throw new Error(
            `Existing schedule ${missingScheduleId.code || missingScheduleId.title} is missing its ID. Reload BOQ details before updating.`,
          );
        }
      }

      const payload = normalizeForSave(preview);

      if (isExisting) {
        await updateContractBOQ(boqId, payload);
      } else {
        delete payload.id;
        await createContractBOQ(payload);
      }

      setPreview(null);
      setSummary(null);
      setDirty(false);

      onSaved?.();
      onClose?.();
    } catch (error) {
      showError(
        isExisting ? "Unable to update draft" : "Unable to create draft",
        errorText(error),
      );
    } finally {
      setSaving(false);
      hideLoading();
    }
  };

  const candidateColumns = [
    {
      title: "Source",
      key: "source_type",
      width: 115,
      render: (_, record) => (
        <Tag>{toSmartTitleCase(record.row.source_type || "—")}</Tag>
      ),
    },
    {
      title: "Description",
      key: "description",
      render: (_, record) => toSmartTitleCase(record.row.description || "—"),
    },
    {
      title: "Unit",
      key: "unit",
      width: 90,
      render: (_, record) => record.row.unit || "—",
    },
    {
      title: "Measurement Method",
      key: "measurement_method",
      width: 160,
      render: (_, record) =>
        ({
          quantity: "Measured Quantity",
          lump_sum: "Lump Sum",
          milestone: "Milestone Based",
        })[record.row.measurement_method] || "—",
    },
    {
      title: "Quantity",
      key: "quantity",
      width: 110,
      align: "right",
      render: (_, record) =>
        record.row.original_quantity == null ||
        record.row.original_quantity === ""
          ? "—"
          : formatThousands(record.row.original_quantity),
    },
  ];

  const sectionOptions = selected
    ? [
        {
          label: "Move under Section A",
          value: "unsectioned",
        },
        ...selected.rows
          .filter((row) => row.row_type === SECTION_ROW_TYPE)
          .map((row) => ({
            label: row.description || "Untitled Section",
            value: row._key,
          })),
      ]
    : [];

  return (
    <Modal
      open={open}
      title={
        isExisting
          ? `Contract BOQ — ${preview?.reference_number || "Details"}`
          : "Generate Contract BOQ"
      }
      centered={false}
      style={{ top: 16 }}
      className="boq-generate-modal"
      width="min(1560px, 98vw)"
      onCancel={close}
      destroyOnHidden
      mask={{ closable: false }}
      footer={[
        <Button
          key="cancel"
          onClick={close}
          disabled={saving || generating || changingStatus}
        >
          Close
        </Button>,
        ...(preview
          ? [
              <Button
                key="excel"
                icon={<DownloadOutlined />}
                onClick={downloadExcel}
              >
                Download Excel
              </Button>,
            ]
          : []),
        ...(!isExisting
          ? [
              <Button
                key="generate"
                onClick={generate}
                loading={generating}
                disabled={saving}
              >
                {preview ? "Regenerate Preview" : "Generate Preview"}
              </Button>,
            ]
          : []),
        ...(canEdit
          ? [
              <Button
                key="save"
                type="primary"
                onClick={save}
                loading={saving}
                disabled={!preview || generating || loadingExisting}
              >
                {isExisting ? "Save Changes" : "Save Draft BOQ"}
              </Button>,
            ]
          : []),
        ...statusActions.map((nextStatus) => (
          <Popconfirm
            key={nextStatus}
            title={`${nextStatus === "submitted" ? "Submit" : nextStatus === "approved" ? "Approve" : nextStatus === "rejected" ? "Reject" : "Supersede"} this BOQ?`}
            description="This will change the BOQ workflow status."
            onConfirm={() => changeStatus(nextStatus)}
            okText="Confirm"
          >
            <Button
              loading={changingStatus}
              disabled={!preview || saving || loadingExisting || dirty}
              danger={nextStatus === "rejected" || nextStatus === "superseded"}
            >
              {nextStatus === "submitted"
                ? currentStatus === "rejected"
                  ? "Resubmit"
                  : "Submit"
                : nextStatus === "approved"
                  ? "Approve"
                  : nextStatus === "rejected"
                    ? "Reject"
                    : "Supersede"}
            </Button>
          </Popconfirm>
        )),
      ]}
    >
      {loadingExisting ? (
        <div style={{ padding: 64, textAlign: "center" }}>
          <Spin size="large" />
        </div>
      ) : !preview ? (
        <Alert
          type="info"
          showIcon
          title="Generate a BOQ preview"
          description="The preview will be editable as a workbook. Each schedule is a sheet. No database changes are made until you save."
        />
      ) : !canEdit ? (
        <div className="boq-readonly">
          <div className="boq-readonly__summary">
            <div className="boq-readonly__identity">
              <div className="boq-readonly__eyebrow">
                Contract Bill of Quantities
              </div>
              <div className="boq-readonly__title">
                {preview.title || "Contract BOQ"}
              </div>
              <Space size={8} wrap>
                <Tag>Version {preview.version || 1}</Tag>
                <Tag>{currentStatus.toUpperCase()}</Tag>
                <Text type="secondary">{schedules.length} schedules</Text>
              </Space>
            </div>
            <div className="boq-readonly__totals">
              <div className="boq-readonly__grand-total">
                <span>Current Value</span>
                <strong>{formatMoneyByCurrency(totalsByCurrency)}</strong>
              </div>
              <div className="boq-readonly__grand-total">
                <span>Paid Value</span>
                <strong>{formatMoneyByCurrency(paidTotalsByCurrency)}</strong>
              </div>
              <div className="boq-readonly__grand-total">
                <span>Balance</span>
                <strong>{formatMoneyByCurrency(balanceByCurrency)}</strong>
              </div>
            </div>
          </div>

          <div
            className="boq-workbook__tabs"
            role="tablist"
            aria-label="BOQ schedules"
          >
            {schedules.map((sheet, index) => (
              <button
                key={sheet._key}
                type="button"
                role="tab"
                aria-selected={index === activeSchedule}
                className={`boq-workbook__tab ${index === activeSchedule ? "is-active" : ""}`}
                onClick={() => setActiveSchedule(index)}
              >
                {sheet.title}{" "}
                <span>
                  (
                  {
                    sheet.rows.filter((r) => r.row_type !== SECTION_ROW_TYPE)
                      .length
                  }
                  )
                </span>
              </button>
            ))}
          </div>

          {selected && (
            <>
              <div className="boq-readonly__sheet-info">
                <div>
                  <span className="boq-readonly__sheet-code">
                    {selected.code}
                  </span>
                  <strong>{selected.title}</strong>
                  <span className="boq-readonly__currency">
                    {selected.currency || "TZS"}
                  </span>
                </div>
                <div className="boq-readonly__sheet-total">
                  Sheet total:{" "}
                  <strong>
                    {money(totals[activeSchedule])} {selected.currency || "TZS"}
                  </strong>
                </div>
              </div>
              <div className="boq-readonly__table-scroll">
                <table className="boq-readonly__table">
                  <colgroup>
                    <col style={{ width: 90 }} />
                    <col />
                    {selected.category === "works" && (
                      <col style={{ width: 180 }} />
                    )}
                    <col style={{ width: 88 }} />
                    <col style={{ width: 112 }} />
                    <col style={{ width: 110 }} />
                    <col style={{ width: 110 }} />
                    <col style={{ width: 130 }} />
                    <col style={{ width: 155 }} />
                    <col style={{ width: 155 }} />
                    <col style={{ width: 170 }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Item No.</th>
                      <th>Description</th>
                      {selected.category === "works" && <th>Location</th>}
                      <th>Unit</th>
                      <th className="boq-readonly__numeric">Quantity</th>
                      <th className="boq-readonly__numeric">Paid Qty</th>
                      <th className="boq-readonly__numeric">Unpaid Qty</th>
                      <th>Payment Status</th>
                      <th className="boq-readonly__numeric">
                        Supply Unit Rate
                      </th>
                      <th className="boq-readonly__numeric">
                        Installation Unit Rate
                      </th>
                      <th className="boq-readonly__numeric">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getRowsWithSectionTotals(selected).map((row) =>
                      row.row_type === "section_total" ? (
                        <tr
                          className="boq-readonly__section-total"
                          key={row._key}
                        >
                          <td colSpan={selected.category === "works" ? 10 : 9}>
                            {row.description}
                          </td>
                          <td className="boq-readonly__numeric">
                            {money(row.section_amount)}
                          </td>
                        </tr>
                      ) : row.row_type === SECTION_ROW_TYPE ? (
                        <tr className="boq-readonly__section" key={row._key}>
                          <td className="text-center">
                            {toUpperCase(row.item_number)}
                          </td>
                          <td colSpan={selected.category === "works" ? 10 : 9}>
                            {toSmartTitleCase(row.description || "Section")}
                          </td>
                        </tr>
                      ) : (
                        <tr key={row._key}>
                          <td className="boq-readonly__item-no text-center">
                            {toUpperCase(row.item_number)}
                          </td>
                          <td className="boq-readonly__description">
                            {toSmartTitleCase(
                              workRowDisplay(row, selected.category)
                                .description || "—",
                            )}
                          </td>
                          {selected.category === "works" && (
                            <td className="boq-readonly__location">
                              {toSmartTitleCase(
                                workRowDisplay(row, selected.category)
                                  .location || "—",
                              )}
                            </td>
                          )}
                          <td>{row.unit || "—"}</td>
                          <td className="boq-readonly__numeric">
                            {paymentQuantity(
                              row.current_quantity ?? row.original_quantity,
                            )}
                          </td>
                          <td
                            className="boq-readonly__numeric"
                            style={{ color: "#389e0d", fontWeight: 600 }}
                          >
                            {paymentQuantity(row.paid_quantity)}
                          </td>
                          <td className="boq-readonly__numeric">
                            {paymentQuantity(row.unpaid_quantity)}
                          </td>
                          <td>
                            <Tag
                              color={PAYMENT_STATUS[row.payment_status]?.color}
                            >
                              {paymentLabel(row)}
                            </Tag>
                          </td>
                          <td className="boq-readonly__numeric">
                            {money(
                              number(
                                row.current_supply_unit_rate ??
                                  row.original_supply_unit_rate,
                              ),
                            )}
                          </td>
                          <td className="boq-readonly__numeric">
                            {money(
                              number(
                                row.current_installation_unit_rate ??
                                  row.original_installation_unit_rate,
                              ),
                            )}
                          </td>
                          <td className="boq-readonly__numeric boq-readonly__amount">
                            {money(amount(row))}
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={selected.category === "works" ? 10 : 9}>
                        Schedule total ({selected.currency || "TZS"})
                      </td>
                      <td className="boq-readonly__numeric">
                        {money(totals[activeSchedule])}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="boq-workbook">
          <div className="boq-workbook__toolbar">
            <Space wrap>
              <Text strong>BOQ title</Text>

              <Input
                style={{ width: 290 }}
                value={preview.title}
                disabled={!canEdit}
                onChange={(e) => {
                  setDirty(true);
                  setPreview((p) => ({ ...p, title: e.target.value }));
                }}
              />

              <Tag>Version {preview.version || 1}</Tag>
              {isExisting && <Tag>{currentStatus.toUpperCase()}</Tag>}

              <Text type="secondary">
                {summary?.total_schedules ?? schedules.length} generated
                schedules
              </Text>
            </Space>

            <Space wrap>
              <Button
                icon={<PlusOutlined />}
                onClick={insertSection}
                disabled={!canEdit || !selected}
              >
                Add Section
              </Button>

              <Button
                icon={<FileAddOutlined />}
                onClick={openItemPicker}
                disabled={!canEdit || !selected}
              >
                Select Items
              </Button>
            </Space>
          </div>

          <div
            className="boq-workbook__tabs"
            role="tablist"
            aria-label="BOQ schedules"
          >
            {schedules.map((sheet, index) => (
              <button
                key={sheet._key}
                type="button"
                role="tab"
                aria-selected={index === activeSchedule}
                className={`boq-workbook__tab ${
                  index === activeSchedule ? "is-active" : ""
                }`}
                onClick={() => setActiveSchedule(index)}
              >
                {sheet.title}{" "}
                <span>
                  (
                  {
                    sheet.rows.filter((r) => r.row_type !== SECTION_ROW_TYPE)
                      .length
                  }
                  )
                </span>
              </button>
            ))}
          </div>

          {selected && (
            <>
              <div className="boq-workbook__sheet-head">
                <Space wrap>
                  <Text strong>{selected.code}</Text>

                  <Input
                    value={selected.title}
                    disabled={!canEdit}
                    style={{ width: 260 }}
                    onChange={(e) =>
                      editSheet(activeSchedule, (sheet) => ({
                        ...sheet,
                        title: e.target.value,
                      }))
                    }
                  />

                  <Select
                    aria-label="Schedule currency"
                    value={selected.currency || "TZS"}
                    disabled={!canEdit}
                    options={CURRENCY_OPTIONS}
                    style={{ width: 230 }}
                    showSearch
                    optionFilterProp="label"
                    onChange={(currency) =>
                      editSheet(activeSchedule, (sheet) => ({
                        ...sheet,
                        currency,
                      }))
                    }
                  />
                </Space>

                <Text strong>
                  Sheet total: {money(totals[activeSchedule])}{" "}
                  {selected.currency || "TZS"}
                </Text>
              </div>

              <div className="boq-workbook__scroll">
                <div className="boq-workbook__grid">
                  <div className="boq-workbook__head boq-workbook__index">
                    Item Number
                  </div>

                  <div className="boq-workbook__head">Description</div>

                  <div className="boq-workbook__head">Unit</div>

                  <div className="boq-workbook__head">Quantity</div>

                  <div className="boq-workbook__head">Supply Unit Rate</div>

                  <div className="boq-workbook__head">
                    Installation Unit Rate
                  </div>

                  <div className="boq-workbook__head">Amount</div>

                  <div className="boq-workbook__head">
                    Actions / Move to Section
                  </div>

                  {numberedRows.map((row, index) => {
                    const isSection = row.row_type === SECTION_ROW_TYPE;

                    return (
                      <div
                        className={`boq-workbook__row ${
                          isSection ? "is-section" : ""
                        }`}
                        key={row._key}
                      >
                        <div className="boq-workbook__cell boq-workbook__index">
                          {row.item_number}
                        </div>

                        <div className="boq-workbook__cell">
                          {isSection ? (
                            <Input
                              value={row.description}
                              disabled={!canEdit}
                              placeholder="Section name"
                              variant="borderless"
                              onChange={(e) =>
                                editRow(index, "description", e.target.value)
                              }
                            />
                          ) : (
                            <Input.TextArea
                              autoSize={{
                                minRows: 1,
                                maxRows: 3,
                              }}
                              variant="borderless"
                              value={row.description || ""}
                              disabled={!canEdit}
                              onChange={(e) =>
                                editRow(index, "description", e.target.value)
                              }
                            />
                          )}
                        </div>

                        <div className="boq-workbook__cell">
                          {!isSection && (
                            <Input
                              variant="borderless"
                              value={row.unit || ""}
                              disabled={!canEdit}
                              onChange={(e) =>
                                editRow(index, "unit", e.target.value)
                              }
                            />
                          )}
                        </div>

                        {EDITABLE_FIELDS.map((field) => (
                          <div className="boq-workbook__cell" key={field}>
                            {!isSection && (
                              <InputNumber
                                variant="borderless"
                                controls={false}
                                stringMode
                                min={0}
                                precision={
                                  field === "original_quantity" ? 3 : 2
                                }
                                formatter={formatThousands}
                                parser={(value) =>
                                  (value || "").replace(/,/g, "")
                                }
                                value={row[field]}
                                disabled={!canEdit}
                                placeholder={
                                  field === "original_quantity"
                                    ? "Enter quantity"
                                    : "0.00 (optional)"
                                }
                                onChange={(value) =>
                                  editRow(index, field, value)
                                }
                              />
                            )}
                          </div>
                        ))}

                        <div className="boq-workbook__cell boq-workbook__amount">
                          {isSection ? "" : money(amount(row))}
                        </div>

                        <div className="boq-workbook__cell boq-workbook__actions">
                          {canEdit &&
                            !isSection &&
                            sectionOptions.length > 1 && (
                              <Select
                                size="small"
                                style={{
                                  width: 148,
                                }}
                                placeholder="Move to section"
                                value={undefined}
                                labelInValue={false}
                                options={sectionOptions}
                                onChange={(value) =>
                                  moveToSection(index, value)
                                }
                              />
                            )}

                          {canEdit && (
                            <Tooltip title="Move up">
                              <Button
                                size="small"
                                type="text"
                                icon={<ArrowUpOutlined />}
                                disabled={index === 0}
                                onClick={() => moveRow(index, index - 1)}
                              />
                            </Tooltip>
                          )}

                          {canEdit && (
                            <Tooltip title="Move down">
                              <Button
                                size="small"
                                type="text"
                                icon={<ArrowDownOutlined />}
                                disabled={index === selected.rows.length - 1}
                                onClick={() => moveRow(index, index + 1)}
                              />
                            </Tooltip>
                          )}

                          {canEdit && (
                            <Popconfirm
                              title={
                                isSection
                                  ? "Remove section heading? Its items will remain."
                                  : "Remove this BOQ item?"
                              }
                              onConfirm={() => removeRow(index)}
                            >
                              <Button
                                size="small"
                                type="text"
                                danger
                                icon={<DeleteOutlined />}
                              />
                            </Popconfirm>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <div className="boq-workbook__footer">
            <Text strong>
              Grand Total:{" "}
              {Object.entries(totalsByCurrency)
                .map(([currency, total]) => `${money(total)} ${currency}`)
                .join(" | ")}
            </Text>
          </div>
        </div>
      )}
      <Modal
        open={itemPickerOpen}
        title={`Select missing items — ${selected?.title || "BOQ Schedule"}`}
        width={1050}
        onCancel={() => setItemPickerOpen(false)}
        onOk={addSelectedItems}
        okText={`Add selected (${selectedCandidateKeys.length})`}
        okButtonProps={{
          disabled: !selectedCandidateKeys.length || loadingCandidates,
        }}
        destroyOnHidden
      >
        <div className="boq-item-picker">
          <div className="boq-item-picker__toolbar">
            <Input.Search
              allowClear
              placeholder="Search registry items, milestones or activities"
              value={candidateSearch}
              onChange={(e) => setCandidateSearch(e.target.value)}
              style={{ maxWidth: 420 }}
            />
            <Space size={12}>
              <Text type="secondary">
                {filteredCandidates.length} available
              </Text>
              <Text strong>{selectedCandidateKeys.length} selected</Text>
              <Button
                size="small"
                onClick={() =>
                  setSelectedCandidateKeys(
                    availableCandidates.map((item) => item.key),
                  )
                }
                disabled={!availableCandidates.length || loadingCandidates}
              >
                Select All Items
              </Button>
              <Button size="small" onClick={() => setSelectedCandidateKeys([])}>
                Clear
              </Button>
            </Space>
          </div>
          <Table
            size="small"
            bordered
            rowKey="key"
            dataSource={filteredCandidates}
            columns={candidateColumns}
            rowSelection={{
              selectedRowKeys: selectedCandidateKeys,
              onChange: (keys) => setSelectedCandidateKeys(keys),
              preserveSelectedRowKeys: true,
              columnWidth: 48,
            }}
            loading={loadingCandidates}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
            }}
            scroll={{ x: 850, y: 420 }}
            locale={{
              emptyText: (
                <Empty description="No additional BOQ items available" />
              ),
            }}
          />
        </div>
      </Modal>
    </Modal>
  );
};
