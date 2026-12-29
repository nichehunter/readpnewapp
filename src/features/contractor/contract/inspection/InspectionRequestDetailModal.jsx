/* eslint-disable @next/next/no-img-element */
/* eslint-disable react-hooks/immutability */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Col,
  Empty,
  Modal,
  Select,
  Skeleton,
  Space,
  Tooltip,
  Table,
  Tabs,
  Tag,
  Timeline,
  Upload,
} from "antd";
import {
  EyeOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  CloseOutlined,
  CheckOutlined,
  UndoOutlined,
  CalendarOutlined,
  PlayCircleOutlined,
  UploadOutlined,
  AuditOutlined,
  ReloadOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  ToolOutlined,
  CheckSquareOutlined,
  ExperimentOutlined,
  WarningOutlined,
  SafetyCertificateOutlined,
  PaperClipOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadInspectionRequestDetail,
  acceptInspectionRequest,
  returnInspectionRequest,
  rescheduleInspectionRequest,
  startInspectionRequest,
  updateInspectionRequest,
  resubmitInspectionRequest,
  loadInspectionEligableWorkProgress,
} from "@/services/executionService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/contractor/inspectionrequestdetail.scss";
import { toUpperCase } from "@/utils/char";

const actionIcon = (title = "") => {
  const t = title.toLowerCase();
  if (t.includes("download")) return <DownloadOutlined />;
  if (t.includes("preview") || t.includes("view items")) return <EyeOutlined />;
  if (t.includes("reopen") || t.includes("return")) return <UndoOutlined />;
  if (t.includes("resubmit")) return <UploadOutlined />;
  if (t.includes("edit") || t.includes("update")) return <EditOutlined />;
  if (t.includes("save")) return <SaveOutlined />;
  if (t.includes("upload") || t.includes("select file"))
    return <UploadOutlined />;
  if (t.includes("add")) return <PlusOutlined />;
  if (t.includes("retry") || t.includes("reload") || t.includes("refresh"))
    return <ReloadOutlined />;
  if (t.includes("schedule")) return <CalendarOutlined />;
  if (t.includes("start")) return <PlayCircleOutlined />;
  if (t.includes("checklist")) return <CheckSquareOutlined />;
  if (t === "close" || t === "cancel") return <CloseOutlined />;
  return <CheckOutlined />;
};

function IconAction({ children, icon, title, iconOnly = false, ...props }) {
  const name = title || children || "Action";
  if (!iconOnly) {
    return (
      <Button {...props} aria-label={name} icon={icon || actionIcon(name)}>
        {children || name}
      </Button>
    );
  }
  return (
    <Tooltip title={name}>
      <span style={{ display: "inline-flex" }}>
        <Button {...props} aria-label={name} icon={icon || actionIcon(name)} />
      </span>
    </Tooltip>
  );
}

const COLORS = {
  draft: "default",
  submitted: "blue",
  accepted: "cyan",
  in_progress: "orange",
  completed: "purple",
  closed: "green",
  returned: "red",
  cancelled: "default",
  pending: "gold",
  passed: "green",
  failed: "red",
  approved: "green",
  recorded: "default",
  inspection_requested: "blue",
  under_inspection: "orange",
  inspected: "cyan",
  pass: "green",
  fail: "red",
  open: "red",
  resolved: "cyan",
};
const label = (v) =>
  v == null || v === ""
    ? "—"
    : String(v)
        .replaceAll("_", " ")
        .replace(/^./, (c) => c.toUpperCase());
const date = (v, time = false) =>
  v && dayjs(v).isValid()
    ? dayjs(v).format(time ? "DD MMM YYYY, HH:mm" : "DD MMM YYYY")
    : "—";
const quantity = (v) =>
  v == null
    ? "—"
    : Number(v).toLocaleString("en-US", { maximumFractionDigits: 3 });
const statusTag = (v, name) => (
  <Tag color={COLORS[v] || "default"}>{name || label(v)}</Tag>
);
const referenceText = (value, maxWidth = 180) => (
  <Tooltip title={value || undefined}>
    <span
      style={{
        display: "inline-block",
        maxWidth,
        width: "100%",
        minWidth: 0,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        verticalAlign: "bottom",
      }}
    >
      {value || "—"}
    </span>
  </Tooltip>
);
const referenceCol = (title, dataIndex) => ({
  title,
  dataIndex,
  key: dataIndex,
  width: 180,
  ellipsis: { showTitle: false },
  render: (value) => referenceText(value),
});
const col = (title, dataIndex, render = label) => ({
  title,
  dataIndex,
  key: dataIndex,
  render,
});
const statusCol = (title, key) =>
  col(title, key, (v, r) => statusTag(v, r[`${key}_name`]));
const dateCol = (title, key) => col(title, key, (v) => date(v, true));
const workLabel = (item) =>
  `${item.work?.progress_type_name || label(item.work?.progress_type)} · ${item.work?.location_name || "Unknown location"} · ${quantity(item.work?.completed_quantity)}`;
const errorText = (e) => {
  const d = e?.response?.data;
  return typeof d === "string"
    ? d
    : d?.detail ||
        d?.message ||
        e?.message ||
        "Unable to load inspection details.";
};

const QUALITY_ICONS = {
  checklist: <CheckSquareOutlined />,
  tests: <ExperimentOutlined />,
  defects: <WarningOutlined />,
  corrections: <SafetyCertificateOutlined />,
  evidence: <PaperClipOutlined />,
};

const QUALITY = {
  checklist: {
    title: "Checklist",
    count: "total_checklists",
    columns: [
      col("Requirement", "requirement"),
      statusCol("Result", "result"),
      col("Remarks", "remarks"),
      col("Checked by", "checked_by_name"),
      dateCol("Checked at", "checked_at"),
    ],
  },
  tests: {
    title: "Quality Tests",
    count: "total_tests",
    columns: [
      col("Test", "test_name"),
      col("Subject", "test_subject"),
      col("Method", "test_method"),
      col("Measured", "measured_value"),
      col("Minimum", "minimum_value"),
      col("Maximum", "maximum_value"),
      col("Unit", "unit"),
      statusCol("Result", "result"),
      col("Remarks", "remarks"),
      col("Tested by", "tested_by_name"),
      dateCol("Tested at", "tested_at"),
    ],
  },
  defects: {
    title: "Defects",
    count: "total_defects",
    columns: [
      referenceCol("Reference", "reference_number"),
      col("Title", "title"),
      col("Description", "description"),
      col("Severity", "severity"),
      statusCol("Status", "status"),
      col("Due date", "due_date", (v) => date(v)),
      col("Identified by", "identified_by_name"),
      dateCol("Identified at", "identified_at"),
      dateCol("Resolved at", "resolved_at"),
      dateCol("Closed at", "closed_at"),
      col("Closure remarks", "closure_remarks"),
    ],
  },
  corrections: {
    title: "Corrective Actions",
    count: "total_corrective_actions",
    columns: [
      referenceCol("Defect", "defect_reference_number"),
      col("Action", "description"),
      col("Action date", "action_date", (v) => date(v)),
      col("Performed by", "performed_by_name"),
      col("Remarks", "remarks"),
    ],
  },
  evidence: {
    title: "Evidence",
    count: "total_evidence",
    columns: [
      col("Filename", "filename"),
      col("Type", "file_type"),
      col("Description", "description"),
      col("Uploaded by", "uploaded_by_name"),
      dateCol("Uploaded at", "created_at"),
    ],
  },
};
const INSTALLATIONS = {
  pole: [
    col("Pole number", "pole_number"),
    col("Pole size", "pole_size_name"),
    col("Line", "line_name"),
    dateCol("Installed at", "installed_at"),
    col("Remarks", "remarks"),
  ],
  transformer: [
    col("Transformer number", "transformer_number"),
    col("Serial number", "serial_number"),
    col("Capacity (kVA)", "capacity_kva"),
    col("Feeder", "feeder_name"),
    dateCol("Installed at", "installed_at"),
    col("Remarks", "remarks"),
  ],
  line: [
    col("Line", "line_name"),
    col("Length", "installed_length"),
    col("Unit", "length_unit"),
    dateCol("Installed at", "installed_at"),
    col("Remarks", "remarks"),
  ],
  equipment: [
    col("Equipment", "equipment_type_name"),
    col("Serial number", "serial_number"),
    col("Capacity", "capacity"),
    col("Unit", "capacity_unit"),
    dateCol("Installed at", "installed_at"),
    col("Remarks", "remarks"),
  ],
  beneficiary: [
    col("Customer", "customer_name"),
    col("Customer type", "customer_type"),
    col("Connection", "connection_type_name"),
    col("Meter number", "serial_number", (v) => v || "—"),
    statusCol("Status", "status"),
  ],
};

function RecordTable({ columns, rows, loading = false, pagination = false }) {
  return (
    <Table
      rowKey="id"
      size="small"
      columns={columns}
      dataSource={rows}
      loading={loading}
      pagination={pagination}
      scroll={{ x: "max-content" }}
    />
  );
}

function Overview({ inspection: d }) {
  const fields = [
    ["Reference number", referenceText(d.reference_number, 240)],
    ["Contract number", referenceText(d.contract_number, 240)],
    ["Contract title", d.contract_title],
    ["Status", statusTag(d.status, d.status_name)],
    ["Requested by", d.requested_by_name],
    ["Requested at", date(d.requested_at, true)],
    ["Preferred date", date(d.preferred_date)],
    ["Scheduled date", date(d.scheduled_date)],
    ["Accepted by", d.accepted_by_name],
    ["Accepted at", date(d.accepted_at, true)],
    ["Started by", d.started_by_name],
    ["Started at", date(d.started_at, true)],
    ["Completed by", d.completed_by_name],
    ["Completed at", date(d.completed_at, true)],
    ["Closed by", d.closed_by_name],
    ["Closed at", date(d.closed_at, true)],
  ];
  const events = [
    ["Request submitted", d.requested_at, d.requested_by_name],
    ["Request accepted", d.accepted_at, d.accepted_by_name],
    ["Physical inspection started", d.started_at, d.started_by_name],
    ["Inspection completed", d.completed_at, d.completed_by_name],
    ["Approval and closure", d.closed_at, d.closed_by_name],
  ];
  return (
    <div className="ird-overview">
      <section className="ird-panel">
        <h3>
          <FileTextOutlined /> Inspection information
        </h3>
        <Descriptions
          size="small"
          layout="vertical"
          column={{ xs: 1, sm: 2, lg: 2 }}
          items={fields.map(([label, children], key) => ({
            key,
            label,
            children: children || "—",
          }))}
        />
        <div className="ird-remarks">
          <h3>
            <FileTextOutlined /> Remarks
          </h3>
          {[
            ["Request remarks", d.remarks],
            ["Response remarks", d.response_remarks],
            ["Inspection remarks", d.inspection_remarks],
          ].map(([name, value]) => (
            <div key={name}>
              <h4>{name}</h4>
              <p>{value || "No remarks provided."}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="ird-panel">
        <h3>
          <ClockCircleOutlined /> Inspection timeline
        </h3>
        <Timeline
          items={events.map(([title, at, person]) => ({
            color: at ? "green" : "gray",
            content: (
              <div className={`ird-event ${at ? "ird-event--done" : ""}`}>
                <strong>{title}</strong>
                <small>{at ? date(at, true) : "Not recorded"}</small>
                {person && <small>{person}</small>}
              </div>
            ),
          }))}
        />
        {["returned", "cancelled"].includes(d.status) && (
          <Alert
            type="warning"
            showIcon
            title={d.status_name || label(d.status)}
            description={d.response_remarks || undefined}
          />
        )}
      </section>
    </div>
  );
}

function ManagementButton({
  action,
  title,
  actions,
  busy,
  onAction,
  item,
  record,
  danger,
  primary,
}) {
  const available = typeof actions?.[action] === "function";
  return (
    <Tooltip
      title={available ? undefined : "Action endpoint not connected yet"}
    >
      <span>
        <IconAction
          iconOnly={Boolean(item)}
          size="small"
          type={primary ? "primary" : "default"}
          danger={danger}
          disabled={!available || Boolean(busy)}
          loading={busy === action}
          onClick={() => onAction(action, item, record)}
        >
          {title}
        </IconAction>
      </span>
    </Tooltip>
  );
}

function Works({
  items,
  onSelect,
  isCM,
  inspectionStatus,
  onInspect,
  actionButton,
  busy,
}) {
  const columns = [
    {
      title: "Work / Location",
      key: "work",
      render: (_, r) => (
        <div className="ird-work">
          <strong>
            {r.work?.progress_type_name || label(r.work?.progress_type)}
          </strong>
          <small>
            <EnvironmentOutlined /> {r.work?.location_name || "—"}
          </small>
          <small>
            {r.work?.milestone_name || "—"}
            {r.work?.activity_name ? ` / ${r.work.activity_name}` : ""}
          </small>
        </div>
      ),
    },
    {
      title: "Work date",
      key: "date",
      render: (_, r) => date(r.work?.work_date),
    },
    {
      title: "Quantity",
      key: "quantity",
      align: "right",
      render: (_, r) => quantity(r.work?.completed_quantity),
    },
    statusCol("Inspection result", "result"),
    statusCol("Decision", "decision"),
    col("Findings", "findings"),
    col("Decision remarks", "decision_remarks"),
    {
      title: "Action",
      key: "action",
      render: (_, r) => (
        <Space wrap size={4}>
          <IconAction
            iconOnly
            type="link"
            disabled={Boolean(busy)}
            onClick={() => onSelect(r.id)}
          >
            View items
          </IconAction>
          {isCM && r.is_active && inspectionStatus === "in_progress" && (
            <>
              <IconAction
                iconOnly
                size="small"
                disabled={Boolean(busy)}
                onClick={() => onInspect(r.id)}
              >
                Fill checklist
              </IconAction>
              {actionButton("result", "Record result", r)}
            </>
          )}
          {isCM &&
            r.is_active &&
            inspectionStatus === "completed" &&
            r.decision === "pending" && (
              <>
                {r.result === "passed" &&
                  actionButton("approve", "Approve", r, null, false, true)}
                {r.result !== "pending" &&
                  actionButton("returnWork", "Return", r, null, true)}
              </>
            )}
        </Space>
      ),
    },
  ];
  return (
    <RecordTable
      columns={columns}
      rows={items}
      pagination={{ pageSize: 8, showSizeChanger: true }}
    />
  );
}

// Optional loaders must return an array or DRF paginated {results, count}.
// Each receives the inspection item ID (evidence receives inspection request ID).
function DetailRecords({ loader, id, columns, count, title, refresh }) {
  const [state, setState] = useState({
    rows: [],
    total: 0,
    loading: false,
    error: "",
  });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!loader || !id) return;
    let active = true;
    setState({ rows: [], total: 0, loading: true, error: "" });
    Promise.resolve()
      .then(() => loader(id, { limit: size, offset: (page - 1) * size }))
      .then((data) => {
        if (!active) return;
        const rows = Array.isArray(data)
          ? data.slice((page - 1) * size, page * size)
          : data?.results || [];
        setState({
          rows,
          total: Array.isArray(data)
            ? data.length
            : Number(data?.count ?? rows.length),
          loading: false,
          error: "",
        });
      })
      .catch((e) => {
        if (active)
          setState({ rows: [], total: 0, loading: false, error: errorText(e) });
      });
    return () => {
      active = false;
    };
  }, [loader, id, page, size, retry, refresh]);
  if (!loader)
    return (
      <div className="ird-placeholder">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            count === 0
              ? `No ${title.toLowerCase()} recorded.`
              : `${title} records are not available from the current detail API.`
          }
        />
        <p>
          {count == null
            ? "Record count unavailable."
            : `${count} records reported by the inspection summary.`}{" "}
          Detailed records require the corresponding read-only API.
        </p>
      </div>
    );
  if (!id) return <Empty description="Select a work first." />;
  if (state.error)
    return (
      <Alert
        type="error"
        showIcon
        title={`Unable to load ${title.toLowerCase()}`}
        description={state.error}
        action={
          <IconAction onClick={() => setRetry((v) => v + 1)}>Retry</IconAction>
        }
      />
    );
  return (
    <RecordTable
      columns={columns}
      rows={state.rows}
      loading={state.loading}
      pagination={{
        current: page,
        pageSize: size,
        total: state.total,
        showSizeChanger: true,
        onChange: (p, s) => {
          setPage(s !== size ? 1 : p);
          setSize(s);
        },
      }}
    />
  );
}

function ChecklistRecords({
  loader,
  saver,
  id,
  editable,
  refresh,
  onSave,
  setBusy,
  actionLock,
}) {
  const [rows, setRows] = useState([]);
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const { showSuccess, showError } = useNotification();

  useEffect(() => {
    if (typeof loader !== "function" || !id) return;
    let active = true;
    setLoading(true);
    setError("");
    setDraft({});
    setRows([]);
    async function load() {
      try {
        const data = await loader(id);
        const records = Array.isArray(data)
          ? data
          : (data?.results ?? data?.checklist ?? data?.responses ?? data?.data);
        if (!Array.isArray(records))
          throw new Error("Unexpected checklist response format.");
        if (
          data?.next ||
          (data?.count != null && Number(data.count) > records.length)
        ) {
          throw new Error(
            "Checklist API must return all requirements for the selected work.",
          );
        }
        if (active) setRows(records);
      } catch (e) {
        if (active) setError(errorText(e));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [loader, id, refresh, retry]);

  const canEdit = editable && typeof saver === "function";
  const change = (record, field, value) => {
    setDraft((previous) => ({
      ...previous,
      [record.id]: {
        result: record.result,
        remarks: record.remarks || "",
        ...previous[record.id],
        [field]: value,
      },
    }));
  };
  const save = async () => {
    if (!canEdit || actionLock.current || loading || !rows.length) return;
    const responses = rows.map((row) => ({
      id: row.id,
      result: draft[row.id]?.result ?? row.result,
      remarks: (draft[row.id]?.remarks ?? row.remarks ?? "").trim(),
    }));
    if (responses.some((row) => !["passed", "failed"].includes(row.result))) {
      setError("Select Passed or Failed for every requirement.");
      return;
    }
    if (responses.some((row) => row.result === "failed" && !row.remarks)) {
      setError("Enter remarks for every failed requirement.");
      return;
    }
    actionLock.current = true;
    setBusy("saveChecklist");
    setSaving(true);
    setError("");
    try {
      const result = await saver(id, { checklists: responses });
      showSuccess(
        "Checklist saved",
        result?.message || "Checklist saved successfully.",
      );
      onSave();
    } catch (e) {
      const message = errorText(e);
      setError(message);
      showError("Unable to save checklist", message);
    } finally {
      actionLock.current = false;
      setBusy("");
      setSaving(false);
    }
  };
  if (!id) return <Empty description="Select a work first." />;
  if (typeof loader !== "function")
    return (
      <Alert
        type="warning"
        showIcon
        title="Checklist loader is not configured."
      />
    );
  const columns = [
    {
      title: "Requirement",
      key: "requirement",
      render: (_, row) => (
        <div>
          <strong>{row.requirement}</strong>
          {row.description && (
            <div style={{ color: "#64748b", fontSize: 12 }}>
              {row.description}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Result",
      key: "result",
      width: 150,
      render: (_, row) =>
        canEdit ? (
          <Select
            style={{ width: "100%" }}
            disabled={saving || loading}
            value={draft[row.id]?.result ?? row.result}
            options={[
              { value: "pending", label: "Pending", disabled: true },
              { value: "passed", label: "Passed" },
              { value: "failed", label: "Failed" },
            ]}
            onChange={(value) => change(row, "result", value)}
          />
        ) : (
          statusTag(row.result, row.result_name)
        ),
    },
    {
      title: "Remarks",
      key: "remarks",
      width: 300,
      render: (_, row) =>
        canEdit ? (
          <Input.TextArea
            autoSize={{ minRows: 1, maxRows: 4 }}
            disabled={saving || loading}
            value={draft[row.id]?.remarks ?? row.remarks ?? ""}
            placeholder="Enter remarks"
            onChange={(e) => change(row, "remarks", e.target.value)}
          />
        ) : (
          label(row.remarks)
        ),
    },
    col("Checked by", "checked_by_name"),
    dateCol("Checked at", "checked_at"),
  ];
  return (
    <Space orientation="vertical" style={{ width: "100%" }} size={12}>
      {editable && !canEdit && (
        <Alert
          type="warning"
          showIcon
          title="Checklist save service is not configured."
        />
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          action={
            <IconAction
              disabled={saving}
              onClick={() => setRetry((v) => v + 1)}
            >
              Reload
            </IconAction>
          }
        />
      )}
      <RecordTable columns={columns} rows={rows} loading={loading} />
      {canEdit && (
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <IconAction
            type="primary"
            loading={saving}
            disabled={loading || !rows.length || !Object.keys(draft).length}
            onClick={save}
          >
            Save Checklist
          </IconAction>
        </div>
      )}
    </Space>
  );
}

function QualityTestRecords({
  loader,
  saver,
  checklistLoader,
  id,
  editable,
  refresh,
  onSave,
  setBusy,
  actionLock,
}) {
  const [rows, setRows] = useState([]);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [formError, setFormError] = useState("");
  const [requirements, setRequirements] = useState([]);
  const [checklistLoading, setChecklistLoading] = useState(false);
  const [checklistError, setChecklistError] = useState("");
  const [form] = Form.useForm();
  const { showSuccess, showError } = useNotification();
  const canEdit = editable && allowed && typeof saver === "function";

  useEffect(() => {
    if (!id || typeof loader !== "function") return;
    let active = true;
    setLoading(true);
    setAllowed(false);
    setError("");
    setRows([]);
    Promise.resolve()
      .then(() => loader(id))
      .then((data) => {
        if (!active) return;
        const records = Array.isArray(data) ? data : data?.results;
        if (
          !Array.isArray(records) ||
          data?.next ||
          (data?.count != null && Number(data.count) > records.length)
        ) {
          throw new Error(
            "Quality test API must return all tests for the selected work.",
          );
        }
        setRows(records);
        setAllowed(data?.can_edit === true);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loader, id, refresh, retry]);

  useEffect(() => {
    if (!editing || typeof checklistLoader !== "function") return;
    let active = true;
    setChecklistLoading(true);
    setChecklistError("");
    Promise.resolve()
      .then(() => checklistLoader(id))
      .then((data) => {
        const records = Array.isArray(data) ? data : data?.results;
        if (!Array.isArray(records))
          throw new Error("Unexpected checklist response format.");
        if (active) setRequirements(records);
      })
      .catch((e) => {
        if (active) setChecklistError(errorText(e));
      })
      .finally(() => {
        if (active) setChecklistLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editing, checklistLoader, id]);

  const openForm = (record = {}) => {
    if (!canEdit || loading || actionLock.current) return;
    actionLock.current = true;
    setBusy("qualityTestForm");
    setFormError("");
    setRequirements([]);
    setChecklistError("");
    form.resetFields();
    form.setFieldsValue({
      checklist_response: record.checklist_response ?? null,
      test_name: record.test_name ?? "",
      test_method: record.test_method ?? "",
      test_subject: record.test_subject ?? "",
      measured_value: record.measured_value ?? null,
      minimum_value: record.minimum_value ?? null,
      maximum_value: record.maximum_value ?? null,
      unit: record.unit ?? "",
      result: record.result ?? "pending",
      remarks: record.remarks ?? "",
    });
    setEditing(record);
  };
  const closeForm = () => {
    if (saving) return;
    setEditing(null);
    setFormError("");
    actionLock.current = false;
    setBusy("");
  };
  const submit = async (values) => {
    if (!editing || !canEdit || saveLock.current) return;
    const payload = {
      ...(editing.id ? { id: editing.id } : {}),
      checklist_response: values.checklist_response ?? null,
      test_name: values.test_name.trim(),
      test_method: values.test_method?.trim() || null,
      test_subject: values.test_subject?.trim() || null,
      measured_value: values.measured_value ?? null,
      minimum_value: values.minimum_value ?? null,
      maximum_value: values.maximum_value ?? null,
      unit: values.unit?.trim() || null,
      result: values.result,
      remarks: values.remarks?.trim() || null,
    };
    const {
      measured_value: m,
      minimum_value: min,
      maximum_value: max,
      result,
    } = payload;
    let message = "";
    if (min != null && max != null && Number(min) > Number(max))
      message = "Maximum must be greater than or equal to minimum.";
    else if (result !== "pending" && (min != null || max != null) && m == null)
      message = "Enter the measured value.";
    else if (m != null && !payload.unit)
      message = "Enter the measurement unit.";
    else if (
      result === "pass" &&
      m != null &&
      ((min != null && Number(m) < Number(min)) ||
        (max != null && Number(m) > Number(max)))
    )
      message = "A test outside the specified limits cannot pass.";
    else if (result === "fail" && !payload.remarks)
      message = "Enter remarks for the failed test.";
    if (message) {
      setFormError(message);
      return;
    }
    saveLock.current = true;
    setSaving(true);
    setFormError("");
    try {
      const response = await saver(id, payload);
      setEditing(null);
      showSuccess(
        "Quality test saved",
        response?.message || "Quality test saved successfully.",
      );
      onSave();
    } catch (e) {
      const data = e?.response?.data;
      const message =
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([key, value]) =>
                  `${label(key)}: ${Array.isArray(value) ? value.join(" ") : typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : errorText(e);
      setFormError(message);
      showError("Unable to save quality test", message);
      return;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
    actionLock.current = false;
    setBusy("");
  };
  if (!id) return <Empty description="Select a work first." />;
  if (typeof loader !== "function")
    return (
      <Alert
        type="warning"
        showIcon
        title="Quality test loader is not configured."
      />
    );
  const columns = [
    ...QUALITY.tests.columns,
    col("Checklist", "checklist_requirement"),
  ];
  if (canEdit)
    columns.push({
      title: "Action",
      key: "manage",
      render: (_, record) => (
        <IconAction
          iconOnly
          size="small"
          disabled={loading || Boolean(editing)}
          onClick={() => openForm(record)}
        >
          Edit test
        </IconAction>
      ),
    });
  const options = requirements.map((r) => ({
    value: r.id,
    label: r.requirement,
  }));
  if (
    editing?.checklist_response &&
    !options.some((r) => r.value === editing.checklist_response)
  )
    options.push({
      value: editing.checklist_response,
      label: editing.checklist_requirement || "Current checklist requirement",
    });
  return (
    <Space orientation="vertical" size={12} style={{ width: "100%" }}>
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          action={
            <IconAction onClick={() => setRetry((v) => v + 1)}>
              Retry
            </IconAction>
          }
        />
      )}
      {editable && typeof saver !== "function" && (
        <Alert
          type="warning"
          showIcon
          title="Quality test save service is not configured."
        />
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Space wrap>
          <Tag>Total: {rows.length}</Tag>
          <Tag color="gold">
            Pending: {rows.filter((r) => r.result === "pending").length}
          </Tag>
          <Tag color="green">
            Passed: {rows.filter((r) => r.result === "pass").length}
          </Tag>
          <Tag color="red">
            Failed: {rows.filter((r) => r.result === "fail").length}
          </Tag>
        </Space>
        {canEdit && (
          <IconAction
            type="primary"
            disabled={loading || Boolean(editing)}
            onClick={() => openForm()}
          >
            Add quality test
          </IconAction>
        )}
      </div>
      <RecordTable
        columns={columns}
        rows={rows}
        loading={loading}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />
      <Modal
        forceRender
        open={Boolean(editing)}
        centered
        width={720}
        className="ird-request-action-modal"
        title={editing?.id ? "Edit Quality Test" : "Add Quality Test"}
        onCancel={closeForm}
        onOk={() => form.submit()}
        okText={"Save Test"}
        cancelText="Cancel"
        confirmLoading={saving}
        closable={!saving}
        keyboard={!saving}
        mask={{ closable: false }}
        cancelButtonProps={{
          icon: <CloseOutlined />,
          "aria-label": "Cancel",
          disabled: saving,
        }}
        okButtonProps={{
          icon: actionIcon("Save Test"),
          "aria-label": "Confirm",
          disabled: !canEdit || saving,
        }}
      >
        {formError && (
          <Alert
            type="error"
            showIcon
            title={formError}
            style={{ marginBottom: 12 }}
          />
        )}
        {checklistError && (
          <Alert
            type="warning"
            showIcon
            title={checklistError}
            style={{ marginBottom: 12 }}
          />
        )}
        <Form form={form} layout="vertical" onFinish={submit} disabled={saving}>
          <Form.Item
            name="checklist_response"
            label="Checklist requirement (optional)"
          >
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              loading={checklistLoading}
              options={options}
              placeholder="Select checklist requirement"
            />
          </Form.Item>
          <Form.Item
            name="test_name"
            label="Test name"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Enter the test name.",
              },
            ]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="test_method" label="Test method">
                <Input maxLength={255} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="test_subject" label="Test subject">
                <Input maxLength={255} />
              </Form.Item>
            </Col>
            {[
              ["measured_value", "Measured value"],
              ["minimum_value", "Minimum value"],
              ["maximum_value", "Maximum value"],
            ].map(([name, title]) => (
              <Col xs={24} sm={12} key={name}>
                <Form.Item name={name} label={title}>
                  <InputNumber
                    stringMode
                    precision={4}
                    style={{ width: "100%" }}
                  />
                </Form.Item>
              </Col>
            ))}
            <Col xs={24} sm={12}>
              <Form.Item name="unit" label="Unit">
                <Input maxLength={50} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="result" label="Result" rules={[{ required: true }]}>
            <Select
              options={[
                {
                  value: "pending",
                  label: "Pending",
                  disabled: Boolean(
                    editing?.id && editing.result !== "pending",
                  ),
                },
                { value: "pass", label: "Pass" },
                { value: "fail", label: "Fail" },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="remarks"
            label="Remarks"
            dependencies={["result"]}
            rules={[
              ({ getFieldValue }) => ({
                validator: (_, value) =>
                  getFieldValue("result") !== "fail" || value?.trim()
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error("Enter remarks for the failed test."),
                      ),
              }),
            ]}
          >
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

function DefectRecords({
  loader,
  saver,
  checklistLoader,
  closer,
  reopener,
  mode,
  inspectionStatus,
  workStatus,
  id,
  editable,
  refresh,
  onSave,
  setBusy,
  actionLock,
}) {
  const [rows, setRows] = useState([]);
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [formError, setFormError] = useState("");
  const [requirements, setRequirements] = useState([]);
  const [checklistLoading, setChecklistLoading] = useState(false);
  const [checklistError, setChecklistError] = useState("");
  const [form] = Form.useForm();
  const { showSuccess, showError } = useNotification();
  const canEdit = editable && allowed && typeof saver === "function";

  const [verification, setVerification] = useState(null);
  const [verificationError, setVerificationError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verificationForm] = Form.useForm();
  const verificationLock = useRef(false);
  const canVerify =
    mode === "cm" &&
    ["in_progress", "completed", "closed"].includes(inspectionStatus) &&
    workStatus !== "approved";
  const openVerification = (kind, record) => {
    if (
      !canVerify ||
      loading ||
      error ||
      actionLock.current ||
      record.status !== "resolved"
    )
      return;
    if (typeof (kind === "close" ? closer : reopener) !== "function") return;
    actionLock.current = true;
    setBusy("defectVerification");
    verificationForm.resetFields();
    setVerificationError("");
    setVerification({ kind, record });
  };
  const closeVerification = () => {
    if (verificationLock.current) return;
    setVerification(null);
    setVerificationError("");
    actionLock.current = false;
    setBusy("");
  };
  const submitVerification = async (values) => {
    if (!verification || !canVerify || verificationLock.current) return;
    const { kind, record } = verification;
    const service = kind === "close" ? closer : reopener;
    if (
      typeof service !== "function" ||
      !rows.some((r) => r.id === record.id && r.status === "resolved")
    )
      return;
    verificationLock.current = true;
    setVerifying(true);
    setVerificationError("");
    let response;
    try {
      response = await service(record.id, {
        closure_remarks: values.closure_remarks.trim(),
      });
    } catch (e) {
      const message = errorText(e);
      setVerificationError(message);
      showError("Unable to verify defect", message);
      return;
    } finally {
      verificationLock.current = false;
      setVerifying(false);
    }
    closeVerification();
    showSuccess(
      "Defect updated",
      response?.message || "Defect updated successfully.",
    );
    onSave();
  };

  useEffect(() => {
    if (!id || typeof loader !== "function") return;
    let active = true;
    setLoading(true);
    setAllowed(false);
    setError("");
    setRows([]);
    Promise.resolve()
      .then(() => loader(id))
      .then((data) => {
        if (!active) return;
        const records = Array.isArray(data) ? data : data?.results;
        if (
          !Array.isArray(records) ||
          data?.next ||
          (data?.count != null && Number(data.count) > records.length)
        ) {
          throw new Error(
            "Defect API must return all defects for the selected work.",
          );
        }
        setRows(records);
        setAllowed(data?.can_edit === true);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loader, id, refresh, retry]);

  useEffect(() => {
    if (!editing || typeof checklistLoader !== "function") return;
    let active = true;
    setChecklistLoading(true);
    setChecklistError("");
    Promise.resolve()
      .then(() => checklistLoader(id))
      .then((data) => {
        const records = Array.isArray(data) ? data : data?.results;
        if (!Array.isArray(records))
          throw new Error("Unexpected checklist response format.");
        if (active) setRequirements(records);
      })
      .catch((e) => {
        if (active) setChecklistError(errorText(e));
      })
      .finally(() => {
        if (active) setChecklistLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editing, checklistLoader, id]);

  const openForm = (record = {}) => {
    if (!canEdit || loading || actionLock.current) return;
    actionLock.current = true;
    setBusy("defectForm");
    setFormError("");
    setRequirements([]);
    setChecklistError("");
    form.resetFields();
    form.setFieldsValue({
      checklist_response: record.checklist_response ?? null,
      title: record.title ?? "",
      description: record.description ?? "",
      affected_item: record.affected_item ?? "",
      severity: record.severity ?? "minor",
      due_date: record.due_date ? dayjs(record.due_date) : null,
    });
    setEditing(record);
  };
  const closeForm = () => {
    if (saving) return;
    setEditing(null);
    setFormError("");
    actionLock.current = false;
    setBusy("");
  };
  const submit = async (values) => {
    if (!editing || !canEdit || saveLock.current) return;
    const payload = {
      ...(editing.id ? { id: editing.id } : {}),
      checklist_response: values.checklist_response ?? null,
      title: values.title.trim(),
      description: values.description.trim(),
      affected_item: values.affected_item?.trim() || null,
      severity: values.severity,
      due_date: values.due_date?.format("YYYY-MM-DD") || null,
    };
    saveLock.current = true;
    setSaving(true);
    setFormError("");
    try {
      const response = await saver(id, payload);
      setEditing(null);
      showSuccess(
        "Defect saved",
        response?.message || "Defect saved successfully.",
      );
      onSave();
    } catch (e) {
      const data = e?.response?.data;
      const message =
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([key, value]) =>
                  `${label(key)}: ${Array.isArray(value) ? value.join(" ") : typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : errorText(e);
      setFormError(message);
      showError("Unable to save defect", message);
      return;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
    actionLock.current = false;
    setBusy("");
  };
  if (!id) return <Empty description="Select a work first." />;
  if (typeof loader !== "function")
    return (
      <Alert type="warning" showIcon title="Defect loader is not configured." />
    );
  const columns = [
    ...QUALITY.defects.columns,
    col("Affected item", "affected_item"),
    col("Checklist", "checklist_requirement"),
  ];
  if (canEdit || canVerify)
    columns.push({
      title: "Action",
      key: "manage",
      render: (_, record) =>
        record.status === "open" && canEdit ? (
          <IconAction
            iconOnly
            size="small"
            disabled={loading || !!editing || !!verification}
            onClick={() => openForm(record)}
          >
            Edit defect
          </IconAction>
        ) : record.status === "resolved" && canVerify ? (
          <Space wrap>
            <IconAction
              iconOnly
              size="small"
              type="primary"
              disabled={
                loading ||
                !!error ||
                !!verification ||
                !!editing ||
                typeof closer !== "function"
              }
              onClick={() => openVerification("close", record)}
            >
              Close defect
            </IconAction>
            <IconAction
              iconOnly
              size="small"
              danger
              disabled={
                loading ||
                !!error ||
                !!verification ||
                !!editing ||
                typeof reopener !== "function"
              }
              onClick={() => openVerification("reopen", record)}
            >
              Reopen defect
            </IconAction>
          </Space>
        ) : null,
    });
  const options = requirements.map((r) => ({
    value: r.id,
    label: r.requirement,
  }));
  if (
    editing?.checklist_response &&
    !options.some((r) => r.value === editing.checklist_response)
  )
    options.push({
      value: editing.checklist_response,
      label: editing.checklist_requirement || "Current checklist requirement",
    });
  return (
    <Space orientation="vertical" size={12} style={{ width: "100%" }}>
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          action={
            <IconAction onClick={() => setRetry((v) => v + 1)}>
              Retry
            </IconAction>
          }
        />
      )}
      {editable && typeof saver !== "function" && (
        <Alert
          type="warning"
          showIcon
          title="Defect save service is not configured."
        />
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Space wrap>
          <Tag>Total: {rows.length}</Tag>
          <Tag color="gold">
            Open: {rows.filter((r) => r.status === "open").length}
          </Tag>
          <Tag color="green">
            Closed: {rows.filter((r) => r.status === "closed").length}
          </Tag>
          <Tag color="red">
            Resolved: {rows.filter((r) => r.status === "resolved").length}
          </Tag>
        </Space>
        {canEdit && (
          <IconAction
            type="primary"
            disabled={loading || Boolean(editing)}
            onClick={() => openForm()}
          >
            Add defect
          </IconAction>
        )}
      </div>
      <RecordTable
        columns={columns}
        rows={rows}
        loading={loading}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />
      <Modal
        forceRender
        open={Boolean(editing)}
        centered
        width={720}
        className="ird-request-action-modal"
        title={editing?.id ? "Edit Defect" : "Add Defect"}
        onCancel={closeForm}
        onOk={() => form.submit()}
        okText={"Save Defect"}
        cancelText="Cancel"
        confirmLoading={saving}
        closable={!saving}
        keyboard={!saving}
        mask={{ closable: false }}
        cancelButtonProps={{
          icon: <CloseOutlined />,
          "aria-label": "Cancel",
          disabled: saving,
        }}
        okButtonProps={{
          icon: actionIcon("Save Defect"),
          "aria-label": "Confirm",
          disabled: !canEdit || saving,
        }}
      >
        {formError && (
          <Alert
            type="error"
            showIcon
            title={formError}
            style={{ marginBottom: 12 }}
          />
        )}
        {checklistError && (
          <Alert
            type="warning"
            showIcon
            title={checklistError}
            style={{ marginBottom: 12 }}
          />
        )}
        <Form form={form} layout="vertical" onFinish={submit} disabled={saving}>
          <Form.Item
            name="checklist_response"
            label="Checklist requirement (optional)"
          >
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              loading={checklistLoading}
              options={options}
              placeholder="Select checklist requirement"
            />
          </Form.Item>
          <Form.Item
            name="title"
            label="Defect title"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Enter the defect title.",
              },
            ]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="affected_item" label="Affected item">
            <Input
              maxLength={255}
              placeholder="Pole number, transformer or location"
            />
          </Form.Item>
          <Form.Item
            name="description"
            label="Description"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Enter the defect description.",
              },
            ]}
          >
            <Input.TextArea rows={4} />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="severity"
                label="Severity"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: "minor", label: "Minor" },
                    { value: "major", label: "Major" },
                    { value: "critical", label: "Critical" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="due_date" label="Correction deadline (optional)">
                <DatePicker
                  style={{ width: "100%" }}
                  format="DD MMM YYYY"
                  disabledDate={(current) =>
                    current &&
                    current.isBefore(dayjs(), "day") &&
                    !(
                      editing?.due_date &&
                      current.isSame(dayjs(editing.due_date), "day")
                    )
                  }
                />
              </Form.Item>
            </Col>
          </Row>
          <Alert
            type="info"
            showIcon
            title="New defects are recorded as Open. Saving a corrective action resolves the defect for CM verification."
          />
        </Form>
      </Modal>
      <Modal
        forceRender
        open={!!verification}
        centered
        width={720}
        className="ird-request-action-modal"
        title={
          verification?.kind === "reopen" ? "Reopen Defect" : "Close Defect"
        }
        onCancel={closeVerification}
        onOk={() => verificationForm.submit()}
        okText={
          verification?.kind === "reopen" ? "Reopen Defect" : "Close Defect"
        }
        cancelText="Cancel"
        confirmLoading={verifying}
        closable={!verifying}
        keyboard={!verifying}
        mask={{ closable: false }}
        cancelButtonProps={{
          icon: <CloseOutlined />,
          "aria-label": "Cancel",
          disabled: verifying,
        }}
        okButtonProps={{
          icon: actionIcon(
            verification?.kind === "reopen" ? "Reopen Defect" : "Close Defect",
          ),
          "aria-label": "Confirm",
          danger: verification?.kind === "reopen",
          disabled: verifying || !canVerify,
        }}
      >
        {verificationError && (
          <Alert
            type="error"
            showIcon
            title={verificationError}
            style={{ marginBottom: 12 }}
          />
        )}
        <Alert
          type="info"
          showIcon
          title={verification?.record?.title}
          description={
            verification?.kind === "reopen"
              ? "The contractor must submit a new corrective action."
              : "Confirm that the corrective work has been verified."
          }
          style={{ marginBottom: 12 }}
        />
        <Form
          form={verificationForm}
          layout="vertical"
          onFinish={submitVerification}
          disabled={verifying}
        >
          <Form.Item
            name="closure_remarks"
            label={
              verification?.kind === "reopen"
                ? "Reason for reopening"
                : "Verification remarks"
            }
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Enter verification remarks.",
              },
            ]}
          >
            <Input.TextArea rows={4} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

function EvidenceRecords({
  inspection,
  id,
  items,
  isCM,
  loaders,
  refresh,
  onSave,
  actionLock,
  setBusy,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [file, setFile] = useState(null);
  const [targets, setTargets] = useState([]);
  const [targetLoading, setTargetLoading] = useState(false);
  const [targetError, setTargetError] = useState("");
  const [reading, setReading] = useState(null);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    const url = preview?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [preview]);
  const [form] = Form.useForm();
  const lock = useRef(false);
  const { showSuccess, showError } = useNotification();
  const category = Form.useWatch("category", form) || "general";
  const itemId = Form.useWatch("inspection_item", form);
  const physical = inspection.status === "in_progress";
  const verification = ["completed", "closed"].includes(inspection.status);
  const canAdd =
    isCM &&
    (physical || verification) &&
    typeof loaders.saveEvidence === "function";
  const eligible = items.filter((i) =>
    physical
      ? i.is_active && i.work?.status === "under_inspection"
      : i.work?.status !== "approved",
  );
  const categories = physical
    ? ["general", "work", "quality_test", "defect", "corrective_action"]
    : ["defect", "corrective_action"];
  const names = {
    general: "General inspection",
    work: "Inspection work",
    quality_test: "Quality test",
    defect: "Defect",
    corrective_action: "Corrective action",
  };
  const targetLoader =
    category === "quality_test"
      ? loaders.tests
      : category === "defect"
        ? loaders.defects
        : category === "corrective_action"
          ? loaders.corrections
          : null;
  const specific = ["quality_test", "defect", "corrective_action"].includes(
    category,
  );
  const loader = loaders.evidence;
  useEffect(() => {
    if (!id || typeof loader !== "function") {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    Promise.resolve()
      .then(() => loader(id))
      .then((data) => {
        const records = Array.isArray(data) ? data : data?.results;
        if (
          !Array.isArray(records) ||
          data?.next ||
          Number(data?.count ?? records?.length) > records?.length
        )
          throw new Error("Evidence API must return all evidence records.");
        if (active) setRows(records);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, loader, refresh, retry]);
  useEffect(() => {
    setTargets([]);
    setTargetError("");
    setTargetLoading(false);
    if (!open || !specific || !itemId) return;
    if (typeof targetLoader !== "function") {
      setTargetError("Related record loader is not configured.");
      return;
    }
    let active = true;
    setTargetLoading(true);
    Promise.resolve()
      .then(() => targetLoader(itemId))
      .then((data) => {
        let records = Array.isArray(data) ? data : data?.results;
        if (
          !Array.isArray(records) ||
          data?.next ||
          Number(data?.count ?? records?.length) > records?.length
        )
          throw new Error("Unable to load all related records.");
        if (verification)
          records = records.filter((r) =>
            category === "defect"
              ? r.status === "resolved"
              : (data?.defects || []).some(
                  (d) => d.id === r.defect && d.status === "resolved",
                ),
          );
        if (active) setTargets(records);
      })
      .catch((e) => {
        if (active) setTargetError(errorText(e));
      })
      .finally(() => {
        if (active) setTargetLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, specific, itemId, category, targetLoader, verification]);
  const start = () => {
    if (!canAdd || actionLock.current) return;
    actionLock.current = true;
    setBusy("evidenceForm");
    form.resetFields();
    form.setFieldsValue({ category: physical ? "general" : "defect" });
    setFile(null);
    setFormError("");
    setOpen(true);
  };
  const close = () => {
    if (lock.current) return;
    setOpen(false);
    setFile(null);
    setFormError("");
    actionLock.current = false;
    setBusy("");
  };
  const fileType = (f) =>
    /\.pdf$/i.test(f.name)
      ? "pdf"
      : /\.jpe?g$/i.test(f.name)
        ? "jpeg"
        : /\.png$/i.test(f.name)
          ? "png"
          : null;
  const submit = async (values) => {
    if (!open || !canAdd || lock.current) return;
    if (
      !file ||
      !fileType(file) ||
      !file.size ||
      file.size > 10 * 1024 * 1024 ||
      file.name.length > 255
    ) {
      setFormError(
        "Select a valid PDF, JPEG or PNG file up to 10 MB with a filename up to 255 characters.",
      );
      return;
    }
    if (
      !categories.includes(values.category) ||
      (values.category !== "general" &&
        !eligible.some((i) => i.id === values.inspection_item)) ||
      (specific && !targets.some((t) => t.id === values.target))
    ) {
      setFormError("Select a valid evidence category and related record.");
      return;
    }
    lock.current = true;
    setSaving(true);
    setFormError("");
    try {
      const document = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Unable to read file."));
        reader.onabort = () => reject(new Error("File reading cancelled."));
        reader.readAsDataURL(file);
      });
      const type = fileType(file);
      const mime = type === "pdf" ? "application/pdf" : `image/${type}`;
      const response = await loaders.saveEvidence(id, {
        filename: file.name,
        file_type: type,
        document: `data:${mime};base64,${document.split(",")[1]}`,
        description: values.description?.trim() || null,
        inspection_item:
          values.category === "general" ? null : values.inspection_item,
        ...(specific ? { [values.category]: values.target } : {}),
      });
      lock.current = false;
      close();
      showSuccess(
        "Evidence uploaded",
        response?.message || "Inspection evidence uploaded successfully.",
      );
      onSave();
    } catch (e) {
      const data = e?.response?.data;
      const message =
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([k, v]) =>
                  `${label(k)}: ${Array.isArray(v) ? v.join(" ") : JSON.stringify(v)}`,
              )
              .join("; ")
          : errorText(e);
      setFormError(message);
      showError("Unable to upload evidence", message);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };
  const readEvidence = async (record, kind) => {
    if (actionLock.current || typeof loaders.evidenceDetail !== "function")
      return;
    actionLock.current = true;
    setBusy("evidenceRead");
    setReading({ id: record.id, kind });
    try {
      const data = await loaders.evidenceDetail(record.id);
      if (typeof data?.document !== "string" || !data.document)
        throw new Error("Evidence document is unavailable.");
      const mime = {
        pdf: "application/pdf",
        jpeg: "image/jpeg",
        png: "image/png",
      }[data.file_type];
      if (!mime) throw new Error("Unsupported evidence format.");
      const raw = atob(
        data.document.startsWith("data:")
          ? data.document.split(",")[1]
          : data.document,
      );
      const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      if (kind === "preview") {
        setPreview({ url, mime, filename: data.filename || record.filename });
        return;
      }
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename || record.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      showError(`Unable to ${kind} evidence`, errorText(e));
    } finally {
      actionLock.current = false;
      setBusy("");
      setReading(null);
    }
  };
  const columns = [
    referenceCol("Filename", "filename"),
    col(
      "Category",
      "inspection_item",
      (_, r) =>
        names[
          r.corrective_action
            ? "corrective_action"
            : r.defect
              ? "defect"
              : r.quality_test
                ? "quality_test"
                : r.inspection_item
                  ? "work"
                  : "general"
        ],
    ),
    col("Work", "inspection_item", (v) =>
      items.find((i) => i.id === v)
        ? workLabel(items.find((i) => i.id === v))
        : "—",
    ),
    referenceCol("Defect reference", "defect_reference_number"),
    col("Quality test", "quality_test_name"),
    col("Corrective action", "corrective_action_description"),
    ...QUALITY.evidence.columns.slice(1),
    {
      title: "Action",
      key: "action",
      render: (_, r) => (
        <Space size={4}>
          {["preview", "download"].map((kind) => (
            <IconAction
              iconOnly
              key={kind}
              size="small"
              disabled={
                !!reading ||
                open ||
                typeof loaders.evidenceDetail !== "function"
              }
              loading={reading?.id === r.id && reading?.kind === kind}
              onClick={() => readEvidence(r, kind)}
            >
              {kind === "preview" ? "Preview evidence" : "Download evidence"}
            </IconAction>
          ))}
        </Space>
      ),
    },
  ];
  return (
    <Space orientation="vertical" size={12} style={{ width: "100%" }}>
      {typeof loader !== "function" && (
        <Alert
          type="warning"
          showIcon
          title="Evidence loader is not configured."
        />
      )}
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          action={
            <IconAction onClick={() => setRetry((v) => v + 1)}>
              Retry
            </IconAction>
          }
        />
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <Space wrap>
          <Tag>Total: {rows.length}</Tag>
          <Tag>PDF: {rows.filter((r) => r.file_type === "pdf").length}</Tag>
          <Tag>
            Images:{" "}
            {rows.filter((r) => ["jpeg", "png"].includes(r.file_type)).length}
          </Tag>
        </Space>
        {canAdd && (
          <IconAction
            type="primary"
            disabled={loading || open || !!reading}
            onClick={start}
          >
            Upload evidence
          </IconAction>
        )}
      </div>
      <RecordTable
        columns={columns}
        rows={rows}
        loading={loading}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />
      <Modal
        open={!!preview}
        centered
        width={1000}
        title={referenceText(preview?.filename, 650)}
        onCancel={() => setPreview(null)}
        footer={<IconAction onClick={() => setPreview(null)}>Close</IconAction>}
      >
        {preview &&
          (preview.mime === "application/pdf" ? (
            <iframe
              title={preview.filename}
              src={preview.url}
              style={{ width: "100%", height: "70vh", border: 0 }}
            />
          ) : (
            <div style={{ textAlign: "center" }}>
              <img
                src={preview.url}
                alt={preview.filename}
                style={{
                  maxWidth: "100%",
                  maxHeight: "70vh",
                  objectFit: "contain",
                }}
              />
            </div>
          ))}
      </Modal>
      <Modal
        forceRender
        open={open}
        centered
        width={720}
        className="ird-request-action-modal"
        title="Upload Inspection Evidence"
        onCancel={close}
        onOk={() => form.submit()}
        okText={"Upload Evidence"}
        cancelText="Cancel"
        confirmLoading={saving}
        closable={!saving}
        keyboard={!saving}
        mask={{ closable: false }}
        cancelButtonProps={{
          icon: <CloseOutlined />,
          "aria-label": "Cancel",
          disabled: saving,
        }}
        okButtonProps={{
          icon: actionIcon("Upload Evidence"),
          "aria-label": "Confirm",
          disabled: !canAdd || saving || targetLoading || !!targetError,
        }}
      >
        {formError && (
          <Alert
            type="error"
            showIcon
            title={formError}
            style={{ marginBottom: 12 }}
          />
        )}
        {targetError && (
          <Alert
            type="error"
            showIcon
            title={targetError}
            style={{ marginBottom: 12 }}
          />
        )}
        <Form form={form} layout="vertical" onFinish={submit} disabled={saving}>
          <Form.Item
            name="category"
            label="Evidence category"
            rules={[{ required: true }]}
          >
            <Select
              options={categories.map((v) => ({ value: v, label: names[v] }))}
              onChange={() => {
                form.setFieldsValue({
                  inspection_item: undefined,
                  target: undefined,
                });
                setTargets([]);
              }}
            />
          </Form.Item>
          {category !== "general" && (
            <Form.Item
              name="inspection_item"
              label="Inspection work"
              rules={[{ required: true }]}
              preserve={false}
            >
              <Select
                showSearch
                optionFilterProp="label"
                options={eligible.map((i) => ({
                  value: i.id,
                  label: workLabel(i),
                }))}
                onChange={() => {
                  form.setFieldValue("target", undefined);
                  setTargets([]);
                }}
              />
            </Form.Item>
          )}
          {specific && (
            <Form.Item
              name="target"
              label={names[category]}
              rules={[{ required: true }]}
              preserve={false}
            >
              <Select
                showSearch
                optionFilterProp="label"
                loading={targetLoading}
                disabled={!itemId || targetLoading}
                options={targets.map((r) => ({
                  value: r.id,
                  label:
                    category === "quality_test"
                      ? r.test_name
                      : category === "defect"
                        ? `${r.reference_number} - ${r.title}`
                        : `${r.defect_reference_number || ""} - ${r.description}`,
                }))}
                optionRender={(option) => referenceText(option.label, 420)}
              />
            </Form.Item>
          )}
          <Form.Item label="Evidence document" required>
            <Upload
              accept=".pdf,.jpg,.jpeg,.png"
              maxCount={1}
              fileList={file ? [{ uid: "evidence", name: file.name }] : []}
              beforeUpload={(f) => {
                if (
                  !fileType(f) ||
                  !f.size ||
                  f.size > 10 * 1024 * 1024 ||
                  f.name.length > 255
                ) {
                  setFormError("Select a PDF, JPEG or PNG file up to 10 MB.");
                  return Upload.LIST_IGNORE;
                }
                setFile(f);
                setFormError("");
                return false;
              }}
              onRemove={() => {
                if (saving) return false;
                setFile(null);
                return true;
              }}
              disabled={saving}
            >
              <IconAction>Select file</IconAction>
            </Upload>
            <small>PDF, JPEG or PNG. Maximum 10 MB.</small>
          </Form.Item>
          <Form.Item name="description" label="Description (optional)">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}

function CorrectiveActionRecords({
  loader,
  saver,
  id,
  mode,
  inspectionStatus,
  workStatus,
  refresh,
  onSave,
  setBusy,
  actionLock,
}) {
  const [rows, setRows] = useState([]);
  const [defects, setDefects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [operation, setOperation] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const saveLock = useRef(false);
  const [form] = Form.useForm();
  const { showSuccess, showError } = useNotification();
  const defectId = Form.useWatch("defect", form);
  const allowed =
    ["in_progress", "completed", "closed"].includes(inspectionStatus) &&
    workStatus !== "approved";
  const openDefects = defects.filter((d) => d.status === "open");
  const canAdd =
    mode === "contractor" && allowed && typeof saver === "function";
  const selectedDefect = defects.find((d) => d.id === defectId);

  useEffect(() => {
    if (!id || typeof loader !== "function") return;
    let active = true;
    setLoading(true);
    setError("");
    setRows([]);
    setDefects([]);
    Promise.resolve()
      .then(() => loader(id))
      .then((data) => {
        if (!active) return;
        if (
          !Array.isArray(data?.results) ||
          !Array.isArray(data?.defects) ||
          data.next ||
          Number(data.count ?? data.results.length) > data.results.length
        ) {
          throw new Error(
            "Corrective action API must return all corrections and defects for the selected work.",
          );
        }
        setRows(data.results);
        setDefects(data.defects);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loader, id, refresh, retry]);

  const openForm = (kind, record = null) => {
    if (loading || error || actionLock.current || !allowed) return;
    if (!canAdd || !openDefects.length) return;
    actionLock.current = true;
    setBusy("correctionForm");
    setFormError("");
    form.resetFields();
    form.setFieldsValue({ defect: record?.id, action_date: dayjs() });
    setOperation({ kind, record });
  };
  const closeForm = () => {
    if (saveLock.current) return;
    setOperation(null);
    setFormError("");
    actionLock.current = false;
    setBusy("");
  };
  const submit = async (values) => {
    if (!operation || saveLock.current || !allowed) return;
    if (!canAdd || !openDefects.some((d) => d.id === values.defect)) {
      setFormError("Select an open defect.");
      return;
    }
    saveLock.current = true;
    setSaving(true);
    setFormError("");
    let response;
    try {
      response = await saver(values.defect, {
        description: values.description.trim(),
        action_date: values.action_date.format("YYYY-MM-DD"),
        remarks: values.remarks?.trim() || null,
      });
    } catch (e) {
      const data = e?.response?.data;
      const message =
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([key, value]) =>
                  `${label(key)}: ${Array.isArray(value) ? value.join(" ") : typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : errorText(e);
      setFormError(message);
      showError("Unable to update corrective action", message);
      return;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
    closeForm();
    showSuccess(
      "Quality records updated",
      response?.message || "Saved successfully.",
    );
    onSave();
  };
  if (!id) return <Empty description="Select a work first." />;
  if (typeof loader !== "function")
    return (
      <Alert
        type="warning"
        showIcon
        title="Corrective action loader is not configured."
      />
    );
  const columns = [
    ...QUALITY.corrections.columns,
    col("Defect title", "defect_title"),
    statusCol("Defect status", "defect_status"),
    col("Evidence", "total_evidence"),
  ];
  return (
    <Space orientation="vertical" size={12} style={{ width: "100%" }}>
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          action={
            <IconAction onClick={() => setRetry((v) => v + 1)}>
              Retry
            </IconAction>
          }
        />
      )}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <Space wrap>
          <Tag>Corrective actions: {rows.length}</Tag>
          <Tag color="red">Open: {openDefects.length}</Tag>
          <Tag color="cyan">
            Resolved: {defects.filter((d) => d.status === "resolved").length}
          </Tag>
          <Tag color="green">
            Closed: {defects.filter((d) => d.status === "closed").length}
          </Tag>
        </Space>
        {canAdd && (
          <IconAction
            type="primary"
            disabled={loading || !!error || !!operation || !openDefects.length}
            onClick={() => openForm("add")}
          >
            Add corrective action
          </IconAction>
        )}
      </div>
      <RecordTable
        columns={columns}
        rows={rows}
        loading={loading}
        pagination={{ pageSize: 10, showSizeChanger: true }}
      />
      <Modal
        forceRender
        open={!!operation}
        centered
        width={720}
        className="ird-request-action-modal"
        title="Add Corrective Action"
        onCancel={closeForm}
        onOk={() => form.submit()}
        okText={"Save Corrective Action"}
        cancelText="Cancel"
        confirmLoading={saving}
        closable={!saving}
        keyboard={!saving}
        mask={{ closable: false }}
        cancelButtonProps={{
          icon: <CloseOutlined />,
          "aria-label": "Cancel",
          disabled: saving,
        }}
        okButtonProps={{
          icon: actionIcon("Save Corrective Action"),
          "aria-label": "Confirm",
          disabled: saving,
        }}
      >
        {formError && (
          <Alert
            type="error"
            showIcon
            title={formError}
            style={{ marginBottom: 12 }}
          />
        )}
        <Form form={form} layout="vertical" onFinish={submit} disabled={saving}>
          <>
            <Form.Item
              name="defect"
              label="Defect"
              rules={[{ required: true, message: "Select an open defect." }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Select an open defect"
                optionRender={(option) => referenceText(option.label, 560)}
                options={openDefects.map((d) => ({
                  value: d.id,
                  label: `${d.reference_number} — ${d.title}`,
                }))}
              />
            </Form.Item>
            {selectedDefect && (
              <Alert
                type="info"
                showIcon
                title={selectedDefect.title}
                description={selectedDefect.description}
                style={{ marginBottom: 12 }}
              />
            )}
            <Form.Item
              name="description"
              label="Corrective action description"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Describe the correction performed.",
                },
              ]}
            >
              <Input.TextArea rows={4} />
            </Form.Item>
            <Form.Item
              name="action_date"
              label="Action date"
              dependencies={["defect"]}
              rules={[
                { required: true },
                {
                  validator: (_, value) =>
                    !value ||
                    (!value.isAfter(dayjs(), "day") &&
                      (!selectedDefect?.identified_at ||
                        !value.isBefore(
                          dayjs(selectedDefect.identified_at),
                          "day",
                        )))
                      ? Promise.resolve()
                      : Promise.reject(
                          new Error(
                            "Select a date between defect identification and today.",
                          ),
                        ),
                },
              ]}
            >
              <DatePicker
                style={{ width: "100%" }}
                format="DD MMM YYYY"
                disabledDate={(current) =>
                  current &&
                  (current.isAfter(dayjs(), "day") ||
                    (selectedDefect?.identified_at &&
                      current.isBefore(
                        dayjs(selectedDefect.identified_at),
                        "day",
                      )))
                }
              />
            </Form.Item>
            <Form.Item name="remarks" label="Remarks (optional)">
              <Input.TextArea rows={3} />
            </Form.Item>
            <Alert
              type="info"
              showIcon
              title="Saving will mark the selected defect as resolved and submit it for CM verification."
            />
          </>
        </Form>
      </Modal>
    </Space>
  );
}

function ContractorRequestAction({ inspection, kind, onClose, onSaved }) {
  const editing = kind === "edit";
  const contractId =
    inspection.contract?.id || inspection.contract || inspection.contract_id;
  const [form] = Form.useForm();
  const [chosen, setChosen] = useState(() =>
    Object.fromEntries(
      (inspection.items || [])
        .filter((i) => i.work?.id)
        .map((i) => [i.work.id, i.work]),
    ),
  );
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const { showSuccess, showError } = useNotification();
  const originalIds = (inspection.items || []).map((i) => i.work?.id);
  const ids = Object.keys(chosen);
  const missingIds = originalIds.some((id) => !id);
  useEffect(() => {
    if (!editing || !contractId) return;
    let active = true;
    setLoading(true);
    setLoadError("");
    setRows([]);
    loadInspectionEligableWorkProgress({
      contractId,
      limit: 8,
      offset: (page - 1) * 8,
      ordering: "-work_date",
      search: query || undefined,
    })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.results;
        if (!Array.isArray(list))
          throw new Error("Unexpected eligible works response.");
        setRows(
          (Array.isArray(data)
            ? list.slice((page - 1) * 8, page * 8)
            : list
          ).filter((r) => ["recorded", "returned"].includes(r.status)),
        );
        setTotal(
          Array.isArray(data) ? list.length : Number(data.count ?? list.length),
        );
      })
      .catch((e) => {
        if (active) setLoadError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editing, contractId, page, query, retry]);
  const columns = [
    col("Work", "progress_type_name", (v, r) => v || label(r.progress_type)),
    col("Location", "location_name"),
    col("Milestone", "milestone_name"),
    col("Work date", "work_date", (v) => date(v)),
    col("Quantity", "completed_quantity", quantity),
    statusCol("Status", "status"),
  ];
  const submit = async (values) => {
    if (lock.current || inspection.status !== "returned") return;
    if (editing && (missingIds || !ids.length)) {
      setError(
        "Select at least one work and ensure all existing work IDs are available.",
      );
      return;
    }
    if (values.preferred_date?.isBefore(dayjs(), "day")) {
      setError("The preferred date cannot be in the past.");
      return;
    }
    lock.current = true;
    setSaving(true);
    setError("");
    let response;
    try {
      const payload = {
        preferred_date: values.preferred_date?.format("YYYY-MM-DD") || null,
        remarks: values.remarks?.trim() || null,
      };
      if (editing) payload.works = ids;
      response = await (
        editing ? updateInspectionRequest : resubmitInspectionRequest
      )(inspection.id, payload);
    } catch (e) {
      const data = e?.response?.data;
      const message =
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([k, v]) =>
                  `${label(k)}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
              )
              .join("; ")
          : errorText(e);
      setError(message);
      showError("Unable to update inspection request", message);
      return;
    } finally {
      lock.current = false;
      setSaving(false);
    }
    showSuccess(
      editing ? "Inspection updated" : "Inspection resubmitted",
      response?.message || "Inspection request saved successfully.",
    );
    onSaved();
  };
  return (
    <Modal
      open
      centered
      width={editing ? 1100 : 620}
      className="ird-request-action-modal"
      title={
        editing ? "Edit Inspection Request" : "Resubmit Inspection Request"
      }
      onCancel={() => {
        if (!lock.current) onClose();
      }}
      onOk={() => form.submit()}
      okText={editing ? "Save Changes" : "Resubmit Request"}
      cancelText="Cancel"
      confirmLoading={saving}
      closable={!saving}
      keyboard={!saving}
      mask={{ closable: false }}
      okButtonProps={{
        icon: editing ? <SaveOutlined /> : <UploadOutlined />,
        disabled: saving || (editing && (missingIds || !ids.length)),
      }}
      cancelButtonProps={{ icon: <CloseOutlined />, disabled: saving }}
    >
      <Space orientation="vertical" size={12} style={{ width: "100%" }}>
        <Alert
          type="warning"
          showIcon
          title="CM return remarks"
          description={inspection.response_remarks || "No remarks provided."}
        />
        <Alert
          type="info"
          showIcon
          title={
            editing
              ? "Saving changes keeps the request returned. Resubmit separately when ready."
              : "Resubmitting sends the request back to the CM for acceptance and scheduling."
          }
        />
        {error && <Alert type="error" showIcon title={error} />}
        <Form
          form={form}
          layout="vertical"
          disabled={saving}
          onFinish={submit}
          initialValues={{
            preferred_date: inspection.preferred_date
              ? dayjs(inspection.preferred_date)
              : null,
            remarks: inspection.remarks || "",
          }}
        >
          <Form.Item
            name="preferred_date"
            label="Preferred inspection date"
            rules={[
              {
                validator: (_, v) =>
                  !v || !v.isBefore(dayjs(), "day")
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error(
                          "Select today or a future date, or clear the date.",
                        ),
                      ),
              },
            ]}
          >
            <DatePicker
              style={{ width: "100%" }}
              format="DD MMM YYYY"
              disabledDate={(v) => v && v.isBefore(dayjs(), "day")}
            />
          </Form.Item>
          <Form.Item name="remarks" label="Request remarks">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
        {editing && (
          <>
            {missingIds && (
              <Alert
                type="error"
                showIcon
                title="Existing work IDs are missing from inspection details."
              />
            )}
            <strong>Selected works ({ids.length})</strong>
            <RecordTable
              rows={Object.values(chosen)}
              columns={[
                ...columns,
                {
                  title: "Action",
                  key: "remove",
                  render: (_, r) => (
                    <IconAction
                      iconOnly
                      danger
                      size="small"
                      icon={<CloseOutlined />}
                      disabled={saving}
                      onClick={() =>
                        setChosen((old) => {
                          const next = { ...old };
                          delete next[r.id];
                          return next;
                        })
                      }
                    >
                      Remove work
                    </IconAction>
                  ),
                },
              ]}
              pagination={{ pageSize: 5 }}
            />
            <Space wrap>
              <Tag color="green">
                Added: {ids.filter((id) => !originalIds.includes(id)).length}
              </Tag>
              <Tag color="red">
                Removed: {originalIds.filter((id) => !ids.includes(id)).length}
              </Tag>
            </Space>
            <strong>Available works</strong>
            {!contractId && (
              <Alert
                type="warning"
                showIcon
                title="Contract ID unavailable. Additional works cannot be loaded."
              />
            )}
            {loadError && (
              <Alert
                type="error"
                showIcon
                title={loadError}
                action={
                  <IconAction
                    disabled={saving}
                    onClick={() => setRetry((v) => v + 1)}
                  >
                    Retry
                  </IconAction>
                }
              />
            )}
            <Input.Search
              allowClear
              value={search}
              disabled={saving || !contractId}
              placeholder="Search available works"
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value) {
                  setQuery("");
                  setPage(1);
                }
              }}
              onSearch={(v) => {
                setQuery(v.trim());
                setPage(1);
              }}
            />
            <RecordTable
              rows={rows}
              loading={loading}
              columns={[
                ...columns,
                {
                  title: "Action",
                  key: "add",
                  render: (_, r) => (
                    <IconAction
                      iconOnly
                      size="small"
                      type="primary"
                      icon={<PlusOutlined />}
                      disabled={saving || Boolean(chosen[r.id])}
                      onClick={() =>
                        setChosen((old) => ({ ...old, [r.id]: r }))
                      }
                    >
                      Add work
                    </IconAction>
                  ),
                },
              ]}
              pagination={{
                current: page,
                pageSize: 8,
                total,
                showSizeChanger: false,
                onChange: setPage,
              }}
            />
          </>
        )}
      </Space>
    </Modal>
  );
}

function InspectionDetail({ id, onClose, loaders, mode, actions, onSuccess }) {
  const [inspection, setInspection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState("overview");
  const [selectedId, setSelectedId] = useState(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    loadInspectionRequestDetail(id)
      .then((data) => {
        if (active) setInspection(data);
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, refresh]);
  const items = Array.isArray(inspection?.items) ? inspection.items : [];
  const selected = items.find((i) => i.id === selectedId) || items[0];
  const isCM = mode === "cm";
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const actionLock = useRef(false);
  const [contractorAction, setContractorAction] = useState(null);
  const canContractorUpdate =
    mode === "contractor" && inspection?.status === "returned";
  const openContractorAction = (kind) => {
    if (!canContractorUpdate || actionLock.current || loading) return;
    actionLock.current = true;
    setBusy(kind);
    setContractorAction(kind);
  };
  const closeContractorAction = () => {
    setContractorAction(null);
    actionLock.current = false;
    setBusy("");
  };
  const [requestAction, setRequestAction] = useState(null);
  const [requestError, setRequestError] = useState("");
  const [form] = Form.useForm();
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();
  const canAccept = isCM && inspection?.status === "submitted";
  const canReturn =
    isCM && ["submitted", "accepted"].includes(inspection?.status);
  const canReschedule = isCM && inspection?.status === "accepted";
  const canStart = canReschedule;
  const requestConfig = {
    accept: {
      enabled: canAccept,
      service: acceptInspectionRequest,
      title: "Accept & Schedule Inspection",
      button: "Accept & Schedule",
      message: "Accept this request and schedule the physical inspection.",
      success: "Inspection accepted",
    },
    returnRequest: {
      enabled: canReturn,
      service: returnInspectionRequest,
      title: "Return Inspection Request",
      button: "Return Request",
      message:
        "The requested works will be released for correction and resubmission.",
      success: "Inspection returned",
    },
    reschedule: {
      enabled: canReschedule,
      service: rescheduleInspectionRequest,
      title: "Reschedule Inspection",
      button: "Reschedule",
      message: `Current scheduled date: ${date(inspection?.scheduled_date)}. Select a new date and provide a reason.`,
      success: "Inspection rescheduled",
    },
    start: {
      enabled: canStart,
      service: startInspectionRequest,
      title: "Start Physical Inspection",
      button: "Start Inspection",
      message:
        "Starting inspection will generate the required checklists for all requested works.",
      success: "Inspection started",
    },
  };
  const [outcome, setOutcome] = useState(null);
  const [outcomeError, setOutcomeError] = useState("");
  const [outcomeSaving, setOutcomeSaving] = useState(false);
  const outcomeLock = useRef(false);
  const [outcomeForm] = Form.useForm();
  const pendingResults = items.filter(
    (item) => !["passed", "failed"].includes(item.result),
  ).length;
  const outcomeServices = {
    result: loaders?.saveResult,
    approve:
      loaders?.approveWork ||
      (typeof loaders?.saveDecision === "function"
        ? (pk, data) =>
            loaders.saveDecision(pk, { ...data, decision: "approved" })
        : undefined),
    returnWork:
      loaders?.returnWork ||
      (typeof loaders?.saveDecision === "function"
        ? (pk, data) =>
            loaders.saveDecision(pk, { ...data, decision: "returned" })
        : undefined),
    complete: loaders?.completeInspection,
  };
  const outcomeTitles = {
    result: "Record Work Result",
    approve: "Approve Work",
    returnWork: "Return Work",
    complete: "Complete Physical Inspection",
  };
  const canOutcome = (key, item) => {
    if (!isCM || typeof outcomeServices[key] !== "function") return false;
    if (key === "complete")
      return (
        inspection?.status === "in_progress" &&
        items.length > 0 &&
        pendingResults === 0
      );
    if (!item?.is_active || item.decision !== "pending") return false;
    if (key === "result")
      return (
        inspection?.status === "in_progress" &&
        item.work?.status === "under_inspection"
      );
    return (
      inspection?.status === "completed" &&
      item.work?.status === "inspected" &&
      (key === "approve"
        ? item.result === "passed"
        : ["passed", "failed"].includes(item.result))
    );
  };
  const closeOutcome = () => {
    if (outcomeLock.current) return;
    setOutcome(null);
    setOutcomeError("");
    actionLock.current = false;
    setBusy("");
  };
  const submitOutcome = async (values) => {
    if (
      !outcome ||
      outcomeLock.current ||
      !canOutcome(outcome.key, outcome.item)
    )
      return;
    const { key, item } = outcome;
    const payload =
      key === "result"
        ? { result: values.result, findings: values.findings?.trim() || null }
        : { remarks: values.remarks?.trim() || null };
    outcomeLock.current = true;
    setOutcomeSaving(true);
    setOutcomeError("");
    let response;
    try {
      response = await outcomeServices[key](
        key === "complete" ? id : item.id,
        payload,
      );
    } catch (e) {
      const data = e?.response?.data;
      const message =
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([field, value]) =>
                  `${label(field)}: ${Array.isArray(value) ? value.join(" ") : typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : errorText(e);
      setOutcomeError(message);
      showError("Unable to update inspection outcome", message);
      return;
    } finally {
      outcomeLock.current = false;
      setOutcomeSaving(false);
    }
    closeOutcome();
    setLoading(true);
    setRefresh((v) => v + 1);
    setTab("works");
    showSuccess(
      "Inspection outcome updated",
      response?.message || "Inspection outcome saved successfully.",
    );
    onSuccess?.();
  };
  const currentAction = requestConfig[requestAction];
  const needsDate = ["accept", "reschedule"].includes(requestAction);
  const needsReason = ["returnRequest", "reschedule"].includes(requestAction);
  const availableActions = {
    ...actions,
    ...outcomeServices,
    ...Object.fromEntries(
      Object.entries(requestConfig).map(([key, config]) => [
        key,
        config.enabled ? config.service : undefined,
      ]),
    ),
  };
  const closeRequestAction = () => {
    if (actionLock.current) return;
    setRequestAction(null);
    setRequestError("");
    form.resetFields();
  };
  const submitRequestAction = async (values) => {
    if (actionLock.current || !currentAction?.enabled) return;
    actionLock.current = true;
    setBusy(requestAction);
    setRequestError("");
    let result;
    try {
      showLoading({
        title: currentAction.title,
        description: "Please wait while the inspection request is updated.",
      });
      const remarks = values.response_remarks?.trim() || "";
      const payload =
        requestAction === "start"
          ? { inspection_remarks: remarks || null }
          : needsDate
            ? {
                scheduled_date: values.scheduled_date.format("YYYY-MM-DD"),
                response_remarks: remarks || null,
              }
            : { response_remarks: remarks };
      result = await currentAction.service(id, payload);
    } catch (e) {
      const data = e?.response?.data;
      const message =
        [
          data?.scheduled_date,
          data?.response_remarks,
          data?.inspection_remarks,
          data?.non_field_errors,
        ]
          .flat()
          .filter((v) => typeof v === "string")
          .join(" ") || errorText(e);
      setRequestError(message);
      showError("Unable to update inspection request", message);
      return;
    } finally {
      actionLock.current = false;
      setBusy("");
      hideLoading();
    }
    closeRequestAction();
    setActionError("");
    setLoading(true);
    setRefresh((v) => v + 1);
    showSuccess(
      currentAction.success,
      result?.message || "Inspection request updated successfully.",
    );
    if (requestAction === "start") setTab("checklist");
    onSuccess?.();
  };
  const runAction = async (key, item, record) => {
    if (!isCM || actionLock.current || requestAction || loading) return;
    if (Object.hasOwn(outcomeServices, key)) {
      if (!canOutcome(key, item)) return;
      actionLock.current = true;
      setBusy(key);
      setOutcomeError("");
      outcomeForm.resetFields();
      outcomeForm.setFieldsValue({
        result: item?.result === "pending" ? undefined : item?.result,
        findings: item?.findings || "",
        remarks: "",
      });
      setOutcome({ key, item });
      return;
    }
    if (Object.hasOwn(requestConfig, key)) {
      if (!requestConfig[key].enabled) return;
      form.resetFields();
      const preferred = dayjs(inspection.preferred_date);
      form.setFieldsValue({
        scheduled_date:
          key === "reschedule"
            ? null
            : inspection.preferred_date &&
                preferred.isValid() &&
                !preferred.isBefore(dayjs(), "day")
              ? preferred
              : dayjs(),
        response_remarks: "",
      });
      setRequestError("");
      setRequestAction(key);
      return;
    }
    if (typeof actions?.[key] !== "function") return;
    actionLock.current = true;
    setBusy(key);
    setActionError("");
    try {
      // Handler owns its form/confirmation and resolves true only after API success.
      const saved = await actions[key]({ inspection, item, record });
      if (saved === true) {
        setRefresh((v) => v + 1);
        onSuccess?.();
      }
    } catch (e) {
      setActionError(errorText(e));
    } finally {
      actionLock.current = false;
      setBusy("");
    }
  };
  const actionButton = (
    key,
    title,
    item,
    record,
    danger = false,
    primary = false,
  ) => (
    <ManagementButton
      action={key}
      title={title}
      actions={
        Object.hasOwn(outcomeServices, key) && !canOutcome(key, item)
          ? { ...availableActions, [key]: undefined }
          : availableActions
      }
      busy={busy}
      onAction={runAction}
      item={item}
      record={record}
      danger={danger}
      primary={primary}
    />
  );
  const requestActions =
    {
      submitted: [
        ["accept", "Accept & Schedule"],
        ["returnRequest", "Return Request", true],
      ],
      accepted: [
        ["start", "Start Inspection"],
        ["reschedule", "Reschedule"],
        ["returnRequest", "Return Request", true],
      ],
      in_progress: [["complete", "Complete Inspection"]],
    }[inspection?.status] || [];
  const canManageQuality = isCM && inspection?.status === "in_progress";
  const selectWork = (
    <div className="ird-work-select">
      <label>Inspection work</label>
      <Select
        value={selected?.id}
        placeholder="Select work"
        options={items.map((i) => ({ value: i.id, label: workLabel(i) }))}
        onChange={setSelectedId}
        disabled={Boolean(busy)}
        showSearch
        optionFilterProp="label"
      />
    </div>
  );
  const metrics = [
    ["Total works", "total_works"],
    ["Pending inspection", "pending_works"],
    ["Passed", "passed_works"],
    ["Failed", "failed_works"],
    ["Approved", "approved_works"],
    ["Returned", "returned_works"],
  ];
  const tabs = inspection
    ? [
        {
          key: "overview",
          label: (
            <span className="ird-tab-label">
              <AppstoreOutlined /> Overview
            </span>
          ),
          children: <Overview inspection={inspection} />,
        },
        {
          key: "works",
          label: (
            <span className="ird-tab-label">
              <UnorderedListOutlined /> Works{" "}
              <span className="ird-tab-count">
                {inspection.total_works ?? items.length}
              </span>
            </span>
          ),
          children: (
            <Works
              items={items}
              isCM={isCM}
              inspectionStatus={inspection.status}
              actionButton={actionButton}
              busy={busy}
              onInspect={(key) => {
                setSelectedId(key);
                setTab("checklist");
              }}
              onSelect={(key) => {
                setSelectedId(key);
                setTab("installations");
              }}
            />
          ),
        },
        {
          key: "installations",
          label: (
            <span className="ird-tab-label">
              <ToolOutlined /> Work Items
            </span>
          ),
          children: (
            <>
              {selectWork}
              {selected?.work?.progress_type === "quantity" ? (
                <div className="ird-quantity-card">
                  <div className="ird-quantity-activity">
                    <span className="ird-quantity-icon">
                      <AppstoreOutlined />
                    </span>
                    <div>
                      <small>Activity</small>
                      <h3>
                        {selected.work.activity_name ||
                          selected.work.milestone_name ||
                          selected.work.boq_row_name ||
                          "Work activity"}
                      </h3>
                    </div>
                  </div>
                  <div className="ird-quantity-value">
                    <small>Completed quantity</small>
                    <strong>
                      {quantity(selected.work.completed_quantity)}
                    </strong>
                  </div>
                </div>
              ) : (
                <DetailRecords
                  key={`installations-${selected?.id}`}
                  loader={loaders?.installations}
                  id={selected?.id}
                  columns={INSTALLATIONS[selected?.work?.progress_type] || []}
                  title="Work Items"
                  refresh={refresh}
                />
              )}
            </>
          ),
        },
        ...Object.entries(QUALITY).map(([key, config]) => ({
          key,
          label: (
            <span className="ird-tab-label">
              {QUALITY_ICONS[key]} {config.title}{" "}
              <span className="ird-tab-count">
                {inspection[config.count] ?? "—"}
              </span>
            </span>
          ),
          children: (
            <>
              {key !== "evidence" && selectWork}
              {key === "checklist" ? (
                <ChecklistRecords
                  key={`checklist-${selected?.id}`}
                  loader={loaders?.checklist}
                  saver={loaders?.saveChecklist}
                  id={selected?.id}
                  editable={
                    canManageQuality &&
                    selected?.is_active &&
                    selected?.result === "pending"
                  }
                  refresh={refresh}
                  actionLock={actionLock}
                  setBusy={setBusy}
                  onSave={() => {
                    setRefresh((v) => v + 1);
                    onSuccess?.();
                  }}
                />
              ) : key === "tests" ? (
                <QualityTestRecords
                  key={`tests-${selected?.id}`}
                  loader={loaders?.tests}
                  saver={loaders?.saveTest}
                  checklistLoader={loaders?.checklist}
                  id={selected?.id}
                  editable={
                    canManageQuality &&
                    selected?.is_active &&
                    selected?.result === "pending" &&
                    selected?.decision === "pending"
                  }
                  refresh={refresh}
                  actionLock={actionLock}
                  setBusy={setBusy}
                  onSave={() => {
                    setRefresh((v) => v + 1);
                    onSuccess?.();
                  }}
                />
              ) : key === "defects" ? (
                <DefectRecords
                  key={`defects-${selected?.id}`}
                  loader={loaders?.defects}
                  saver={loaders?.saveDefect}
                  closer={loaders?.closeDefect}
                  reopener={loaders?.reopenDefect}
                  mode={mode}
                  inspectionStatus={inspection.status}
                  workStatus={selected?.work?.status}
                  checklistLoader={loaders?.checklist}
                  id={selected?.id}
                  editable={
                    canManageQuality &&
                    selected?.is_active &&
                    selected?.result === "pending" &&
                    selected?.decision === "pending"
                  }
                  refresh={refresh}
                  actionLock={actionLock}
                  setBusy={setBusy}
                  onSave={() => {
                    setRefresh((v) => v + 1);
                    onSuccess?.();
                  }}
                />
              ) : key === "corrections" ? (
                <CorrectiveActionRecords
                  key={`corrections-${selected?.id}`}
                  loader={loaders?.corrections}
                  saver={loaders?.saveCorrection}
                  id={selected?.id}
                  mode={mode}
                  inspectionStatus={inspection.status}
                  workStatus={selected?.work?.status}
                  refresh={refresh}
                  actionLock={actionLock}
                  setBusy={setBusy}
                  onSave={() => {
                    setRefresh((v) => v + 1);
                    onSuccess?.();
                  }}
                />
              ) : key === "evidence" ? (
                <EvidenceRecords
                  key={`evidence-${id}`}
                  inspection={inspection}
                  id={id}
                  items={items}
                  isCM={isCM}
                  loaders={loaders}
                  refresh={refresh}
                  actionLock={actionLock}
                  setBusy={setBusy}
                  onSave={() => {
                    setRefresh((v) => v + 1);
                    onSuccess?.();
                  }}
                />
              ) : (
                <DetailRecords
                  key={`${key}-${key === "evidence" ? id : selected?.id}`}
                  loader={loaders?.[key]}
                  id={key === "evidence" ? id : selected?.id}
                  columns={config.columns}
                  count={
                    key === "evidence"
                      ? inspection[config.count]
                      : selected?.[config.count]
                  }
                  title={config.title}
                  refresh={refresh}
                />
              )}
            </>
          ),
        })),
      ]
    : [];
  return (
    <>
      <Modal
        open
        centered
        width={1400}
        className="inspection-request-detail-modal"
        onCancel={() => {
          if (!actionLock.current) onClose();
        }}
        closable={!busy}
        keyboard={!busy}
        mask={{ closable: false }}
        title={
          <div className="ird-heading">
            <span className="ird-icon">
              <AuditOutlined />
            </span>
            <div>
              <h2>Inspection Request Details</h2>
              <p>
                {inspection?.reference_number
                  ? referenceText(inspection.reference_number, 260)
                  : "Review inspection information and results"}
              </p>
            </div>
            {inspection && statusTag(inspection.status, inspection.status_name)}
          </div>
        }
        footer={
          <div className="ird-footer">
            <span>
              {referenceText(
                toUpperCase(inspection?.contract_number) ||
                  "Inspection request",
                240,
              )}
            </span>
            <div>
              <IconAction
                loading={loading}
                disabled={Boolean(busy)}
                onClick={() => setRefresh((v) => v + 1)}
              >
                Refresh
              </IconAction>
              <IconAction
                type="primary"
                disabled={Boolean(busy)}
                onClick={onClose}
              >
                Close
              </IconAction>
            </div>
          </div>
        }
      >
        {loading ? (
          <Skeleton active paragraph={{ rows: 12 }} />
        ) : error ? (
          <Alert
            type="error"
            showIcon
            title="Unable to load inspection"
            description={error}
            action={
              <IconAction onClick={() => setRefresh((v) => v + 1)}>
                Retry
              </IconAction>
            }
          />
        ) : inspection ? (
          <>
            <div className="ird-metrics">
              {metrics.map(([title, key]) => (
                <div key={key} className={`ird-metric ird-${key}`}>
                  <span>{title}</span>
                  <strong>{inspection[key] ?? "—"}</strong>
                </div>
              ))}
            </div>
            {isCM && actionError && (
              <Alert type="error" showIcon title={actionError} />
            )}
            {isCM &&
              (requestActions.length > 0 ||
                inspection.status === "completed") && (
                <section className="ird-management">
                  <div>
                    <strong>Inspection actions</strong>
                    <small>
                      {inspection.status === "in_progress"
                        ? `${pendingResults} of ${items.length} works awaiting results. Record all results before completion.`
                        : "Manage the current inspection stage."}
                    </small>
                  </div>
                  <Space wrap>
                    {requestActions.map(([key, title, danger], index) => (
                      <span key={key}>
                        {actionButton(
                          key,
                          title,
                          null,
                          null,
                          danger,
                          index === 0,
                        )}
                      </span>
                    ))}
                    {inspection.status === "in_progress" && (
                      <IconAction
                        size="small"
                        disabled={Boolean(busy)}
                        onClick={() => setTab("checklist")}
                      >
                        Fill checklist
                      </IconAction>
                    )}
                    {inspection.status === "completed" && (
                      <IconAction
                        type="primary"
                        size="small"
                        disabled={Boolean(busy)}
                        onClick={() => setTab("works")}
                      >
                        Review & Approve Works
                      </IconAction>
                    )}
                  </Space>
                </section>
              )}
            {canContractorUpdate && (
              <section className="ird-management">
                <div>
                  <strong>Inspection actions</strong>
                  <small>
                    Update the returned request or resubmit it for CM review.
                  </small>
                </div>
                <Space wrap>
                  <IconAction
                    size="small"
                    icon={<EditOutlined />}
                    disabled={Boolean(busy)}
                    onClick={() => openContractorAction("edit")}
                  >
                    Edit Request
                  </IconAction>
                  <IconAction
                    size="small"
                    type="primary"
                    icon={<UploadOutlined />}
                    disabled={Boolean(busy)}
                    onClick={() => openContractorAction("resubmit")}
                  >
                    Resubmit Request
                  </IconAction>
                </Space>
              </section>
            )}
            <Tabs
              activeKey={tab}
              onChange={(key) => {
                if (!actionLock.current) setTab(key);
              }}
              items={tabs}
              destroyOnHidden
            />
          </>
        ) : (
          <Empty description="Inspection details unavailable." />
        )}
      </Modal>
      {contractorAction && inspection && (
        <ContractorRequestAction
          key={contractorAction}
          inspection={{ ...inspection, id }}
          kind={contractorAction}
          onClose={closeContractorAction}
          onSaved={() => {
            closeContractorAction();
            setLoading(true);
            setRefresh((v) => v + 1);
            setTab("works");
            onSuccess?.();
          }}
        />
      )}
      <Modal
        forceRender
        open={Boolean(outcome)}
        centered
        width={620}
        className="ird-request-action-modal"
        title={outcomeTitles[outcome?.key]}
        onCancel={closeOutcome}
        onOk={() => outcomeForm.submit()}
        okText={outcomeTitles[outcome?.key] || "Confirm"}
        cancelText="Cancel"
        confirmLoading={outcomeSaving}
        closable={!outcomeSaving}
        keyboard={!outcomeSaving}
        mask={{ closable: false }}
        okButtonProps={{
          icon: actionIcon(outcomeTitles[outcome?.key] || "Confirm"),
          danger: outcome?.key === "returnWork",
          disabled: outcomeSaving,
        }}
        cancelButtonProps={{ icon: <CloseOutlined />, disabled: outcomeSaving }}
      >
        {outcome?.item && (
          <Descriptions
            size="small"
            column={1}
            items={[
              { key: "work", label: "Work", children: workLabel(outcome.item) },
              {
                key: "result",
                label: "Current result",
                children: statusTag(
                  outcome.item.result,
                  outcome.item.result_name,
                ),
              },
              {
                key: "decision",
                label: "Decision",
                children: statusTag(
                  outcome.item.decision,
                  outcome.item.decision_name,
                ),
              },
            ]}
          />
        )}
        <Alert
          showIcon
          type={outcome?.key === "returnWork" ? "warning" : "info"}
          title={
            {
              result:
                "Record the technical result of this work. This does not approve or return it.",
              approve:
                "Approve only this work. Other works retain their current decisions.",
              returnWork:
                "Return only this work to the contractor for correction and resubmission.",
              complete: `All ${items.length} work results must be recorded. Completion moves the works to individual approval or return.`,
            }[outcome?.key]
          }
        />
        {outcomeError && (
          <Alert
            type="error"
            showIcon
            title={outcomeError}
            style={{ marginTop: 12 }}
          />
        )}
        <Form
          form={outcomeForm}
          layout="vertical"
          onFinish={submitOutcome}
          disabled={outcomeSaving}
          style={{ marginTop: 16 }}
        >
          {outcome?.key === "result" ? (
            <>
              <Form.Item
                name="result"
                label="Inspection result"
                rules={[
                  { required: true, message: "Select the inspection result." },
                ]}
              >
                <Select
                  options={[
                    { value: "passed", label: "Passed" },
                    { value: "failed", label: "Failed" },
                  ]}
                />
              </Form.Item>
              <Form.Item
                name="findings"
                label="Findings"
                dependencies={["result"]}
                rules={[
                  ({ getFieldValue }) => ({
                    validator: (_, value) =>
                      getFieldValue("result") !== "failed" || value?.trim()
                        ? Promise.resolve()
                        : Promise.reject(
                            new Error("Enter findings for failed work."),
                          ),
                  }),
                ]}
              >
                <Input.TextArea rows={4} />
              </Form.Item>
            </>
          ) : (
            <Form.Item
              name="remarks"
              label={
                outcome?.key === "returnWork"
                  ? "Reason for returning work"
                  : "Remarks (optional)"
              }
              rules={
                outcome?.key === "returnWork"
                  ? [
                      {
                        required: true,
                        whitespace: true,
                        message: "Enter the reason for returning this work.",
                      },
                    ]
                  : []
              }
            >
              <Input.TextArea rows={4} />
            </Form.Item>
          )}
        </Form>
      </Modal>
      <Modal
        open={Boolean(requestAction)}
        centered
        width={520}
        className="ird-request-action-modal"
        title={currentAction?.title}
        onCancel={closeRequestAction}
        onOk={() => form.submit()}
        okText={currentAction?.button || "Confirm"}
        cancelText="Cancel"
        okButtonProps={{
          icon: actionIcon(currentAction?.button || "Confirm"),
          "aria-label": "Confirm",
          danger: requestAction === "returnRequest",
          disabled: Boolean(busy),
        }}
        cancelButtonProps={{
          icon: <CloseOutlined />,
          "aria-label": "Cancel",
          disabled: Boolean(busy),
        }}
        confirmLoading={Boolean(busy)}
        closable={!busy}
        keyboard={!busy}
        mask={{ closable: false }}
      >
        <div className="ird-action-reference">
          <small>Inspection reference</small>
          <strong title={inspection?.reference_number}>
            {referenceText(inspection?.reference_number, 240)}
          </strong>
          <small>Contract</small>
          <strong className="ird-action-contract">
            {referenceText(inspection?.contract_number, 240)}
          </strong>
        </div>
        <Alert
          showIcon
          type={requestAction === "returnRequest" ? "warning" : "info"}
          title={currentAction?.message}
        />
        {requestError && <Alert type="error" showIcon title={requestError} />}
        <Form
          form={form}
          layout="vertical"
          onFinish={submitRequestAction}
          disabled={Boolean(busy)}
        >
          {needsDate && (
            <Form.Item
              name="scheduled_date"
              label="Scheduled inspection date"
              preserve={false}
              rules={[
                {
                  required: true,
                  message: "Select the scheduled inspection date.",
                },
                {
                  validator: (_, value) =>
                    !value ||
                    (!value.isBefore(dayjs(), "day") &&
                      !(
                        requestAction === "reschedule" &&
                        value.format("YYYY-MM-DD") ===
                          inspection?.scheduled_date
                      ))
                      ? Promise.resolve()
                      : Promise.reject(
                          new Error(
                            "Select a future or current date different from the existing date when rescheduling.",
                          ),
                        ),
                },
              ]}
            >
              <DatePicker
                format="DD MMM YYYY"
                disabledDate={(value) =>
                  value &&
                  (value.isBefore(dayjs(), "day") ||
                    (requestAction === "reschedule" &&
                      value.format("YYYY-MM-DD") ===
                        inspection?.scheduled_date))
                }
                style={{ width: "100%" }}
              />
            </Form.Item>
          )}
          <Form.Item
            name="response_remarks"
            label={
              requestAction === "start"
                ? "Inspection remarks (optional)"
                : requestAction === "reschedule"
                  ? "Reason for rescheduling"
                  : requestAction === "returnRequest"
                    ? "Reason for returning"
                    : "Response remarks (optional)"
            }
            rules={
              needsReason
                ? [
                    {
                      required: true,
                      whitespace: true,
                      message: "Enter the reason for this action.",
                    },
                  ]
                : []
            }
          >
            <Input.TextArea
              rows={4}
              placeholder={
                needsReason ? "Enter the reason" : "Enter optional remarks"
              }
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

export const InspectionRequestDetailModal = ({
  open,
  id,
  onClose,
  loaders,
  mode = "contractor",
  actions,
  onSuccess,
}) =>
  open && id ? (
    <InspectionDetail
      key={`${id}-${mode}`}
      id={id}
      onClose={onClose}
      loaders={loaders}
      mode={mode}
      actions={actions}
      onSuccess={onSuccess}
    />
  ) : null;
export default InspectionRequestDetailModal;
