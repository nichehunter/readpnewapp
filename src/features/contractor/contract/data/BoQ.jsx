/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Input,
  Modal,
  Pagination,
  Skeleton,
  Tag,
} from "antd";
import {
  AppstoreOutlined,
  CalculatorOutlined,
  DownloadOutlined,
  EyeOutlined,
  FileTextOutlined,
  ReloadOutlined,
  SearchOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import useNotification from "@/hooks/useNotification";
import {
  loadContractBOQ,
  loadContractBOQData,
} from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import "@/styles/contractor/contractsecurity.scss";
import "@/styles/contractor/contractboq.scss";
import "@/styles/digital/procurement/contractboqreadonly.scss";

const SECTION_ROW_TYPE = "section";
const STATUS_CONFIG = {
  draft: { color: "default", label: "Draft" },
  submitted: { color: "processing", label: "Submitted" },
  approved: { color: "success", label: "Approved" },
  rejected: { color: "error", label: "Rejected" },
  superseded: { color: "warning", label: "Superseded" },
};
const PAYMENT_STATUS_CONFIG = {
  unpaid: { color: "default", label: "Unpaid" },
  partially_paid: { color: "warning", label: "Partially Paid" },
  fully_paid: { color: "success", label: "Fully Paid" },
};
function BoQPaymentStatus({ status }) {
  const config = PAYMENT_STATUS_CONFIG[status];
  return config ? (
    <Tag color={config.color} style={{ marginInlineEnd: 0 }}>
      {config.label}
    </Tag>
  ) : (
    "—"
  );
}
const number = (value) => Number(value || 0);
const money = (value) =>
  new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(number(value));
const formatThousands = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const [integer, decimal] = String(value).split(".");
  const formattedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decimal !== undefined
    ? `${formattedInteger}.${decimal}`
    : formattedInteger;
};
const amount = (row) =>
  number(row.current_quantity) *
  (number(row.current_supply_unit_rate) +
    number(row.current_installation_unit_rate));
const formatMoneyByCurrency = (totals, currency, zero = false) =>
  Object.entries(totals)
    .map(([code, total]) => `${money(zero ? 0 : total)} ${code}`)
    .join(" | ") || `${money(0)} ${currency || "TZS"}`;
const getErrorMessage = (error) => {
  const data = error?.response?.data;
  if (typeof data === "string") return data;
  if (data?.detail || data?.message || data?.error)
    return String(data.detail || data.message || data.error);
  if (data && typeof data === "object") {
    const first = Object.values(data)[0];
    if (Array.isArray(first)) return String(first[0]);
    if (typeof first === "string") return first;
  }
  return error?.message || "Something went wrong.";
};
const getResponseData = (response) =>
  response?.preview || response?.data || response;

function workRowDisplay(row, category) {
  const raw = String(row.description || "");
  if (category !== "works" || row.row_type === SECTION_ROW_TYPE)
    return { description: raw, location: "" };
  const match = raw.match(/\s*\(([^()]*)\)\s*$/);
  if (!match) return { description: raw, location: "" };
  return {
    description: raw.slice(0, match.index).trim(),
    location: match[1].trim(),
  };
}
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
function numberSheetRows(rows) {
  let sectionIndex = 0,
    itemIndex = 0,
    prefix = "";
  return rows.map((row) => {
    if (row.row_type === SECTION_ROW_TYPE) {
      sectionIndex += 1;
      prefix =
        sectionIndex <= 26
          ? String.fromCharCode(64 + sectionIndex)
          : String(sectionIndex);
      itemIndex = 0;
      return { ...row, item_number: prefix };
    }
    itemIndex += 1;
    return {
      ...row,
      item_number: `${prefix}${String(itemIndex).padStart(3, "0")}`,
    };
  });
}
function displayScheduleRows(sheet) {
  const rows = numberSheetRows(sheet.rows || []);
  if (sheet.category !== "works") return rows;
  const result = [];
  let pending = [];
  const flush = () => {
    pending.sort((a, b) => {
      const da = workRowDisplay(a, "works"),
        db = workRowDisplay(b, "works");
      const byLocation = da.location.localeCompare(db.location, undefined, {
        sensitivity: "base",
        numeric: true,
      });
      if (byLocation) return byLocation;
      const byType = getWorksPriority(a) - getWorksPriority(b);
      return (
        byType ||
        da.description.localeCompare(db.description, undefined, {
          sensitivity: "base",
          numeric: true,
        })
      );
    });
    result.push(...pending);
    pending = [];
  };
  rows.forEach((row) => {
    if (row.row_type === SECTION_ROW_TYPE) {
      flush();
      result.push(row);
    } else pending.push(row);
  });
  flush();
  return numberSheetRows(result);
}
function getRowsWithSectionTotals(sheet) {
  const rows = displayScheduleRows(sheet);
  if (rows.filter((row) => row.row_type === SECTION_ROW_TYPE).length <= 1)
    return rows;
  const result = [];
  let section = null,
    subtotal = 0;
  const flush = () => {
    if (section)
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
    } else subtotal += amount(row);
    result.push(row);
  });
  flush();
  return result;
}
function BoQStatus({ status }) {
  const key = String(status || "").toLowerCase();
  const config = STATUS_CONFIG[key] || {
    color: "default",
    label: toSmartTitleCase(status || "Unknown"),
  };
  return (
    <Tag color={config.color} className="contractor-security__status">
      {config.label}
    </Tag>
  );
}
function BoQCard({ boq, onClick }) {
  return (
    <button
      type="button"
      className="contractor-security__card contractor-boq__card"
      onClick={onClick}
      aria-label={`View BOQ ${boq.title || boq.reference_number}`}
    >
      <div className="contractor-security__card-top">
        <span className="contractor-security__card-icon">
          <CalculatorOutlined />
        </span>
        <BoQStatus status={boq.status} />
      </div>
      <div className="contractor-security__card-identity">
        <h3>{toSmartTitleCase(boq.title || "Contract Bill of Quantities")}</h3>
        <span>{toUpperCase(boq.reference_number || "—")}</span>
      </div>
      <div className="contractor-boq__card-amount">
        <span>Total BOQ Amount</span>
        <strong>{money(boq.total_amount)}</strong>
      </div>
      <div className="contractor-security__card-divider" />
      <div className="contractor-security__card-boq">
        <div>
          <span>
            <FileTextOutlined /> Version
          </span>
          <strong>{boq.version ?? 1}</strong>
        </div>
        <div>
          <span>
            <AppstoreOutlined /> Schedules
          </span>
          <strong>{boq.total_schedules ?? 0}</strong>
        </div>
        <div>
          <span>
            <UnorderedListOutlined /> BOQ Items
          </span>
          <strong>{boq.total_items ?? 0}</strong>
        </div>
      </div>
      <div className="contractor-security__card-footer">
        <span>View BOQ details</span>
        <EyeOutlined />
      </div>
    </button>
  );
}
function BoQDetailModal({ open, boqId, onClose }) {
  const { showError } = useNotification();
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeSchedule, setActiveSchedule] = useState(0);
  const [exporting, setExporting] = useState(false);
  const fetchDetail = useCallback(async () => {
    if (!boqId) return;
    setLoading(true);
    setError(null);
    setPreview(null);
    setActiveSchedule(0);
    try {
      const response = await loadContractBOQData(boqId);
      const result = getResponseData(response);
      if (!result || !Array.isArray(result.schedules))
        throw new Error("The BOQ response does not contain schedules.");
      setPreview({
        ...result,
        id: result.id || boqId,
        schedules: result.schedules.map((sheet, sheetIndex) => ({
          ...sheet,
          _key: `sheet-${sheet.id ?? sheetIndex}`,
          rows: (sheet.rows || []).map((row, rowIndex) => ({
            ...row,
            _key: `row-${row.id ?? `${sheetIndex}-${rowIndex}`}`,
          })),
        })),
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [boqId]);
  useEffect(() => {
    if (!open || !boqId) return;
    let active = true;
    const loadDetail = async () => {
      setLoading(true);
      setError(null);
      setPreview(null);
      setActiveSchedule(0);
      try {
        const response = await loadContractBOQData(boqId);
        const result = getResponseData(response);
        if (!result || !Array.isArray(result.schedules))
          throw new Error("The BOQ response does not contain schedules.");
        if (!active) return;
        setPreview({
          ...result,
          id: result.id || boqId,
          schedules: result.schedules.map((sheet, sheetIndex) => ({
            ...sheet,
            _key: `sheet-${sheet.id ?? sheetIndex}`,
            rows: (sheet.rows || []).map((row, rowIndex) => ({
              ...row,
              _key: `row-${row.id ?? `${sheetIndex}-${rowIndex}`}`,
            })),
          })),
        });
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [open, boqId]);
  const schedules = useMemo(() => preview?.schedules || [], [preview]);
  const selected = schedules[activeSchedule];
  const totals = useMemo(
    () =>
      schedules.map((sheet) =>
        (sheet.rows || []).reduce(
          (sum, row) =>
            sum + (row.row_type === SECTION_ROW_TYPE ? 0 : amount(row)),
          0,
        ),
      ),
    [schedules],
  );
  const totalsByCurrency = useMemo(
    () =>
      schedules.reduce((result, sheet, index) => {
        const currency = sheet.currency || "TZS";
        result[currency] = (result[currency] || 0) + totals[index];
        return result;
      }, {}),
    [schedules, totals],
  );
  const paymentTotals = useMemo(() => {
    const paid = {},
      balance = {};
    let complete = true;
    schedules.forEach((sheet) => {
      const currency = sheet.currency || "TZS";
      paid[currency] ??= 0;
      (sheet.rows || []).forEach((row) => {
        if (row.row_type !== "item") return;
        if (row.paid_gross_amount == null) complete = false;
        paid[currency] += number(row.paid_gross_amount);
      });
    });
    Object.entries(totalsByCurrency).forEach(([currency, total]) => {
      balance[currency] = total - (paid[currency] || 0);
    });
    return { paid, balance, complete };
  }, [schedules, totalsByCurrency]);
  const paymentTotal = (key) =>
    paymentTotals.complete
      ? formatMoneyByCurrency(paymentTotals[key])
      : "Unavailable";
  const grandTotal = formatMoneyByCurrency(totalsByCurrency);
  const downloadExcel = async () => {
    if (!preview || !schedules.length || exporting) return;
    setExporting(true);
    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.utils.book_new();
      const takenNames = new Set();
      schedules.forEach((sheet, index) => {
        const isWorks = sheet.category === "works";
        const headers = [
          "Item No.",
          "Description",
          ...(isWorks ? ["Location"] : []),
          "Unit",
          "Quantity",
          "Paid Quantity",
          "Unpaid Quantity",
          "Payment Status",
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
        const sectionRows = [];
        getRowsWithSectionTotals(sheet).forEach((row) => {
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
            row.current_quantity == null || row.current_quantity === ""
              ? null
              : number(row.current_quantity),
            row.paid_quantity == null ? null : number(row.paid_quantity),
            row.unpaid_quantity == null ? null : number(row.unpaid_quantity),
            PAYMENT_STATUS_CONFIG[row.payment_status]?.label || "",
            number(row.current_supply_unit_rate),
            number(row.current_installation_unit_rate),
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
        data.push(["Paid Value", paymentTotal("paid")]);
        data.push(["Balance", paymentTotal("balance")]);
        const ws = XLSX.utils.aoa_to_sheet(data);
        ws["!cols"] = [
          { wch: 13 },
          { wch: 70 },
          ...(isWorks ? [{ wch: 30 }] : []),
          { wch: 12 },
          { wch: 16 },
          { wch: 16 },
          { wch: 16 },
          { wch: 20 },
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
        const qtyColumns = isWorks ? [4, 5, 6] : [3, 4, 5];
        const numericColumns = [
          ...qtyColumns,
          ...(isWorks ? [8, 9, 10] : [7, 8, 9]),
        ];
        for (let r = 5; r < totalRowIndex; r += 1) {
          if (sectionRows.includes(r)) continue;
          numericColumns.forEach((c) => {
            const address = XLSX.utils.encode_cell({ r, c });
            if (ws[address]?.t === "n")
              ws[address].z = qtyColumns.includes(c) ? "#,##0.000" : "#,##0.00";
          });
        }
        const totalCell = XLSX.utils.encode_cell({
          r: totalRowIndex,
          c: columnCount - 1,
        });
        if (ws[totalCell]) ws[totalCell].z = "#,##0.00";
        ws["!freeze"] = { xSplit: 0, ySplit: 5 };
        const base =
          String(sheet.title || sheet.code || `Schedule ${index + 1}`)
            .replace(/[\\/?*\[\]:]/g, "-")
            .slice(0, 31) || `Schedule ${index + 1}`;
        let name = base,
          suffix = 2;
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
    } catch (err) {
      showError("Unable to export BOQ", getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };
  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={
        <div className="contractor-boq__modal-footer">
          <Button onClick={onClose}>Close</Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={downloadExcel}
            loading={exporting}
            disabled={!preview || !schedules.length}
          >
            Download Excel
          </Button>
        </div>
      }
      title={
        <div className="contractor-security__modal-title">
          <CalculatorOutlined />
          <span>Contract Bill of Quantities</span>
        </div>
      }
      width="min(1500px, 98vw)"
      centered={false}
      style={{ top: 16 }}
      destroyOnHidden
      className="contractor-boq__modal"
    >
      {loading ? (
        <div className="contractor-boq__loading">
          <Skeleton active paragraph={{ rows: 12 }} />
        </div>
      ) : error ? (
        <div className="contractor-boq__error">
          <Alert
            type="error"
            showIcon
            message="Unable to load BOQ"
            description={error}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchDetail}>
            Try Again
          </Button>
        </div>
      ) : !preview ? (
        <Empty description="BOQ details are not available" />
      ) : (
        <div className="boq-readonly contractor-boq__readonly">
          <div className="boq-readonly__summary">
            <div className="boq-readonly__identity">
              <div className="boq-readonly__eyebrow">
                Contract Bill of Quantities
              </div>
              <div className="boq-readonly__title">
                {preview.title || "Contract BOQ"}
              </div>
              <div className="contractor-boq__reference">
                {toUpperCase(preview.reference_number || "—")}
              </div>
              <div className="contractor-boq__summary-tags">
                <Tag>Version {preview.version || 1}</Tag>
                <BoQStatus status={preview.status} />
                <span>{schedules.length} schedules</span>
              </div>
            </div>
            <div className="boq-readonly__totals">
              <div className="boq-readonly__grand-total">
                <span>Current Value</span>
                <strong>{grandTotal}</strong>
              </div>
              <div className="boq-readonly__grand-total">
                <span>Paid Value</span>
                <strong>{paymentTotal("paid")}</strong>
              </div>
              <div className="boq-readonly__grand-total">
                <span>Balance</span>
                <strong>{paymentTotal("balance")}</strong>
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
                {sheet.title || sheet.code}{" "}
                <span>
                  (
                  {
                    sheet.rows.filter(
                      (row) => row.row_type !== SECTION_ROW_TYPE,
                    ).length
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
                  Sheet Total:{" "}
                  <strong>
                    {money(totals[activeSchedule])} {selected.currency || "TZS"}
                  </strong>
                </div>
              </div>
              <div className="boq-readonly__table-scroll">
                <table
                  className="boq-readonly__table"
                  style={{
                    minWidth: selected.category === "works" ? 1550 : 1370,
                  }}
                >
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
                    <col style={{ width: 135 }} />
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
                            {row.current_quantity == null ||
                            row.current_quantity === ""
                              ? "—"
                              : formatThousands(row.current_quantity)}
                          </td>
                          <td className="boq-readonly__numeric">
                            <span
                              style={{
                                color:
                                  number(row.paid_quantity) > 0
                                    ? "#389e0d"
                                    : undefined,
                                fontWeight:
                                  number(row.paid_quantity) > 0 ? 600 : 400,
                              }}
                            >
                              {row.paid_quantity == null
                                ? "—"
                                : formatThousands(row.paid_quantity)}
                            </span>
                          </td>
                          <td className="boq-readonly__numeric">
                            {row.unpaid_quantity == null
                              ? "—"
                              : formatThousands(row.unpaid_quantity)}
                          </td>
                          <td>
                            <BoQPaymentStatus status={row.payment_status} />
                          </td>
                          <td className="boq-readonly__numeric">
                            {money(row.current_supply_unit_rate)}
                          </td>
                          <td className="boq-readonly__numeric">
                            {money(row.current_installation_unit_rate)}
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
                        Schedule Total ({selected.currency || "TZS"})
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
      )}
    </Modal>
  );
}
export const ContractBoQTab = ({ contractId }) => {
  const { showError } = useNotification();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [total, setTotal] = useState(0);
  const [selectedBoqId, setSelectedBoqId] = useState(null);
  const [refreshIndex, setRefreshIndex] = useState(0);
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(timeout);
  }, [search]);
  useEffect(() => {
    if (!contractId) {
      setData([]);
      setTotal(0);
      setLoading(false);
      return;
    }
    let active = true;
    const loadData = async () => {
      setLoading(true);
      try {
        const response = await loadContractBOQ({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          contractId,
          ordering: "-created_at",
          search: debouncedSearch,
        });
        if (!active) return;
        const result = response?.data ?? response;
        const records = Array.isArray(result) ? result : result?.results || [];
        setData(records);
        setTotal(
          Array.isArray(result)
            ? result.length
            : (result?.count ?? records.length),
        );
      } catch (error) {
        if (!active) return;
        setData([]);
        setTotal(0);
        showError("Unable to load contract BOQ", getErrorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => {
      active = false;
    };
  }, [contractId, page, pageSize, debouncedSearch, refreshIndex, showError]);
  return (
    <div className="contractor-security contractor-boq">
      <div className="contractor-security__header">
        <div>
          <h2>Contract Bill of Quantities</h2>
          <p>
            View BOQ schedules, quantities, unit rates, and payment progress.
          </p>
        </div>
        <Button
          icon={<ReloadOutlined />}
          loading={loading}
          onClick={() => setRefreshIndex((previous) => previous + 1)}
        >
          Refresh
        </Button>
      </div>
      <div className="contractor-security__toolbar">
        <Input
          prefix={<SearchOutlined />}
          placeholder="Search by BOQ title or reference..."
          value={search}
          allowClear
          size="large"
          className="contractor-security__search"
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <span className="contractor-security__count">
          {total} {total === 1 ? "BOQ" : "BOQs"}
        </span>
      </div>
      {loading ? (
        <div className="contractor-security__grid">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="contractor-security__skeleton">
              <Skeleton active paragraph={{ rows: 5 }} />
            </div>
          ))}
        </div>
      ) : data.length === 0 ? (
        <div className="contractor-security__empty">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              search
                ? "No BOQ matches your search."
                : "No contract BOQ has been recorded."
            }
          />
        </div>
      ) : (
        <>
          <div className="contractor-security__grid">
            {data.map((boq) => (
              <BoQCard
                key={boq.id}
                boq={boq}
                onClick={() => setSelectedBoqId(boq.id)}
              />
            ))}
          </div>
          {total > pageSize && (
            <div className="contractor-security__pagination">
              <Pagination
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                pageSizeOptions={["6", "12", "24", "48"]}
                showTotal={(count) => `Total ${count} BOQs`}
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          )}
        </>
      )}
      <BoQDetailModal
        open={selectedBoqId != null}
        boqId={selectedBoqId}
        onClose={() => setSelectedBoqId(null)}
      />
    </div>
  );
};
