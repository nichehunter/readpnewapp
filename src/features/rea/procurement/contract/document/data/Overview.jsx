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
  FileTextOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  FilePdfOutlined,
  ReloadOutlined,
  FileAddOutlined,
} from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";

import RecordDetail from "@/components/common/RecordDetail";
import FileUpload from "@/components/common/FileUpload";
import useNotification from "@/hooks/useNotification";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import {
  loadContractDocumentDetail,
  createContractDocument,
  updateContractDocument,
  updateContractDocumentStatus,
} from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import "@/styles/digital/procurement/contractoverview.scss";
import { useRouter } from "next/navigation";

// UI availability only. The backend must enforce document transitions and version rules.
const DOCUMENT_ACTIONS = {
  pending: ["verify", "reject"],
  verified: [],
  rejected: [],
  superseded: [],
  expired: [],
};

const ACTION_DEFINITIONS = {
  verify: {
    label: "Verify Document",
    title: "Verify document?",
    description:
      "Confirm that this document version has been reviewed and verified.",
    icon: <CheckCircleOutlined />,
    status: "verified",
  },
  reject: {
    label: "Reject Document",
    title: "Reject document?",
    description: "Reject this document version after review.",
    icon: <CloseCircleOutlined />,
    status: "rejected",
    danger: true,
  },
};

const categoryOptions = [
  { value: "agreement", label: "Agreement" },
  { value: "security", label: "Security" },
  { value: "insurance", label: "Insurance" },
  { value: "compliance", label: "Compliance" },
  { value: "certificate", label: "Certificate" },
  { value: "other", label: "Other" },
];

const validDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value || "") &&
  dayjs(value).isValid() &&
  dayjs(value).format("YYYY-MM-DD") === value;

const validationSchema = Yup.object({
  title: Yup.string()
    .trim()
    .max(255, "Maximum 255 characters.")
    .required("Enter a document title."),
  reference_number: Yup.string()
    .trim()
    .max(120, "Maximum 120 characters.")
    .required("Enter a reference number."),
  category: Yup.string()
    .oneOf(categoryOptions.map((option) => option.value))
    .required("Select a category."),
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
  expiry_date: Yup.string()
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
  remarks: Yup.string().trim(),
});

const unwrap = (response) => response?.data ?? response;
const dateText = (v) =>
  v && dayjs(v).isValid() ? dayjs(v).format("DD MMM YYYY") : null;
const dateTimeText = (v) =>
  v && dayjs(v).isValid() ? dayjs(v).format("DD MMM YYYY, HH:mm") : null;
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
    throw new Error("No contract document attached.");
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

export const DocumentOverviewTab = ({ documentId }) => {
  const router = useRouter();
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!documentId) {
        setData(null);
        setLoading(false);
        return null;
      }
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const result = unwrap(await loadContractDocumentDetail(documentId));
        setData(result);
        return result;
      } catch (error) {
        showError("Unable to load document", errorText(error));
        if (!silent) setData(null);
        throw error;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [documentId, showError],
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
      title: data?.title ?? "",
      reference_number: data?.reference_number ?? "",
      category: data?.category ?? "certificate",
      issue_date: data?.issue_date ?? "",
      effective_date: data?.effective_date ?? "",
      expiry_date: data?.expiry_date ?? "",
      remarks: data?.remarks ?? "",
      file: "",
    },
    validationSchema,
    onSubmit: async (values, { setSubmitting, setFieldError }) => {
      const normalize = (v) => ({
        title: v.title.trim(),
        reference_number: v.reference_number.trim(),
        category: v.category,
        issue_date: v.issue_date,
        effective_date: v.effective_date,
        expiry_date: v.expiry_date,
        remarks: v.remarks.trim() || null,
      });
      const current = normalize(values);
      const original = normalize(formik.initialValues);
      const changedFields = Object.fromEntries(
        Object.entries(current).filter(
          ([key, value]) => value !== original[key],
        ),
      );

      if (values.file) changedFields.file = values.file;
      if (!Object.keys(changedFields).length) {
        setEditing(false);
        setSubmitting(false);
        return;
      }
      showLoading({
        title: "Updating Contract Document",
        description: "Saving document details...",
      });
      try {
        await updateContractDocument(documentId, changedFields);
        await fetchDetail({ silent: true });
        setEditing(false);
        showSuccess(
          "Document Updated",
          "Document details updated successfully.",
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
        showError("Unable to update document", errorText(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const versionFormik = useFormik({
    enableReinitialize: true,
    initialValues: {
      contract: data?.contract,
      title: data?.title ?? "",
      category: data?.category ?? "certificate",
      issue_date: data?.issue_date ?? "",
      effective_date: data?.effective_date ?? "",
      expiry_date: data?.expiry_date ?? "",
      remarks: data?.remarks ?? "",
      file: "",
    },
    validationSchema: validationSchema.omit(["reference_number"]).shape({
      file: Yup.string().required("Upload the new document file."),
    }),
    onSubmit: async (values, { setSubmitting, setFieldError }) => {
      if (data?.status !== "verified") {
        showError(
          "Cannot create version",
          "Only verified documents can be replaced.",
        );
        setSubmitting(false);
        return;
      }
      const contractId =
        typeof data.contract === "object" ? data.contract?.id : data.contract;
      if (!contractId) {
        showError(
          "Cannot create version",
          "The contract ID is missing from the document detail.",
        );
        setSubmitting(false);
        return;
      }
      showLoading({
        title: "Creating Document Version",
        description: "Uploading the replacement document...",
      });
      try {
        const created = unwrap(
          await createContractDocument({
            contract: contractId,
            replaces: data.id,
            title: values.title.trim(),
            category: values.category,
            issue_date: values.issue_date,
            effective_date: values.effective_date,
            expiry_date: values.expiry_date,
            remarks: values.remarks.trim() || null,
            file: values.file,
          }),
        );
        setVersionOpen(false);
        versionFormik.resetForm();
        await fetchDetail({ silent: true });
        showSuccess(
          "Version Created",
          `Document version ${created?.version ?? ""} created and pending verification.`,
        );
        router.push(
          `/procurement/contracts/${encodeURIComponent(contractId)}/?tab=${"documents"}`,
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
        showError("Unable to create version", errorText(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const status = String(data?.status ?? "").toLowerCase();
  const allowedActions = DOCUMENT_ACTIONS[status] ?? [];
  const actions = allowedActions.map((key) => ({
    key,
    ...ACTION_DEFINITIONS[key],
    onClick: () => setPendingAction(key),
  }));
  if (status === "verified") {
    actions.push({
      key: "new_version",
      label: "Create New Version",
      icon: <FileAddOutlined />,
      onClick: () => setVersionOpen(true),
    });
  }

  const confirmAction = async () => {
    if (!pendingAction || !allowedActions.includes(pendingAction)) return;
    const definition = ACTION_DEFINITIONS[pendingAction];
    setActionLoading(true);
    showLoading({
      title: "Updating Document Status",
      description: "Please wait...",
    });
    try {
      await updateContractDocumentStatus(documentId, {
        status: definition.status,
      });
      await fetchDetail({ silent: true });
      showSuccess("Document Updated", "Document status updated successfully.");
      setPendingAction(null);
    } catch (error) {
      showError("Unable to update document status", errorText(error));
    } finally {
      hideLoading();
      setActionLoading(false);
    }
  };

  const previewDocument = () => {
    setDocumentError("");
    if (!data?.file) {
      setDocumentError("No document file is attached.");
      return;
    }
    const tab = window.open("", "_blank");
    if (!tab) {
      setDocumentError("Please allow pop-ups to preview the PDF.");
      return;
    }
    try {
      const blob = pdfBlob(data.file);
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
        <Skeleton active paragraph={{ rows: 7 }} />
      </div>
    );
  if (!data)
    return (
      <div className="rea-contract-overview__empty">
        <CloseCircleOutlined />
        <h3>Document not available</h3>
        <p>Unable to display contract document information.</p>
        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={() => fetchDetail().catch(() => {})}
        >
          Try Again
        </Button>
      </div>
    );

  const categoryLabel =
    categoryOptions.find((item) => item.value === data.category)?.label ||
    toSmartTitleCase(data.category || "Document");
  const documentField = data.file ? (
    <div className="rea-contract-overview__document">
      <div className="rea-contract-overview__document-icon">
        <FilePdfOutlined />
      </div>
      <div className="rea-contract-overview__document-info">
        <strong>
          {data.title || data.reference_number || "Contract Document"}
        </strong>
        <small>Uploaded document · Version {data.version ?? 1}</small>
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
    {
      key: "title",
      label: "Document Title",
      value: data.title ? toSmartTitleCase(data.title) : null,
    },
    {
      key: "reference_number",
      label: "Reference Number",
      value: data.reference_number ? toUpperCase(data.reference_number) : null,
    },
    { key: "category", label: "Category", value: categoryLabel },
    {
      key: "contract",
      label: "Contract",
      value: data.contract_number ? toUpperCase(data.contract_number) : null,
    },
    {
      key: "replaces",
      label: "Replaces Document",
      value: data.old_ref ? toUpperCase(data.old_ref) : null,
    },
    { key: "version", label: "Version", value: data.version ?? 1 },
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
      key: "expiry_date",
      label: "Expiry Date",
      value: dateText(data.expiry_date),
    },
    {
      key: "uploaded_by",
      label: "Uploaded By",
      value:
        data.uploader ||
        data.uploaded_by_name ||
        (typeof data.uploaded_by === "object"
          ? data.uploaded_by?.full_name
          : data.uploaded_by),
    },
    {
      key: "verified_by",
      label: "Verified By",
      value:
        data.verifier ||
        data.verified_by_name ||
        (typeof data.verified_by === "object"
          ? data.verified_by?.full_name
          : data.verified_by),
    },
    {
      key: "verified_at",
      label: "Verified At",
      value: dateTimeText(data.verified_at),
    },
    { key: "remarks", label: "Remarks", value: data.remarks, fullWidth: true },
    {
      key: "file",
      label: "Document File",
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
        recordName={data.title || categoryLabel}
        recordType="Contract Document"
        recordId={data.id}
        status={status}
        icon={<FileTextOutlined />}
        fields={fields}
        editing={editing}
        saving={formik.isSubmitting}
        hasChanges={formik.dirty}
        onEdit={status === "pending" ? () => setEditing(true) : undefined}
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
            {renderInput("title", "Document Title", true)}
            {renderInput("reference_number", "Reference Number", true)}
            {renderSelect("category", "Category", categoryOptions)}
            {renderDate("issue_date", "Issue Date", {
              required: true,
              disabledDate: (date) => date.isAfter(dayjs(), "day"),
              onChange: (date) =>
                formik.setValues({
                  ...formik.values,
                  issue_date: date ? date.format("YYYY-MM-DD") : "",
                  effective_date: "",
                  expiry_date: "",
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
                  expiry_date: "",
                }),
            })}
            {renderDate("expiry_date", "Expiry Date", {
              required: true,
              disabled: !formik.values.effective_date,
              disabledDate: (date) =>
                !formik.values.effective_date ||
                !date.isAfter(dayjs(formik.values.effective_date), "day"),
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
            {data.file && (
              <div className="col-12">
                <label className="rea-record-detail__form-label">
                  Current Document
                </label>
                {documentField}
              </div>
            )}
            <div className="col-12">
              <label className="rea-record-detail__form-label">
                {data.file
                  ? "Replace Pending Document File"
                  : "Upload Document File"}
              </label>
              <FileUpload
                value={formik.values.file}
                onChange={(value) => formik.setFieldValue("file", value || "")}
                onBlur={() => formik.setFieldTouched("file", true)}
                allowedExtensions={["pdf", "doc", "docx"]}
                maxSizeMB={10}
                disabled={formik.isSubmitting}
                error={formik.touched.file ? formik.errors.file : undefined}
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
      <Modal
        open={versionOpen}
        centered
        width={760}
        title={`Create Document Version ${(Number(data?.version) || 1) + 1}`}
        okText="Create Version"
        okButtonProps={{ loading: versionFormik.isSubmitting }}
        cancelButtonProps={{ disabled: versionFormik.isSubmitting }}
        onOk={() => versionFormik.submitForm()}
        onCancel={() => {
          if (!versionFormik.isSubmitting) {
            setVersionOpen(false);
            versionFormik.resetForm();
          }
        }}
        closable={!versionFormik.isSubmitting}
        mask={{ closable: !versionFormik.isSubmitting }}
        destroyOnHidden
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 18 }}
          title={`Replacing verified version ${data?.version ?? 1}`}
          description="A new pending document record will be created. The existing verified file will not be overwritten."
        />
        <form onSubmit={versionFormik.handleSubmit} noValidate>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <label className="rea-record-detail__form-label">
                Document Title <span>*</span>
              </label>
              <Input
                size="large"
                name="title"
                value={versionFormik.values.title}
                onChange={versionFormik.handleChange}
                onBlur={versionFormik.handleBlur}
                status={
                  versionFormik.touched.title && versionFormik.errors.title
                    ? "error"
                    : undefined
                }
              />
              {versionFormik.touched.title && versionFormik.errors.title && (
                <div className="rea-form__error">
                  {versionFormik.errors.title}
                </div>
              )}
            </div>
            <div className="col-12 col-md-6">
              <label className="rea-record-detail__form-label">
                Category <span>*</span>
              </label>
              <Select
                size="large"
                style={{ width: "100%" }}
                options={categoryOptions}
                value={versionFormik.values.category}
                onChange={(value) =>
                  versionFormik.setFieldValue("category", value)
                }
              />
            </div>
            {[
              ["issue_date", "Issue Date"],
              ["effective_date", "Effective Date"],
              ["expiry_date", "Expiry Date"],
            ].map(([name, label]) => (
              <div className="col-12 col-md-4" key={name}>
                <label className="rea-record-detail__form-label">
                  {label} <span>*</span>
                </label>
                <DatePicker
                  size="large"
                  style={{ width: "100%" }}
                  format="DD MMM YYYY"
                  value={
                    versionFormik.values[name]
                      ? dayjs(versionFormik.values[name])
                      : null
                  }
                  disabledDate={(date) => {
                    if (name === "issue_date")
                      return date.isAfter(dayjs(), "day");
                    if (name === "effective_date")
                      return Boolean(
                        versionFormik.values.issue_date &&
                        date.isBefore(
                          dayjs(versionFormik.values.issue_date),
                          "day",
                        ),
                      );
                    return Boolean(
                      versionFormik.values.effective_date &&
                      !date.isAfter(
                        dayjs(versionFormik.values.effective_date),
                        "day",
                      ),
                    );
                  }}
                  onChange={(date) => {
                    const value = date ? date.format("YYYY-MM-DD") : "";
                    if (name === "issue_date")
                      versionFormik.setValues({
                        ...versionFormik.values,
                        issue_date: value,
                        effective_date: "",
                        expiry_date: "",
                      });
                    else if (name === "effective_date")
                      versionFormik.setValues({
                        ...versionFormik.values,
                        effective_date: value,
                        expiry_date: "",
                      });
                    else versionFormik.setFieldValue(name, value);
                  }}
                  status={
                    versionFormik.touched[name] && versionFormik.errors[name]
                      ? "error"
                      : undefined
                  }
                />
                {versionFormik.touched[name] && versionFormik.errors[name] && (
                  <div className="rea-form__error">
                    {versionFormik.errors[name]}
                  </div>
                )}
              </div>
            ))}
            <div className="col-12">
              <label className="rea-record-detail__form-label">Remarks</label>
              <Input.TextArea
                rows={3}
                name="remarks"
                value={versionFormik.values.remarks}
                onChange={versionFormik.handleChange}
                onBlur={versionFormik.handleBlur}
              />
            </div>
            <div className="col-12">
              <label className="rea-record-detail__form-label">
                New Document File <span>*</span>
              </label>
              <FileUpload
                value={versionFormik.values.file}
                onChange={(value) =>
                  versionFormik.setFieldValue("file", value || "")
                }
                onBlur={() => versionFormik.setFieldTouched("file", true)}
                allowedExtensions={["pdf", "doc", "docx"]}
                maxSizeMB={10}
                disabled={versionFormik.isSubmitting}
                error={
                  versionFormik.touched.file
                    ? versionFormik.errors.file
                    : undefined
                }
                showMessage={false}
              />
              {versionFormik.touched.file && versionFormik.errors.file && (
                <div className="rea-form__error">
                  {versionFormik.errors.file}
                </div>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
