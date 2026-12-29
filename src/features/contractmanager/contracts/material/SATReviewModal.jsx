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
  loadMaterialSATDetail,
  loadMaterialDeliveryDetail,
  scheduleMaterialSAT,
  startMaterialSAT,
  completeMaterialSAT,
  approveMaterialSAT,
  rejectMaterialSAT,
  uploadMaterialSATEvidence,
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

const SAT_ACTIONS = {
  schedule: scheduleMaterialSAT,
  start: startMaterialSAT,
  complete: completeMaterialSAT,
  approve: approveMaterialSAT,
  reject: rejectMaterialSAT,
  evidence: uploadMaterialSATEvidence,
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
  schedule: "Schedule SAT",
  start: "Start SAT",
  complete: "Record Results",
  approve: "Approve SAT",
  reject: "Reject SAT",
  evidence: "Upload Evidence",
};
const dateText = (v) => (v ? dayjs(v).format("DD MMM YYYY") : "—");
const idOf = (v) => (typeof v === "object" && v !== null ? v.id : v);
const units = (value) => {
  const match = /^(\d{1,15})(?:\.(\d{1,3}))?$/.exec(String(value));
  return match
    ? BigInt(match[1]) * 1000n + BigInt((match[2] || "").padEnd(3, "0"))
    : null;
};
const quantityRules = (positive = false) => [
  { required: true },
  {
    validator: (_, value) => {
      const n = units(value);
      return n !== null && (!positive || n > 0n)
        ? Promise.resolve()
        : Promise.reject(
            new Error("Enter a valid quantity with up to 3 decimal places."),
          );
    },
  },
];

export const SATReviewModal = ({
  open,
  contractId,
  satId,
  canReview,
  onClose,
  onSuccess,
  onUpdated,
}) => {
  const [sat, setSat] = useState(null);
  const [batch, setBatch] = useState(null);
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
      const record = await loadMaterialSATDetail(contractId, satId);
      if (String(record?.id) !== String(satId))
        throw new Error("Invalid SAT response.");
      const batchId = idOf(record.batch);
      if (!batchId) throw new Error("SAT delivery batch is missing.");
      const deliveryBatch = await loadMaterialDeliveryDetail(
        contractId,
        batchId,
      );
      if (String(deliveryBatch?.id) !== String(batchId))
        throw new Error("Invalid delivery batch response.");
      setBatch(deliveryBatch);
      setSat(record);
    } catch (err) {
      setSat(null);
      setBatch(null);
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [contractId, satId]);
  useEffect(() => {
    if (open && contractId && satId) load();
  }, [open, contractId, satId, load]);
  const status = sat?.status;
  const deliveryMap = new Map(
    (batch?.items || []).map((item) => [String(item.id), item]),
  );
  const materialName = (row) =>
    deliveryMap.get(String(idOf(row.delivery)))?.material_name ||
    String(idOf(row.delivery));
  const allPassed =
    sat?.items?.length > 0 &&
    sat.items.every((item) => item.result === "passed");
  const actionLabel = (value) =>
    value === "schedule" && status === "scheduled"
      ? "Reschedule SAT"
      : labels[value];
  const actions =
    !canReview || loading || error
      ? []
      : status === "requested"
        ? ["schedule"]
        : status === "scheduled"
          ? [
              "schedule",
              ...(sat.scheduled_date &&
              !dayjs(sat.scheduled_date).isAfter(dayjs(), "day")
                ? ["start"]
                : []),
            ]
          : status === "in_progress"
            ? ["evidence", "complete"]
            : status === "completed"
              ? [
                  "evidence",
                  ...(sat.result === "passed" && allPassed ? ["approve"] : []),
                  "reject",
                ]
              : [];
  const begin = (next) => {
    form.resetFields();
    setFile(null);
    setAction(next);
    form.setFieldsValue({
      scheduled_date: sat.scheduled_date
        ? dayjs(sat.scheduled_date)
        : undefined,
      items: (sat.items || []).map(() => ({
        result: undefined,
        sample_quantity: undefined,
        accepted_quantity: undefined,
        rejected_quantity: undefined,
        findings: "",
      })),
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
        description: "Saving site acceptance test. Please wait...",
      });
      let payload = {};
      if (action === "schedule")
        payload = {
          scheduled_date: values.scheduled_date.format("YYYY-MM-DD"),
        };
      if (action === "complete") {
        if (!sat.items?.length || values.items?.length !== sat.items.length)
          throw new Error("Provide results for every delivery item.");
        payload = {
          test_findings: values.test_findings || "",
          items: sat.items.map((item, index) => {
            const row = values.items[index];
            const delivered = units(item.delivered_quantity);
            const sample = units(row.sample_quantity);
            const accepted = units(row.accepted_quantity);
            const rejected = units(row.rejected_quantity);
            if (
              delivered === null ||
              sample === null ||
              sample <= 0n ||
              sample > delivered ||
              accepted === null ||
              rejected === null ||
              accepted + rejected !== delivered
            )
              throw new Error(
                `${materialName(item)}: sample must be positive and within delivered quantity; accepted plus rejected must equal delivered quantity.`,
              );
            if (row.result === "passed" && rejected !== 0n)
              throw new Error(
                "Passed materials cannot have rejected quantities.",
              );
            if (
              row.result === "failed" &&
              (rejected <= 0n || !row.findings?.trim())
            )
              throw new Error(
                "Failed materials require rejected quantity and findings.",
              );
            return {
              delivery: idOf(item.delivery),
              result: row.result,
              sample_quantity: String(row.sample_quantity),
              accepted_quantity: String(row.accepted_quantity),
              rejected_quantity: String(row.rejected_quantity),
              findings: row.findings || "",
            };
          }),
        };
      }
      if (action === "approve") payload = { remarks: values.remarks || "" };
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
      await SAT_ACTIONS[action](contractId, satId, payload);
    } catch (err) {
      failure = errorText(err);
    } finally {
      busy.current = false;
      setSaving(false);
      hideLoading();
    }
    if (failure) {
      showError("Unable to save SAT", failure);
      return;
    }
    showSuccess(
      "SAT Updated",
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
        title="Site Acceptance Test Review"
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
          sat && (
            <>
              <Descriptions
                bordered
                size="small"
                column={2}
                items={[
                  ["Reference", sat.reference_number],
                  [
                    "Status",
                    <Tag key="status">{status?.replaceAll("_", " ")}</Tag>,
                  ],
                  ["Delivery Batch", batch?.reference_number],
                  ["Delivery Date", dateText(batch?.delivery_date)],
                  ["Delivery Location", batch?.delivery_location],
                  ["Preferred Date", dateText(sat.preferred_date)],
                  ["Scheduled Date", dateText(sat.scheduled_date)],
                  ["Result", sat.result],
                  ["Findings", sat.test_findings],
                  ["Remarks", sat.remarks],
                  ["Approval Remarks", sat.approval_remarks],
                ].map(([label, children]) => ({
                  key: label,
                  label,
                  children: children ?? "—",
                }))}
              />
              <h4>Delivered Materials</h4>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={sat.items || []}
                columns={[
                  { title: "Material", render: (_, row) => materialName(row) },
                  {
                    title: "Unit",
                    render: (_, row) =>
                      deliveryMap.get(String(idOf(row.delivery)))?.unit || "—",
                  },
                  ...[
                    ["Delivered", "delivered_quantity"],
                    ["Sample", "sample_quantity"],
                    ["Accepted", "accepted_quantity"],
                    ["Rejected", "rejected_quantity"],
                    ["Result", "result"],
                    ["Findings", "findings"],
                  ].map(([title, dataIndex]) => ({ title, dataIndex })),
                ]}
              />
              <h4>Test Evidence</h4>
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={sat.evidence || []}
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
        width={action === "complete" ? 900 : 560}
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
            <Alert type="info" title="Confirm that site testing has started." />
          )}
          {action === "complete" && (
            <>
              {(sat?.items || []).map((item, index) => (
                <div
                  key={item.id}
                  style={{
                    border: "1px solid #ddd",
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                  }}
                >
                  <strong>{materialName(item)}</strong>
                  <p>
                    Delivered: {item.delivered_quantity}{" "}
                    {deliveryMap.get(String(idOf(item.delivery)))?.unit}
                  </p>
                  <Form.Item
                    name={["items", index, "result"]}
                    label="Result"
                    rules={[{ required: true }]}
                  >
                    <Select
                      options={[
                        { value: "passed", label: "Passed" },
                        { value: "failed", label: "Failed" },
                      ]}
                      onChange={(value) => {
                        form.setFieldValue(
                          ["items", index, "accepted_quantity"],
                          value === "passed"
                            ? item.delivered_quantity
                            : undefined,
                        );
                        form.setFieldValue(
                          ["items", index, "rejected_quantity"],
                          value === "passed" ? "0" : undefined,
                        );
                      }}
                    />
                  </Form.Item>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3,minmax(0,1fr))",
                      gap: 12,
                    }}
                  >
                    {[
                      ["sample_quantity", "Tested Sample"],
                      ["accepted_quantity", "Accepted"],
                      ["rejected_quantity", "Rejected"],
                    ].map(([name, label]) => (
                      <Form.Item
                        key={name}
                        name={["items", index, name]}
                        label={label}
                        rules={quantityRules(name === "sample_quantity")}
                      >
                        <InputNumber
                          stringMode
                          precision={3}
                          min={name === "sample_quantity" ? "0.001" : "0"}
                          max={item.delivered_quantity}
                          controls={false}
                          style={{ width: "100%" }}
                        />
                      </Form.Item>
                    ))}
                  </div>
                  <Form.Item
                    name={["items", index, "findings"]}
                    label="Material Findings"
                  >
                    <Input.TextArea rows={2} />
                  </Form.Item>
                </div>
              ))}
              <Form.Item name="test_findings" label="Overall Test Findings">
                <Input.TextArea rows={3} />
              </Form.Item>
            </>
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
