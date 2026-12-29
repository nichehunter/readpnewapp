"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Alert, Button, DatePicker, Input, Modal, Skeleton } from "antd";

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
  loadDisbursementDetail,
  updateDisbursement,
  updateDisbursementStatus,
  loadAgreementBalance,
} from "@/services/fundingService";

import { DISBURSEMENT_ACTIONS, ACTION_DEFINITIONS } from "./disbursementAction";

import "@/styles/digital/funnding/agreementoverview.scss";
import "@/styles/digital/funnding/disbursementconfirmmodal.scss";
import { toSentenceCase, toSmartTitleCase, toUpperCase } from "@/utils/char";
import { useGlobalLoading } from "@/providers/LoadingProvider";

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

// Keep financial calculations exact to two decimal places.
const toCents = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const text = String(value).replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};

const formatCents = (cents, currency = "TZS") => {
  if (cents === null) return "—";
  return `${currency} ${(cents / 100n).toLocaleString("en-US")}.${String(
    cents % 100n,
  ).padStart(2, "0")}`;
};

const centsToAmount = (cents) =>
  cents === null
    ? ""
    : `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;

const getAgreementId = (agreement) =>
  typeof agreement === "object" ? agreement?.id : agreement;

async function executeDisbursementStatusAction(disbursementId, action, values) {
  const statusMap = {
    receive: "received",
    reverse: "reversed",
    cancel: "cancelled",
  };

  const status = statusMap[action];

  if (!status) {
    throw new Error(`Invalid disbursement action: ${action}`);
  }

  return await updateDisbursementStatus(disbursementId, {
    status,
    ...values,
  });
}

export const DisbursementOverviewTab = ({ disbursementId, agreementId }) => {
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

  const [agreementBalance, setAgreementBalance] = useState(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState("");

  const [documentError, setDocumentError] = useState(null);

  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!disbursementId) {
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
        const response = await loadDisbursementDetail(disbursementId);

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
    [disbursementId, showError],
  );

  useEffect(() => {
    fetchDetail().catch(() => {});
  }, [fetchDetail]);

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      previewUrlsRef.current = [];
    };
  }, []);

  // Recheck on opening edit mode and immediately before saving an amount.
  const fetchAgreementBalance = useCallback(async () => {
    if (!agreementId) throw new Error("Agreement ID is unavailable.");

    setLoadingBalance(true);
    setBalanceError("");
    try {
      const response = await loadAgreementBalance(agreementId, "disbursement");
      const result = response?.data ?? response;
      if (toCents(result?.remaining_balance) === null) {
        throw new Error("Unable to read the agreement remaining balance.");
      }
      setAgreementBalance(result);
      
      return result;
    } catch (error) {
      setAgreementBalance(null);
      setBalanceError(getErrorMessage(error));
      throw error;
    } finally {
      setLoadingBalance(false);
    }
  }, [agreementId]);

  const originalCents = toCents(data?.amount);
  const remainingCents = toCents(agreementBalance?.remaining_balance);
  // The balance endpoint counts received disbursements, not expected ones.
  const includedInBalance = data?.status === "received";
  const maximumEditableCents =
    originalCents !== null && remainingCents !== null
      ? remainingCents + (includedInBalance ? originalCents : 0n)
      : null;
  const currency = agreementBalance?.currency || data?.currency || "TZS";

  const editValidationSchema = useMemo(
    () =>
      Yup.object({
        amount: Yup.mixed()
          .required("Disbursement amount is required.")
          .test(
            "valid-amount",
            "Enter a valid amount with up to two decimal places.",
            (value) => toCents(value) !== null,
          )
          .test("positive", "Amount must be greater than zero.", (value) => {
            const cents = toCents(value);
            return cents === null || cents > 0n;
          })
          .test(
            "balance",
            `Amount cannot exceed ${formatCents(maximumEditableCents, currency)}.`,
            (value) => {
              const cents = toCents(value);
              return (
                cents === null ||
                (maximumEditableCents !== null && cents <= maximumEditableCents)
              );
            },
          ),
        transaction_reference: Yup.string().max(
          150,
          "Maximum 150 characters allowed.",
        ),
        expected_date: Yup.string().nullable(),
        received_date: Yup.string().nullable(),
        evidence: Yup.string().nullable(),
        description: Yup.string().max(255, "Maximum 255 characters allowed."),
      }),
    [maximumEditableCents, currency],
  );

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      transaction_reference: data?.transaction_reference ?? "",
      expected_date: data?.expected_date ?? "",
      received_date: data?.received_date ? data.received_date : "",
      amount: data?.amount ?? "",
      description: data?.description ?? "",
      evidence: data?.evidence ?? "",
    },

    validationSchema: editValidationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const normalize = (input) => ({
        transaction_reference: input.transaction_reference?.trim() || "",
        expected_date: input.expected_date || null,
        received_date: input.received_date || null,
        amount:
          input.amount === "" || input.amount == null
            ? null
            : String(input.amount),
        description: input.description?.trim() || "",
        evidence: input.evidence || "",
      });

      const current = normalize(values);
      const original = normalize(formik.initialValues);

      const changedFields = Object.fromEntries(
        Object.entries(current).filter(
          ([key, value]) => value !== original[key],
        ),
      );
      // Do not resend an unchanged Base64 evidence document.

      if (Object.keys(changedFields).length === 0) {
        setEditing(false);
        setSubmitting(false);
        return;
      }

      showLoading({
        title: "Updating Disbursement",
        description: "Verifying agreement balance and saving changes.",
      });

      try {
        if (Object.prototype.hasOwnProperty.call(changedFields, "amount")) {
          const latest = await fetchAgreementBalance();
          const latestRemaining = toCents(latest.remaining_balance);
          const existingAmount = toCents(data?.amount);
          const newAmount = toCents(values.amount);

          // Add back the current amount only if the balance endpoint already
          // deducts it. This endpoint's disbursed total counts received funds.
          if (
            latestRemaining === null ||
            existingAmount === null ||
            newAmount === null
          ) {
            throw new Error("Unable to validate the disbursement amount.");
          }
          const maximum =
            latestRemaining +
            (data?.status === "received" ? existingAmount : 0n);
          if (newAmount <= 0n || newAmount > maximum) {
            const message = `Maximum editable amount is ${formatCents(
              maximum,
              latest.currency || currency,
            )}.`;
            formik.setFieldTouched("amount", true, false);
            formik.setFieldError("amount", message);
            showError("Insufficient Agreement Balance", message);
            return;
          }
        }

        await updateDisbursement(disbursementId, changedFields);

        await fetchDetail({ silent: true });

        setEditing(false);

        showSuccess(
          "Disbursement Updated",
          "Disbursement details updated successfully.",
        );
      } catch (error) {
        showError("Unable to update disbursement", getErrorMessage(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const statusFormik = useFormik({
    initialValues: {
      received_date: dayjs().format("YYYY-MM-DD"),
      transaction_reference: "",
      evidence: null,
    },

    validationSchema: Yup.object({
      received_date: Yup.string().when("$action", {
        is: "receive",
        then: (schema) => schema.required("Received date is required."),
        otherwise: (schema) => schema.nullable(),
      }),

      transaction_reference: Yup.string().when("$action", {
        is: "receive",
        then: (schema) =>
          schema
            .trim()
            .required("Transaction reference is required.")
            .max(150, "Maximum 150 characters allowed."),
        otherwise: (schema) => schema.nullable(),
      }),

      evidence: Yup.string()
        .nullable()
        .when("$action", {
          is: "receive",
          then: (schema) => schema.required("Received evidence is required."),
          otherwise: (schema) => schema.nullable(),
        }),
    }),

    validate: (values) => {
      if (pendingAction !== "receive") return {};

      const errors = {};

      if (!values.received_date) {
        errors.received_date = "Received date is required.";
      } else if (
        !dayjs(values.received_date).isValid() ||
        dayjs(values.received_date).isAfter(dayjs(), "day")
      ) {
        errors.received_date =
          "Received date must be a valid date and cannot be in the future.";
      }

      if (!values.transaction_reference?.trim()) {
        errors.transaction_reference = "Transaction reference is required.";
      }

      if (!values.evidence) {
        errors.evidence = "Received evidence is required.";
      }

      return errors;
    },

    onSubmit: async (values) => {
      await handleConfirmStatusAction(values);
    },
  });

  const handlePreviewDocument = () => {
    setDocumentError(null);

    if (!data?.evidence) {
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
      const blob = base64ToBlob(data.evidence);
      const blobUrl = URL.createObjectURL(blob);

      previewUrlsRef.current.push(blobUrl);

      newTab.location.replace(blobUrl);
    } catch (error) {
      newTab.close();

      setDocumentError(error?.message || "Unable to preview the PDF.");
    }
  };

  const handleConfirmStatusAction = async (values = {}) => {
    if (!pendingAction || !allowedActions.includes(pendingAction)) {
      return;
    }

    const action = pendingAction;

    setActionLoading(true);

    showLoading({
      title:
        action === "receive"
          ? "Receiving Disbursement"
          : "Updating Disbursement Status",
      description: "Please wait while we update the disbursement.",
    });

    try {
      await executeDisbursementStatusAction(disbursementId, action, values);

      await fetchDetail({ silent: true });

      showSuccess(
        "Disbursement Updated",
        action === "receive"
          ? "Disbursement receipt confirmed successfully."
          : "Disbursement status updated successfully.",
      );
    } catch (error) {
      showError("Unable to update disbursement", getErrorMessage(error));
    } finally {
      hideLoading();
      setActionLoading(false);
      setPendingAction(null);
      statusFormik.resetForm();
    }
  };

  const currentStatus = String(data?.status || "").toLowerCase();

  const allowedActions = DISBURSEMENT_ACTIONS[currentStatus] || [];

  const actions = allowedActions
    .filter((key) => ACTION_DEFINITIONS[key])
    .map((key) => ({
      key,
      ...ACTION_DEFINITIONS[key],
      onClick: () => setPendingAction(key),
    }));

  const handleEdit = () => {
    setAgreementBalance(null);
    setBalanceError("");
    setEditing(true);
    fetchAgreementBalance().catch((error) => {
      showError("Unable to load agreement balance", getErrorMessage(error));
    });
  };

  const handleCancel = () => {
    formik.resetForm();
    setEditing(false);
  };

  const handleCloseStatusModal = () => {
    if (actionLoading) return;

    setPendingAction(null);
    statusFormik.resetForm();
  };

  const enteredCents = toCents(formik.values.amount);
  const exceedsAgreementBalance =
    enteredCents !== null &&
    maximumEditableCents !== null &&
    enteredCents > maximumEditableCents;
  const balanceAfterEditCents =
    enteredCents !== null &&
    maximumEditableCents !== null &&
    enteredCents <= maximumEditableCents
      ? maximumEditableCents - enteredCents
      : null;

  const renderError = (key) => {
    if (!formik.touched[key] || !formik.errors[key]) {
      return null;
    }

    return <div className="rea-form__error">{formik.errors[key]}</div>;
  };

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

  const documentField = data.evidence ? (
    <div className="rea-agreement-overview__document">
      <div className="rea-agreement-overview__document-icon">
        <FilePdfOutlined />
      </div>

      <div className="rea-agreement-overview__document-info">
        <strong>
          {data.reference_number
            ? `${toUpperCase(data.reference_number)}.pdf`
            : "evidence.pdf"}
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
      key: "agreement",
      label: "Agreement Reference",
      value: data.agreement ? toUpperCase(data.agreement) : null,
    },
    {
      key: "expected_date",
      label: "Expected Date",
      value: data.expected_date
        ? dayjs(data.expected_date).format("MMM DD, YYYY")
        : null,
    },
    {
      key: "received_date",
      label: "Received Date",
      value: data.received_date
        ? dayjs(data.received_date).format("MMM DD, YYYY")
        : null,
    },
    {
      key: "transaction_reference",
      label: "Transaction Reference",
      value: data.transaction_reference
        ? toUpperCase(data.transaction_reference)
        : null,
      halfWidth: true,
    },
    {
      key: "amount",
      label: "Amount",
      value: formatAmount(data.amount, data.currency),
      halfWidth: true,
    },
    {
      key: "description",
      label: "Description",
      value: data.description ? toSentenceCase(data.description) : null,
      fullWidth: true,
    },
    {
      key: "evidence",
      label: "Received Evidence",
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
        recordName={toUpperCase(data.reference_number)}
        recordType="Funding Disbursement"
        recordId={data.id}
        status={data.status}
        icon={<FolderOpenOutlined />}
        fields={fields}
        editing={editing}
        saving={formik.isSubmitting}
        hasChanges={
          formik.dirty &&
          !loadingBalance &&
          !balanceError &&
          maximumEditableCents !== null &&
          !exceedsAgreementBalance
        }
        onEdit={handleEdit}
        onCancel={handleCancel}
        onSave={() => {
          if (
            loadingBalance ||
            balanceError ||
            maximumEditableCents === null ||
            exceedsAgreementBalance
          )
            return;
          formik.submitForm();
        }}
        actions={actions}
        actionLoading={actionLoading || refreshing}
      >
        <form
          className="rea-record-detail__edit-form"
          onSubmit={formik.handleSubmit}
          noValidate
        >
          <div className="row g-3">
            {data?.status === "received" && (
              <div className="col-12 col-md-6">
                <label
                  htmlFor="transaction_reference"
                  className="rea-record-detail__form-label"
                >
                  Transaction Reference <span>*</span>
                </label>

                <Input
                  id="transaction_reference"
                  name="transaction_reference"
                  size="large"
                  className="rea-form__input"
                  placeholder="Enter transaction reference"
                  value={formik.values.transaction_reference}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  disabled={formik.isSubmitting}
                  status={
                    formik.touched.transaction_reference &&
                    formik.errors.transaction_reference
                      ? "error"
                      : undefined
                  }
                />

                {renderError("transaction_reference")}
              </div>
            )}

            <div className="col-12 col-md-6">
              <label htmlFor="amount" className="rea-record-detail__form-label">
                Amount
              </label>

              <NumberInput
                name="amount"
                size="large"
                placeholder="Enter disbursement amount"
                value={formik.values.amount}
                onChange={(value) => formik.setFieldValue("amount", value)}
                onBlur={() => formik.setFieldTouched("amount", true)}
                min={0}
                step={0.01}
                precision={2}
                disabled={
                  formik.isSubmitting ||
                  loadingBalance ||
                  Boolean(balanceError) ||
                  maximumEditableCents === null
                }
                status={
                  (formik.touched.amount && formik.errors.amount) ||
                  exceedsAgreementBalance
                    ? "error"
                    : undefined
                }
              />

              <div className="rea-agreement-project-modal__amount-help">
                <span>
                  Maximum editable amount:{" "}
                  <strong>
                    {loadingBalance
                      ? "Checking..."
                      : formatCents(maximumEditableCents, currency)}
                  </strong>
                </span>
                <Button
                  type="link"
                  size="small"
                  disabled={
                    formik.isSubmitting ||
                    loadingBalance ||
                    maximumEditableCents === null
                  }
                  onClick={() =>
                    formik.setFieldValue(
                      "amount",
                      centsToAmount(maximumEditableCents),
                    )
                  }
                >
                  Use Max
                </Button>
              </div>
              {balanceError && (
                <Alert type="error" showIcon message={balanceError} />
              )}
              {exceedsAgreementBalance ? (
                <div className="rea-form__error">
                  Amount exceeds the maximum editable agreement balance.
                </div>
              ) : (
                renderError("amount")
              )}
            </div>

            {renderDate({
              keyName: "expected_date",
              label: "Expected Date",
              col: "col-md-6",
            })}

            {data?.status === "received" &&
              renderDate({
                keyName: "received_date",
                label: "Received Date",
                col: "col-md-6",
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
            {data.evidence && (
              <div className="col-12">
                <label className="rea-record-detail__form-label">
                  Current Received Evidence
                </label>

                {documentField}
              </div>
            )}

            {/* Replace Document */}
            <div className="col-12">
              <label className="rea-record-detail__form-label">
                {data.evidence
                  ? "Replace Received Evidence"
                  : "Upload Received Evidence"}
              </label>

              <p className="rea-agreement-overview__help">
                Upload a new document only if you want to replace the existing
                one.
              </p>

              <FileUpload
                value={formik.values.evidence}
                onChange={(base64) =>
                  formik.setFieldValue("evidence", base64 || "")
                }
                onBlur={() => formik.setFieldTouched("evidence", true)}
                allowedExtensions={["pdf", "doc", "docx"]}
                maxSizeMB={10}
                disabled={formik.isSubmitting}
                error={
                  formik.touched.evidence ? formik.errors.evidence : undefined
                }
              />

              {renderError("evidence")}
            </div>
          </div>
        </form>
      </RecordDetail>

      <Modal
        open={Boolean(pendingAction)}
        centered
        width={560}
        title={pendingAction ? ACTION_DEFINITIONS[pendingAction]?.title : ""}
        onCancel={handleCloseStatusModal}
        onOk={() => {
          if (pendingAction === "receive") {
            statusFormik.submitForm();
          } else {
            handleConfirmStatusAction();
          }
        }}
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
        mask={{ closable: !actionLoading }}
        destroyOnHidden
        className="rea-disbursement-confirm-modal"
      >
        <p className="rea-disbursement-confirm-modal__description">
          {pendingAction ? ACTION_DEFINITIONS[pendingAction]?.description : ""}
        </p>

        {pendingAction === "receive" && (
          <div className="rea-disbursement-confirm-modal__form">
            {/* Received Date */}
            <div className="rea-disbursement-confirm-modal__field">
              <label>
                Received Date <span>*</span>
              </label>

              <DatePicker
                size="large"
                format="DD MMM YYYY"
                style={{ width: "100%" }}
                placeholder="Select received date"
                value={
                  statusFormik.values.received_date
                    ? dayjs(statusFormik.values.received_date)
                    : null
                }
                onChange={(date) =>
                  statusFormik.setFieldValue(
                    "received_date",
                    date ? date.format("YYYY-MM-DD") : "",
                  )
                }
                onBlur={() =>
                  statusFormik.setFieldTouched("received_date", true)
                }
                disabledDate={(date) => date.isAfter(dayjs(), "day")}
                disabled={actionLoading}
                status={
                  statusFormik.touched.received_date &&
                  statusFormik.errors.received_date
                    ? "error"
                    : undefined
                }
              />

              {statusFormik.touched.received_date &&
                statusFormik.errors.received_date && (
                  <div className="rea-form__error">
                    {statusFormik.errors.received_date}
                  </div>
                )}
            </div>

            {/* Transaction Reference */}
            <div className="rea-disbursement-confirm-modal__field">
              <label>
                Transaction Reference <span>*</span>
              </label>

              <Input
                size="large"
                name="transaction_reference"
                placeholder="Enter bank transaction reference"
                maxLength={150}
                value={statusFormik.values.transaction_reference}
                onChange={statusFormik.handleChange}
                onBlur={statusFormik.handleBlur}
                disabled={actionLoading}
                status={
                  statusFormik.touched.transaction_reference &&
                  statusFormik.errors.transaction_reference
                    ? "error"
                    : undefined
                }
              />

              {statusFormik.touched.transaction_reference &&
                statusFormik.errors.transaction_reference && (
                  <div className="rea-form__error">
                    {statusFormik.errors.transaction_reference}
                  </div>
                )}
            </div>

            {/* Evidence */}
            <div className="rea-disbursement-confirm-modal__field">
              <label>
                Received Evidence <span>*</span>
              </label>

              <p className="rea-disbursement-confirm-modal__help">
                Upload a receipt, bank confirmation, or other document
                confirming receipt of funds.
              </p>

              <FileUpload
                value={statusFormik.values.evidence}
                onChange={(base64) =>
                  statusFormik.setFieldValue("evidence", base64 || null)
                }
                onBlur={() => statusFormik.setFieldTouched("evidence", true)}
                allowedExtensions={["pdf", "doc", "docx"]}
                maxSizeMB={10}
                disabled={actionLoading}
                error={
                  statusFormik.touched.evidence
                    ? statusFormik.errors.evidence
                    : undefined
                }
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
