/* eslint-disable @next/next/no-img-element */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  Empty,
  Input,
  Modal,
  Skeleton,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import {
  DownloadOutlined,
  EyeOutlined,
  FileTextOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { InvoicePaymentModal } from "./InvoicePayment";
import {
  loadInvoiceDetail,
  loadInvoiceDocument,
  approveInvoice,
  returnInvoice,
  updateInvoice,
  resubmitInvoice,
} from "@/services/financeService";
import "@/styles/contractor/invoicedetailmodal.scss";

const array = (value) => (Array.isArray(value) ? value : []);
const label = (value) =>
  value == null || value === "" ? "—" : String(value).replaceAll("_", " ");
const date = (value, time = false) =>
  value && dayjs(value).isValid()
    ? dayjs(value).format(time ? "DD MMM YYYY, HH:mm" : "DD MMM YYYY")
    : "—";
const money = (value, currency = "") => {
  const match = String(value ?? "").match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return "—";
  return `${currency ? currency + " " : ""}${match[1]}${match[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${(match[3] || "").padEnd(2, "0")}`;
};
const colors = {
  submitted: "blue",
  cm_approved: "cyan",
  fm_approved: "purple",
  approved: "green",
  paid: "green",
  successful: "green",
  partially_paid: "cyan",
  returned: "orange",
  rejected: "red",
  failed: "red",
  pending: "gold",
  processing: "blue",
  payment_processing: "blue",
};
const statusTag = (value, name) => (
  <Tag color={colors[value] || "default"}>{name || label(value)}</Tag>
);
const unwrap = (response) => {
  const body = response?.data ?? response;
  return body?.data ?? body;
};
const errorText = (error) =>
  typeof error?.response?.data?.detail === "string"
    ? error.response.data.detail
    : error?.message || "Unable to complete the request.";
const empty = (text) => (
  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={text} />
);
const tableProps = {
  size: "small",
  rowKey: "id",
  pagination: { pageSize: 8, hideOnSinglePage: true },
  scroll: { x: "max-content" },
};

function FinancialSummary({ invoice }) {
  const rows = [
    ["Gross amount", "gross_amount"],
    ["Tax amount", "tax_amount"],
    ["Retention", "retention_amount"],
    ["Withholding tax", "withholding_tax"],
    ["Advance recovery", "advance_recovery_amount"],
    ["Other deductions", "other_deductions"],
    ["Total deductions", "total_deductions"],
    ["Net invoice amount", "net_amount"],
    ["Paid amount", "paid_amount"],
    ["Outstanding amount", "outstanding_amount"],
  ];
  return (
    <section className="invoice-detail__panel">
      <h3>Financial breakdown</h3>
      {rows.map(([name, key]) => (
        <div
          key={key}
          className={`invoice-detail__financial-row ${key === "net_amount" ? "invoice-detail__financial-row--net" : ""}`}
        >
          <span>{name}</span>
          <strong>{money(invoice[key], invoice.currency)}</strong>
        </div>
      ))}
      {invoice.deduction_remarks && (
        <p className="invoice-detail__note">{invoice.deduction_remarks}</p>
      )}
    </section>
  );
}

function ApprovalHistory({ invoice }) {
  const stages = [
    ["contract_manager", "Contract Manager"],
    ["finance_manager", "Finance Manager"],
    ["finance_director", "Finance Director"],
  ];
  const pending = {
    submitted: "contract_manager",
    cm_approved: "finance_manager",
    fm_approved: "finance_director",
  }[invoice.status];
  const approvals = array(invoice.approvals);
  return (
    <>
      <div className="invoice-detail__stages">
        {stages.map(([key, name]) => {
          const decision = approvals.find(
            (a) =>
              a.stage === key &&
              a.revision === invoice.revision &&
              a.is_active !== false,
          );
          return (
            <section className="invoice-detail__panel" key={key}>
              <h3>{name}</h3>
              {pending === key ? (
                <Tag color="gold">Awaiting review</Tag>
              ) : decision ? (
                statusTag(decision.decision, decision.decision_name)
              ) : (
                <Tag>Not recorded</Tag>
              )}
              <p className="invoice-detail__note">
                {decision
                  ? date(decision.decided_at, true)
                  : `Revision ${invoice.revision}`}
              </p>
            </section>
          );
        })}
      </div>
      <Alert
        type="info"
        showIcon
        title="Approval stages reflect invoice status and recorded decisions. Pending task assignments are not included in this API response."
      />
      <Table
        {...tableProps}
        dataSource={approvals}
        locale={{ emptyText: empty("No approval decisions recorded") }}
        columns={[
          { title: "Revision", dataIndex: "revision" },
          { title: "Stage", render: (_, r) => r.stage_name || label(r.stage) },
          {
            title: "Decision",
            render: (_, r) => statusTag(r.decision, r.decision_name),
          },
          { title: "Decided at", render: (_, r) => date(r.decided_at, true) },
          {
            title: "Net amount",
            render: (_, r) => money(r.net_amount, invoice.currency),
          },
          {
            title: "Validity",
            render: (_, r) =>
              r.is_active === false ? (
                <Tag>Historical</Tag>
              ) : r.is_active === true ? (
                <Tag color="green">Active</Tag>
              ) : (
                "—"
              ),
          },
          { title: "Remarks", dataIndex: "remarks", render: label },
        ]}
      />
    </>
  );
}

export function InvoiceDetailModal({
  open = true,
  invoiceId,
  mode: requestedMode = "readonly",
  allowedModes,
  approvalTaskId,
  onClose,
  onEdit,
  onSuccess,
}) {
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const actionLock = useRef(false);
  const [edit, setEdit] = useState(null);
  const [replacement, setReplacement] = useState(null);
  const [reviewAction, setReviewAction] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState("overview");
  const [downloading, setDownloading] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const previewRequest = useRef(0);
  const previewUrl = useRef(null);

  function closePreview() {
    previewRequest.current += 1;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
    setPreview(null);
    setPreviewing(null);
  }

  useEffect(() => {
    setPreview(null);
    setPreviewing(null);
    return () => {
      previewRequest.current += 1;
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = null;
    };
  }, [open, invoiceId]);

  async function previewDocument(row) {
    closePreview();
    const request = ++previewRequest.current;
    setPreviewing(row.id);
    setPreview({ filename: row.filename, loading: true });
    try {
      const doc = unwrap(await loadInvoiceDocument(row.id));
      if (request !== previewRequest.current) return;
      const mime = {
        pdf: "application/pdf",
        jpeg: "image/jpeg",
        jpg: "image/jpeg",
        png: "image/png",
      }[String(doc?.file_type || row.file_type).toLowerCase()];
      if (!mime || typeof doc?.document !== "string")
        throw new Error("Unsupported or missing document.");
      const raw = doc.document.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
      const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
      if (!bytes.length) throw new Error("Document is empty.");
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      previewUrl.current = url;
      setPreview({ url, mime, filename: doc.filename || row.filename });
    } catch (err) {
      if (request === previewRequest.current)
        setPreview({ filename: row.filename, error: errorText(err) });
    } finally {
      if (request === previewRequest.current) setPreviewing(null);
    }
  }
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    if (!open || !invoiceId) return;
    let active = true;
    setLoading(true);
    setError("");
    setInvoice(null);
    setTab("overview");
    Promise.resolve()
      .then(() => loadInvoiceDetail(invoiceId))
      .then((response) => {
        const result = unwrap(response);
        if (!result?.id || String(result.id) !== String(invoiceId))
          throw new Error("Invalid invoice response.");
        if (active) setInvoice(result);
      })
      .catch((err) => {
        if (active) setError(errorText(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, invoiceId, refresh]);

  async function downloadDocument(row) {
    if (downloading) return;
    setDownloading(row.id);
    try {
      const doc = unwrap(await loadInvoiceDocument(row.id));
      const mime = {
        pdf: "application/pdf",
        jpeg: "image/jpeg",
        jpg: "image/jpeg",
        png: "image/png",
      }[String(doc?.file_type || row.file_type).toLowerCase()];
      if (!mime || typeof doc?.document !== "string")
        throw new Error("Unsupported or missing document.");
      const raw = doc.document.replace(/^data:[^,]*,/, "").replace(/\s/g, "");
      const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
      if (!bytes.length) throw new Error("Document is empty.");
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      const link = document.createElement("a");
      link.href = url;
      link.download = String(
        doc.filename || row.filename || "invoice-document",
      ).replace(/[\\/]/g, "_");
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      messageApi.error(errorText(err));
    } finally {
      setDownloading(null);
    }
  }

  const status = invoice?.status;
  const stageMode = {
    draft: "contractor",
    returned: "contractor",
    submitted: "cm",
    cm_approved: "fm",
    fm_approved: "df",
    approved: "fo",
    payment_processing: "fo",
    partially_paid: "fo",
  }[status];
  const mode =
    requestedMode === "contractor"
      ? "contractor"
      : Array.isArray(allowedModes)
        ? allowedModes.includes(stageMode)
          ? stageMode
          : "readonly"
        : requestedMode;
  const ready =
    open &&
    !loading &&
    !error &&
    invoice &&
    String(invoice.id) === String(invoiceId);
  const canEdit =
    ready && mode === "contractor" && ["draft", "returned"].includes(status);
  const canReview =
    ready &&
    mode !== "contractor" &&
    { cm: "submitted", fm: "cm_approved", df: "fm_approved" }[mode] === status;
  const canPay =
    ready &&
    mode === "fo" &&
    ["approved", "payment_processing", "partially_paid"].includes(status) &&
    Number(invoice.outstanding_amount) > 0;
  const returnTarget = {
    cm: "Contractor",
    fm: "Contract Manager",
    df: "Finance Manager",
  }[mode];

  const needsFunding = ["fm", "df", "fo"].includes(mode);
  const funding = invoice?.funding;
  const fundingAllowed = !needsFunding || funding?.can_proceed === true;
  const canSubmitReview = Boolean(
    canReview && approvalTaskId && fundingAllowed,
  );

  function openReview(action) {
    if (!canSubmitReview || actionBusy || actionLock.current) return;
    setRemarks("");
    setReviewError("");
    setReviewAction(action);
  }

  async function submitReview() {
    if (!canSubmitReview || !reviewAction || actionLock.current) return;
    const text = remarks.trim();
    if (reviewAction === "return" && !text) {
      setReviewError("Return remarks are required.");
      return;
    }
    actionLock.current = true;
    setActionBusy(true);
    setReviewError("");
    try {
      const service =
        reviewAction === "return" ? returnInvoice : approveInvoice;
      await service(invoiceId, { task_id: approvalTaskId, remarks: text });
    } catch (err) {
      const body = err?.response?.data;
      const details =
        body && typeof body === "object"
          ? Object.entries(body)
              .map(
                ([key, value]) =>
                  `${key}: ${Array.isArray(value) ? value.join("; ") : typeof value === "object" ? JSON.stringify(value) : value}`,
              )
              .join("; ")
          : "";
      setReviewError(details || errorText(err));
      return;
    } finally {
      actionLock.current = false;
      setActionBusy(false);
    }
    messageApi.success(
      reviewAction === "return"
        ? "Invoice returned successfully."
        : "Invoice approved successfully.",
    );
    setReviewAction(null);
    setInvoice(null);
    if (onSuccess) onSuccess();
    else onClose?.();
  }

  function openUpdate() {
    if (!canEdit || actionLock.current) return;
    setEdit({
      invoice_number: invoice.invoice_number,
      invoice_date: invoice.invoice_date,
      description: invoice.description || "",
      remarks: invoice.remarks || "",
      invoice_amount: "",
    });
    setReplacement(null);
    setReviewError("");
  }

  async function saveUpdate() {
    if (!canEdit || !edit || actionLock.current) return;
    if (
      !edit.invoice_number.trim() ||
      !edit.invoice_date ||
      !replacement ||
      !/^\d+(\.\d{1,2})?$/.test(edit.invoice_amount)
    ) {
      setReviewError(
        "Enter invoice number, date, amount and attach the revised invoice.",
      );
      return;
    }
    actionLock.current = true;
    setActionBusy(true);
    setReviewError("");
    try {
      const types = {
        "application/pdf": "pdf",
        "image/jpeg": "jpeg",
        "image/png": "png",
      };
      if (!types[replacement.type] || replacement.size > 10 * 1024 * 1024)
        throw new Error("Attach a PDF, JPEG or PNG up to 10 MB.");
      const document = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Cannot read attachment."));
        reader.readAsDataURL(replacement);
      });
      const documents = await Promise.all(
        array(invoice.documents)
          .filter(
            (d) =>
              Number(d.revision) === Number(invoice.revision) &&
              d.document_type !== "invoice",
          )
          .map(async (d) => {
            const full = unwrap(await loadInvoiceDocument(d.id));
            if (!full?.document)
              throw new Error("Unable to preserve supporting document.");
            return {
              document_type: d.document_type,
              filename: d.filename,
              file_type: d.file_type,
              description: d.description || "",
              document: full.document,
            };
          }),
      );
      documents.push({
        document_type: "invoice",
        filename: replacement.name,
        file_type: types[replacement.type],
        document,
      });
      const selected = array(invoice.items).filter(
        (i) => i.is_active !== false,
      );
      await updateInvoice(invoiceId, {
        ...edit,
        work_ids: selected
          .filter((i) => i.source_type === "work")
          .map((i) => i.work),
        boq_items: selected
          .filter((i) => i.source_type === "boq")
          .map((i) => ({
            boq_row: i.boq_row,
            quantity: i.quantity,
            remarks: i.remarks,
          })),
        documents,
      });
      setEdit(null);
      setInvoice(null);
      setLoading(true);
      setRefresh((v) => v + 1);
      messageApi.success("Invoice updated successfully.");
    } catch (err) {
      setReviewError(errorText(err));
    } finally {
      actionLock.current = false;
      setActionBusy(false);
    }
  }

  async function submitContractor() {
    if (!canEdit || actionLock.current) return;
    actionLock.current = true;
    setActionBusy(true);
    setReviewError("");
    try {
      await resubmitInvoice(invoiceId, {});
    } catch (err) {
      setReviewError(errorText(err));
      return;
    } finally {
      actionLock.current = false;
      setActionBusy(false);
    }
    setReviewAction(null);
    setInvoice(null);
    messageApi.success("Invoice submitted successfully.");
    if (onSuccess) onSuccess();
    else onClose?.();
  }

  async function runAction(handler) {
    if (
      actionBusy ||
      !ready ||
      !fundingAllowed ||
      typeof handler !== "function"
    )
      return;
    setActionBusy(true);
    try {
      // Handler opens the relevant action form or performs the confirmed API request.
      // Return true only after a successful mutation; false/undefined leaves details open.
      const completed = await handler(invoice, mode);
      if (completed === true) {
        setRefresh((v) => v + 1);
        onSuccess?.();
      }
    } catch (err) {
      messageApi.error(errorText(err));
    } finally {
      setActionBusy(false);
    }
  }

  const items = array(invoice?.items);
  const activeItems = items.filter((r) => r.is_active !== false);
  const currency = invoice?.currency;
  const itemColumns = [
    { title: "BOQ No.", dataIndex: "boq_item_number", render: label },
    {
      title: "Description",
      width: 280,
      render: (_, r) => (
        <>
          <strong>{label(r.description)}</strong>
          <div className="invoice-detail__muted">
            {[r.milestone_name, r.activity_name].filter(Boolean).join(" · ")}
          </div>
          {r.remarks && (
            <div className="invoice-detail__muted">{r.remarks}</div>
          )}
        </>
      ),
    },
    {
      title: "Source",
      render: (_, r) => (
        <Tag color={r.source_type === "work" ? "blue" : "cyan"}>
          {r.source_type_name ||
            (r.source_type === "work" ? "Approved Work" : "Direct BOQ")}
        </Tag>
      ),
    },
    {
      title: "Schedule",
      render: (_, r) =>
        r.schedule_title ||
        r.schedule_category_name ||
        label(r.schedule_category),
    },
    { title: "Work date", render: (_, r) => date(r.work_date) },
    {
      title: "Quantity",
      align: "right",
      render: (_, r) => `${label(r.quantity)} ${r.unit_snapshot || ""}`,
    },
    {
      title: "Supply rate",
      align: "right",
      render: (_, r) => money(r.supply_unit_rate),
    },
    {
      title: "Installation rate",
      align: "right",
      render: (_, r) => money(r.installation_unit_rate),
    },
    {
      title: "Unit rate",
      align: "right",
      render: (_, r) => money(r.unit_rate),
    },
    {
      title: `Amount (${currency || ""})`,
      align: "right",
      render: (_, r) => money(r.amount),
    },
    {
      title: "Status",
      render: (_, r) =>
        r.is_active === false ? (
          <Tag>Inactive</Tag>
        ) : (
          <Tag color="green">Active</Tag>
        ),
    },
  ];
  const tabs = invoice
    ? [
        {
          key: "overview",
          label: "Overview",
          children: (
            <div className="invoice-detail__overview">
              <section className="invoice-detail__panel">
                <h3>Invoice information</h3>
                <Descriptions
                  size="small"
                  column={1}
                  items={[
                    ["Reference", invoice.reference_number],
                    ["Invoice number", invoice.invoice_number],
                    ["Invoice date", date(invoice.invoice_date)],
                    ["Submitted at", date(invoice.submitted_at, true)],
                    ["Revision", invoice.revision],
                    ["Currency", currency],
                    ["Description", invoice.description],
                    ["Remarks", invoice.remarks],
                  ].map(([name, value]) => ({
                    key: name,
                    label: name,
                    children: label(value),
                  }))}
                />
              </section>
              <FinancialSummary invoice={invoice} />
            </div>
          ),
        },
        {
          key: "items",
          label: `Invoice items (${activeItems.length})`,
          children: (
            <Table
              {...tableProps}
              columns={itemColumns}
              dataSource={items}
              locale={{ emptyText: empty("No invoice items") }}
              expandable={{
                rowExpandable: (r) => array(r.covered_works).length > 0,
                expandedRowRender: (r) => (
                  <Table
                    {...tableProps}
                    pagination={false}
                    dataSource={array(r.covered_works)}
                    columns={[
                      { title: "Line", dataIndex: "line_name", render: label },
                      {
                        title: "Line number",
                        dataIndex: "line_number",
                        render: label,
                      },
                      {
                        title: "Voltage",
                        dataIndex: "voltage_type",
                        render: label,
                      },
                      {
                        title: "Covered quantity",
                        render: (_, c) =>
                          `${label(c.covered_quantity)} ${c.length_unit || ""}`,
                      },
                    ]}
                  />
                ),
              }}
            />
          ),
        },
        {
          key: "documents",
          label: `Documents (${array(invoice.documents).length})`,
          children: (
            <Table
              {...tableProps}
              dataSource={array(invoice.documents)}
              locale={{ emptyText: empty("No documents attached") }}
              columns={[
                {
                  title: "Document",
                  render: (_, r) => (
                    <>
                      <FileTextOutlined /> {label(r.filename)}
                    </>
                  ),
                },
                {
                  title: "Type",
                  render: (_, r) =>
                    r.document_type_name || label(r.document_type),
                },
                { title: "Revision", dataIndex: "revision" },
                {
                  title: "Uploaded",
                  render: (_, r) => date(r.created_at, true),
                },
                {
                  title: "Description",
                  dataIndex: "description",
                  render: label,
                },
                {
                  title: "Action",
                  render: (_, r) => (
                    <div style={{ display: "flex", gap: 8 }}>
                      <Button
                        size="small"
                        icon={<EyeOutlined />}
                        loading={previewing === r.id}
                        onClick={() => previewDocument(r)}
                      >
                        Preview
                      </Button>
                      <Button
                        size="small"
                        icon={<DownloadOutlined />}
                        loading={downloading === r.id}
                        disabled={downloading !== null && downloading !== r.id}
                        onClick={() => downloadDocument(r)}
                      >
                        Download
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          ),
        },
        {
          key: "approvals",
          label: "Approvals",
          children: <ApprovalHistory invoice={invoice} />,
        },
        {
          key: "payments",
          label: `Payments (${array(invoice.transactions).length})`,
          children: (
            <Table
              {...tableProps}
              dataSource={array(invoice.transactions)}
              locale={{ emptyText: empty("No payment transactions") }}
              columns={[
                {
                  title: "Reference",
                  dataIndex: "reference_number",
                  render: label,
                },
                {
                  title: "Transaction reference",
                  dataIndex: "transaction_reference",
                  render: label,
                },
                {
                  title: "Voucher",
                  dataIndex: "voucher_number",
                  render: label,
                },
                {
                  title: "Method",
                  render: (_, r) =>
                    r.payment_method_name || label(r.payment_method),
                },
                {
                  title: "Amount",
                  align: "right",
                  render: (_, r) => money(r.amount, r.currency || currency),
                },
                {
                  title: "Status",
                  render: (_, r) => statusTag(r.status, r.status_name),
                },
                {
                  title: "Payment date",
                  render: (_, r) => date(r.payment_date),
                },
                {
                  title: "Remarks",
                  render: (_, r) => label(r.failure_reason || r.remarks),
                },
              ]}
            />
          ),
        },
      ]
    : [];

  return (
    <Modal
      open={open}
      onCancel={actionBusy ? undefined : onClose}
      closable={!actionBusy}
      mask={{ closable: !actionBusy }}
      keyboard={!actionBusy}
      width={1180}
      centered
      className="invoice-detail-modal"
      title="Invoice Details"
      footer={
        <>
          <Button
            icon={<ReloadOutlined />}
            disabled={loading || !invoiceId || actionBusy}
            onClick={() => setRefresh((v) => v + 1)}
          >
            Refresh
          </Button>
          <Button onClick={onClose} disabled={actionBusy}>
            Close
          </Button>
          {canEdit && (
            <>
              <Button
                disabled={actionBusy}
                onClick={() => (onEdit ? runAction(onEdit) : openUpdate())}
              >
                Update Invoice
              </Button>
              <Button
                type="primary"
                disabled={actionBusy}
                onClick={() => {
                  setReviewError("");
                  setReviewAction("submit");
                }}
              >
                {status === "returned" ? "Resubmit Invoice" : "Submit Invoice"}
              </Button>
            </>
          )}
          {canReview && (
            <>
              <Button
                danger
                disabled={actionBusy || !canSubmitReview}
                onClick={() => openReview("return")}
              >
                Return to {returnTarget}
              </Button>
              <Button
                type="primary"
                disabled={actionBusy || !canSubmitReview}
                onClick={() => openReview("approve")}
              >
                Approve Invoice
              </Button>
            </>
          )}
          {canPay && (
            <Button
              type="primary"
              disabled={actionBusy || !fundingAllowed || !approvalTaskId}
              onClick={() => setPaymentOpen(true)}
            >
              Complete Payment
            </Button>
          )}
        </>
      }
    >
      {contextHolder}
      <Modal
        open={Boolean(open && preview)}
        title={preview?.filename || "Document Preview"}
        width={1000}
        centered
        onCancel={closePreview}
        footer={[
          <Button key="close" onClick={closePreview}>
            Close
          </Button>,
          <Button
            key="download"
            type="primary"
            icon={<DownloadOutlined />}
            disabled={!preview?.url}
            onClick={() => {
              const link = document.createElement("a");
              link.href = preview.url;
              link.download = String(
                preview.filename || "invoice-document",
              ).replace(/[\\/]/g, "_");
              document.body.appendChild(link);
              link.click();
              link.remove();
            }}
          >
            Download
          </Button>,
        ]}
      >
        {preview?.loading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : preview?.error ? (
          <Alert
            type="error"
            showIcon
            title="Unable to preview document"
            description={preview.error}
          />
        ) : preview?.mime === "application/pdf" ? (
          <iframe
            src={preview.url}
            title={preview.filename || "PDF preview"}
            style={{ width: "100%", height: "70vh", border: 0 }}
          />
        ) : preview?.url ? (
          <div
            style={{ textAlign: "center", maxHeight: "70vh", overflow: "auto" }}
          >
            <img
              src={preview.url}
              alt={preview.filename || "Invoice document"}
              style={{ maxWidth: "100%", height: "auto" }}
            />
          </div>
        ) : null}
      </Modal>
      {paymentOpen && invoice && (
        <InvoicePaymentModal
          invoice={invoice}
          taskId={approvalTaskId}
          onClose={() => setPaymentOpen(false)}
          onSuccess={() => {
            setPaymentOpen(false);
            setInvoice(null);
            setLoading(true);
            setRefresh((v) => v + 1);
            if (onSuccess) onSuccess();
          }}
        />
      )}
      {canReview && !approvalTaskId && (
        <Alert
          type="info"
          showIcon
          title="Open this invoice from its assigned pending approval task to approve or return it."
        />
      )}
      <Modal
        open={Boolean(open && edit)}
        title="Update Invoice"
        onOk={saveUpdate}
        okText="Save Changes"
        confirmLoading={actionBusy}
        onCancel={() => {
          if (!actionLock.current) setEdit(null);
        }}
        closable={!actionBusy}
        keyboard={!actionBusy}
        mask={{ closable: !actionBusy }}
        cancelButtonProps={{ disabled: actionBusy }}
      >
        {edit && (
          <div style={{ display: "grid", gap: 12 }}>
            {[
              ["invoice_number", "Invoice number"],
              ["invoice_date", "Invoice date"],
              ["description", "Description"],
              ["remarks", "Remarks"],
              ["invoice_amount", "Amount on revised invoice"],
            ].map(([key, name]) => (
              <label key={key}>
                {name}
                <Input
                  type={key === "invoice_date" ? "date" : "text"}
                  max={
                    key === "invoice_date"
                      ? dayjs().format("YYYY-MM-DD")
                      : undefined
                  }
                  value={edit[key]}
                  disabled={actionBusy}
                  onChange={(e) =>
                    setEdit((old) => ({ ...old, [key]: e.target.value }))
                  }
                />
              </label>
            ))}
            <label>
              Revised invoice document
              <Input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                disabled={actionBusy}
                onChange={(e) => setReplacement(e.target.files?.[0] || null)}
              />
            </label>
            <Alert
              type="info"
              showIcon
              title="Existing work and BOQ selections will be retained. Supporting documents will be preserved."
            />
            {reviewError && <Alert type="error" showIcon title={reviewError} />}
          </div>
        )}
      </Modal>
      <Modal
        open={Boolean(open && reviewAction === "submit")}
        title={status === "returned" ? "Resubmit Invoice" : "Submit Invoice"}
        onOk={submitContractor}
        okText="Confirm Submission"
        confirmLoading={actionBusy}
        okButtonProps={{ disabled: !canEdit }}
        onCancel={() => {
          if (!actionLock.current) setReviewAction(null);
        }}
        closable={!actionBusy}
        keyboard={!actionBusy}
        mask={{ closable: !actionBusy }}
        cancelButtonProps={{ disabled: actionBusy }}
      >
        <p>Send the saved invoice to the Contract Manager for approval?</p>
        {reviewError && <Alert type="error" showIcon title={reviewError} />}
      </Modal>
      <Modal
        open={Boolean(open && reviewAction && reviewAction !== "submit")}
        title={
          reviewAction === "return"
            ? `Return to ${returnTarget}`
            : "Approve Invoice"
        }
        onCancel={() => {
          if (!actionLock.current) setReviewAction(null);
        }}
        onOk={submitReview}
        okText={
          reviewAction === "return" ? "Return Invoice" : "Confirm Approval"
        }
        okButtonProps={{
          danger: reviewAction === "return",
          disabled:
            !canSubmitReview || (reviewAction === "return" && !remarks.trim()),
        }}
        cancelButtonProps={{ disabled: actionBusy }}
        confirmLoading={actionBusy}
        closable={!actionBusy}
        keyboard={!actionBusy}
        mask={{ closable: !actionBusy }}
        centered
      >
        <p>
          {reviewAction === "return"
            ? `Return invoice ${invoice?.invoice_number || ""} to ${returnTarget} for review?`
            : `Approve invoice ${invoice?.invoice_number || ""} for ${money(invoice?.net_amount, invoice?.currency)}?`}
        </p>
        <label htmlFor="invoice-review-remarks">
          {reviewAction === "return"
            ? "Return remarks (required)"
            : "Approval remarks (optional)"}
        </label>
        <Input.TextArea
          id="invoice-review-remarks"
          rows={4}
          maxLength={4000}
          showCount
          value={remarks}
          disabled={actionBusy}
          onChange={(event) => {
            setRemarks(event.target.value);
            setReviewError("");
          }}
        />
        {reviewError && (
          <Alert
            type="error"
            showIcon
            title={reviewError}
            style={{ marginTop: 16 }}
          />
        )}
      </Modal>
      <div className="invoice-detail">
        {!invoiceId ? (
          empty("Select an invoice")
        ) : loading ? (
          <Skeleton active paragraph={{ rows: 9 }} />
        ) : error ? (
          <Alert
            type="error"
            showIcon
            title="Unable to load invoice"
            description={error}
            action={
              <Button size="small" onClick={() => setRefresh((v) => v + 1)}>
                Retry
              </Button>
            }
          />
        ) : (
          invoice && (
            <>
              <div className="invoice-detail__header">
                <div>
                  <Typography.Text type="secondary">
                    {invoice.reference_number}
                  </Typography.Text>
                  <h2>{invoice.invoice_number}</h2>
                  <span className="invoice-detail__muted">
                    Revision {invoice.revision} · {date(invoice.invoice_date)}
                  </span>
                </div>
                {statusTag(invoice.status, invoice.status_name)}
              </div>
              <div className="invoice-detail__summary">
                {[
                  ["Net invoice amount", "net_amount"],
                  ["Paid amount", "paid_amount"],
                  ["Outstanding amount", "outstanding_amount"],
                ].map(([name, key]) => (
                  <section
                    className={`invoice-detail__metric invoice-detail__metric--${key}`}
                    key={key}
                  >
                    <span>{name}</span>
                    <strong>{money(invoice[key], currency)}</strong>
                  </section>
                ))}
              </div>
              {status === "returned" &&
                (() => {
                  const last = array(invoice.approvals)
                    .filter(
                      (a) =>
                        a.stage === "contract_manager" &&
                        a.decision === "returned",
                    )
                    .sort((a, b) =>
                      String(b.decided_at).localeCompare(String(a.decided_at)),
                    )[0];
                  return last?.remarks ? (
                    <Alert
                      type="warning"
                      showIcon
                      title="Returned by Contract Manager"
                      description={last.remarks}
                    />
                  ) : null;
                })()}
              {needsFunding && (
                <section className="invoice-detail__panel">
                  <h3>Lot Funding Availability</h3>
                  <Alert
                    showIcon
                    type={
                      !fundingAllowed
                        ? "error"
                        : funding?.can_pay_partial
                          ? "warning"
                          : "success"
                    }
                    title={
                      funding?.message ||
                      "Funding availability could not be verified."
                    }
                    description={
                      !fundingAllowed
                        ? "Invoice processing is blocked until sufficient funding is available. Refresh after funding is updated."
                        : undefined
                    }
                  />
                  {funding && (
                    <>
                      <Descriptions
                        size="small"
                        column={2}
                        items={[
                          ["Total allocated", "allocated_amount"],
                          ["Utilized funds", "utilized_amount"],
                          ["Reserved funds", "reserved_amount"],
                          ["Available balance", "available_amount"],
                          ["Maximum payable", "payable_amount"],
                          ["Invoice outstanding", "required_amount"],
                          ["Funding shortfall", "shortfall"],
                        ].map(([name, key]) => ({
                          key,
                          label: name,
                          children: money(funding[key], currency),
                        }))}
                      />
                      <Table
                        {...tableProps}
                        dataSource={array(funding.allocations)}
                        columns={[
                          {
                            title: "Allocation",
                            dataIndex: "reference_number",
                          },
                          { title: "Sponsor", dataIndex: "sponsor" },
                          { title: "Agreement", dataIndex: "agreement" },
                          { title: "Disbursement", dataIndex: "disbursement" },
                          {
                            title: "Amount",
                            render: (_, r) => money(r.amount, currency),
                          },
                          {
                            title: "Used",
                            render: (_, r) => money(r.used_amount, currency),
                          },
                          {
                            title: "Reserved",
                            render: (_, r) =>
                              money(r.reserved_amount, currency),
                          },
                          {
                            title: "Available",
                            render: (_, r) =>
                              money(r.available_amount, currency),
                          },
                          {
                            title: "Utilization",
                            render: (_, r) => label(r.utilization_status),
                          },
                        ]}
                      />
                    </>
                  )}
                </section>
              )}
              <Tabs activeKey={tab} onChange={setTab} items={tabs} />
            </>
          )
        )}
      </div>
    </Modal>
  );
}
export default InvoiceDetailModal;
