/* eslint-disable react-hooks/set-state-in-effect */
"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Upload,
} from "antd";
import { InboxOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import {
  loadMaterialFATDetail,
  scheduleMaterialFAT,
  startMaterialFAT,
  completeMaterialFAT,
  approveMaterialFAT,
  rejectMaterialFAT,
  uploadMaterialFATEvidence,
} from "@/services/executionService";

const DOCUMENT_TYPES = [
  { value: "test_report", label: "Test Report" },
  { value: "certificate", label: "Certificate" },
  { value: "photograph", label: "Photograph" },
  { value: "checklist", label: "Checklist" },
  { value: "other", label: "Other" },
];
const FILE_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpeg",
  "image/png": "png",
};
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const FAT_ACTIONS = {
  schedule: scheduleMaterialFAT,
  start: startMaterialFAT,
  complete: completeMaterialFAT,
  approve: approveMaterialFAT,
  reject: rejectMaterialFAT,
  evidence: uploadMaterialFATEvidence,
};

const errorText = (err) => {
  const d = err?.response?.data;
  return typeof d === "string"
    ? d
    : d?.detail ||
        d?.message ||
        (d ? JSON.stringify(d) : err?.message) ||
        "Request failed.";
};
const labels = {
  schedule: "Schedule FAT",
  start: "Start FAT",
  complete: "Record Results",
  approve: "Approve FAT",
  reject: "Reject FAT",
  evidence: "Upload Evidence",
};
const dateText = (v) => (v ? dayjs(v).format("DD MMM YYYY") : "—");
const idOf = (v) => (typeof v === "object" && v !== null ? v.id : v);
const normalizeSampleQuantity = (value) => {
  if (value == null || value === "") return undefined;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return undefined;
  const fraction = match[2] || "";
  let units =
    BigInt(match[1]) * 1000n + BigInt(fraction.padEnd(3, "0").slice(0, 3));
  if (/[1-9]/.test(fraction.slice(3))) units += 1n;
  return `${units / 1000n}.${String(units % 1000n).padStart(3, "0")}`;
};

const positive = [
  { required: true },
  {
    validator: (_, v) =>
      /^(?:\d{1,15})(?:\.\d{1,3})?$/.test(String(v)) && Number(v) > 0
        ? Promise.resolve()
        : Promise.reject(
            new Error("Enter a positive quantity with up to 3 decimal places."),
          ),
  },
];

export const FATReviewModal = ({
  open,
  contractId,
  fatId,
  canReview,
  onClose,
  onSuccess,
  onUpdated,
}) => {
  const [fat, setFat] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [action, setAction] = useState(null);
  const [file, setFile] = useState(null);
  const [form] = Form.useForm();
  const busy = useRef(false);
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const record = await loadMaterialFATDetail(contractId, fatId);
      if (String(record?.id) !== String(fatId))
        throw new Error("Invalid FAT response.");
      setFat(record);
    } catch (err) {
      setFat(null);
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [contractId, fatId]);
  useEffect(() => {
    if (open && contractId && fatId) load();
  }, [open, contractId, fatId, load]);
  const status = fat?.status;
  const actionLabel = (value) =>
    value === "schedule" && status === "scheduled"
      ? "Reschedule FAT"
      : labels[value];
  const actions =
    !canReview || loading || error
      ? []
      : status === "requested"
        ? ["schedule"]
        : status === "scheduled"
          ? [
              "schedule",
              ...(fat.scheduled_date &&
              !dayjs(fat.scheduled_date).isAfter(dayjs(), "day")
                ? ["start"]
                : []),
            ]
          : status === "in_progress"
            ? ["evidence", "complete"]
            : status === "completed"
              ? [
                  "evidence",
                  ...(fat.result === "passed" ? ["approve"] : []),
                  "reject",
                ]
              : [];
  const begin = (next) => {
    form.resetFields();
    setFile(null);
    setAction(next);
    form.setFieldsValue({
      scheduled_date: fat.scheduled_date
        ? dayjs(fat.scheduled_date)
        : undefined,
      approved_quantity: fat.requested_quantity,
      sample_quantity: normalizeSampleQuantity(fat.required_sample_quantity),
      document_type: "test_report",
    });
  };
  const submit = async (values) => {
    if (busy.current || !actions.includes(action)) return;
    busy.current = true;
    setSaving(true);
    let failure;
    try {
      showLoading({
        title: actionLabel(action),
        description: "Saving factory acceptance test. Please wait...",
      });
      let payload = {};
      if (action === "schedule")
        payload = {
          scheduled_date: values.scheduled_date.format("YYYY-MM-DD"),
        };
      if (action === "complete")
        payload = {
          result: values.result,
          sample_quantity: String(values.sample_quantity),
          certificate_number: values.certificate_number || "",
          test_findings: values.test_findings,
        };
      if (action === "approve") {
        if (Number(values.approved_quantity) > Number(fat.requested_quantity))
          throw new Error("Approved quantity exceeds requested quantity.");
        payload = {
          approved_quantity: String(values.approved_quantity),
          remarks: values.remarks || "",
        };
      }
      if (action === "reject") payload = { remarks: values.remarks };
      if (action === "evidence") {
        if (!file || file.size > MAX_FILE_SIZE)
          throw new Error("Select a PDF, JPEG or PNG file up to 10 MB.");
        const fileType = FILE_TYPES[file.type];
        if (!fileType) throw new Error("Unsupported file type.");
        const document = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        payload = {
          document_type: values.document_type,
          filename: file.name,
          file_type: fileType,
          document,
          description: values.description || "",
        };
      }
      await FAT_ACTIONS[action](contractId, fatId, payload);
    } catch (err) {
      failure = errorText(err);
    } finally {
      busy.current = false;
      setSaving(false);
      hideLoading();
    }
    if (failure) {
      showError("Unable to save FAT", failure);
      return;
    }
    showSuccess(
      "FAT Updated",
      `${actionLabel(action)} completed successfully.`,
    );
    setAction(null);
    if (["approve", "reject"].includes(action)) {
      onSuccess?.();
      return;
    }
    await load();
    onUpdated?.();
  };
  return (
    <>
      <Modal
        open={open}
        title="Factory Acceptance Test Review"
        width={1000}
        centered
        mask={{ closable: false }}
        closable={!saving && !action}
        keyboard={!saving && !action}
        onCancel={() => !saving && !action && onClose?.()}
        footer={
          <Space wrap>
            <Button
              onClick={load}
              disabled={saving || !!action}
              loading={loading}
            >
              Refresh
            </Button>
            <Button onClick={onClose} disabled={saving || !!action}>
              Close
            </Button>
            {actions.map((a) => (
              <Button
                key={a}
                type={a === "reject" ? "default" : "primary"}
                danger={a === "reject"}
                disabled={saving || !!action}
                onClick={() => begin(a)}
              >
                {actionLabel(a)}
              </Button>
            ))}
          </Space>
        }
      >
        {loading ? (
          <Spin />
        ) : error ? (
          <Alert type="error" title={error} showIcon />
        ) : (
          fat && (
            <>
              <Descriptions
                bordered
                size="small"
                column={2}
                items={[
                  ["Reference", fat.reference_number],
                  [
                    "Status",
                    <Tag key="status">{status?.replaceAll("_", " ")}</Tag>,
                  ],
                  [
                    "Purchase Item",
                    fat.material_name || idOf(fat.purchase_item),
                  ],
                  ["Requested Quantity", fat.requested_quantity],
                  [
                    "Sample Percentage",
                    fat.sample_percentage == null ||
                    fat.sample_percentage === ""
                      ? "—"
                      : `${Number(fat.sample_percentage)}%`,
                  ],
                  ["Required Sample", fat.required_sample_quantity],
                  ["Preferred Date", dateText(fat.preferred_date)],
                  ["Scheduled Date", dateText(fat.scheduled_date)],
                  ["Result", fat.result],
                  ["Tested Sample", fat.sample_quantity],
                  ["Approved Quantity", fat.approved_quantity],
                  ["Certificate", fat.certificate_number],
                  ["Findings", fat.test_findings],
                  ["Remarks", fat.remarks],
                  ["Approval Remarks", fat.approval_remarks],
                ].map(([label, children]) => ({
                  key: label,
                  label,
                  children: children ?? "—",
                }))}
              />
              <h4>Test Evidence</h4>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={fat.evidence || []}
                columns={[
                  { title: "Filename", dataIndex: "filename" },
                  {
                    title: "Type",
                    dataIndex: "document_type",
                    render: (value) =>
                      DOCUMENT_TYPES.find((item) => item.value === value)
                        ?.label ||
                      value ||
                      "—",
                  },
                  { title: "Description", dataIndex: "description" },
                ]}
              />
            </>
          )
        )}
      </Modal>
      <Modal
        open={!!action}
        title={actionLabel(action)}
        centered
        mask={{ closable: false }}
        closable={!saving}
        keyboard={!saving}
        onCancel={() => !saving && setAction(null)}
        onOk={() => form.submit()}
        confirmLoading={saving}
        cancelButtonProps={{ disabled: saving }}
        okText={actionLabel(action)}
        okButtonProps={{ disabled: saving || (action === "evidence" && !file) }}
      >
        <Form form={form} layout="vertical" onFinish={submit} disabled={saving}>
          {action === "schedule" && (
            <Form.Item
              name="scheduled_date"
              label="Scheduled Date"
              rules={[{ required: true }]}
            >
              <DatePicker
                style={{ width: "100%" }}
                disabledDate={(d) => d && d.isBefore(dayjs(), "day")}
              />
            </Form.Item>
          )}
          {action === "start" && (
            <Alert
              type="info"
              title="Confirm that factory testing has started."
            />
          )}
          {action === "complete" && (
            <>
              <Form.Item
                name="result"
                label="Result"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: "passed", label: "Passed" },
                    { value: "failed", label: "Failed" },
                  ]}
                />
              </Form.Item>
              <Form.Item
                name="sample_quantity"
                label="Tested Sample Quantity"
                rules={positive}
              >
                <InputNumber
                  stringMode
                  precision={3}
                  min="0.001"
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item name="certificate_number" label="Certificate Number">
                <Input maxLength={100} />
              </Form.Item>
              <Form.Item
                name="test_findings"
                label="Test Findings"
                rules={[{ required: true, whitespace: true }]}
              >
                <Input.TextArea rows={4} />
              </Form.Item>
            </>
          )}
          {action === "approve" && (
            <Form.Item
              name="approved_quantity"
              label="Approved Quantity"
              rules={positive}
            >
              <InputNumber
                stringMode
                precision={3}
                min="0.001"
                max={fat?.requested_quantity}
                style={{ width: "100%" }}
              />
            </Form.Item>
          )}
          {["approve", "reject"].includes(action) && (
            <Form.Item
              name="remarks"
              label="Decision Remarks"
              rules={
                action === "reject"
                  ? [{ required: true, whitespace: true }]
                  : []
              }
            >
              <Input.TextArea rows={4} />
            </Form.Item>
          )}
          {action === "evidence" && (
            <>
              <Form.Item
                name="document_type"
                label="Document Type"
                rules={[{ required: true, message: "Select a document type." }]}
              >
                <Select
                  options={DOCUMENT_TYPES}
                  placeholder="Select document type"
                />
              </Form.Item>
              <Form.Item label="Evidence File" required>
                <Upload.Dragger
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  multiple={false}
                  maxCount={1}
                  disabled={saving}
                  fileList={
                    file
                      ? [
                          {
                            uid: file.uid || "evidence",
                            name: file.name,
                            size: file.size,
                            type: file.type,
                            originFileObj: file,
                          },
                        ]
                      : []
                  }
                  beforeUpload={(selectedFile) => {
                    if (!FILE_TYPES[selectedFile.type]) {
                      showError(
                        "Invalid File",
                        "Only PDF, JPEG and PNG files are allowed.",
                      );
                      return Upload.LIST_IGNORE;
                    }
                    if (
                      selectedFile.size > MAX_FILE_SIZE ||
                      selectedFile.size === 0
                    ) {
                      showError(
                        "Invalid File Size",
                        "Select a non-empty file up to 10 MB.",
                      );
                      return Upload.LIST_IGNORE;
                    }
                    if (selectedFile.name.length > 255) {
                      showError(
                        "Invalid Filename",
                        "Filename must not exceed 255 characters.",
                      );
                      return Upload.LIST_IGNORE;
                    }
                    setFile(selectedFile);
                    return false;
                  }}
                  onRemove={() => {
                    if (saving) return false;
                    setFile(null);
                    return true;
                  }}
                  showUploadList={{
                    showRemoveIcon: !saving,
                    showPreviewIcon: false,
                  }}
                >
                  <p className="ant-upload-drag-icon">
                    <InboxOutlined />
                  </p>
                  <p className="ant-upload-text">
                    Click or drag evidence file here
                  </p>
                  <p className="ant-upload-hint">
                    PDF, JPEG or PNG · Maximum 10 MB · One file at a time
                  </p>
                </Upload.Dragger>
              </Form.Item>
              <Form.Item name="description" label="Description">
                <Input.TextArea />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </>
  );
};
