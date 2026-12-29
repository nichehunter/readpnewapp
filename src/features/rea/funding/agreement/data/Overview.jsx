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

import {
  loadAgreementDetail,
  updateAgreement,
  loadSponsorAll,
  updateAgreementStatus,
} from "@/services/fundingService";

import { AGREEMENT_ACTIONS, ACTION_DEFINITIONS } from "./agreementActions";

import "@/styles/digital/funnding/agreementoverview.scss";
import { toSentenceCase, toSmartTitleCase, toUpperCase } from "@/utils/char";
import { useGlobalLoading } from "@/providers/LoadingProvider";

// -------------------------------------------------------
// OPTIONS
// -------------------------------------------------------

const typeOptions = [
  { value: "grant", label: "Grant" },
  { value: "loan", label: "Loan" },
  { value: "government", label: "Government Budget" },
  { value: "other", label: "Other" },
];

const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
];

// -------------------------------------------------------
// HELPERS
// -------------------------------------------------------

const getErrorMessage = (error) => {
  const response = error?.response?.data;

  if (typeof response === "string") {
    return response;
  }

  if (response?.detail) return String(response.detail);
  if (response?.message) return String(response.message);
  if (response?.error) return String(response.error);

  if (response && typeof response === "object") {
    const first = Object.values(response)[0];

    if (Array.isArray(first)) {
      return String(first[0]);
    }

    if (typeof first === "string") {
      return first;
    }
  }

  return error?.message || "Something went wrong.";
};

const formatAmount = (value, currency = "TZS") => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return String(value);
  }

  return `${currency} ${number.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getSponsorId = (sponsor) => {
  if (!sponsor) return "";

  if (typeof sponsor === "object") {
    return String(sponsor.id ?? "");
  }

  return String(sponsor);
};

const getSponsorName = (sponsor) => {
  if (!sponsor) return null;

  if (typeof sponsor === "object") {
    return sponsor.name || sponsor.code || null;
  }

  return String(sponsor);
};

const normalizeDate = (value) => {
  if (!value) return null;

  return dayjs(value).format("YYYY-MM-DD");
};

const normalizeDateTime = (value) => {
  if (!value) return null;

  return dayjs(value).toISOString();
};

const isSameOrAfter = (value, comparison) => {
  if (!value || !comparison) return true;

  return (
    dayjs(value).startOf("day").valueOf() >=
    dayjs(comparison).startOf("day").valueOf()
  );
};

const getBase64Document = (value) => {
  if (typeof value !== "string") return null;

  const input = value.trim();

  if (!input) return null;

  const match = input.match(/^data:([^;,]+);base64,([\s\S]+)$/i);

  if (match) {
    return {
      mimeType: match[1].toLowerCase(),
      base64: match[2].replace(/\s/g, ""),
    };
  }

  if (/^[A-Za-z0-9+/=\s]+$/.test(input)) {
    return {
      mimeType: "application/pdf",
      base64: input.replace(/\s/g, ""),
    };
  }

  return null;
};

const base64ToBlob = (value) => {
  const document = getBase64Document(value);

  if (!document) {
    throw new Error("Invalid Base64 document.");
  }

  if (document.mimeType !== "application/pdf") {
    throw new Error("Only PDF documents can be previewed in the browser.");
  }

  const binary = atob(document.base64);

  if (!binary.startsWith("%PDF-")) {
    throw new Error("The document does not contain a valid PDF header.");
  }

  const chunkSize = 8192;
  const chunks = [];

  for (let offset = 0; offset < binary.length; offset += chunkSize) {
    const slice = binary.slice(offset, offset + chunkSize);
    const bytes = new Uint8Array(slice.length);

    for (let i = 0; i < slice.length; i++) {
      bytes[i] = slice.charCodeAt(i);
    }

    chunks.push(bytes);
  }

  return new Blob(chunks, {
    type: "application/pdf",
  });
};

const optionalDate = () =>
  Yup.date()
    .nullable()
    .transform((value, original) =>
      original === "" || original == null ? null : value,
    )
    .typeError("Enter a valid date.");

const validationSchema = Yup.object({
  title: Yup.string()
    .trim()
    .required("Agreement title is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),

  sponsor: Yup.string().required("Sponsor is required."),

  funding_type: Yup.string().required("Funding category is required."),

  currency: Yup.string().required("Currency is required."),

  committed_amount: Yup.string()
    .nullable()
    .test(
      "valid-amount",
      "Enter a valid positive amount with up to 2 decimal places.",
      (value) =>
        value == null ||
        value === "" ||
        /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(String(value)),
    ),

  description: Yup.string()
    .nullable()
    .max(255, "Maximum 255 characters allowed."),

  agreement_date: optionalDate(),

  signed_at: optionalDate()
    .test(
      "agreement-required",
      "Agreement date is required before signing.",
      function (value) {
        return !value || Boolean(this.parent.agreement_date);
      },
    )
    .test(
      "signed-after-agreement",
      "Signed date cannot be earlier than agreement date.",
      function (value) {
        return isSameOrAfter(value, this.parent.agreement_date);
      },
    ),

  start_date: optionalDate()
    .test(
      "signed-required",
      "Signed date is required before start date.",
      function (value) {
        return !value || Boolean(this.parent.signed_at);
      },
    )
    .test(
      "start-after-signed",
      "Start date cannot be earlier than signed date.",
      function (value) {
        return isSameOrAfter(value, this.parent.signed_at);
      },
    ),

  end_date: optionalDate()
    .test(
      "start-required",
      "Start date is required before end date.",
      function (value) {
        return !value || Boolean(this.parent.start_date);
      },
    )
    .test(
      "end-after-start",
      "End date cannot be earlier than start date.",
      function (value) {
        return isSameOrAfter(value, this.parent.start_date);
      },
    ),

  document: Yup.string()
    .nullable()
    .test(
      "valid-document",
      "Please upload a valid PDF or Word document.",
      (value) =>
        !value ||
        /^data:(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,[A-Za-z0-9+/]+={0,2}$/.test(
          value,
        ),
    ),
});

async function executeAgreementStatusAction(agreementId, action) {
  const statusMap = {
    submit: "submitted",
    approve: "approved",
    suspend: "suspended",
    resume: "active",
    cancel: "cancelled",
  };

  const status = statusMap[action];

  if (!status) {
    throw new Error(`Invalid agreement action: ${action}`);
  }

  return await updateAgreementStatus(agreementId, {
    status,
  });
}

export const AgreementOverviewTab = ({ agreementId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [editing, setEditing] = useState(false);

  const [sponsors, setSponsors] = useState([]);
  const [loadingSponsors, setLoadingSponsors] = useState(false);

  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [documentError, setDocumentError] = useState(null);

  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!agreementId) {
        setData(null);
        setLoading(false);
        return null;
      }

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const response = await loadAgreementDetail(agreementId);

        const result = response?.data ?? response;

        setData(result);

        return result;
      } catch (error) {
        showError("Unable to load agreement", getErrorMessage(error));

        if (!silent) {
          setData(null);
        }

        throw error;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [agreementId, showError],
  );

  useEffect(() => {
    fetchDetail().catch(() => {});
  }, [fetchDetail]);

  useEffect(() => {
    let cancelled = false;

    const fetchSponsors = async () => {
      setLoadingSponsors(true);

      try {
        const response = await loadSponsorAll();

        const result =
          response?.results ??
          response?.data?.results ??
          response?.data ??
          response ??
          [];

        if (!cancelled) {
          setSponsors(Array.isArray(result) ? result : []);
        }
      } catch (error) {
        if (!cancelled) {
          showError("Unable to load sponsors", getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setLoadingSponsors(false);
        }
      }
    };

    fetchSponsors();

    return () => {
      cancelled = true;
    };
  }, [showError]);

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      previewUrlsRef.current = [];
    };
  }, []);

  const sponsorOptions = useMemo(() => {
    const options = sponsors.map((item) => ({
      value: String(item.id),
      label: item.name,
    }));

    const currentSponsor = data?.sponsor;
    const currentId = getSponsorId(currentSponsor);

    if (currentId && !options.some((item) => item.value === currentId)) {
      options.unshift({
        value: currentId,
        label: getSponsorName(currentSponsor) || currentId,
      });
    }

    return options;
  }, [sponsors, data?.sponsor]);

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      title: data?.title ?? "",
      sponsor: getSponsorId(data?.sponsor),
      funding_type: data?.funding_type ?? "",
      currency: data?.currency ?? "TZS",
      agreement_date: data?.agreement_date ?? "",
      signed_at: data?.signed_at ? normalizeDate(data.signed_at) : "",
      start_date: data?.start_date ?? "",
      end_date: data?.end_date ?? "",
      committed_amount: data?.committed_amount ?? "",
      description: data?.description ?? "",
      document: "",
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const normalize = (input) => ({
        title: input.title.trim(),
        sponsor: String(input.sponsor || ""),
        funding_type: input.funding_type,
        currency: input.currency,

        description: input.description?.trim() || "",

        agreement_date: input.agreement_date || null,

        signed_at: input.signed_at || null,

        start_date: input.start_date || null,
        end_date: input.end_date || null,

        committed_amount:
          input.committed_amount === "" || input.committed_amount == null
            ? null
            : String(input.committed_amount),
      });

      const current = normalize(values);
      const original = normalize(formik.initialValues);

      const changedFields = Object.fromEntries(
        Object.entries(current).filter(
          ([key, value]) => value !== original[key],
        ),
      );
      if (values.document) {
        changedFields.document = values.document;
      }

      if (Object.keys(changedFields).length === 0) {
        setEditing(false);
        setSubmitting(false);
        return;
      }

      showLoading({
        title: "Updating Agreement",
        description: "Please wait while we save your agreement.",
      });

      try {
        await updateAgreement(agreementId, changedFields);

        await fetchDetail({ silent: true });

        setEditing(false);

        showSuccess(
          "Agreement Updated",
          "Agreement details updated successfully.",
        );
      } catch (error) {
        showError("Unable to update agreement", getErrorMessage(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const handlePreviewDocument = () => {
    setDocumentError(null);

    if (!data?.document) {
      setDocumentError("No document is attached.");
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
      const blob = base64ToBlob(data.document);
      const blobUrl = URL.createObjectURL(blob);

      previewUrlsRef.current.push(blobUrl);

      newTab.location.replace(blobUrl);
    } catch (error) {
      newTab.close();

      setDocumentError(error?.message || "Unable to preview the PDF.");
    }
  };

  const currentStatus = String(data?.status || "").toLowerCase();

  const allowedActions = AGREEMENT_ACTIONS[currentStatus] || [];

  const actions = allowedActions
    .filter((key) => ACTION_DEFINITIONS[key])
    .map((key) => ({
      key,
      ...ACTION_DEFINITIONS[key],
      onClick: () => setPendingAction(key),
    }));

  const handleConfirmStatusAction = async () => {
    if (!pendingAction || !allowedActions.includes(pendingAction)) {
      return;
    }

    setActionLoading(true);
    showLoading({
      title: "Updating Agreement Status",
      description: "Please wait while we update the agreement status.",
    });

    try {
      await executeAgreementStatusAction(agreementId, pendingAction);

      await fetchDetail({ silent: true });

      showSuccess(
        "Agreement Updated",
        "Agreement status updated successfully.",
      );

      setPendingAction(null);
    } catch (error) {
      showError("Unable to update agreement status", getErrorMessage(error));
    } finally {
      hideLoading();
      setPendingAction(null);
      setActionLoading(false);
    }
  };

  const handleEdit = () => {
    setEditing(true);
  };

  const handleCancel = () => {
    formik.resetForm();
    setEditing(false);
  };

  const renderError = (key) => {
    if (!formik.touched[key] || !formik.errors[key]) {
      return null;
    }

    return <div className="rea-form__error">{formik.errors[key]}</div>;
  };

  const renderSelect = ({
    keyName,
    label,
    options,
    loading: fieldLoading = false,
    required = false,
  }) => (
    <div className="col-12 col-md-6 col-xl-4">
      <label htmlFor={keyName} className="rea-record-detail__form-label">
        {label}
        {required && <span> *</span>}
      </label>

      <Select
        id={keyName}
        size="large"
        showSearch
        optionFilterProp="label"
        className="rea-form__select"
        style={{ width: "100%" }}
        placeholder={`Select ${label.toLowerCase()}`}
        options={options}
        loading={fieldLoading}
        value={formik.values[keyName] || undefined}
        onChange={(value) => formik.setFieldValue(keyName, value)}
        onBlur={() => formik.setFieldTouched(keyName, true)}
        disabled={formik.isSubmitting}
        status={
          formik.touched[keyName] && formik.errors[keyName]
            ? "error"
            : undefined
        }
      />

      {renderError(keyName)}
    </div>
  );

  const renderDate = ({ keyName, label, col }) => (
    <div className={col || "col-12 col-md-6 col-xl-3"}>
      <label htmlFor={keyName} className="rea-record-detail__form-label">
        {label}
      </label>

      <DatePicker
        id={keyName}
        size="large"
        format="DD MMM YYYY"
        placeholder={`Select ${label.toLowerCase()}`}
        suffixIcon={<CalendarOutlined />}
        className="rea-form__date-picker"
        style={{ width: "100%" }}
        allowClear
        value={formik.values[keyName] ? dayjs(formik.values[keyName]) : null}
        onChange={(date) =>
          formik.setFieldValue(keyName, date ? date.format("YYYY-MM-DD") : "")
        }
        onBlur={() => formik.setFieldTouched(keyName, true)}
        disabled={formik.isSubmitting}
        status={
          formik.touched[keyName] && formik.errors[keyName]
            ? "error"
            : undefined
        }
      />

      {renderError(keyName)}
    </div>
  );

  if (loading && !data) {
    return (
      <div className="rea-agreement-overview">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rea-agreement-overview__empty">
        <FolderOpenOutlined />

        <h3>Agreement not available</h3>

        <p>Unable to display agreement information.</p>

        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={() => fetchDetail().catch(() => {})}
        >
          Try Again
        </Button>
      </div>
    );
  }

  const documentField = data.document ? (
    <div className="rea-agreement-overview__document">
      <div className="rea-agreement-overview__document-icon">
        <FilePdfOutlined />
      </div>

      <div className="rea-agreement-overview__document-info">
        <strong>
          {data.reference_number
            ? `${toUpperCase(data.reference_number)}.pdf`
            : "Agreement.pdf"}
        </strong>

        <small>PDF document attached</small>
      </div>

      <Button
        icon={<EyeOutlined />}
        className="rea-agreement-overview__preview"
        onClick={handlePreviewDocument}
      >
        Preview
      </Button>
    </div>
  ) : null;

  const fields = [
    {
      key: "reference_number",
      label: "Reference Number",
      value: data.reference_number ? toUpperCase(data.reference_number) : null,
    },
    {
      key: "title",
      label: "Agreement Title",
      value: data.title ? toSmartTitleCase(data.title) : null,
    },
    {
      key: "funding_type",
      label: "Funding Category",
      value: data.funding_type ? toSmartTitleCase(data.funding_type) : null,
    },
    {
      key: "sponsor",
      label: "Sponsor",
      value: data.sponsor ? toSmartTitleCase(data.sponsor) : null,
    },
    {
      key: "currency",
      label: "Currency",
      value: data.currency ? toUpperCase(data.currency) : null,
    },
    {
      key: "committed_amount",
      label: "Committed Amount",
      value: formatAmount(data.committed_amount, data.currency),
    },
    {
      key: "agreement_date",
      label: "Agreement Date",
      value: data.agreement_date
        ? dayjs(data.agreement_date).format("MMM DD, YYYY")
        : null,
    },
    {
      key: "signed_at",
      label: "Signed Date",
      value: data.signed_at
        ? dayjs(data.signed_at).format("MMM DD, YYYY")
        : null,
    },
    {
      key: "duration",
      label: "Agreement Duration",
      value:
        data.start_date || data.end_date
          ? `${data.start_date ? dayjs(data.start_date).format("MMM DD, YYYY") : "—"} — ${
              data.end_date ? dayjs(data.end_date).format("MMM DD, YYYY") : "—"
            }`
          : null,
      halfWidth: true,
    },
    {
      key: "approved_at",
      label: "Approved Date",
      value: data.approved_at
        ? dayjs(data.approved_at).format("MMM DD, YYYY")
        : null,
      halfWidth: true,
    },
    {
      key: "description",
      label: "Description",
      value: data.description ? toSentenceCase(data.description) : null,
      fullWidth: true,
    },
    {
      key: "document",
      label: "Agreement Document",
      value: documentField,
      fullWidth: true,
    },
  ];

  return (
    <div className="rea-agreement-overview">
      {documentError && (
        <Alert
          type="error"
          showIcon
          closable
          className="rea-agreement-overview__alert"
          title={documentError}
          onClose={() => setDocumentError(null)}
        />
      )}

      <RecordDetail
        recordName={data.title}
        recordType="Funding Agreement"
        recordId={data.id}
        status={data.status}
        icon={<FolderOpenOutlined />}
        fields={fields}
        editing={editing}
        saving={formik.isSubmitting}
        hasChanges={formik.dirty}
        onEdit={handleEdit}
        onCancel={handleCancel}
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
            {/* Title */}
            <div className="col-12 col-md-6 col-xl-4">
              <label htmlFor="title" className="rea-record-detail__form-label">
                Agreement Title <span>*</span>
              </label>

              <Input
                id="title"
                name="title"
                size="large"
                className="rea-form__input"
                placeholder="Enter agreement title"
                value={formik.values.title}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
                status={
                  formik.touched.title && formik.errors.title
                    ? "error"
                    : undefined
                }
              />

              {renderError("title")}
            </div>

            {/* Funding Type */}
            {renderSelect({
              keyName: "funding_type",
              label: "Funding Category",
              options: typeOptions,
              required: true,
            })}

            {/* Currency */}
            {renderSelect({
              keyName: "currency",
              label: "Currency",
              options: currencyOptions,
              required: true,
            })}

            {/* Sponsor */}
            {renderSelect({
              keyName: "sponsor",
              label: "Sponsor",
              options: sponsorOptions,
              loading: loadingSponsors,
              required: true,
            })}

            {/* Committed Amount */}
            <div className="col-12 col-md-6 col-xl-4">
              <label
                htmlFor="committed_amount"
                className="rea-record-detail__form-label"
              >
                Committed Amount
              </label>

              <NumberInput
                name="committed_amount"
                size="large"
                placeholder="Enter committed amount"
                value={formik.values.committed_amount}
                onChange={(value) =>
                  formik.setFieldValue("committed_amount", value)
                }
                onBlur={() => formik.setFieldTouched("committed_amount", true)}
                min={0}
                step={0.01}
                precision={2}
                disabled={formik.isSubmitting}
                status={
                  formik.touched.committed_amount &&
                  formik.errors.committed_amount
                    ? "error"
                    : undefined
                }
              />

              {renderError("committed_amount")}
            </div>

            {/* Agreement Date */}
            {renderDate({
              keyName: "agreement_date",
              label: "Agreement Date",
              col: "col-md-6 col-xl-4",
            })}

            {/* Signed Date */}
            {renderDate({
              keyName: "signed_at",
              label: "Signed Date",
              col: "col-sm-6 col-md-4",
            })}

            {/* Start Date */}
            {renderDate({
              keyName: "start_date",
              label: "Start Date",
              col: "col-md-6 col-xl-4",
            })}

            {/* End Date */}
            {renderDate({
              keyName: "end_date",
              label: "End Date",
              col: "col-md-6 col-xl-4",
            })}

            {/* Description */}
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
                maxLength={255}
                showCount
                className="rea-form__input"
                placeholder="Enter agreement description"
                value={formik.values.description}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
                status={
                  formik.touched.description && formik.errors.description
                    ? "error"
                    : undefined
                }
              />

              {renderError("description")}
            </div>

            {/* Existing Document */}
            {data.document && (
              <div className="col-12">
                <label className="rea-record-detail__form-label">
                  Current Agreement Document
                </label>

                {documentField}
              </div>
            )}

            {/* Replace Document */}
            <div className="col-12">
              <label className="rea-record-detail__form-label">
                {data.document
                  ? "Replace Agreement Document"
                  : "Upload Agreement Document"}
              </label>

              <p className="rea-agreement-overview__help">
                Upload a new document only if you want to replace the existing
                one.
              </p>

              <FileUpload
                value={formik.values.document}
                onChange={(base64) =>
                  formik.setFieldValue("document", base64 || "")
                }
                onBlur={() => formik.setFieldTouched("document", true)}
                allowedExtensions={["pdf", "doc", "docx"]}
                maxSizeMB={10}
                disabled={formik.isSubmitting}
                error={
                  formik.touched.document ? formik.errors.document : undefined
                }
              />

              {renderError("document")}
            </div>
          </div>
        </form>
      </RecordDetail>

      {/* Status Confirmation */}

      <Modal
        open={Boolean(pendingAction)}
        centered
        title={pendingAction ? ACTION_DEFINITIONS[pendingAction]?.title : ""}
        onCancel={() => {
          if (!actionLoading) {
            setPendingAction(null);
          }
        }}
        onOk={handleConfirmStatusAction}
        okText={
          pendingAction ? ACTION_DEFINITIONS[pendingAction]?.label : "Confirm"
        }
        okButtonProps={{
          danger: pendingAction === "cancel",
          loading: actionLoading,
        }}
        cancelButtonProps={{
          disabled: actionLoading,
        }}
        closable={!actionLoading}
        mask={{
          closable: !actionLoading,
        }}
        destroyOnHidden
      >
        <p>
          {pendingAction ? ACTION_DEFINITIONS[pendingAction]?.description : ""}
        </p>
      </Modal>
    </div>
  );
};
