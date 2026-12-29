/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  Skeleton,
  Tag,
} from "antd";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  FilePdfOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";

import RecordDetail from "@/components/common/RecordDetail";
import FileUpload from "@/components/common/FileUpload";
import NumberInput from "@/components/common/NumberInput";
import useNotification from "@/hooks/useNotification";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import {
  loadContractSecurityDetail,
  updateContractSecurity,
  updateContractSecurityStatus,
} from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import "@/styles/digital/procurement/contractoverview.scss";

// UI availability only. Backend must enforce permissions and transitions.
// Confirm these transitions with your approved security workflow.
const SECURITY_ACTIONS = {
  draft: ["submit", "cancel"],
  submitted: ["verify", "cancel"],
  verified: ["release", "mark_claimed", "cancel"],
  released: [],
  cancelled: [],
  claimed: [],
};

const ACTION_DEFINITIONS = {
  submit: {
    label: "Submit Security",
    title: "Submit security?",
    description: "The security will be submitted for verification.",
    icon: <SendOutlined />,
    status: "submitted",
  },
  verify: {
    label: "Verify Security",
    title: "Verify security?",
    description:
      "Confirm that the security instrument has been reviewed and verified.",
    icon: <CheckCircleOutlined />,
    status: "verified",
  },
  release: {
    label: "Release Security",
    title: "Release security?",
    description:
      "Release the security after confirming that all contractual obligations and outstanding claims are resolved.",
    icon: <SafetyCertificateOutlined />,
    status: "released",
  },
  mark_claimed: {
    label: "Mark Fully Claimed",
    title: "Mark security as fully claimed?",
    description:
      "Use only when the security has been fully called. Partial claims must be managed in the Claims tab without changing the parent status.",
    icon: <ClockCircleOutlined />,
    status: "claimed",
    danger: true,
  },
  cancel: {
    label: "Cancel Security",
    title: "Cancel security?",
    description: "Cancellation may not be reversible.",
    icon: <StopOutlined />,
    status: "cancelled",
    danger: true,
  },
};

const typeOptions = [
  { value: "performance", label: "Performance Guarantee" },
  { value: "advance_payment", label: "Advance Payment Guarantee" },
  { value: "retention", label: "Retention Guarantee" },
  { value: "letter_of_credit", label: "Letter of Credit" },
  { value: "bid", label: "Bid Security" },
  { value: "other", label: "Other Security" },
];
const currencyOptions = ["TZS", "USD", "EUR"].map((value) => ({
  value,
  label: value,
}));

const validDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value || "") &&
  dayjs(value).isValid() &&
  dayjs(value).format("YYYY-MM-DD") === value;

const validationSchema = Yup.object({
  reference_number: Yup.string()
    .trim()
    .required("Enter a reference number.")
    .max(120),
  security_type: Yup.string().required("Select a security type."),
  issuing_institution: Yup.string().trim().max(255),
  amount: Yup.string()
    .required("Enter the security amount.")
    .test(
      "positive-money",
      "Enter a positive amount with up to 2 decimal places.",
      (v) =>
        /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(
          String(v ?? "").replace(/,/g, ""),
        ) && Number(String(v).replace(/,/g, "")) > 0,
    ),
  currency: Yup.string().required("Select a currency."),
  rate: Yup.number()
    .typeError("Enter a valid rate.")
    .moreThan(0, "Rate must be greater than zero.")
    .max(999.99)
    .required("Enter a rate."),
  issue_date: Yup.string()
    .required("Issue date is required.")
    .test("valid", "Enter a valid date.", (v) => !v || validDate(v))
    .test(
      "not-future",
      "Issue date cannot be in the future.",
      (v) => !v || !dayjs(v).isAfter(dayjs(), "day"),
    ),
  effective_date: Yup.string()
    .required("Effective date is required.")
    .test("valid", "Enter a valid date.", (v) => !v || validDate(v))
    .test(
      "after-issue",
      "Effective date cannot be before issue date.",
      function (v) {
        return (
          !v ||
          !this.parent.issue_date ||
          !dayjs(v).isBefore(dayjs(this.parent.issue_date), "day")
        );
      },
    ),
  original_expiry_date: Yup.string()
    .required("Expiry date is required.")
    .test("valid", "Enter a valid date.", (v) => !v || validDate(v))
    .test(
      "after-effective",
      "Expiry date must be after effective date.",
      function (v) {
        return (
          !v ||
          !this.parent.effective_date ||
          dayjs(v).isAfter(dayjs(this.parent.effective_date), "day")
        );
      },
    ),
  claim_deadline: Yup.string()
    .test(
      "claim-window",
      "Claim deadline must be on or after effective date.",
      function (v) {
        return (
          !v ||
          !this.parent.effective_date ||
          !dayjs(v).isBefore(dayjs(this.parent.effective_date), "day")
        );
      },
    )
    .test("valid", "Enter a valid date.", (v) => !v || validDate(v)),
  remarks: Yup.string().trim(),
});

const unwrap = (response) => response?.data ?? response;
const dateText = (v) =>
  v && dayjs(v).isValid() ? dayjs(v).format("DD MMM YYYY") : null;
const dateTimeText = (v) =>
  v && dayjs(v).isValid() ? dayjs(v).format("DD MMM YYYY, HH:mm") : null;
const moneyText = (v, currency = "TZS") => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n)
    ? `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `${currency} ${v}`;
};
const errorText = (error) => {
  const data = error?.response?.data;
  if (typeof data === "string") return data;
  if (data?.detail || data?.error || data?.message)
    return String(data.detail || data.error || data.message);
  if (data && typeof data === "object") {
    const first = Object.values(data)[0];
    if (Array.isArray(first)) return String(first[0]);
    if (typeof first === "string") return first;
  }
  return error?.message || "Something went wrong.";
};

const pdfBlob = (value) => {
  if (typeof value !== "string" || !value.trim())
    throw new Error("No security document attached.");
  const match = value.trim().match(/^data:([^;,]+);base64,([\s\S]+)$/i);
  if (match && match[1].toLowerCase() !== "application/pdf")
    throw new Error("Only PDF files can be previewed.");
  const encoded = match ? match[2] : value.trim();
  if (!/^[A-Za-z0-9+/=\s]+$/.test(encoded))
    throw new Error("Invalid Base64 document.");
  const decoded = atob(encoded.replace(/\s/g, ""));
  if (!decoded.startsWith("%PDF-"))
    throw new Error("Attached document is not a PDF.");
  const bytes = Uint8Array.from(decoded, (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: "application/pdf" });
};

export const SecurityOverviewTab = ({ securityId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!securityId) {
        setData(null);
        setLoading(false);
        return null;
      }
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const result = unwrap(await loadContractSecurityDetail(securityId));
        setData(result);
        return result;
      } catch (error) {
        showError("Unable to load security", errorText(error));
        if (!silent) setData(null);
        throw error;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [securityId, showError],
  );

  useEffect(() => {
    fetchDetail().catch(() => {});
  }, [fetchDetail]);

  useEffect(
    () => () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrlsRef.current = [];
    },
    [],
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      reference_number: data?.reference_number ?? "",
      security_type: data?.security_type ?? "",
      issuing_institution: data?.issuing_institution ?? "",
      amount: String(data?.amount ?? ""),
      currency: data?.currency ?? "TZS",
      rate: String(data?.rate ?? "1"),
      issue_date: data?.issue_date ?? "",
      effective_date: data?.effective_date ?? "",
      original_expiry_date: data?.original_expiry_date ?? "",
      current_expiry_date: data?.current_expiry_date ?? "",
      claim_deadline: data?.claim_deadline ?? "",
      remarks: data?.remarks ?? "",
      document: "",
    },
    validationSchema,
    onSubmit: async (values, { setSubmitting, setFieldError }) => {
      const normalize = (v) => ({
        reference_number: v.reference_number.trim(),
        security_type: v.security_type,
        issuing_institution: v.issuing_institution.trim() || null,
        amount: String(v.amount).replace(/,/g, ""),
        currency: v.currency,
        rate: String(v.rate),
        issue_date: v.issue_date,
        effective_date: v.effective_date,
        original_expiry_date: v.original_expiry_date,
        current_expiry_date: v.current_expiry_date || v.original_expiry_date,
        claim_deadline: v.claim_deadline || null,
        remarks: v.remarks.trim() || null,
      });
      const current = normalize(values);
      const original = normalize(formik.initialValues);
      const changedFields = Object.fromEntries(
        Object.entries(current).filter(
          ([key, value]) => value !== original[key],
        ),
      );

      if (values.document) changedFields.document = values.document;
      if (!Object.keys(changedFields).length) {
        setEditing(false);
        setSubmitting(false);
        return;
      }
      showLoading({
        title: "Updating Contract Security",
        description: "Saving security details...",
      });
      try {
        await updateContractSecurity(securityId, changedFields);
        await fetchDetail({ silent: true });
        setEditing(false);
        showSuccess(
          "Security Updated",
          "Security details updated successfully.",
        );
      } catch (error) {
        const response = error?.response?.data;
        if (response && typeof response === "object") {
          Object.entries(response).forEach(([key, value]) => {
            if (key in values)
              setFieldError(
                key,
                Array.isArray(value) ? String(value[0]) : String(value),
              );
          });
        }
        showError("Unable to update security", errorText(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const status = String(data?.status ?? "").toLowerCase();
  const allowedActions = SECURITY_ACTIONS[status] ?? [];
  const actions = allowedActions.map((key) => ({
    key,
    ...ACTION_DEFINITIONS[key],
    onClick: () => setPendingAction(key),
  }));

  const confirmAction = async () => {
    if (!pendingAction || !allowedActions.includes(pendingAction)) return;
    const definition = ACTION_DEFINITIONS[pendingAction];
    setActionLoading(true);
    showLoading({
      title: "Updating Security Status",
      description: "Please wait...",
    });
    try {
      await updateContractSecurityStatus(securityId, {
        status: definition.status,
      });
      await fetchDetail({ silent: true });
      showSuccess("Security Updated", "Security status updated successfully.");
      setPendingAction(null);
    } catch (error) {
      showError("Unable to update security status", errorText(error));
    } finally {
      hideLoading();
      setActionLoading(false);
    }
  };

  const previewDocument = () => {
    setDocumentError("");
    if (!data?.document) {
      setDocumentError("No security instrument is attached.");
      return;
    }
    const tab = window.open("", "_blank");
    if (!tab) {
      setDocumentError("Please allow pop-ups to preview the PDF.");
      return;
    }
    try {
      const blob = pdfBlob(data.document);
      const url = URL.createObjectURL(blob);
      previewUrlsRef.current.push(url);
      tab.location.replace(url);
    } catch (error) {
      tab.close();
      setDocumentError(error.message || "Unable to preview document.");
    }
  };

  const fieldError = (name) => formik.touched[name] && formik.errors[name];
  const renderError = (name) =>
    fieldError(name) ? (
      <div className="rea-form__error">{formik.errors[name]}</div>
    ) : null;
  const fieldClass = "col-12 col-md-6 col-xl-4";
  const dateFieldClass = "col-12 col-md-6 col-xl-3";

  const renderInput = (name, label, required = false) => (
    <div className={fieldClass} key={name}>
      <label htmlFor={name} className="rea-record-detail__form-label">
        {label}
        {required && <span> *</span>}
      </label>
      <Input
        id={name}
        name={name}
        size="large"
        value={formik.values[name]}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={formik.isSubmitting}
        status={fieldError(name) ? "error" : undefined}
      />
      {renderError(name)}
    </div>
  );

  const renderSelect = (name, label, options) => (
    <div className={fieldClass} key={name}>
      <label htmlFor={name} className="rea-record-detail__form-label">
        {label} <span>*</span>
      </label>
      <Select
        id={name}
        size="large"
        showSearch
        optionFilterProp="label"
        style={{ width: "100%" }}
        options={options}
        value={formik.values[name] || undefined}
        onChange={(value) => formik.setFieldValue(name, value)}
        onBlur={() => formik.setFieldTouched(name, true)}
        disabled={formik.isSubmitting}
        status={fieldError(name) ? "error" : undefined}
      />
      {renderError(name)}
    </div>
  );

  const renderDate = (
    name,
    label,
    { required = false, disabled = false, disabledDate, onChange } = {},
  ) => (
    <div className={dateFieldClass} key={name}>
      <label htmlFor={name} className="rea-record-detail__form-label">
        {label}
        {required && <span> *</span>}
      </label>
      <DatePicker
        id={name}
        size="large"
        format="DD MMM YYYY"
        suffixIcon={<CalendarOutlined />}
        style={{ width: "100%" }}
        value={formik.values[name] ? dayjs(formik.values[name]) : null}
        onChange={
          onChange ||
          ((date) =>
            formik.setFieldValue(name, date ? date.format("YYYY-MM-DD") : ""))
        }
        onBlur={() => formik.setFieldTouched(name, true)}
        disabledDate={disabledDate}
        disabled={formik.isSubmitting || disabled}
        status={fieldError(name) ? "error" : undefined}
      />
      {renderError(name)}
    </div>
  );

  if (loading && !data)
    return (
      <div className="rea-contract-overview">
        <Skeleton active paragraph={{ rows: 9 }} />
      </div>
    );
  if (!data)
    return (
      <div className="rea-contract-overview__empty">
        <CloseCircleOutlined />
        <h3>Security not available</h3>
        <p>Unable to display contract security information.</p>
        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={() => fetchDetail().catch(() => {})}
        >
          Try Again
        </Button>
      </div>
    );

  const typeLabel =
    typeOptions.find((item) => item.value === data.security_type)?.label ||
    toSmartTitleCase(data.security_type || "Security");
  const documentField = data.document ? (
    <div className="rea-contract-overview__document">
      <div className="rea-contract-overview__document-icon">
        <FilePdfOutlined />
      </div>
      <div className="rea-contract-overview__document-info">
        <strong>{data.reference_number || "Security Instrument"}.pdf</strong>
        <small>Original security instrument attached</small>
      </div>
      <Button
        icon={<EyeOutlined />}
        className="rea-contract-overview__preview"
        onClick={previewDocument}
      >
        Preview PDF
      </Button>
    </div>
  ) : null;

  const fields = [
    { key: "security_type", label: "Security Type", value: typeLabel },
    {
      key: "reference_number",
      label: "Reference Number",
      value: toUpperCase(data.reference_number),
    },
    {
      key: "contract",
      label: "Contract",
      value:
        data.contract_number ||
        data.contract_name ||
        (typeof data.contract === "object"
          ? data.contract?.contract_number
          : data.contract),
    },
    {
      key: "status",
      label: "Status",
      value: (
        <Tag
          color={
            {
              draft: "default",
              submitted: "processing",
              verified: "success",
              released: "cyan",
              cancelled: "error",
              claimed: "warning",
            }[status] || "default"
          }
        >
          {toSmartTitleCase(status)}
        </Tag>
      ),
    },
    {
      key: "amount",
      label: "Security Amount",
      value: moneyText(data.amount, data.currency),
    },
    { key: "currency", label: "Currency", value: data.currency },
    { key: "rate", label: "Rate", value: data.rate },
    {
      key: "issuing_institution",
      label: "Issuing Institution",
      value: data.issuing_institution
        ? toSmartTitleCase(data.issuing_institution)
        : null,
    },
    {
      key: "issue_date",
      label: "Issue Date",
      value: dateText(data.issue_date),
    },
    {
      key: "effective_date",
      label: "Effective Date",
      value: dateText(data.effective_date),
    },
    {
      key: "original_expiry_date",
      label: "Original Expiry Date",
      value: dateText(data.original_expiry_date),
    },
    {
      key: "current_expiry_date",
      label: "Current Expiry Date",
      value: dateText(data.current_expiry_date),
    },
    {
      key: "claim_deadline",
      label: "Claim Deadline",
      value: dateText(data.claim_deadline),
    },
    {
      key: "verified_by",
      label: "Verified By",
      value: data.verifier ? toSmartTitleCase(data.verifier) : null,
    },
    {
      key: "verified_at",
      label: "Verified At",
      value: dateTimeText(data.verified_at),
    },
    {
      key: "released_date",
      label: "Released Date",
      value: dateText(data.released_date),
    },
    { key: "remarks", label: "Remarks", value: data.remarks, fullWidth: true },
    {
      key: "document",
      label: "Security Document",
      value: documentField,
      fullWidth: true,
    },
  ];

  return (
    <div className="rea-contract-overview">
      {documentError && (
        <Alert
          type="error"
          showIcon
          closable
          className="rea-contract-overview__alert"
          message={documentError}
          onClose={() => setDocumentError("")}
        />
      )}
      <RecordDetail
        recordName={typeLabel}
        recordType="Contract Security"
        recordId={data.id}
        status={status}
        icon={<SafetyCertificateOutlined />}
        fields={fields}
        editing={editing}
        saving={formik.isSubmitting}
        hasChanges={formik.dirty}
        onEdit={status === "draft" ? () => setEditing(true) : undefined}
        onCancel={() => {
          formik.resetForm();
          setEditing(false);
        }}
        onSave={formik.submitForm}
        actions={actions}
        actionLoading={actionLoading || refreshing}
      >
        <form
          className="rea-record-detail__edit-form"
          onSubmit={formik.handleSubmit}
          noValidate
        >
          <div className="row g-3">
            {renderInput("reference_number", "Reference Number", true)}
            {renderSelect("security_type", "Security Type", typeOptions)}
            {renderInput("issuing_institution", "Issuing Institution")}
            {renderSelect("currency", "Currency", currencyOptions)}
            <div className={fieldClass}>
              <label className="rea-record-detail__form-label">
                Security Amount <span>*</span>
              </label>
              <NumberInput
                name="amount"
                value={formik.values.amount}
                onChange={(value) => formik.setFieldValue("amount", value)}
                onBlur={() => formik.setFieldTouched("amount", true)}
                min={0.01}
                precision={2}
                step={0.01}
                disabled={formik.isSubmitting}
                status={fieldError("amount") ? "error" : undefined}
              />
              {renderError("amount")}
            </div>
            <div className={fieldClass}>
              <label className="rea-record-detail__form-label">
                Rate <span>*</span>
              </label>
              <NumberInput
                name="rate"
                value={formik.values.rate}
                onChange={(value) => formik.setFieldValue("rate", value)}
                onBlur={() => formik.setFieldTouched("rate", true)}
                min={0.01}
                precision={2}
                step={0.01}
                disabled={formik.isSubmitting}
                status={fieldError("rate") ? "error" : undefined}
              />
              {renderError("rate")}
            </div>
            {renderDate("issue_date", "Issue Date", {
              required: true,
              disabledDate: (date) => date.isAfter(dayjs(), "day"),
              onChange: (date) =>
                formik.setValues({
                  ...formik.values,
                  issue_date: date ? date.format("YYYY-MM-DD") : "",
                  effective_date: "",
                  original_expiry_date: "",
                  claim_deadline: "",
                }),
            })}
            {renderDate("effective_date", "Effective Date", {
              required: true,
              disabled: !formik.values.issue_date,
              disabledDate: (date) =>
                !formik.values.issue_date ||
                date.isBefore(dayjs(formik.values.issue_date), "day"),
              onChange: (date) =>
                formik.setValues({
                  ...formik.values,
                  effective_date: date ? date.format("YYYY-MM-DD") : "",
                  original_expiry_date: "",
                  claim_deadline: "",
                }),
            })}
            {renderDate("original_expiry_date", "Original Expiry Date", {
              required: true,
              disabled: !formik.values.effective_date,
              disabledDate: (date) =>
                !formik.values.effective_date ||
                !date.isAfter(dayjs(formik.values.effective_date), "day"),
            })}
            {renderDate("claim_deadline", "Claim Deadline", {
              disabled: !formik.values.effective_date,
              disabledDate: (date) =>
                !formik.values.effective_date ||
                date.isBefore(dayjs(formik.values.effective_date), "day"),
            })}
            <div className="col-12">
              <label
                htmlFor="remarks"
                className="rea-record-detail__form-label"
              >
                Remarks
              </label>
              <Input.TextArea
                id="remarks"
                name="remarks"
                rows={3}
                value={formik.values.remarks}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
              />
              {renderError("remarks")}
            </div>
            {data.document && (
              <div className="col-12">
                <label className="rea-record-detail__form-label">
                  Current Security Document
                </label>
                {documentField}
              </div>
            )}
            <div className="col-12">
              <label className="rea-record-detail__form-label">
                {data.document
                  ? "Replace Security Document"
                  : "Upload Security Document"}
              </label>
              <FileUpload
                value={formik.values.document}
                onChange={(value) =>
                  formik.setFieldValue("document", value || "")
                }
                onBlur={() => formik.setFieldTouched("document", true)}
                allowedExtensions={["pdf", "doc", "docx"]}
                maxSizeMB={10}
                disabled={formik.isSubmitting}
                error={
                  formik.touched.document ? formik.errors.document : undefined
                }
              />
            </div>
          </div>
        </form>
      </RecordDetail>
      <Modal
        open={Boolean(pendingAction)}
        centered
        title={pendingAction ? ACTION_DEFINITIONS[pendingAction]?.title : ""}
        onCancel={() => {
          if (!actionLoading) setPendingAction(null);
        }}
        onOk={confirmAction}
        okText={
          pendingAction ? ACTION_DEFINITIONS[pendingAction]?.label : "Confirm"
        }
        okButtonProps={{
          danger: Boolean(
            pendingAction && ACTION_DEFINITIONS[pendingAction]?.danger,
          ),
          loading: actionLoading,
        }}
        cancelButtonProps={{ disabled: actionLoading }}
        closable={!actionLoading}
        mask={{ closable: !actionLoading }}
        destroyOnHidden
      >
        <p>
          {pendingAction ? ACTION_DEFINITIONS[pendingAction]?.description : ""}
        </p>
      </Modal>
    </div>
  );
};
