/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  InputNumber,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
} from "antd";
import {
  DownloadOutlined,
  UploadOutlined,
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  SendOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadPoleLineItems,
  loadPoleLineItemOptions,
  createPoleLineItems,
  updatePoleLineItems,
  submitPoleLine,
} from "@/services/executionService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/contractor/polelineadd.scss";

const LIMIT = 1000;
const HEADERS = [
  "Pole Type",
  "Pole Size",
  "Latitude",
  "Longitude",
  "Stay Count",
  "Planned Installation Date",
];
const blank = () => ({
  key: crypto.randomUUID(),
  pole: null,
  pole_size: null,
  latitude: null,
  longitude: null,
  stay_count: null,
  planned_installation_date: null,
});
const empty = (v) =>
  v === null || v === undefined || (typeof v === "string" && !v.trim());
const errorMessage = (e, fallback) => {
  const d = e?.response?.data;
  return typeof d === "string"
    ? d
    : d?.detail ||
        d?.message ||
        (d ? JSON.stringify(d) : e?.message || fallback);
};
const typeLabel = (t) => `${t.code.toUpperCase()} - ${t.name}`;
const sizeLabel = (s) => s.name;
const normalize = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase();

function resolveOption(value, options, label, field) {
  if (empty(value)) return null;
  const matches = options.filter((o) =>
    [o.id, o.code, o.name, label(o)].some(
      (v) => !empty(v) && normalize(v) === normalize(value),
    ),
  );
  if (matches.length !== 1)
    throw new Error(`Invalid or ambiguous ${field}: ${value}`);
  return matches[0].id;
}
function numberValue(value, field) {
  if (empty(value)) return null;
  if (typeof value !== "number" && typeof value !== "string")
    throw new Error(`Invalid ${field}.`);
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`Invalid ${field}.`);
  return n;
}
function dateValue(value) {
  if (empty(value)) return null;
  const s =
    value instanceof Date
      ? dayjs(value).format("YYYY-MM-DD")
      : String(value).trim();
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    !dayjs(s).isValid() ||
    dayjs(s).format("YYYY-MM-DD") !== s
  )
    throw new Error("Use YYYY-MM-DD for installation date.");
  if (disablePastDates(dayjs(s)))
    throw new Error("Installation date cannot be in the past.");
  return s;
}

const disablePastDates = (current) =>
  !!current && current.isBefore(dayjs().startOf("day"), "day");

function validInstallationDate(value) {
  try {
    return dateValue(value) !== null;
  } catch {
    return false;
  }
}

function validateRow(row) {
  if (!row.pole) throw new Error("Select a pole type.");
  if (empty(row.latitude) !== empty(row.longitude))
    throw new Error(
      "Provide both latitude and longitude, or leave both empty.",
    );
  if (
    !empty(row.latitude) &&
    (!Number.isFinite(row.latitude) ||
      Math.abs(row.latitude) > 90 ||
      !Number.isFinite(row.longitude) ||
      Math.abs(row.longitude) > 180)
  )
    throw new Error("Invalid latitude or longitude.");
  if (
    !empty(row.stay_count) &&
    (!Number.isInteger(row.stay_count) ||
      row.stay_count < 0 ||
      row.stay_count > 2147483647)
  )
    throw new Error("Stay count must be a non-negative integer.");
  dateValue(row.planned_installation_date);
}

export const PoleLineAddModal = ({
  open,
  contractId,
  lineId,
  onClose,
  onSuccess,
}) => {
  const [line, setLine] = useState(null);
  const [existingPoles, setExistingPoles] = useState([]);
  const [tab, setTab] = useState("registered");
  const [editing, setEditing] = useState(null);
  const [changed, setChanged] = useState(false);
  const [total, setTotal] = useState(0);
  const [types, setTypes] = useState([]);
  const [sizes, setSizes] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [retry, setRetry] = useState(0);
  const input = useRef(null);
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();

  const [modal, contextHolder] = Modal.useModal();

  useEffect(() => {
    if (!open || !lineId) return;
    let active = true;
    setLoading(true);
    setError("");
    setLine(null);
    setExistingPoles([]);
    setTab("registered");
    setEditing(null);
    setChanged(false);
    setRows([]);
    setFileName("");
    setTypes([]);
    setSizes([]);
    (async () => {
      try {
        const data = await loadPoleLineItems(lineId);
        if (!active) return;
        if (contractId && String(data.line.contract) !== String(contractId))
          throw new Error("Contract mismatch.");
        setLine(data.line);
        setTotal(data.total_poles);
        setExistingPoles(data.poles || []);
        if (data.line.can_edit) {
          const options = await loadPoleLineItemOptions();
          if (!active) return;
          setTypes(options.pole_types || []);
          setSizes(options.pole_sizes || []);
        }
      } catch (e) {
        if (active) setError(errorMessage(e, "Unable to load pole options."));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [open, lineId, contractId, retry]);

  const locked =
    loading || saving || busy || submitting || !line?.can_edit || !types.length;

  const incompletePoles = existingPoles.filter(
    (pole) =>
      empty(pole.pole_size) ||
      empty(pole.planned_point?.coordinates?.[0]) ||
      empty(pole.planned_point?.coordinates?.[1]) ||
      empty(pole.stay_count) ||
      !validInstallationDate(pole.planned_installation_date),
  );

  const canSubmit =
    !!line?.can_edit &&
    !loading &&
    !saving &&
    !busy &&
    !submitting &&
    total >= 2 &&
    incompletePoles.length === 0 &&
    rows.length === 0 &&
    !editing;
  const change = (key, field, value) =>
    setRows((prev) =>
      prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)),
    );
  const add = () => {
    if (rows.length < LIMIT) {
      setRows((prev) => [...prev, blank()]);
      setTab("new");
    }
  };
  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const addSheet = (name, data, widths) => {
        const sheet = XLSX.utils.aoa_to_sheet(data);
        sheet["!cols"] = widths.map((wch) => ({ wch }));
        XLSX.utils.book_append_sheet(wb, sheet, name);
        return sheet;
      };
      addSheet("Poles", [HEADERS], [45, 20, 18, 18, 15, 30]);
      addSheet(
        "Pole Types",
        [
          ["Selection", "Code", "Name", "ID"],
          ...types.map((t) => [typeLabel(t), t.code, t.name, t.id]),
        ],
        [55, 15, 45, 40],
      );
      addSheet(
        "Pole Sizes",
        [["Selection", "ID"], ...sizes.map((s) => [sizeLabel(s), s.id])],
        [25, 40],
      );
      addSheet(
        "Instructions",
        [
          ["Column", "Instructions"],
          ["Pole Type", "Required. Copy a code or selection from Pole Types."],
          ["Pole Size", "Optional. Copy a selection from Pole Sizes."],
          [
            "Latitude / Longitude",
            "Optional together. Decimal degrees, WGS84.",
          ],
          ["Stay Count", "Optional non-negative integer."],
          [
            "Planned Installation Date",
            "Optional. Today or later. YYYY-MM-DD or Excel date.",
          ],
          [
            "Registration",
            "Maximum 1000 poles per request. Row order determines sequence. Do not rename headers.",
          ],
        ],
        [32, 100],
      );
      XLSX.writeFile(wb, `${line.reference_number}-poles.xlsx`);
    } catch (e) {
      setError(errorMessage(e, "Unable to download template."));
    } finally {
      setBusy(false);
    }
  };
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || locked) return;
    setError("");
    setBusy(true);
    try {
      if (!/\.xlsx$/i.test(file.name) || file.size > 10 * 1024 * 1024)
        throw new Error("Select an XLSX file no larger than 10 MB.");
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), {
        type: "array",
        cellDates: false,
        cellFormula: true,
      });
      const sheet = wb.Sheets["Poles"] || wb.Sheets[wb.SheetNames[0]];
      if (
        !sheet ||
        HEADERS.some(
          (h, i) =>
            String(
              sheet[XLSX.utils.encode_cell({ r: 0, c: i })]?.v ?? "",
            ).trim() !== h,
        )
      )
        throw new Error(
          "Invalid template. Use the downloaded Poles worksheet and headers.",
        );
      const range = XLSX.utils.decode_range(sheet["!ref"] || "A1");
      if (range.e.r > 10000)
        throw new Error(
          "Worksheet exceeds 10,000 rows. Remove unused rows and retry.",
        );
      const imported = [];
      for (let index = 2; index <= range.e.r + 1; index++) {
        try {
          const cells = HEADERS.map(
            (_, i) => sheet[XLSX.utils.encode_cell({ r: index - 1, c: i })],
          );
          if (cells.some((c) => c && (c.f || c.F || c.l || c.t === "e")))
            throw new Error(
              "Use plain values, not formulas, hyperlinks or error cells.",
            );
          const values = cells.map((c) => c?.v ?? null);
          if (values.every(empty)) continue;
          const [type, size, lat, lng, stays, rawDate] = values;
          let date = rawDate;
          if (typeof rawDate === "number") {
            const parsed = XLSX.SSF.parse_date_code(rawDate, {
              date1904: !!wb.Workbook?.WBProps?.date1904,
            });
            if (!parsed) throw new Error("Invalid Excel installation date.");
            date = `${String(parsed.y).padStart(4, "0")}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
          }
          const row = {
            ...blank(),
            pole: resolveOption(type, types, typeLabel, "pole type"),
            pole_size: resolveOption(size, sizes, sizeLabel, "pole size"),
            latitude: numberValue(lat, "latitude"),
            longitude: numberValue(lng, "longitude"),
            stay_count: numberValue(stays, "stay count"),
            planned_installation_date: dateValue(date),
          };
          validateRow(row);
          imported.push(row);
          if (imported.length + rows.length > LIMIT)
            throw new Error(`Maximum ${LIMIT} poles per registration.`);
        } catch (err) {
          throw new Error(`Excel row ${index}: ${err.message}`);
        }
      }
      if (!imported.length) throw new Error("No pole records found.");
      setRows((prev) => [...prev, ...imported]);
      setFileName(file.name);
      setTab("new");
    } catch (err) {
      setError(errorMessage(err, "Unable to import poles."));
    } finally {
      setBusy(false);
    }
  };
  const refreshRegistered = async () => {
    try {
      const data = await loadPoleLineItems(lineId);
      if (contractId && String(data.line.contract) !== String(contractId))
        throw new Error("Contract mismatch.");
      setLine(data.line);
      setTotal(data.total_poles);
      setExistingPoles(data.poles || []);
    } catch (e) {
      setError(
        errorMessage(
          e,
          "Saved successfully, but unable to refresh. Close and reopen the modal.",
        ),
      );
    }
  };

  const close = () => {
    if (saving || busy || submitting) return;
    if (changed && onSuccess) onSuccess();
    else onClose?.();
  };

  const save = async () => {
    if (locked || !rows.length) return;
    setError("");
    try {
      rows.forEach((r, i) => {
        try {
          validateRow(r);
        } catch (e) {
          throw new Error(`Row ${i + 1}: ${e.message}`);
        }
      });
    } catch (e) {
      setError(e.message);
      return;
    }
    setSaving(true);
    showLoading({
      title: "Registering poles",
      description: "Please wait while saving poles.",
    });
    try {
      const poles = rows.map((r) => ({
        pole: r.pole,
        pole_size: r.pole_size,
        planned_point: empty(r.latitude)
          ? null
          : { type: "Point", coordinates: [r.longitude, r.latitude] },
        stay_count: r.stay_count,
        planned_installation_date: r.planned_installation_date,
      }));
      const response = await createPoleLineItems({ line: lineId, poles });
      showSuccess(
        "Poles registered",
        response?.message || "Poles created successfully.",
      );
      setRows([]);
      setChanged(true);
      setFileName("");
      setTab("registered");
      await refreshRegistered();
    } catch (e) {
      const msg = errorMessage(e, "Unable to register poles.");
      setError(msg);
      showError("Registration failed", msg);
    } finally {
      setSaving(false);
      hideLoading();
    }
  };
  const startEdit = (record) => {
    setEditing({
      id: record.id,
      pole_number: record.pole_number,
      pole: record.pole,
      pole_size: record.pole_size ?? null,
      latitude: record.planned_point?.coordinates?.[1] ?? null,
      longitude: record.planned_point?.coordinates?.[0] ?? null,
      stay_count: record.stay_count ?? null,
      planned_installation_date: record.planned_installation_date ?? null,
    });
  };

  const saveEdit = async () => {
    if (locked || !editing) return;
    setError("");
    try {
      validateRow(editing);
    } catch (e) {
      setError(e.message);
      return;
    }
    setSaving(true);
    showLoading({
      title: "Updating pole",
      description: "Please wait while saving changes.",
    });
    try {
      const response = await updatePoleLineItems({
        line: lineId,
        poles: [
          {
            id: editing.id,
            pole: editing.pole,
            pole_size: editing.pole_size,
            planned_point: empty(editing.latitude)
              ? null
              : {
                  type: "Point",
                  coordinates: [editing.longitude, editing.latitude],
                },
            stay_count: editing.stay_count,
            planned_installation_date: editing.planned_installation_date,
          },
        ],
      });
      setChanged(true);
      setEditing(null);
      showSuccess(
        "Pole updated",
        response?.message || "Pole updated successfully.",
      );
      await refreshRegistered();
    } catch (e) {
      const msg = errorMessage(e, "Unable to update pole.");
      setError(msg);
      showError("Update failed", msg);
    } finally {
      setSaving(false);
      hideLoading();
    }
  };

  const handleSubmit = () => {
    if (!canSubmit) return;

    modal.confirm({
      title: "Submit Pole Line",
      content:
        "Are you sure you want to submit this pole line for approval? You will no longer be able to modify its poles while it is under review.",
      okText: "Submit for Approval",
      cancelText: "Cancel",
      centered: true,

      onOk: async () => {
        setSubmitting(true);
        setError("");

        showLoading({
          title: "Submitting pole line",
          description:
            "Please wait while submitting the pole line for approval.",
        });

        try {
          const response = await submitPoleLine(lineId);

          showSuccess(
            "Pole line submitted",
            response?.message ||
              "Pole line submitted for approval successfully.",
          );

          setChanged(true);
          setEditing(null);
          setTab("registered");

          await refreshRegistered();
        } catch (e) {
          const msg = errorMessage(e, "Unable to submit pole line.");

          setError(msg);
          showError("Submission failed", msg);

          throw e;
        } finally {
          setSubmitting(false);
          hideLoading();
        }
      },
    });
  };

  const editField = (field, value) =>
    setEditing((prev) => ({ ...prev, [field]: value }));
  const display = (value) => value ?? "—";
  const coordinate = (record, index) => {
    const value = record.planned_point?.coordinates?.[index];
    return value == null ? "—" : Number(value).toFixed(7);
  };
  const existingColumns = [
    { title: "Pole No.", dataIndex: "pole_number", width: 90, fixed: "left" },
    { title: "Pole Type", dataIndex: "pole_name", width: 210 },
    { title: "Size", dataIndex: "pole_size_name", width: 90, render: display },
    { title: "Latitude", width: 115, render: (_, r) => coordinate(r, 1) },
    { title: "Longitude", width: 115, render: (_, r) => coordinate(r, 0) },
    {
      title: "Chainage (m)",
      dataIndex: "chainage",
      width: 115,
      render: display,
    },
    {
      title: "Deflection (°)",
      dataIndex: "deflection_degrees",
      width: 115,
      render: display,
    },
    { title: "Stays", dataIndex: "stay_count", width: 65, render: display },
    {
      title: "Location",
      dataIndex: "location_name",
      width: 150,
      render: display,
    },
    {
      title: "Installation Date",
      dataIndex: "planned_installation_date",
      width: 135,
      render: display,
    },
    ...(line?.can_edit
      ? [
          {
            title: "",
            width: 55,
            fixed: "right",
            render: (_, r) => (
              <Button
                type="text"
                icon={<EditOutlined />}
                aria-label={`Edit ${r.pole_number}`}
                disabled={locked || !!editing}
                onClick={() => startEdit(r)}
              />
            ),
          },
        ]
      : []),
  ];

  const columns = [
    { title: "No.", width: 55, render: (_, r, i) => i + 1 },
    {
      title: "Pole Type *",
      width: 245,
      render: (_, r) => (
        <Select
          showSearch
          optionFilterProp="label"
          placeholder="Select type"
          value={r.pole}
          disabled={locked}
          options={types.map((t) => ({ value: t.id, label: typeLabel(t) }))}
          onChange={(v) => change(r.key, "pole", v)}
        />
      ),
    },
    {
      title: "Pole Size",
      width: 135,
      render: (_, r) => (
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Size"
          value={r.pole_size}
          disabled={locked}
          options={sizes.map((s) => ({ value: s.id, label: sizeLabel(s) }))}
          onChange={(v) => change(r.key, "pole_size", v ?? null)}
        />
      ),
    },
    ...[
      ["Latitude", "latitude", -90, 90],
      ["Longitude", "longitude", -180, 180],
      ["Stays", "stay_count", 0, 2147483647],
    ].map(([title, field, min, max]) => ({
      title,
      width: field === "stay_count" ? 90 : 135,
      render: (_, r) => (
        <InputNumber
          controls={false}
          min={min}
          max={max}
          precision={field === "stay_count" ? 0 : undefined}
          value={r[field]}
          disabled={locked}
          onChange={(v) => change(r.key, field, v)}
        />
      ),
    })),
    {
      title: "Installation Date",
      width: 165,
      render: (_, r) => (
        <DatePicker
          format="YYYY-MM-DD"
          disabledDate={disablePastDates}
          value={
            r.planned_installation_date
              ? dayjs(r.planned_installation_date)
              : null
          }
          disabled={locked}
          onChange={(v) =>
            change(
              r.key,
              "planned_installation_date",
              v ? v.format("YYYY-MM-DD") : null,
            )
          }
        />
      ),
    },
    {
      title: "",
      width: 55,
      fixed: "right",
      render: (_, r) => (
        <Button
          danger
          type="text"
          aria-label="Remove pole"
          icon={<DeleteOutlined />}
          disabled={locked}
          onClick={() => setRows((prev) => prev.filter((p) => p.key !== r.key))}
        />
      ),
    },
  ];
  return (
    <Modal
      open={open}
      width={1500}
      style={{ top: 20 }}
      className="pole-line-add-items-modal"
      title="Manage Poles"
      mask={{ closable: !saving && !busy && !submitting }}
      keyboard={!saving && !busy && !submitting}
      closable={!saving && !busy && !submitting}
      onCancel={() => {
        close();
      }}
      styles={{
        body: { maxHeight: "calc(100dvh - 160px)", overflowY: "auto" },
      }}
      footer={
        <div className="pla-footer">
          <span>
            {total} registered · {rows.length} new poles
          </span>
          <Space>
            <Button disabled={saving || busy || submitting} onClick={close}>
              Close
            </Button>
            {line?.can_edit && tab === "new" && (
              <Button
                type="primary"
                loading={saving}
                disabled={locked || !rows.length}
                onClick={save}
              >
                Save Poles
              </Button>
            )}
            {line?.can_edit && tab === "registered" && (
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={submitting}
                disabled={!canSubmit}
                onClick={handleSubmit}
              >
                Submit for Approval
              </Button>
            )}
          </Space>
        </div>
      }
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          closable
          onClose={() => setError("")}
          action={
            !line || !types.length ? (
              <Button
                size="small"
                disabled={loading || busy || saving || submitting}
                onClick={() => setRetry((v) => v + 1)}
              >
                Retry
              </Button>
            ) : null
          }
        />
      )}
      {loading ? (
        <div className="pla-loading">
          <Spin />
        </div>
      ) : (
        line && (
          <>
            <div className="pla-summary">
              <div>
                <strong>{line.name}</strong>
                <small>
                  {line.reference_number} · {total} existing poles
                </small>
              </div>
              <Tag>{line.status_name}</Tag>
            </div>
            {line.can_edit &&
              (total < 2 ? (
                <Alert
                  type="warning"
                  showIcon
                  title="At least two poles are required before submission."
                />
              ) : incompletePoles.length > 0 ? (
                <Alert
                  type="warning"
                  showIcon
                  title={`${incompletePoles.length} pole(s) have incomplete or invalid information.`}
                  description="All poles must have a pole size, coordinates, stay count and a planned installation date of today or later before submission."
                />
              ) : rows.length > 0 || editing ? (
                <Alert
                  type="warning"
                  showIcon
                  title="Save all pending changes before submission."
                />
              ) : (
                <Alert
                  type="success"
                  showIcon
                  title="Pole line is ready for submission."
                />
              ))}
            {line.can_edit && !types.length && (
              <Alert type="warning" showIcon title="No pole types available." />
            )}
            {line.can_edit && (
              <div className="pla-toolbar">
                <strong>Pole Registration</strong>
                <div className="pla-actions">
                  <input
                    ref={input}
                    type="file"
                    accept=".xlsx"
                    hidden
                    onChange={upload}
                  />
                  <Button
                    icon={<DownloadOutlined />}
                    disabled={locked}
                    onClick={download}
                  >
                    Download Template
                  </Button>
                  <Button
                    icon={<UploadOutlined />}
                    disabled={locked || rows.length >= LIMIT}
                    onClick={() => input.current?.click()}
                    title={fileName || "Upload completed Excel template"}
                  >
                    Upload Excel
                  </Button>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    disabled={locked || rows.length >= LIMIT}
                    onClick={add}
                  >
                    Add Manual
                  </Button>
                </div>
              </div>
            )}
            <Tabs
              size="small"
              activeKey={line.can_edit ? tab : "registered"}
              onChange={setTab}
              items={[
                {
                  key: "registered",
                  label: `Registered Poles (${total})`,
                  children: (
                    <>
                      <Table
                        size="small"
                        rowKey="id"
                        columns={existingColumns}
                        dataSource={existingPoles}
                        scroll={{ x: 1240 }}
                        pagination={{ pageSize: 10, showSizeChanger: false }}
                        locale={{ emptyText: "No poles registered yet." }}
                      />
                      {editing && (
                        <div className="pla-edit">
                          <strong>Edit {editing.pole_number}</strong>
                          <div className="pla-edit-grid">
                            <label>
                              Pole Type
                              <Select
                                showSearch
                                optionFilterProp="label"
                                value={editing.pole}
                                disabled={locked}
                                options={types.map((t) => ({
                                  value: t.id,
                                  label: typeLabel(t),
                                }))}
                                onChange={(v) => editField("pole", v)}
                              />
                            </label>
                            <label>
                              Pole Size
                              <Select
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                value={editing.pole_size}
                                disabled={locked}
                                options={sizes.map((t) => ({
                                  value: t.id,
                                  label: sizeLabel(t),
                                }))}
                                onChange={(v) =>
                                  editField("pole_size", v ?? null)
                                }
                              />
                            </label>
                            {[
                              ["Latitude", "latitude", -90, 90],
                              ["Longitude", "longitude", -180, 180],
                              ["Stays", "stay_count", 0, 2147483647],
                            ].map(([label, field, min, max]) => (
                              <label key={field}>
                                {label}
                                <InputNumber
                                  controls={false}
                                  min={min}
                                  max={max}
                                  precision={
                                    field === "stay_count" ? 0 : undefined
                                  }
                                  value={editing[field]}
                                  disabled={locked}
                                  onChange={(v) => editField(field, v)}
                                />
                              </label>
                            ))}
                            <label>
                              Installation Date
                              <DatePicker
                                format="YYYY-MM-DD"
                                disabledDate={disablePastDates}
                                value={
                                  editing.planned_installation_date
                                    ? dayjs(editing.planned_installation_date)
                                    : null
                                }
                                disabled={locked}
                                onChange={(v) =>
                                  editField(
                                    "planned_installation_date",
                                    v ? v.format("YYYY-MM-DD") : null,
                                  )
                                }
                              />
                            </label>
                          </div>
                          <Space>
                            <Button
                              disabled={saving}
                              onClick={() => setEditing(null)}
                            >
                              Cancel Edit
                            </Button>
                            <Button
                              type="primary"
                              loading={saving}
                              disabled={locked}
                              onClick={saveEdit}
                            >
                              Save Changes
                            </Button>
                          </Space>
                        </div>
                      )}
                    </>
                  ),
                },
                ...(line.can_edit
                  ? [
                      {
                        key: "new",
                        label: `New Poles (${rows.length})`,
                        children: (
                          <>
                            <Table
                              size="small"
                              rowKey="key"
                              columns={columns}
                              dataSource={rows}
                              scroll={{ x: 1015 }}
                              pagination={{
                                pageSize: 10,
                                showSizeChanger: false,
                              }}
                              locale={{
                                emptyText:
                                  "Upload an Excel template or add poles manually.",
                              }}
                            />
                            <small className="pla-note">
                              Only pole type is required. Latitude and longitude
                              must be provided together. Rows are registered in
                              the displayed order.
                            </small>
                          </>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </>
        )
      )}
    </Modal>
  );
};
