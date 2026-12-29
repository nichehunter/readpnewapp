/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Tabs,
  Modal,
  Select,
  Steps,
  Table,
  Tag,
  Upload,
} from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckOutlined,
  FileTextOutlined,
  UploadOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadAvailableInvoiceWorks,
  loadAvailableInvoiceBOQItems,
  previewInvoice,
  requestInvoice,
} from "@/services/financeService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/contractor/invoiceaddmodal.scss";

const STEPS = [
  { title: "Select Invoice Items" },
  { title: "Invoice Information" },
  { title: "Review & Submit" },
];
const money = (value) =>
  value == null || value === "" || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
const cents = (value) => {
  const text = String(value ?? "").trim();
  if (!/^\d{1,18}(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
};
const matches = (entered, calculated) => {
  const a = cents(entered),
    b = cents(calculated);
  return a !== null && b !== null && a > BigInt(0) && a === b;
};
const unwrap = (response) => response?.data ?? response;
const label = (value) =>
  typeof value === "object"
    ? value?.name || value?.title || value?.description || "—"
    : value || "—";
const errorMessage = (error, fallback) => {
  const data = error?.response?.data;
  const flatten = (value, prefix = "") =>
    typeof value === "string"
      ? [`${prefix}${value}`]
      : Array.isArray(value)
        ? value.flatMap((v) => flatten(v, prefix))
        : value && typeof value === "object"
          ? Object.entries(value).flatMap(([key, v]) =>
              flatten(v, `${prefix}${key}: `),
            )
          : [];
  return flatten(data).join("\n") || error?.message || fallback;
};
const workColumns = [
  {
    title: "Work",
    key: "work",
    width: 260,
    render: (_, row) => (
      <div className="iam-work">
        <strong>
          {row.progress_type_name || row.progress_type || "Work progress"}
        </strong>
        <span>{row.description || row.boq_description || "—"}</span>
        <small>{row.work_date || ""}</small>
        {row.requires_addendum && (
          <div className="iam-boq-warning">
            <Tag color="red">Addendum required</Tag>
            <small>{row.validation_message}</small>
          </div>
        )}
      </div>
    ),
  },
  {
    title: "Location / Milestone",
    key: "location",
    width: 230,
    render: (_, row) => (
      <div className="iam-work">
        <strong>{label(row.location_name || row.location)}</strong>
        <span>
          {label(
            row.milestone_name ||
              row.location_milestone_name ||
              row.location_milestone,
          )}
        </span>
        <Tag>{row.costing_method_name || row.costing_method || "—"}</Tag>
      </div>
    ),
  },
  {
    title: "Claim Qty",
    key: "quantity",
    align: "right",
    width: 115,
    render: (_, row) =>
      `${row.invoice_quantity ?? "—"} ${row.unit_name || row.unit_snapshot || (typeof row.unit === "string" ? row.unit : "")}`,
  },
  {
    title: "Unit Rate",
    dataIndex: "unit_rate",
    align: "right",
    width: 130,
    render: money,
  },
  {
    title: "Amount",
    dataIndex: "amount",
    align: "right",
    width: 150,
    render: (value) => <strong>{money(value)}</strong>,
  },
];

function InvoiceForm({ contractId, onClose, onSuccess }) {
  const [form] = Form.useForm();
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();
  const [tab, setTab] = useState("work");
  const [boqRecords, setBoqRecords] = useState([]);
  const [boqSelected, setBoqSelected] = useState({});
  const [boqPage, setBoqPage] = useState(1);
  const [boqSize, setBoqSize] = useState(10);
  const [boqTotal, setBoqTotal] = useState(0);
  const [boqLoading, setBoqLoading] = useState(false);
  const [boqError, setBoqError] = useState("");
  const [category, setCategory] = useState();
  const [boqSearch, setBoqSearch] = useState("");
  const [workSearch, setWorkSearch] = useState("");
  const [step, setStep] = useState(0);
  const [records, setRecords] = useState([]);
  const [selected, setSelected] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [costingMethod, setCostingMethod] = useState();
  const [progressType, setProgressType] = useState();
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [preview, setPreview] = useState(null);
  const lock = useRef(false);
  const selectedRows = Object.values(selected);
  const workIds = Object.keys(selected);
  const boqRows = Object.values(boqSelected);
  const boqItems = boqRows.map((row) => ({
    boq_row: row.id,
    quantity: String(row.claimQuantity ?? ""),
    remarks: row.claimRemarks || null,
  }));
  const itemCount = workIds.length + boqItems.length;
  const selection = {
    contract: contractId,
    work_ids: workIds,
    boq_items: boqItems,
  };
  const validClaims = boqRows.every(
    (row) =>
      /^\d{1,15}(\.\d{1,3})?$/.test(String(row.claimQuantity ?? "")) &&
      Number(row.claimQuantity) > 0 &&
      Number(row.claimQuantity) <= Number(row.remaining_boq_quantity),
  );
  const estimated =
    selectedRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0) +
    boqRows.reduce(
      (sum, row) =>
        sum + (Number(row.claimQuantity) || 0) * (Number(row.unit_rate) || 0),
      0,
    );

  useEffect(() => {
    let active = true;
    if (!contractId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError("");
    loadAvailableInvoiceWorks({
      contractId,
      limit: pageSize,
      offset: (page - 1) * pageSize,
      costingMethod,
      progressType,
      search: workSearch || undefined,
    })
      .then((response) => {
        if (!active) return;
        const data = response?.results ? response : unwrap(response);
        const rows = Array.isArray(data) ? data : data?.results;
        if (!Array.isArray(rows))
          throw new Error("Invalid available works response.");
        const count = Array.isArray(data)
          ? rows.length
          : Number(data.count ?? rows.length);
        setTotal(count);
        if (page > Math.max(1, Math.ceil(count / pageSize))) {
          setPage(Math.max(1, Math.ceil(count / pageSize)));
          return;
        }
        setRecords(
          Array.isArray(data)
            ? rows.slice((page - 1) * pageSize, page * pageSize)
            : rows,
        );
      })
      .catch((error) => {
        if (active) {
          setRecords([]);
          setTotal(0);
          setLoadError(errorMessage(error, "Unable to load works."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    contractId,
    page,
    pageSize,
    costingMethod,
    progressType,
    refresh,
    workSearch,
  ]);

  useEffect(() => {
    if (!contractId || tab !== "boq") return;
    let active = true;
    setBoqLoading(true);
    setBoqError("");
    loadAvailableInvoiceBOQItems({
      contractId,
      limit: boqSize,
      offset: (boqPage - 1) * boqSize,
      scheduleCategory: category,
      search: boqSearch || undefined,
    })
      .then((response) => {
        if (!active) return;
        const data = response?.results ? response : unwrap(response);
        if (!Array.isArray(data?.results))
          throw new Error("Invalid BOQ response.");
        setBoqRecords(data.results);
        setBoqTotal(Number(data.count ?? data.results.length));
      })
      .catch((error) => {
        if (active) {
          setBoqRecords([]);
          setBoqTotal(0);
          setBoqError(errorMessage(error, "Unable to load BOQ items."));
        }
      })
      .finally(() => {
        if (active) setBoqLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contractId, tab, boqPage, boqSize, category, boqSearch, refresh]);

  const boqColumns = [
    {
      title: "BOQ Item",
      width: 280,
      render: (_, row) => (
        <div className="iam-work">
          <strong>
            {row.item_number} · {row.description}
          </strong>
          <span>{row.schedule_title}</span>
          <Tag>{row.schedule_category_name || row.schedule_category}</Tag>
        </div>
      ),
    },
    {
      title: "Remaining Qty",
      width: 130,
      render: (_, row) => `${row.remaining_boq_quantity} ${row.unit || ""}`,
    },
    {
      title: "Unit Rate",
      dataIndex: "unit_rate",
      render: money,
      align: "right",
      width: 130,
    },
    {
      title: "Claim Quantity",
      width: 150,
      render: (_, row) => (
        <InputNumber
          stringMode
          min="0.001"
          max={String(row.remaining_boq_quantity)}
          step="0.001"
          precision={3}
          disabled={!boqSelected[row.id] || busy}
          value={boqSelected[row.id]?.claimQuantity ?? null}
          onChange={(value) => {
            setBoqSelected((prev) => ({
              ...prev,
              [row.id]: { ...prev[row.id], claimQuantity: value },
            }));
            setPreview(null);
          }}
          formatter={(value) =>
            String(value ?? "").replace(/\B(?=(\d{3})+(?!\d))/g, ",")
          }
          parser={(value) => (value ?? "").replace(/,/g, "")}
        />
      ),
    },
    {
      title: "Estimated Amount",
      align: "right",
      width: 150,
      render: (_, row) =>
        money(
          Number(boqSelected[row.id]?.claimQuantity || 0) *
            Number(row.unit_rate),
        ),
    },
  ];
  const reviewColumns = [
    {
      title: "Source",
      width: 120,
      render: (_, row) => (
        <Tag>{row.source_type === "boq" ? "Direct BOQ" : "Approved Work"}</Tag>
      ),
    },
    {
      title: "Item",
      width: 300,
      render: (_, row) => (
        <div className="iam-work">
          <strong>{row.boq_item_number || row.item_number}</strong>
          <span>{row.boq_description || row.description}</span>
          {row.requires_addendum && <Tag color="red">Addendum required</Tag>}
        </div>
      ),
    },
    {
      title: "Quantity",
      render: (_, row) =>
        `${row.invoice_quantity ?? row.quantity} ${row.unit || ""}`,
    },
    {
      title: "Unit Rate",
      dataIndex: "unit_rate",
      align: "right",
      render: money,
    },
    { title: "Amount", dataIndex: "amount", align: "right", render: money },
  ];

  const run = async (title, description, action) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setSubmitError("");
    showLoading({ title, description });
    try {
      await action();
    } catch (error) {
      const message = errorMessage(error, title + " failed.");
      setSubmitError(message);
      showError(title + " failed", message);
    } finally {
      lock.current = false;
      setBusy(false);
      hideLoading();
    }
  };
  const addDocument = (file, documentType) => {
    const types = {
      "application/pdf": "pdf",
      "image/jpeg": "jpeg",
      "image/png": "png",
    };
    if (
      !types[file.type] ||
      file.size === 0 ||
      file.size > 10 * 1024 * 1024 ||
      file.name.length > 255
    ) {
      showError(
        "Invalid document",
        "Select a PDF, JPEG or PNG file up to 10 MB with a filename of at most 255 characters.",
      );
      return Upload.LIST_IGNORE;
    }
    // Store the File locally; encode only during submission.
    setDocuments((previous) => [
      ...(documentType === "invoice"
        ? previous.filter((d) => d.document_type !== "invoice")
        : previous),
      {
        uid: file.uid,
        file,
        document_type: documentType,
        filename: file.name,
        file_type: types[file.type],
      },
    ]);
    return false;
  };
  const encode = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(new Error(`Unable to read ${file.name}`));
      reader.readAsDataURL(file);
    });
  const next = async () => {
    setSubmitError("");
    if (step === 0) {
      if (!itemCount || itemCount > 500 || !validClaims) {
        setSubmitError(
          "Select 1–500 eligible items and enter valid BOQ claim quantities.",
        );
        return;
      }
      await run(
        "Preparing invoice",
        "Calculating invoice amounts.",
        async () => {
          const result = unwrap(await previewInvoice(selection));
          if (
            !Array.isArray(result?.items) ||
            cents(result.net_amount) === null
          )
            throw new Error("Invalid invoice preview response.");
          setPreview(result);
          setStep(result.can_submit === false ? 2 : 1);
        },
      );
      return;
    }
    try {
      await form.validateFields();
    } catch {
      return;
    }
    if (!documents.some((d) => d.document_type === "invoice")) {
      setSubmitError("Attach the contractor invoice document.");
      return;
    }
    if (!matches(form.getFieldValue("invoice_amount"), preview?.net_amount)) {
      setSubmitError(
        "Entered invoice amount must match the system amount exactly.",
      );
      return;
    }
    setStep(2);
  };
  const submit = async () => {
    if (!preview || preview.can_submit !== true || !contractId || lock.current)
      return;
    let values;
    try {
      values = await form.validateFields();
    } catch {
      setStep(1);
      return;
    }
    await run(
      "Requesting invoice",
      "Submitting the invoice and supporting documents.",
      async () => {
        if (!documents.some((d) => d.document_type === "invoice"))
          throw new Error("Attach the contractor invoice document.");
        const fresh = unwrap(await previewInvoice(selection));
        if (!Array.isArray(fresh?.items) || cents(fresh.net_amount) === null)
          throw new Error("Invalid invoice preview response.");
        setPreview(fresh);
        if (fresh.can_submit !== true) {
          setStep(2);
          throw new Error(
            "An approved contract addendum is required before submission.",
          );
        }
        if (!matches(values.invoice_amount, fresh.net_amount)) {
          setStep(1);
          throw new Error(
            "Invoice amount does not match the latest system amount.",
          );
        }
        const attachments = await Promise.all(
          documents.map(async (d) => ({
            document_type: d.document_type,
            filename: d.filename,
            file_type: d.file_type,
            document: await encode(d.file),
          })),
        );
        const result = unwrap(
          await requestInvoice({
            contract: contractId,
            work_ids: workIds,
            boq_items: boqItems,
            invoice_amount: String(values.invoice_amount),
            invoice_number: values.invoice_number.trim(),
            invoice_date: values.invoice_date.format("YYYY-MM-DD"),
            description: values.description?.trim() || null,
            remarks: values.remarks?.trim() || null,
            documents: attachments,
          }),
        );
        showSuccess(
          "Invoice requested",
          result?.message || "Invoice requested successfully.",
        );
        onSuccess?.(result?.data ?? result);
        onClose?.();
      },
    );
  };
  const close = () => {
    if (!lock.current) onClose?.();
  };
  const currency =
    preview?.currency ||
    selectedRows[0]?.currency ||
    boqRows[0]?.currency ||
    "";
  const invoiceNumber = Form.useWatch("invoice_number", form);
  const enteredAmount = Form.useWatch("invoice_amount", form);
  const invoiceDate = Form.useWatch("invoice_date", form);

  return (
    <Modal
      open
      centered
      width={1150}
      className="invoice-add-modal"
      onCancel={close}
      closable={!busy}
      keyboard={!busy}
      mask={{ closable: false }}
      title={
        <div className="iam-title">
          <div className="iam-icon">
            <FileTextOutlined />
          </div>
          <div>
            <h2>Request Invoice</h2>
            <p>Prepare an invoice for approved works and direct BOQ claims.</p>
          </div>
        </div>
      }
      footer={
        <div className="iam-footer">
          <span>
            Step {step + 1} of {STEPS.length} · {itemCount} selected
          </span>
          <div className="iam-actions">
            <Button disabled={busy} onClick={close}>
              Cancel
            </Button>
            {step > 0 && (
              <Button
                disabled={busy}
                icon={<ArrowLeftOutlined />}
                onClick={() => {
                  setStep(
                    step === 2 && preview?.can_submit === false ? 0 : step - 1,
                  );
                  if (step === 1) setPreview(null);
                  setSubmitError("");
                }}
              >
                Previous
              </Button>
            )}
            {step < 2 ? (
              <Button
                type="primary"
                disabled={!contractId || busy}
                loading={busy}
                onClick={next}
              >
                Next <ArrowRightOutlined />
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<CheckOutlined />}
                disabled={
                  preview?.can_submit !== true ||
                  !matches(enteredAmount, preview?.net_amount) ||
                  !documents.some((d) => d.document_type === "invoice")
                }
                loading={busy}
                onClick={submit}
              >
                Submit Invoice
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="iam-steps">
        <Steps current={step} items={STEPS} size="small" />
      </div>
      <div className="iam-content">
        {step === 0 && (
          <>
            <Tabs
              activeKey={tab}
              onChange={setTab}
              items={[
                { key: "work", label: `Approved Works (${workIds.length})` },
                { key: "boq", label: `Direct BOQ Items (${boqItems.length})` },
              ]}
            />
            {tab === "work" ? (
              <>
                <h3>Available Works</h3>
                <p className="iam-muted">
                  Only eligible works returned by the invoice service can be
                  selected. Milestone-based quantities are calculated by the
                  server.
                </p>
                <div className="iam-toolbar">
                  <Input.Search
                    placeholder="Search works"
                    allowClear
                    onSearch={(v) => {
                      setWorkSearch(v);
                      setPage(1);
                    }}
                  />
                  <Select
                    allowClear
                    placeholder="All costing methods"
                    value={costingMethod}
                    onChange={(v) => {
                      setCostingMethod(v);
                      setPage(1);
                    }}
                    options={[
                      { value: "milestone", label: "Milestone based" },
                      { value: "activity", label: "Activity based" },
                    ]}
                  />
                  <Select
                    allowClear
                    placeholder="All work types"
                    value={progressType}
                    onChange={(v) => {
                      setProgressType(v);
                      setPage(1);
                    }}
                    options={[
                      "quantity",
                      "pole",
                      "transformer",
                      "line",
                      "equipment",
                      "beneficiary",
                    ].map((v) => ({
                      value: v,
                      label: v[0].toUpperCase() + v.slice(1),
                    }))}
                  />
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={() => setRefresh((v) => v + 1)}
                  >
                    Refresh
                  </Button>
                </div>
                {loadError && (
                  <Alert
                    type="error"
                    showIcon
                    title="Unable to load works"
                    description={loadError}
                  />
                )}
                <Table
                  size="small"
                  rowKey={(row) => String(row.id)}
                  columns={workColumns}
                  dataSource={records}
                  loading={loading}
                  scroll={{ x: 900 }}
                  rowSelection={{
                    selectedRowKeys: workIds,
                    preserveSelectedRowKeys: true,
                    onChange: (keys, rows) => {
                      setSelected((previous) => {
                        const merged = { ...previous };
                        rows.filter(Boolean).forEach((row) => {
                          merged[String(row.id)] = row;
                        });
                        return Object.fromEntries(
                          keys
                            .filter((key) => merged[String(key)])
                            .map((key) => [String(key), merged[String(key)]]),
                        );
                      });
                      setPreview(null);
                    },
                  }}
                  pagination={{
                    current: page,
                    pageSize,
                    total,
                    showSizeChanger: true,
                    pageSizeOptions: [10, 20, 50],
                    onChange: (p, s) => {
                      setPage(s !== pageSize ? 1 : p);
                      setPageSize(s);
                    },
                  }}
                />
              </>
            ) : (
              <>
                <h3>Available Direct BOQ Items</h3>
                <div className="iam-toolbar">
                  <Input.Search
                    placeholder="Search BOQ items"
                    allowClear
                    onSearch={(v) => {
                      setBoqSearch(v);
                      setBoqPage(1);
                    }}
                  />
                  <Select
                    allowClear
                    placeholder="All direct schedules"
                    value={category}
                    onChange={(v) => {
                      setCategory(v);
                      setBoqPage(1);
                    }}
                    options={[
                      { value: "preliminaries", label: "Preliminaries" },
                      { value: "goods", label: "Goods and Materials" },
                      { value: "services", label: "Services" },
                      { value: "provisional", label: "Provisional Sums" },
                      { value: "other", label: "Other" },
                    ]}
                  />
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={() => setRefresh((v) => v + 1)}
                  >
                    Refresh
                  </Button>
                </div>
                {boqError && <Alert type="error" showIcon title={boqError} />}
                <Table
                  size="small"
                  rowKey="id"
                  columns={boqColumns}
                  dataSource={boqRecords}
                  loading={boqLoading}
                  scroll={{ x: 900 }}
                  rowSelection={{
                    selectedRowKeys: Object.keys(boqSelected),
                    preserveSelectedRowKeys: true,
                    onChange: (keys, rows) => {
                      setBoqSelected((prev) => {
                        const merged = { ...prev };
                        rows.filter(Boolean).forEach((row) => {
                          merged[row.id] = {
                            ...row,
                            claimQuantity: prev[row.id]?.claimQuantity ?? null,
                          };
                        });
                        return Object.fromEntries(
                          keys
                            .filter((key) => merged[key])
                            .map((key) => [key, merged[key]]),
                        );
                      });
                      setPreview(null);
                    },
                  }}
                  pagination={{
                    current: boqPage,
                    pageSize: boqSize,
                    total: boqTotal,
                    showSizeChanger: true,
                    pageSizeOptions: [10, 20, 50],
                    onChange: (p, s) => {
                      setBoqPage(s !== boqSize ? 1 : p);
                      setBoqSize(s);
                    },
                  }}
                />
              </>
            )}
            <div className="iam-summary">
              <div>
                <strong>
                  {workIds.length} works · {boqItems.length} BOQ items
                </strong>
                <p>Selection is retained across pages.</p>
              </div>
              <div>
                <span>Estimated amount</span>
                <strong>
                  {currency} {money(estimated)}
                </strong>
              </div>
              <Button
                disabled={!itemCount}
                onClick={() => {
                  setSelected({});
                  setBoqSelected({});
                  setPreview(null);
                }}
              >
                Clear selection
              </Button>
            </div>
            {!!workIds.length && (
              <details className="iam-selected">
                <summary>View selected works</summary>
                <Table
                  size="small"
                  rowKey={(row) => String(row.id)}
                  dataSource={selectedRows}
                  columns={[
                    ...workColumns,
                    {
                      title: "",
                      key: "remove",
                      render: (_, row) => (
                        <Button
                          type="link"
                          danger
                          onClick={() =>
                            setSelected((previous) =>
                              Object.fromEntries(
                                Object.entries(previous).filter(
                                  ([id]) => id !== String(row.id),
                                ),
                              ),
                            )
                          }
                        >
                          Remove
                        </Button>
                      ),
                    },
                  ]}
                  pagination={false}
                  scroll={{ x: 1000 }}
                />
              </details>
            )}
            {!!boqRows.length && (
              <details className="iam-selected" open>
                <summary>Selected direct BOQ items</summary>
                <Table
                  size="small"
                  rowKey="id"
                  dataSource={boqRows}
                  columns={[
                    ...boqColumns,
                    {
                      title: "",
                      render: (_, row) => (
                        <Button
                          type="link"
                          danger
                          onClick={() => {
                            setBoqSelected((prev) =>
                              Object.fromEntries(
                                Object.entries(prev).filter(
                                  ([id]) => id !== String(row.id),
                                ),
                              ),
                            );
                            setPreview(null);
                          }}
                        >
                          Remove
                        </Button>
                      ),
                    },
                  ]}
                  pagination={false}
                  scroll={{ x: 1000 }}
                />
              </details>
            )}
          </>
        )}
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{ invoice_date: dayjs() }}
          disabled={busy}
        >
          <div hidden={step !== 1}>
            <h3>Invoice Information</h3>
            <div className="iam-summary">
              <div>
                <span>System-calculated net invoice amount</span>
                <strong>
                  {currency} {money(preview?.net_amount)}
                </strong>
              </div>
            </div>
            <Form.Item
              name="invoice_amount"
              label="Amount on attached invoice (required)"
              rules={[
                {
                  required: true,
                  message: "Enter the amount printed on the invoice.",
                },
                {
                  validator: (_, value) =>
                    matches(value, preview?.net_amount)
                      ? Promise.resolve()
                      : Promise.reject(
                          new Error(
                            "Amount must exactly match the system net invoice amount.",
                          ),
                        ),
                },
              ]}
            >
              <InputNumber
                stringMode
                precision={2}
                step="0.01"
                min="0.01"
                style={{ width: "100%" }}
                placeholder="Enter invoice amount manually"
                prefix={currency || undefined}
                formatter={(value) =>
                  String(value ?? "").replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                }
                parser={(value) => (value ?? "").replace(/,/g, "")}
              />
            </Form.Item>

            <div className="iam-form-grid">
              <Form.Item
                name="invoice_number"
                label="Invoice Number"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: "Enter the invoice number.",
                  },
                ]}
              >
                <Input
                  maxLength={100}
                  placeholder="Enter contractor invoice number"
                />
              </Form.Item>
              <Form.Item
                name="invoice_date"
                label="Invoice Date"
                rules={[{ required: true, message: "Select invoice date." }]}
              >
                <DatePicker
                  format="DD MMM YYYY"
                  disabledDate={(date) => date && date.isAfter(dayjs(), "day")}
                />
              </Form.Item>
            </div>
            <Form.Item name="description" label="Description">
              <Input.TextArea
                rows={3}
                placeholder="Describe the items being invoiced"
              />
            </Form.Item>
            <Form.Item name="remarks" label="Remarks (optional)">
              <Input.TextArea rows={2} />
            </Form.Item>
            <div className="iam-documents">
              <h3>Invoice Documents</h3>
              <p className="iam-muted">
                Attach the contractor invoice (required). PDF, JPEG or PNG, up
                to 10 MB per file.
              </p>
              <div className="iam-toolbar">
                <Upload
                  accept=".pdf,.jpg,.jpeg,.png"
                  showUploadList={false}
                  beforeUpload={(file) => addDocument(file, "invoice")}
                  disabled={busy}
                >
                  <Button icon={<UploadOutlined />}>
                    {documents.some((d) => d.document_type === "invoice")
                      ? "Replace Invoice"
                      : "Attach Invoice (required)"}
                  </Button>
                </Upload>
                <Upload
                  accept=".pdf,.jpg,.jpeg,.png"
                  multiple
                  showUploadList={false}
                  beforeUpload={(file) => addDocument(file, "supporting")}
                  disabled={busy}
                >
                  <Button icon={<UploadOutlined />}>
                    Supporting Documents
                  </Button>
                </Upload>
              </div>
              {documents.map((d) => (
                <div className="iam-document" key={d.uid}>
                  <FileTextOutlined />
                  <span>{d.filename}</span>
                  <Tag>
                    {d.document_type === "invoice" ? "Invoice" : "Supporting"}
                  </Tag>
                  <Button
                    type="link"
                    danger
                    disabled={busy}
                    onClick={() =>
                      setDocuments((previous) =>
                        previous.filter((item) => item.uid !== d.uid),
                      )
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </Form>
        {step === 2 && preview && (
          <>
            <h3>Review Invoice</h3>
            {preview.can_submit === false && (
              <Alert
                className="iam-addendum-alert"
                type="error"
                showIcon
                title="Contract addendum required"
                description={
                  <div>
                    <p>
                      These quantities exceed the authorized BOQ. Amounts below
                      are indicative only. No invoice can be saved until an
                      addendum is approved.
                    </p>
                    {(preview.validation_errors || []).map((issue) => (
                      <p key={issue.work_id}>{issue.message}</p>
                    ))}
                  </div>
                }
              />
            )}
            <div className="iam-review-meta">
              <div>
                <span>Invoice number</span>
                <strong>{invoiceNumber}</strong>
              </div>
              <div>
                <span>Invoice date</span>
                <strong>{invoiceDate?.format("DD MMM YYYY")}</strong>
              </div>
              <div>
                <span>Documents</span>
                <strong>{documents.length}</strong>
              </div>
            </div>
            <Table
              size="small"
              rowKey={(row) => `${row.source_type}-${row.id}`}
              columns={reviewColumns}
              dataSource={preview.items}
              pagination={false}
              scroll={{ x: 900 }}
            />
           
            <div className="iam-totals">
              {[
                ["Gross amount", "gross_amount"],
                ["Tax", "tax_amount"],
                ["Retention", "retention_amount"],
                ["Withholding tax", "withholding_tax"],
                ["Advance recovery", "advance_recovery_amount"],
                ["Other deductions", "other_deductions"],
                ["Net invoice amount", "net_amount"],
              ].map(([title, key]) => (
                <div
                  key={key}
                  className={key === "net_amount" ? "iam-net" : ""}
                >
                  <span>{title}</span>
                  <strong>
                    {preview.currency} {money(preview[key])}
                  </strong>
                </div>
              ))}
            </div>
          </>
        )}
        {submitError && (
          <Alert
            className="iam-error"
            type="error"
            showIcon
            title="Unable to continue"
            description={submitError}
          />
        )}
      </div>
    </Modal>
  );
}

export const InvoiceAddModal = ({ open, contractId, onClose, onSuccess }) =>
  open ? (
    <InvoiceForm
      key={contractId}
      contractId={contractId}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  ) : null;

export default InvoiceAddModal;
