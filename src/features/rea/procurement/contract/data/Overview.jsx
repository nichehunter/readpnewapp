/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  Skeleton,
} from "antd";
import {
  CalendarOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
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
  loadContractDetail,
  updateContract,
  updateContractStatus,
  loadContractorAll,
} from "@/services/procurementService";
import { loadProjectAll } from "@/services/projectService";
import { loadLotAll } from "@/services/planningService";
import { loadUserAll } from "@/services/userService";
import { CONTRACT_ACTIONS, ACTION_DEFINITIONS } from "./contractAction";
import "@/styles/digital/procurement/contractoverview.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
];

const getItems = (response) => {
  const value = response?.data ?? response;
  return Array.isArray(value)
    ? value
    : Array.isArray(value?.results)
      ? value.results
      : [];
};

const getId = (value) =>
  value == null
    ? ""
    : String(typeof value === "object" ? (value.id ?? "") : value);

const getName = (value, ...keys) => {
  if (value == null) return null;
  if (typeof value !== "object") return String(value);
  return keys.map((key) => value[key]).find(Boolean) ?? String(value.id ?? "");
};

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

const formatMoney = (value, currency = "TZS") => {
  if (value == null || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `${currency} ${amount.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `${currency} ${value}`;
};

const formatDate = (value) =>
  value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY") : null;

const formatDateTime = (value) =>
  value && dayjs(value).isValid()
    ? dayjs(value).format("DD MMM YYYY, HH:mm")
    : null;

const validPdfBlob = (value) => {
  if (typeof value !== "string" || !value.trim())
    throw new Error("No document is attached.");
  const trimmed = value.trim();
  const match = trimmed.match(/^data:([^;,]+);base64,([\s\S]+)$/i);
  if (match && match[1].toLowerCase() !== "application/pdf")
    throw new Error("Only PDF files can be previewed in the browser.");
  const encoded = match ? match[2] : trimmed;
  if (!/^[A-Za-z0-9+/=\s]+$/.test(encoded))
    throw new Error("Document is not valid Base64 PDF data.");
  const decoded = atob(encoded.replace(/\s/g, ""));
  if (!decoded.startsWith("%PDF-"))
    throw new Error("The attached document is not a valid PDF.");
  const chunks = [];
  for (let offset = 0; offset < decoded.length; offset += 8192) {
    const slice = decoded.slice(offset, offset + 8192);
    const bytes = new Uint8Array(slice.length);
    for (let i = 0; i < slice.length; i++) bytes[i] = slice.charCodeAt(i);
    chunks.push(bytes);
  }
  return new Blob(chunks, { type: "application/pdf" });
};

const validMoney = Yup.string()
  .required("Enter the original amount.")
  .test(
    "amount",
    "Enter a non-negative amount with up to 2 decimals.",
    (value) => /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(String(value ?? "")),
  );

const optionalDate = () =>
  Yup.string()
    .nullable()
    .test(
      "date-format",
      "Enter a valid date.",
      (value) =>
        !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).isValid()),
    );

const validationSchema = Yup.object({
  project: Yup.string().required("Select a project."),
  lot: Yup.string().required("Select a project lot."),
  contractor: Yup.string().required("Select a contractor."),
  contract_manager: Yup.string().nullable(),
  contract_number: Yup.string()
    .trim()
    .required("Enter the contract number.")
    .max(100),
  title: Yup.string().trim().max(255),
  description: Yup.string().trim(),
  original_amount: validMoney,
  currency: Yup.string().required("Select a currency.").length(3),
  signed_date: optionalDate(),
  commencement_date: optionalDate().test(
    "commencement-after-signed",
    "Commencement date must be at least 1 day after the signing date.",
    function (value) {
      const signed = this.parent.signed_date;
      return !value || !signed || dayjs(value).isAfter(dayjs(signed), "day");
    },
  ),
  original_completion_date: optionalDate().test(
    "completion-after-commencement",
    "Completion date must be at least 1 day after commencement.",
    function (value) {
      const commenced = this.parent.commencement_date;
      return (
        !value || !commenced || dayjs(value).isAfter(dayjs(commenced), "day")
      );
    },
  ),
  remarks: Yup.string().trim(),
  contract_document: Yup.string()
    .nullable()
    .test(
      "document",
      "Upload a valid PDF or Word document.",
      (value) =>
        !value ||
        /^data:(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,[A-Za-z0-9+/\s]+={0,2}$/.test(
          value,
        ),
    ),
});

export const ContractOverviewTab = ({ contractId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [projects, setProjects] = useState([]);
  const [lots, setLots] = useState([]);
  const [contractors, setContractors] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loadingLots, setLoadingLots] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [documentError, setDocumentError] = useState(null);
  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!contractId) {
        setData(null);
        setLoading(false);
        return null;
      }
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const response = await loadContractDetail(contractId);
        const result = response?.data ?? response;
        setData(result);
        return result;
      } catch (error) {
        showError("Unable to load contract", getErrorMessage(error));
        if (!silent) setData(null);
        throw error;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [contractId, showError],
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

  useEffect(() => {
    if (!editing) return;
    let alive = true;
    const loadOptions = async () => {
      setLoadingOptions(true);
      try {
        const [projectData, contractorData, userData] = await Promise.all([
          loadProjectAll(),
          loadContractorAll(),
          loadUserAll({ userType: "staff" }),
        ]);
        if (!alive) return;
        setProjects(getItems(projectData));
        setContractors(getItems(contractorData));
        setManagers(getItems(userData));
      } catch (error) {
        if (alive)
          showError("Unable to load form options", getErrorMessage(error));
      } finally {
        if (alive) setLoadingOptions(false);
      }
    };
    loadOptions();
    return () => {
      alive = false;
    };
  }, [editing, showError]);

  // The contract belongs to a lot, and its project is derived from that lot.
  const originalProject = data?.project_id;
  const originalProjectId = getId(originalProject);
  const originalLotId = getId(data?.lot);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      project: originalProjectId,
      lot: originalLotId,
      contractor: getId(data?.contractor_id),
      contract_manager: getId(data?.manager_id),
      contract_number: data?.contract_number ?? "",
      title: data?.title ?? "",
      description: data?.description ?? "",
      original_amount: String(data?.original_amount ?? ""),
      current_amount: String(data?.current_amount ?? ""),
      currency: data?.currency ?? "TZS",
      signed_date: data?.signed_date ?? "",
      commencement_date: data?.commencement_date ?? "",
      original_completion_date: data?.original_completion_date ?? "",
      current_completion_date: data?.current_completion_date ?? "",
      remarks: data?.remarks ?? "",
      contract_document: "",
    },
    validationSchema,
    onSubmit: async (values, { setSubmitting, setFieldError }) => {
      const normalize = (input) => ({
        lot: input.lot,
        contractor: input.contractor,
        contract_manager: input.contract_manager || null,
        contract_number: input.contract_number.trim(),
        title: input.title.trim() || null,
        description: input.description.trim() || null,
        original_amount: String(input.original_amount),
        current_amount:
          String(input.current_amount) || String(input.original_amount),
        currency: input.currency,
        signed_date: input.signed_date || null,
        commencement_date: input.commencement_date || null,
        original_completion_date: input.original_completion_date || null,
        current_completion_date:
          input.current_completion_date || input.original_completion_date,
        remarks: input.remarks.trim() || null,
      });
      const current = normalize(values);
      const original = normalize(formik.initialValues);
      const changedFields = Object.fromEntries(
        Object.entries(current).filter(
          ([key, value]) => value !== original[key],
        ),
      );
      if (values.contract_document)
        changedFields.contract_document = values.contract_document;
      if (!Object.keys(changedFields).length) {
        setEditing(false);
        setSubmitting(false);
        return;
      }
      showLoading({
        title: "Updating Contract",
        description: "Saving contract details...",
      });
      try {

        await updateContract(contractId, changedFields);
        await fetchDetail({ silent: true });
        setEditing(false);
        showSuccess(
          "Contract Updated",
          "Contract details updated successfully.",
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
        showError("Unable to update contract", getErrorMessage(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const projectId = formik.values.project;
  useEffect(() => {
    if (!editing || !projectId) {
      setLots([]);
      setLoadingLots(false);
      return;
    }
    let alive = true;
    setLoadingLots(true);
    loadLotAll(projectId)
      .then((response) => {
        if (alive) setLots(getItems(response));
      })
      .catch((error) => {
        if (alive) {
          setLots([]);
          showError("Unable to load lots", getErrorMessage(error));
        }
      })
      .finally(() => {
        if (alive) setLoadingLots(false);
      });
    return () => {
      alive = false;
    };
  }, [editing, projectId, showError]);

  const makeOptions = (items, value, label) =>
    items.map((item) => ({ value: String(item.id), label: label(item) }));

  const projectOptions = useMemo(() => {
    const options = makeOptions(projects, "id", (item) =>
      getName(item, "name", "title", "code"),
    );
    if (
      originalProjectId &&
      !options.some((item) => item.value === originalProjectId)
    )
      options.unshift({
        value: originalProjectId,
        label:
          getName(originalProject, "name", "title", "code") ||
          originalProjectId,
      });
    return options;
  }, [projects, originalProject, originalProjectId]);

  const lotOptions = useMemo(() => {
    const options = makeOptions(
      lots,
      "id",
      (item) =>
        [item.code, item.name].filter(Boolean).join(" — ") || String(item.id),
    );
    if (
      originalLotId &&
      projectId === originalProjectId &&
      !options.some((item) => item.value === originalLotId)
    )
      options.unshift({
        value: originalLotId,
        label: getName(data?.lot, "name", "code") || originalLotId,
      });
    return options;
  }, [lots, data?.lot, originalLotId, projectId, originalProjectId]);

  const contractorOptions = useMemo(() => {
    const options = makeOptions(contractors, "id", (item) =>
      getName(item, "name", "tin_number"),
    );
    const id = getId(data?.contractor_id);
    if (id && !options.some((item) => item.value === id))
      options.unshift({
        value: id,
        label: getName(data?.contractor_id, "name", "tin_number") || id,
      });
    return options;
  }, [contractors, data?.contractor_id]);

  const managerOptions = useMemo(() => {
    const options = makeOptions(managers, "id", (item) =>
      getName(item, "full_name", "name", "email"),
    );
    const id = getId(data?.manager_id);
    if (id && !options.some((item) => item.value === id))
      options.unshift({
        value: id,
        label: getName(data?.manager_id, "full_name", "name", "email") || id,
      });
    return options;
  }, [managers, data?.manager_id]);

  const currentStatus = String(data?.status ?? "").toLowerCase();
  const allowedActions = CONTRACT_ACTIONS[currentStatus] ?? [];
  const actions = allowedActions
    .filter((key) => ACTION_DEFINITIONS[key])
    .map((key) => ({
      key,
      ...ACTION_DEFINITIONS[key],
      onClick: () => setPendingAction(key),
    }));

  const handleConfirmStatusAction = async () => {
    if (!pendingAction || !allowedActions.includes(pendingAction)) return;
    const action = ACTION_DEFINITIONS[pendingAction];
    if (!action?.status) return;
    setActionLoading(true);
    showLoading({
      title: "Updating Contract Status",
      description: "Please wait...",
    });
    try {
      await updateContractStatus(contractId, { status: action.status });
      await fetchDetail({ silent: true });
      showSuccess("Contract Updated", "Contract status updated successfully.");
      setPendingAction(null);
    } catch (error) {
      showError("Unable to update contract status", getErrorMessage(error));
    } finally {
      hideLoading();
      setActionLoading(false);
    }
  };

  const handlePreviewDocument = () => {
    setDocumentError(null);
    if (!data?.contract_document) {
      setDocumentError("No contract document is attached.");
      return;
    }
    const newTab = window.open("", "_blank");
    if (!newTab) {
      setDocumentError(
        "The browser blocked the preview tab. Please allow pop-ups.",
      );
      return;
    }
    try {
      const blob = validPdfBlob(data.contract_document);
      const url = URL.createObjectURL(blob);
      previewUrlsRef.current.push(url);
      newTab.location.replace(url);
    } catch (error) {
      newTab.close();
      setDocumentError(error.message || "Unable to preview document.");
    }
  };

  const renderError = (name) =>
    formik.touched[name] && formik.errors[name] ? (
      <div className="rea-form__error">{formik.errors[name]}</div>
    ) : null;

  const renderSelect = ({
    name,
    label,
    options,
    required = false,
    loading: fieldLoading = false,
    disabled = false,
    col = "col-12 col-md-6 col-xl-4",
  }) => (
    <div className={col} key={name}>
      <label htmlFor={name} className="rea-record-detail__form-label">
        {label}
        {required && <span> *</span>}
      </label>
      <Select
        id={name}
        size="large"
        showSearch
        allowClear={!required}
        optionFilterProp="label"
        className="rea-form__select"
        style={{ width: "100%" }}
        placeholder={`Select ${label.toLowerCase()}`}
        options={options}
        loading={fieldLoading}
        value={formik.values[name] || undefined}
        onChange={(value) => {
          formik.setFieldValue(name, value || "");
          formik.setFieldTouched(name, true, false);
          if (name === "project") {
            formik.setFieldValue("lot", "");
            formik.setFieldTouched("lot", false, false);
            setLots([]);
          }
        }}
        onBlur={() => formik.setFieldTouched(name, true)}
        disabled={formik.isSubmitting || disabled}
        status={
          formik.touched[name] && formik.errors[name] ? "error" : undefined
        }
      />
      {renderError(name)}
    </div>
  );

  const renderInput = ({
    name,
    label,
    required = false,
    maxLength,
    col = "col-12 col-md-6 col-xl-4",
  }) => (
    <div className={col} key={name}>
      <label htmlFor={name} className="rea-record-detail__form-label">
        {label}
        {required && <span> *</span>}
      </label>
      <Input
        id={name}
        name={name}
        size="large"
        maxLength={maxLength}
        className="rea-form__input"
        placeholder={`Enter ${label.toLowerCase()}`}
        value={formik.values[name]}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        disabled={formik.isSubmitting}
        status={
          formik.touched[name] && formik.errors[name] ? "error" : undefined
        }
      />
      {renderError(name)}
    </div>
  );

  const renderDate = ({ name, label, disabledDate, col }) => (
    <div className={col} key={name}>
      <label htmlFor={name} className="rea-record-detail__form-label">
        {label}
      </label>
      <DatePicker
        id={name}
        size="large"
        format="DD MMM YYYY"
        placeholder={`Select ${label.toLowerCase()}`}
        suffixIcon={<CalendarOutlined />}
        className="rea-form__date-picker"
        style={{ width: "100%" }}
        allowClear
        value={formik.values[name] ? dayjs(formik.values[name]) : null}
        onChange={(date) =>
          formik.setFieldValue(name, date ? date.format("YYYY-MM-DD") : "")
        }
        onBlur={() => formik.setFieldTouched(name, true)}
        disabledDate={disabledDate}
        disabled={formik.isSubmitting}
        status={
          formik.touched[name] && formik.errors[name] ? "error" : undefined
        }
      />
      {renderError(name)}
    </div>
  );

  if (loading && !data)
    return (
      <div className="rea-contract-overview">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );

  if (!data)
    return (
      <div className="rea-contract-overview__empty">
        <FolderOpenOutlined />
        <h3>Contract not available</h3>
        <p>Unable to display contract information.</p>
        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={() => fetchDetail().catch(() => {})}
        >
          Try Again
        </Button>
      </div>
    );

  const documentField = data.contract_document ? (
    <div className="rea-contract-overview__document">
      <div className="rea-contract-overview__document-icon">
        <FilePdfOutlined />
      </div>
      <div className="rea-contract-overview__document-info">
        <strong>{data.contract_number || "Contract"}.pdf</strong>
        <small>Contract document attached</small>
      </div>
      <Button
        icon={<EyeOutlined />}
        className="rea-contract-overview__preview"
        onClick={handlePreviewDocument}
      >
        Preview PDF
      </Button>
    </div>
  ) : null;

  const fields = [
    {
      key: "contract_number",
      label: "Contract Number",
      value: toUpperCase(data.contract_number),
    },
    { key: "title", label: "Contract Title", value: data.title },
    {
      key: "project",
      label: "Project",
      value: data.project_name ? toSmartTitleCase(data.project_name) : null,
    },
    {
      key: "lot",
      label: "Project Lot",
      value: data.lot_name ? toSmartTitleCase(data.lot_name) : null,
    },
    {
      key: "contractor",
      label: "Contractor",
      value: data.contractor_name
        ? toSmartTitleCase(data.contractor_name)
        : null,
    },
    {
      key: "contract_manager",
      label: "Contract Manager",
      value: data.manager_name ? toSmartTitleCase(data.manager_name) : null,
    },
    {
      key: "original_amount",
      label: "Original Amount",
      value: formatMoney(data.original_amount, data.currency),
    },
    {
      key: "current_amount",
      label: "Current Amount",
      value: formatMoney(data.current_amount, data.currency),
    },
    { key: "currency", label: "Currency", value: data.currency },
    {
      key: "signed_date",
      label: "Signed Date",
      value: formatDate(data.signed_date),
    },
    {
      key: "commencement_date",
      label: "Commencement Date",
      value: formatDate(data.commencement_date),
    },
    {
      key: "original_completion_date",
      label: "Original Completion Date",
      value: formatDate(data.original_completion_date),
    },
    {
      key: "current_completion_date",
      label: "Current Completion Date",
      value: formatDate(data.current_completion_date),
    },
    {
      key: "approver",
      label: "Approved By",
      value: data.approver ? toSmartTitleCase(data.approver) : null,
    },
    {
      key: "approved_at",
      label: "Approved At",
      value: formatDateTime(data.approved_at),
    },
    {
      key: "status",
      label: "Status",
      value: data.status ? toSmartTitleCase(data.status) : null,
    },
    {
      key: "description",
      label: "Description",
      value: data.description,
      fullWidth: true,
    },
    {
      key: "contract_document",
      label: "Contract Document",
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
          onClose={() => setDocumentError(null)}
        />
      )}
      <RecordDetail
        recordName={data.title || data.contract_number}
        recordType="Contract"
        recordId={data.id}
        status={data.status}
        icon={<FolderOpenOutlined />}
        fields={fields}
        editing={editing}
        saving={formik.isSubmitting}
        hasChanges={formik.dirty}
        onEdit={data?.status === "draft" ? () => setEditing(true) : undefined}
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
            {renderSelect({
              name: "project",
              label: "Project",
              options: projectOptions,
              loading: loadingOptions,
              required: true,
              col: "col-12 col-md-4 col-xl-3",
            })}
            {renderSelect({
              name: "lot",
              label: "Project Lot",
              options: lotOptions,
              loading: loadingLots,
              disabled: !projectId || loadingLots,
              required: true,
              col: "col-12 col-md-4 col-xl-3",
            })}
            {renderSelect({
              name: "contractor",
              label: "Contractor",
              options: contractorOptions,
              loading: loadingOptions,
              required: true,
              col: "col-12 col-md-4 col-xl-3",
            })}
            {renderSelect({
              name: "contract_manager",
              label: "Contract Manager",
              options: managerOptions,
              loading: loadingOptions,
              col: "col-12 col-md-4 col-xl-3",
            })}
            {renderInput({
              name: "contract_number",
              label: "Contract Number",
              required: true,
              maxLength: 100,
            })}
            {renderInput({
              name: "title",
              label: "Contract Title",
              maxLength: 255,
            })}
            {renderSelect({
              name: "currency",
              label: "Currency",
              options: currencyOptions,
              required: true,
            })}
            <div className="col-12 col-md-4 col-xl-3">
              <label className="rea-record-detail__form-label">
                Original Amount <span>*</span>
              </label>
              <NumberInput
                name="original_amount"
                className="rea-form__input"
                placeholder="Enter original amount"
                value={formik.values.original_amount}
                onChange={(value) =>
                  formik.setFieldValue("original_amount", value)
                }
                onBlur={() => formik.setFieldTouched("original_amount", true)}
                min={0}
                step={0.01}
                precision={2}
                disabled={formik.isSubmitting}
                status={
                  formik.touched.original_amount &&
                  formik.errors.original_amount
                    ? "error"
                    : undefined
                }
              />
              {renderError("original_amount")}
            </div>
            {renderDate({
              name: "signed_date",
              label: "Signed Date",
              col: "col-12 col-md-4 col-xl-3",
            })}
            {renderDate({
              name: "commencement_date",
              label: "Commencement Date",
              col: "col-12 col-md-4 col-xl-3",
              disabledDate: (date) =>
                Boolean(
                  formik.values.signed_date &&
                  !date.isAfter(dayjs(formik.values.signed_date), "day"),
                ),
            })}
            {renderDate({
              name: "original_completion_date",
              label: "Original Completion Date",
              col: "col-12 col-md-4 col-xl-3",
              disabledDate: (date) =>
                Boolean(
                  formik.values.commencement_date &&
                  !date.isAfter(dayjs(formik.values.commencement_date), "day"),
                ),
            })}
            <div className="col-12">
              <label
                htmlFor="description"
                className="rea-record-detail__form-label"
              >
                Description
              </label>
              <Input.TextArea
                id="description"
                name="description"
                rows={3}
                className="rea-form__input"
                placeholder="Enter contract description"
                value={formik.values.description}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
              />
              {renderError("description")}
            </div>
            {data.contract_document && (
              <div className="col-12">
                <label className="rea-record-detail__form-label">
                  Current Contract Document
                </label>
                {documentField}
              </div>
            )}
            <div className="col-12">
              <label className="rea-record-detail__form-label">
                {data.contract_document
                  ? "Replace Contract Document"
                  : "Upload Contract Document"}
              </label>
              <p className="rea-contract-overview__help">
                Upload a new document only when replacing the existing contract
                file.
              </p>
              <FileUpload
                value={formik.values.contract_document}
                onChange={(base64) =>
                  formik.setFieldValue("contract_document", base64 || "")
                }
                onBlur={() => formik.setFieldTouched("contract_document", true)}
                allowedExtensions={["pdf", "doc", "docx"]}
                maxSizeMB={10}
                disabled={formik.isSubmitting}
                error={
                  formik.touched.contract_document
                    ? formik.errors.contract_document
                    : undefined
                }
              />
              {renderError("contract_document")}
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
        onOk={handleConfirmStatusAction}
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
