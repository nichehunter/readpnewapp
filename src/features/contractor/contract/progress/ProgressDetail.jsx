/* eslint-disable @next/next/no-img-element */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Modal,
  Skeleton,
  Table,
  Tabs,
  Tag,
  Form,
  Select,
  DatePicker,
  Space,
  Upload,
  Input,
  Popconfirm,
} from "antd";
import {
  DownloadOutlined,
  EyeOutlined,
  FileTextOutlined,
  FundProjectionScreenOutlined,
  UnorderedListOutlined,
  AppstoreOutlined,
  EditOutlined,
  PlusOutlined,
  DeleteOutlined,
  InboxOutlined,
} from "@ant-design/icons";
import {
  loadWorkProgressDetail,
  loadWorkEvidenceDetail,
  updateWorkProgress,
  addWorkProgressItems,
  addWorkProgressEvidence,
  deleteWorkProgressEvidence,
} from "@/services/executionService";
import {
  loadContractLocations,
  loadContractLocationMilestones,
  loadContractLocationMilestoneActivities,
  loadContractWorkScopes,
} from "@/services/contractorService";
import dayjs from "dayjs";
import PoleInstallationItems from "./items/PoleInstallationItems";
import TransformerInstallationItems from "./items/TransformerInstallationItems";
import LineInstallationItems from "./items/LineInstallationItems";
import EquipmentInstallationItems from "./items/EquipmentInstallationItems";
import BeneficiaryInstallationItems from "./items/BeneficiaryInstallationItems";

const ITEM_COMPONENTS = {
  pole: PoleInstallationItems,
  transformer: TransformerInstallationItems,
  line: LineInstallationItems,
  equipment: EquipmentInstallationItems,
  beneficiary: BeneficiaryInstallationItems,
};
import "@/styles/contractor/workprogressmodal.scss";
import "@/styles/contractor/workprogressdetail.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

const TYPES = {
  quantity: ["Quantity Only", ""],
  pole: ["Pole Erection", "Poles"],
  transformer: ["Transformer Installation", "Transformers"],
  line: ["Stringing", ""],
  equipment: ["Equipment Installation", "Items"],
  beneficiary: ["Customer Connection", "Connections"],
};
const date = (v) =>
  v
    ? new Date(`${String(v).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-GB",
        { day: "2-digit", month: "short", year: "numeric" },
      )
    : "—";
const timestamp = (v) => (v ? new Date(v).toLocaleString("en-GB") : "—");
const quantity = (v) =>
  v == null || v === "" || !Number.isFinite(Number(v))
    ? "—"
    : Number(v).toLocaleString("en-US", { maximumFractionDigits: 3 });
const label = (v) =>
  v == null || v === ""
    ? "—"
    : typeof v === "object"
      ? v.name || v.title || v.description || "—"
      : String(v);
const related = (r, k) => label(r[`${k}_name`]);
const phase = (v) => {
  const code = String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]/g, " ");
  if (["single", "single phase"].includes(code)) return "Single Phase";
  if (["three", "three phase"].includes(code)) return "Three Phase";
  return code ? toSmartTitleCase(code) : "—";
};
const point = (v) =>
  Array.isArray(v?.coordinates)
    ? `${v.coordinates[1]}, ${v.coordinates[0]}`
    : typeof v === "string"
      ? v
      : "—";
const errorText = (e, fallback) =>
  typeof e?.response?.data?.detail === "string"
    ? e.response.data.detail
    : fallback;
const col = (title, key, render = label) => ({
  title,
  dataIndex: key,
  key,
  render,
});
const relationCol = (title, key) => ({
  title,
  key,
  render: (_, r) => related(r, key),
});
const remarks = col("Remarks", "remarks");
const installed = col("Installation Date", "installed_at", date);
const columns = {
  pole: [
    {
      title: "Pole",
      key: "pole",
      render: (_, r) => label(r.pole_number ?? r.pole_name),
    },
    col("Erection Date", "installed_at", date),
    col("Coordinates", "actual_point", point),
    remarks,
  ],
  transformer: [
    col("Transformer No.", "transformer_number"),
    col("Serial No.", "serial_number"),
    col("Capacity (kVA)", "capacity_kva", quantity),
    col("Feeder", "feeder_name"),
    installed,
    col("Coordinates", "installation_point", point),
    remarks,
  ],
  line: [
    relationCol("Line", "line"),
    col("Installed Length", "installed_length", quantity),
    installed,
    remarks,
  ],
  equipment: [
    relationCol("Equipment", "equipment_type"),
    col("Serial No.", "serial_number"),
    col("Capacity", "capacity", quantity),
    col("Unit", "capacity_unit"),
    installed,
    col("Coordinates", "installation_point", point),
    remarks,
  ],
  beneficiary: [
    {
      title: "Customer",
      key: "customer",
      render: (_, r) =>
        label(
          r.customer_name ??
            r.individual_name ??
            r.company_name ??
            r.institution_name ??
            r.individual_data?.name ??
            r.company_data?.name ??
            r.institution_data?.name,
        ),
    },
    col("Customer Type", "customer_type"),
    {
      title: "Connection Type",
      key: "connection_type",
      render: (_, r) => phase(r.connection_type_name || r.connection_type),
    },
    col("Meter Serial No.", "serial_number"),
    col("Connection Date", "date", date),
    col("Coordinates", "point", point),
  ],
};
const materialColumns = [
  col("Code", "material_code"),
  col("Material", "material_name"),
  col("Quantity Used", "quantity_used", quantity),
  col("Unit", "unit"),
  remarks,
];
const mimeTypes = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
};
function makeBlob(file) {
  const mime = mimeTypes[file.file_type];
  if (!mime || typeof file.document !== "string")
    throw new Error("Unsupported evidence document.");
  const raw = file.document.startsWith("data:")
    ? file.document.split(",", 2)[1]
    : file.document;
  const binary = atob(raw);
  return new Blob([Uint8Array.from(binary, (c) => c.charCodeAt(0))], {
    type: mime,
  });
}
function DataTable({ records, columns: cols }) {
  return (
    <Table
      size="small"
      rowKey={(r) => r.id ?? r.pole ?? r.serial_number ?? r._rowKey}
      dataSource={records.map((r, i) => ({ ...r, _rowKey: i }))}
      columns={cols}
      scroll={{ x: "max-content" }}
      pagination={{ pageSize: 8, hideOnSinglePage: true }}
    />
  );
}
function Field({ name, value }) {
  return (
    <div className="wpd-field">
      <span>{name}</span>
      <strong>{value}</strong>
    </div>
  );
}
const asId = (value) =>
  value == null ? undefined : String(value?.id ?? value);
const rows = (data) => (Array.isArray(data) ? data : (data?.results ?? []));
const options = (data) =>
  rows(data).map((item) => ({
    value: asId(item.id),
    label: item.name,
  }));

function useLookup(loader, contractId, locationId, milestoneId, enabled) {
  const [state, setState] = useState({ data: null, loading: false, error: "" });
  useEffect(() => {
    if (!enabled) {
      setState({ data: null, loading: false, error: "" });
      return;
    }
    let active = true;
    setState({ data: null, loading: true, error: "" });
    loader({ contractId, locationId, milestoneId })
      .then((data) => {
        if (active) setState({ data, loading: false, error: "" });
      })
      .catch((e) => {
        if (active)
          setState({
            data: null,
            loading: false,
            error: errorText(e, "Unable to load options."),
          });
      });
    return () => {
      active = false;
    };
  }, [loader, contractId, locationId, milestoneId, enabled]);
  return state;
}

function EditWorkInformation({ work, onCancel, onSave, saving }) {
  const [form] = Form.useForm();
  const contractId = asId(work.contract);
  const initial = {
    location: asId(work.location),
    location_milestone: asId(work.location_milestone),
    location_activity: asId(work.location_activity),
    boq_row: asId(work.boq_row),
    progress_type: work.progress_type,
    work_date: dayjs(work.work_date),
  };
  const locationId = Form.useWatch("location", form) ?? undefined;
  const milestoneId = Form.useWatch("location_milestone", form) ?? undefined;
  const activityId = Form.useWatch("location_activity", form) ?? undefined;
  const locations = useLookup(
    loadContractLocations,
    contractId,
    undefined,
    undefined,
    !!contractId,
  );
  const milestones = useLookup(
    loadContractLocationMilestones,
    contractId,
    locationId,
    undefined,
    !!contractId && !!locationId,
  );
  const activities = useLookup(
    loadContractLocationMilestoneActivities,
    contractId,
    locationId,
    milestoneId,
    !!contractId && !!locationId && !!milestoneId,
  );
  const scopes = useLookup(
    loadContractWorkScopes,
    contractId,
    locationId,
    undefined,
    !!contractId && !!locationId,
  );
  const milestone = scopes.data?.milestones?.find(
    (item) => asId(item.id) === milestoneId,
  );
  const scope = milestone?.items?.find((item) =>
    milestone.costing_type === "milestone"
      ? item.source_type === "milestone" && asId(item.id) === milestoneId
      : milestone.costing_type === "activity" &&
        item.source_type === "activity" &&
        asId(item.id) === activityId,
  );
  const boqOptions = (scope?.boq_rows ?? []).map((item) => ({
    value: asId(item.id),
    label: [item.item_number, item.description].filter(Boolean).join(" - "),
  }));
  const withCurrent = (list, value, name, original) =>
    value && value === original && !list.some((item) => item.value === value)
      ? [...list, { value, label: name || "Current selection" }]
      : list;
  const lookupError =
    locations.error || milestones.error || activities.error || scopes.error;
  const loading =
    locations.loading ||
    milestones.loading ||
    activities.loading ||
    scopes.loading;
  const hasItems = Boolean(work.items?.length);
  const typeOptions = Object.entries(TYPES).map(([value, [name]]) => ({
    value,
    label: name,
    disabled:
      value !== work.progress_type && (hasItems || value !== "quantity"),
  }));
  const submit = (values) =>
    onSave({
      location: values.location,
      location_milestone: values.location_milestone,
      location_activity: values.location_activity ?? null,
      boq_row: values.boq_row ?? null,
      progress_type: values.progress_type,
      work_date: values.work_date.format("YYYY-MM-DD"),
    });
  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={initial}
      onFinish={submit}
      disabled={saving}
      onValuesChange={(changed) => {
        if ("location" in changed)
          form.setFieldsValue({
            location_milestone: undefined,
            location_activity: undefined,
            boq_row: undefined,
          });
        else if ("location_milestone" in changed)
          form.setFieldsValue({
            location_activity: undefined,
            boq_row: undefined,
          });
        else if ("location_activity" in changed)
          form.setFieldValue("boq_row", undefined);
      }}
    >
      {lookupError && <Alert type="error" showIcon title={lookupError} />}
      <div className="wpd-fields">
        <Form.Item
          name="location"
          label="Location"
          rules={[{ required: true }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            loading={locations.loading}
            disabled={saving || locations.loading}
            options={withCurrent(
              options(locations.data),
              locationId,
              work.location_name,
              initial.location,
            )}
          />
        </Form.Item>
        <Form.Item
          name="location_milestone"
          label="Milestone"
          rules={[{ required: true }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            loading={milestones.loading}
            disabled={saving || !locationId || milestones.loading}
            options={withCurrent(
              options(milestones.data),
              milestoneId,
              work.location_milestone_name,
              initial.location_milestone,
            )}
          />
        </Form.Item>
        <Form.Item name="location_activity" label="Activity">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            loading={activities.loading}
            disabled={saving || !milestoneId || activities.loading}
            options={withCurrent(
              options(activities.data),
              activityId,
              work.location_activity_name,
              initial.location_activity,
            )}
          />
        </Form.Item>
        <Form.Item name="boq_row" label="BOQ Item">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            loading={scopes.loading}
            disabled={saving || !milestoneId || scopes.loading}
            options={withCurrent(
              boqOptions,
              form.getFieldValue("boq_row"),
              [work.boq_item_number, work.boq_row_name]
                .filter(Boolean)
                .join(" - "),
              initial.boq_row,
            )}
          />
        </Form.Item>
        <Form.Item
          name="progress_type"
          label="Progress Type"
          rules={[{ required: true }]}
        >
          <Select options={typeOptions} />
        </Form.Item>
        <Form.Item
          name="work_date"
          label="Work Date"
          rules={[
            { required: true },
            {
              validator: (_, value) =>
                value && value.isAfter(dayjs(), "day")
                  ? Promise.reject(
                      new Error("Work date cannot be in the future."),
                    )
                  : Promise.resolve(),
            },
          ]}
        >
          <DatePicker
            format="DD MMM YYYY"
            style={{ width: "100%" }}
            disabledDate={(value) => value.isAfter(dayjs(), "day")}
          />
        </Form.Item>
      </div>
      <Space>
        <Button onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button
          type="primary"
          htmlType="submit"
          loading={saving}
          disabled={loading || !!lookupError || !contractId}
        >
          Save Changes
        </Button>
      </Space>
    </Form>
  );
}

function Overview({ work, type, action, editing, onCancel, onSave, saving }) {
  return (
    <div className="wpd-sections">
      <section className="wpd-section">
        <div className="wpd-section-heading">
          <h3>Work Information</h3>
          {action}
        </div>
        {editing ? (
          <>
            <Field
              name="Contract"
              value={toUpperCase(
                label(work.contract_number || work.contract_name),
              )}
            />
            <EditWorkInformation
              work={work}
              onCancel={onCancel}
              onSave={onSave}
              saving={saving}
            />
          </>
        ) : (
          <div className="wpd-fields">
            <Field
              name="Contract"
              value={toUpperCase(
                label(work.contract_number || work.contract_name),
              )}
            />
            <Field
              name="Location"
              value={toSmartTitleCase(label(work.location_name))}
            />
            <Field
              name="Milestone"
              value={toUpperCase(label(work.location_milestone_name))}
            />
            <Field
              name="Activity"
              value={toSmartTitleCase(label(work.location_activity_name))}
            />
            <Field
              name="BOQ Item"
              value={toUpperCase(
                label(
                  [work.boq_item_number, work.boq_row_name]
                    .filter(Boolean)
                    .join(" - "),
                ),
              )}
            />
            <Field name="Progress Type" value={type} />
            <Field name="Work Date" value={date(work.work_date)} />
            <Field name="Recorded At" value={timestamp(work.created_at)} />
            <Field name="Updated At" value={timestamp(work.updated_at)} />
          </div>
        )}
      </section>
      <section className="wpd-section">
        <h3>Description</h3>
        <p className="wpd-description">
          {work.description || "No description provided."}
        </p>
      </section>
      <section className="wpd-section">
        <h3>Material Usage ({work.material_usage?.length || 0})</h3>
        {work.material_usage?.length ? (
          <DataTable records={work.material_usage} columns={materialColumns} />
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No materials recorded"
          />
        )}
      </section>
    </div>
  );
}
function EvidenceUpload({ onSave, onCancel, saving }) {
  const [files, setFiles] = useState([]);
  const [uploadError, setUploadError] = useState("");
  const [reading, setReading] = useState(0);
  const beforeUpload = async (file) => {
    const extension = file.name.split(".").pop()?.toLowerCase();
    const fileType = { pdf: "pdf", jpg: "jpeg", jpeg: "jpeg", png: "png" }[
      extension
    ];
    if (!fileType || !file.size || file.size > 10 * 1024 * 1024) {
      setUploadError("Select a non-empty PDF, JPEG or PNG file up to 10 MB.");
      return Upload.LIST_IGNORE;
    }
    setReading((n) => n + 1);
    try {
      const document = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",", 2)[1]);
        reader.onerror = () => reject(new Error("Unable to read file."));
        reader.onabort = () => reject(new Error("File reading cancelled."));
        reader.readAsDataURL(file);
      });
      setFiles((previous) => [
        ...previous,
        {
          _key: file.uid,
          filename: file.name,
          file_type: fileType,
          document,
          description: "",
        },
      ]);
    } catch (e) {
      setUploadError(e.message || "Unable to read file.");
    } finally {
      setReading((n) => n - 1);
    }
    return Upload.LIST_IGNORE;
  };
  return (
    <section
      className="wpd-section"
      style={{ marginTop: 16, marginBottom: 16 }}
    >
      <h3>Add Evidence</h3>
      {uploadError && (
        <Alert
          type="error"
          showIcon
          title={uploadError}
          closable
          onClose={() => setUploadError("")}
        />
      )}
      <Upload.Dragger
        multiple
        accept=".pdf,.jpg,.jpeg,.png"
        beforeUpload={beforeUpload}
        showUploadList={false}
        disabled={saving}
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>
        <p>Click or drag documents here</p>
        <p>PDF, JPEG or PNG · Maximum 10 MB per file</p>
      </Upload.Dragger>
      {files.map((file) => (
        <div className="wpd-file" key={file._key}>
          <div className="wpd-file-info">
            <strong>{file.filename}</strong>
            <Input.TextArea
              rows={2}
              placeholder="Description (optional)"
              value={file.description}
              disabled={saving}
              onChange={(e) => {
                const description = e.target.value;
                setFiles((previous) =>
                  previous.map((item) =>
                    item._key === file._key ? { ...item, description } : item,
                  ),
                );
              }}
            />
          </div>
          <Button
            danger
            icon={<DeleteOutlined />}
            disabled={saving}
            onClick={() =>
              setFiles((previous) =>
                previous.filter((item) => item._key !== file._key),
              )
            }
          >
            Remove
          </Button>
        </div>
      ))}
      <Space style={{ marginTop: 16 }}>
        <Button disabled={saving || reading > 0} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="primary"
          loading={saving || reading > 0}
          disabled={!files.length || reading > 0 || saving}
          onClick={() =>
            onSave(
              files.map(({ filename, file_type, document, description }) => ({
                filename,
                file_type,
                document,
                description: description.trim() || null,
              })),
            )
          }
        >
          Save Evidence
        </Button>
      </Space>
    </section>
  );
}

function Evidence({
  records,
  action,
  canEdit,
  busy,
  adding,
  onSave,
  onCancel,
  onDelete,
  deletingId,
}) {
  const [request, setRequest] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!request) return;
    let active = true;
    let url;
    loadWorkEvidenceDetail(request.id)
      .then((file) => {
        if (!active) return;
        url = URL.createObjectURL(makeBlob(file));
        setPreview({ url, name: file.filename, type: file.file_type });
      })
      .catch((e) => {
        if (active) setError(errorText(e, "Unable to load evidence document."));
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [request]);
  const close = () => {
    setRequest(null);
    setPreview(null);
    setError("");
  };
  return (
    <div className="wpd-evidence">
      <div className="wpd-section-heading">
        <h3>Supporting Evidence</h3>
        {action}
      </div>
      {adding && canEdit && (
        <EvidenceUpload onSave={onSave} onCancel={onCancel} saving={busy} />
      )}
      {!records.length && (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No supporting evidence attached"
        />
      )}
      {records.map((file) => (
        <div className="wpd-file" key={file.id}>
          <div className="wpd-file-icon">
            <FileTextOutlined />
          </div>
          <div className="wpd-file-info">
            <strong>{file.filename}</strong>
            <span>{file.file_type?.toUpperCase()}</span>
            {file.description && <p>{file.description}</p>}
          </div>
          <Button
            icon={<EyeOutlined />}
            onClick={() => {
              setPreview(null);
              setError("");
              setRequest(file);
            }}
          >
            View
          </Button>
          {canEdit && (
            <Popconfirm
              title="Delete evidence?"
              description="This document will be permanently removed."
              okText="Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
              disabled={busy || adding}
              onConfirm={() => onDelete(file.id)}
            >
              <Button
                danger
                icon={<DeleteOutlined />}
                disabled={busy || adding}
                loading={deletingId === file.id}
              >
                Delete
              </Button>
            </Popconfirm>
          )}
        </div>
      ))}
      <Modal
        open={!!request}
        title={request?.filename || "Evidence"}
        onCancel={close}
        width={900}
        centered
        footer={
          <>
            <Button onClick={close}>Close</Button>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              disabled={!preview}
              onClick={() => {
                const a = document.createElement("a");
                a.href = preview.url;
                a.download = preview.name || "evidence";
                a.click();
              }}
            >
              Download
            </Button>
          </>
        }
      >
        {error ? (
          <Alert type="error" showIcon title={error} />
        ) : !preview ? (
          <Skeleton active />
        ) : preview.type === "pdf" ? (
          <iframe className="wpd-pdf" title={preview.name} src={preview.url} />
        ) : (
          <img className="wpd-image" src={preview.url} alt={preview.name} />
        )}
      </Modal>
    </div>
  );
}
export const WorkProgressDetailModal = ({
  open,
  id,
  onClose,
  lookups,
  onUpdated,
}) => {
  const [work, setWork] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("overview");
  const [retry, setRetry] = useState(0);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [addingItems, setAddingItems] = useState(false);
  const [draftItems, setDraftItems] = useState([]);
  const [success, setSuccess] = useState("");
  const [addingEvidence, setAddingEvidence] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  useEffect(() => {
    if (!open || id == null) return;
    let active = true;
    setWork(null);
    setAddingEvidence(false);
    setDeletingId(null);
    setAddingItems(false);
    setDraftItems([]);
    setEditing(false);
    setSuccess("");
    setLoading(true);
    setError("");
    setActionError("");
    loadWorkProgressDetail(id)
      .then((data) => {
        if (active) setWork(data);
      })
      .catch((e) => {
        if (active)
          setError(errorText(e, "Unable to load work progress details."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, id, retry]);
  const [type, unit] = TYPES[work?.progress_type] || [
    work?.progress_type_name || "Work Progress",
    "",
  ];

  const canEdit =
    Boolean(work) && ["recorded", "returned"].includes(work.status);
  const saveOverview = async (payload) => {
    if (!canEdit || busy) return;
    setBusy(true);
    setActionError("");
    setSuccess("");
    try {
      const response = await updateWorkProgress(work.id, payload);
      const updated = response?.data ?? response;
      if (updated?.id) setWork(updated);
      else setWork(await loadWorkProgressDetail(work.id));
      setEditing(false);
      setSuccess(response?.message || "Work progress updated successfully.");
      onUpdated?.();
    } catch (e) {
      const data = e?.response?.data;
      setActionError(
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([key, value]) =>
                  `${key}: ${Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : errorText(e, "Unable to update work progress."),
      );
    } finally {
      setBusy(false);
    }
  };
  const ItemComponent = ITEM_COMPONENTS[work?.progress_type];
  const startAddingItems = () => {
    if (!canEdit || busy || editing || !ItemComponent) return;
    setDraftItems([]);
    setActionError("");
    setSuccess("");
    setAddingItems(true);
  };
  const cancelAddingItems = () => {
    if (busy) return;
    setAddingItems(false);
    setDraftItems([]);
    setActionError("");
  };
  const saveItems = async () => {
    if (!canEdit || busy || !addingItems || !ItemComponent) return;
    if (!draftItems.length) {
      setActionError("Add at least one installation item before saving.");
      return;
    }
    setBusy(true);
    setActionError("");
    setSuccess("");
    try {
      const payload = {
        items: draftItems.map((item) => {
          const data = { ...item };
          delete data._key;
          return data;
        }),
      };
      const response = await addWorkProgressItems(work.id, payload);
      // The POST succeeded: clear the draft before any refresh to avoid resubmission.
      setDraftItems([]);
      setAddingItems(false);
      setSuccess(response?.message || "Installation items added successfully.");
      if (response?.data?.id) {
        setWork(response.data);
      } else {
        try {
          setWork(await loadWorkProgressDetail(work.id));
        } catch (e) {
          setActionError(
            "Items were saved, but details could not be refreshed. Reopen this record to see the latest items.",
          );
        }
      }
      onUpdated?.();
    } catch (e) {
      const data = e?.response?.data;
      setActionError(
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([key, value]) =>
                  `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : errorText(e, "Unable to add installation items."),
      );
    } finally {
      setBusy(false);
    }
  };
  const startAddingEvidence = () => {
    if (!canEdit || busy || editing || addingItems) return;
    setActionError("");
    setSuccess("");
    setAddingEvidence(true);
  };
  const cancelAddingEvidence = () => {
    if (busy) return;
    setAddingEvidence(false);
    setActionError("");
  };
  const changeEvidence = async (files, evidenceId) => {
    if (!canEdit || busy || editing || addingItems) return;
    const deleting = evidenceId != null;
    if (deleting ? addingEvidence : !addingEvidence || !files?.length) return;
    setBusy(true);
    setDeletingId(deleting ? evidenceId : null);
    setActionError("");
    setSuccess("");
    try {
      const response = deleting
        ? await deleteWorkProgressEvidence(evidenceId)
        : await addWorkProgressEvidence(work.id, { evidence: files });
      setAddingEvidence(false);
      setSuccess(
        response?.message ||
          (deleting
            ? "Evidence deleted successfully."
            : "Evidence added successfully."),
      );
      if (response?.data?.id) setWork(response.data);
      else {
        try {
          setWork(await loadWorkProgressDetail(work.id));
        } catch {
          setActionError(
            "Evidence was updated, but details could not be refreshed. Reopen this record.",
          );
        }
      }
      onUpdated?.();
    } catch (e) {
      const data = e?.response?.data;
      setActionError(
        data && typeof data === "object"
          ? Object.entries(data)
              .map(
                ([key, value]) =>
                  `${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : errorText(e, "Unable to update evidence."),
      );
    } finally {
      setDeletingId(null);
      setBusy(false);
    }
  };
  const items = work?.items || [];
  const evidence = work?.evidence || [];
  const tabs = work
    ? [
        {
          key: "overview",
          label: (
            <>
              <AppstoreOutlined /> Overview
            </>
          ),
          children: (
            <Overview
              work={work}
              type={type}
              editing={editing && canEdit}
              saving={busy}
              onCancel={() => {
                setEditing(false);
                setActionError("");
              }}
              onSave={saveOverview}
              action={
                !editing && canEdit ? (
                  <Button
                    type="primary"
                    icon={<EditOutlined />}
                    disabled={busy}
                    onClick={() => {
                      setEditing(true);
                      setSuccess("");
                      setActionError("");
                    }}
                  >
                    Edit
                  </Button>
                ) : null
              }
            />
          ),
        },
        ...((items.length || canEdit) && columns[work.progress_type]
          ? [
              {
                key: "items",
                label: (
                  <>
                    <UnorderedListOutlined /> Items ({items.length})
                  </>
                ),
                children: (
                  <section className="wpd-section">
                    <div className="wpd-section-heading">
                      <h3>{type}</h3>
                      {canEdit && !addingItems && (
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          disabled={busy || editing || !ItemComponent}
                          onClick={startAddingItems}
                        >
                          Add Items
                        </Button>
                      )}
                    </div>
                    <DataTable
                      records={items}
                      columns={columns[work.progress_type]}
                    />
                    {addingItems && canEdit && ItemComponent && (
                      <div style={{ marginTop: 20 }}>
                        <div className="wpd-section-heading">
                          <h3>Add {type} Items</h3>
                          <Tag>{draftItems.length} new items</Tag>
                        </div>
                        <Alert
                          type="info"
                          showIcon
                          title="Add new items below. Existing saved items will not be replaced."
                          style={{ marginBottom: 16 }}
                        />
                        <ItemComponent
                          contractId={asId(work.contract)}
                          locationId={asId(work.location)}
                          workDate={work.work_date}
                          items={draftItems}
                          onChange={setDraftItems}
                          lookups={lookups}
                          disabled={busy}
                        />
                        <Space style={{ marginTop: 16 }}>
                          <Button disabled={busy} onClick={cancelAddingItems}>
                            Cancel
                          </Button>
                          <Button
                            type="primary"
                            loading={busy}
                            disabled={!draftItems.length || busy}
                            onClick={saveItems}
                          >
                            Save Items
                          </Button>
                        </Space>
                      </div>
                    )}
                  </section>
                ),
              },
            ]
          : []),
        {
          key: "evidence",
          label: (
            <>
              <FileTextOutlined /> Evidence ({evidence.length})
            </>
          ),
          children: (
            <Evidence
              records={evidence}
              canEdit={canEdit}
              busy={busy}
              adding={addingEvidence}
              deletingId={deletingId}
              onSave={(files) => changeEvidence(files, null)}
              onCancel={cancelAddingEvidence}
              onDelete={(evidenceId) => changeEvidence(null, evidenceId)}
              action={
                canEdit && !addingEvidence ? (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    disabled={busy || editing || addingItems}
                    onClick={startAddingEvidence}
                  >
                    Add Evidence
                  </Button>
                ) : null
              }
            />
          ),
        },
      ]
    : [];
  return (
    <Modal
      open={open}
      onCancel={busy ? undefined : onClose}
      width={1100}
      centered
      className="work-progress-detail-modal work-progress-modal"
      title={
        <div className="wpd-title">
          <div className="wpd-title-icon">
            <FundProjectionScreenOutlined />
          </div>
          <div>
            <h2>Work Progress Details</h2>
            <p>Review completed works and supporting evidence.</p>
          </div>
        </div>
      }
      footer={
        <Button disabled={busy} onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="wpd-content">
        {loading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : error ? (
          <Alert
            type="error"
            showIcon
            title="Unable to load work progress"
            description={error}
            action={
              <Button onClick={() => setRetry((n) => n + 1)}>Retry</Button>
            }
          />
        ) : work ? (
          <>
            <div className="wpd-summary">
              <div>
                <span className="wpd-reference">Work Progress #{work.id}</span>
                <h3>{type}</h3>
                <span>{date(work.work_date)}</span>
                <Tag color={work.status === "approved" ? "green" : "default"}>
                  {work.status === "approved" ? "Approved" : "Recorded"}
                </Tag>
              </div>
              <div className="wpd-quantity">
                <span>Completed Quantity</span>
                <strong>
                  {quantity(work.completed_quantity)}{" "}
                  <small>{work.unit_name || unit}</small>
                </strong>
              </div>
            </div>
            {actionError && <Alert type="error" showIcon title={actionError} />}
            {success && <Alert type="success" showIcon title={success} />}
            <Tabs
              activeKey={
                tabs.some((item) => item.key === tab) ? tab : "overview"
              }
              onChange={(key) => {
                if (!busy && !editing && !addingItems && !addingEvidence)
                  setTab(key);
              }}
              items={tabs}
            />
          </>
        ) : (
          <Empty description="No work progress details" />
        )}
      </div>
    </Modal>
  );
};
