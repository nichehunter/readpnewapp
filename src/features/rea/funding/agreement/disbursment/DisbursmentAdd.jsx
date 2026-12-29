"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Button,
  Input,
  Alert,
  Spin,
  Switch,
  DatePicker,
  Upload,
} from "antd";
import {
  PlusOutlined,
  CheckOutlined,
  WalletOutlined,
  ReloadOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";

import {
  createDisbursement,
  loadAgreementBalance,
} from "@/services/fundingService";

import NumberInput from "@/components/common/NumberInput";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/components/form-modal.scss";
import "@/styles/digital/funnding/agreementprojectadd.scss";
import { useAuthStore } from "@/store/authStore";
import FileUpload from "@/components/common/FileUpload";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const toCents = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const text = String(value).trim();

  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    return null;
  }

  const [whole, fraction = ""] = text.split(".");

  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};

const formatMoney = (value, currency = "TZS") => {
  const cents = toCents(value);

  if (cents === null) return "—";

  return `${currency} ${(cents / 100n).toLocaleString("en-US")}.${String(
    cents % 100n,
  ).padStart(2, "0")}`;
};

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.detail || data?.error || data?.message) {
    return String(data.detail || data.error || data.message);
  }

  if (data && typeof data === "object") {
    const first = Object.values(data)[0];

    if (Array.isArray(first)) return String(first[0]);
    if (typeof first === "string") return first;
  }

  return error?.message || "Unable to complete the request.";
};

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read evidence file."));

    reader.readAsDataURL(file);
  });

// --------------------------------------------------
// COMPONENT
// --------------------------------------------------

export const AgreementDisbursementAddModal = ({
  open = false,
  onClose,
  agreementId,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const user = useAuthStore((state) => state.user);

  const [balance, setBalance] = useState(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState("");

  const [evidenceFile, setEvidenceFile] = useState(null);

  const currency = balance?.currency || "TZS";

  const availableCents = useMemo(
    () => toCents(balance?.remaining_balance),
    [balance?.remaining_balance],
  );

  const hasAvailableBalance = availableCents !== null && availableCents > 0n;

  // --------------------------------------------------
  // BALANCE
  // --------------------------------------------------

  useEffect(() => {
    if (!open || !agreementId) return;

    let cancelled = false;

    setBalance(null);
    setBalanceError("");
    setLoadingBalance(true);

    const fetchBalance = async () => {
      try {
        const response = await loadAgreementBalance(
          agreementId,
          "disbursement",
        );

        const result = response?.data ?? response;

        if (toCents(result?.remaining_balance) === null) {
          throw new Error("Invalid agreement balance response.");
        }

        if (!cancelled) {
          setBalance(result);
        }
      } catch (error) {
        if (!cancelled) {
          setBalance(null);
          setBalanceError(getErrorMessage(error));
        }
      } finally {
        if (!cancelled) {
          setLoadingBalance(false);
        }
      }
    };

    fetchBalance();

    return () => {
      cancelled = true;
    };
  }, [open, agreementId]);

  const refreshBalance = async () => {
    if (!agreementId) return;

    setLoadingBalance(true);
    setBalanceError("");

    try {
      const response = await loadAgreementBalance(agreementId);

      const result = response?.data ?? response;

      if (toCents(result?.remaining_balance) === null) {
        throw new Error("Invalid agreement balance response.");
      }

      setBalance(result);
    } catch (error) {
      setBalance(null);
      setBalanceError(getErrorMessage(error));
    } finally {
      setLoadingBalance(false);
    }
  };

  // --------------------------------------------------
  // VALIDATION
  // --------------------------------------------------

  const validationSchema = useMemo(
    () =>
      Yup.object({
        already_received: Yup.boolean(),

        amount: Yup.mixed()
          .required("Disbursement amount is required.")
          .test(
            "valid-amount",
            "Enter a valid amount with up to two decimal places.",
            (value) => toCents(value) !== null,
          )
          .test("positive", "Amount must be greater than zero.", (value) => {
            const amount = toCents(value);
            return amount === null || amount > 0n;
          })
          .test(
            "balance",
            `Amount cannot exceed ${formatMoney(
              balance?.remaining_balance,
              currency,
            )}.`,
            (value) => {
              const amount = toCents(value);

              if (amount === null || availableCents === null) {
                return true;
              }

              return amount <= availableCents;
            },
          ),

        expected_date: Yup.string().when("already_received", {
          is: false,
          then: (schema) => schema.required("Expected date is required."),
          otherwise: (schema) => schema.nullable(),
        }),

        received_date: Yup.string().when("already_received", {
          is: true,
          then: (schema) => schema.required("Received date is required."),
          otherwise: (schema) => schema.nullable(),
        }),

        transaction_reference: Yup.string().when("already_received", {
          is: true,
          then: (schema) =>
            schema.trim().required("Transaction reference is required."),
          otherwise: (schema) => schema.nullable(),
        }),

        received_by: Yup.string().when("already_received", {
          is: true,
          then: (schema) => schema.trim().required("Received by is required."),
          otherwise: (schema) => schema.nullable(),
        }),

        evidence: Yup.mixed().when("already_received", {
          is: true,
          then: (schema) => schema.required("Evidence is required."),
          otherwise: (schema) => schema.nullable(),
        }),

        description: Yup.string()
          .trim()
          .max(255, "Maximum 255 characters allowed."),
      }),
    [availableCents, balance?.remaining_balance, currency],
  );

  // --------------------------------------------------
  // FORMIK
  // --------------------------------------------------

  const formik = useFormik({
    initialValues: {
      already_received: false,
      amount: null,
      expected_date: null,
      received_date: null,
      transaction_reference: "",
      evidence: null,
      received_by: "",
      description: "",
    },

    validationSchema,
    validateOnChange: true,
    validateOnBlur: true,

    onSubmit: async (values, { setSubmitting, resetForm, setFieldError }) => {
      if (!agreementId || !hasAvailableBalance) {
        setFieldError("amount", "No agreement balance is available.");
        return;
      }

      setSubmitting(true);

      showLoading({
        title: "Creating Disbursement",
        description: "Verifying the balance and saving the disbursement.",
      });

      try {
        const latest = await loadAgreementBalance(agreementId);

        const latestBalance = latest?.data ?? latest;
        const latestCents = toCents(latestBalance?.remaining_balance);
        const requestedCents = toCents(values.amount);

        if (latestCents === null) {
          throw new Error("Unable to verify agreement balance.");
        }

        setBalance(latestBalance);
        setBalanceError("");

        if (
          requestedCents === null ||
          requestedCents <= 0n ||
          requestedCents > latestCents
        ) {
          setFieldError(
            "amount",
            `Available balance is ${formatMoney(
              latestBalance.remaining_balance,
              latestBalance.currency || currency,
            )}.`,
          );

          showError(
            "Insufficient Balance",
            "Please adjust the disbursement amount.",
          );

          return;
        }

        const received = values.already_received;

        const payload = {
          agreement: agreementId,
          amount: values.amount,
          status: received ? "received" : "expected",

          expected_date: received ? values.received_date : values.expected_date,

          received_date: received ? values.received_date : null,

          transaction_reference: received
            ? values.transaction_reference.trim()
            : null,

          evidence: received ? values.evidence : null,

          received_by: received ? user?.id : null,

          description: values.description.trim(),
        };

        await createDisbursement(payload);

        showSuccess(
          "Disbursement Created",
          received
            ? "The received disbursement has been recorded successfully."
            : "The expected disbursement has been created successfully.",
        );

        resetForm();
        setEvidenceFile(null);
        onClose?.();
      } catch (error) {
        showError("Unable to create disbursement", getErrorMessage(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  // --------------------------------------------------
  // SWITCH
  // --------------------------------------------------

  const handleReceivedChange = (checked) => {
    formik.setValues({
      ...formik.values,
      already_received: checked,

      expected_date: checked ? null : formik.values.expected_date,

      received_date: checked ? dayjs().format("YYYY-MM-DD") : null,

      transaction_reference: checked ? formik.values.transaction_reference : "",

      evidence: checked ? formik.values.evidence : null,

      received_by: checked ? user?.id : "",
    });

    if (!checked) {
      setEvidenceFile(null);
    }

    formik.setTouched({}, false);
  };

  // --------------------------------------------------
  // EVIDENCE
  // --------------------------------------------------

  const handleEvidenceChange = async (file) => {
    const maxSize = 10 * 1024 * 1024;

    if (file.size > maxSize) {
      showError("File Too Large", "Evidence must not exceed 10 MB.");
      return Upload.LIST_IGNORE;
    }

    const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];

    if (!allowedTypes.includes(file.type)) {
      showError("Invalid File", "Only PDF, JPG and PNG files are allowed.");
      return Upload.LIST_IGNORE;
    }

    try {
      const base64 = await fileToBase64(file);

      setEvidenceFile(file);
      formik.setFieldValue("evidence", base64);
    } catch (error) {
      showError("Evidence Error", getErrorMessage(error));
    }

    return false;
  };

  const requestedCents = toCents(formik.values.amount);

  const exceedsBalance =
    requestedCents !== null &&
    availableCents !== null &&
    requestedCents > availableCents;

  const afterDisbursementCents =
    requestedCents !== null &&
    availableCents !== null &&
    requestedCents <= availableCents
      ? availableCents - requestedCents
      : null;

  const formatCents = (cents) => {
    if (cents === null) return "—";

    return formatMoney(
      `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`,
      currency,
    );
  };

  const canSave =
    Boolean(agreementId) &&
    hasAvailableBalance &&
    !loadingBalance &&
    !balanceError &&
    !formik.isSubmitting &&
    !exceedsBalance &&
    requestedCents !== null &&
    requestedCents > 0n &&
    (formik.values.already_received
      ? Boolean(
          formik.values.received_date &&
          formik.values.transaction_reference.trim() &&
          formik.values.received_by.trim() &&
          formik.values.evidence,
        )
      : Boolean(formik.values.expected_date));

  const handleCancel = () => {
    if (formik.isSubmitting) return;

    formik.resetForm();
    setEvidenceFile(null);
    onClose?.();
  };

  // --------------------------------------------------
  // FIELD ERROR HELPER
  // --------------------------------------------------

  const renderError = (field) => {
    if (!formik.touched[field] || !formik.errors[field]) {
      return null;
    }

    return <div className="rea-name-modal__error">{formik.errors[field]}</div>;
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <Modal
      open={open}
      width={800}
      centered
      footer={null}
      destroyOnHidden
      mask={{ closable: false }}
      keyboard={!formik.isSubmitting}
      closable={!formik.isSubmitting}
      onCancel={handleCancel}
      className="rea-name-modal rea-agreement-project-modal rea-disbursement-modal"
    >
      <div className="rea-name-modal__header">
        <div className="rea-name-modal__icon">
          <PlusOutlined />
        </div>

        <div className="rea-name-modal__heading">
          <h3>Add Agreement Disbursement</h3>
          <p>Record expected or received funding against this agreement.</p>
        </div>
      </div>

      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          {/* BALANCE SUMMARY */}
          <div className="rea-agreement-project-modal__balance">
            <div className="rea-agreement-project-modal__balance-top">
              <span>
                <WalletOutlined />
                Available Agreement Balance
              </span>

              <Button
                type="text"
                size="small"
                icon={<ReloadOutlined />}
                loading={loadingBalance}
                onClick={refreshBalance}
                disabled={formik.isSubmitting}
              >
                Refresh
              </Button>
            </div>

            {loadingBalance ? (
              <Spin size="small" />
            ) : (
              <>
                <strong className="rea-agreement-project-modal__balance-value">
                  {formatMoney(balance?.remaining_balance, currency)}
                </strong>

                <div className="rea-agreement-project-modal__balance-details">
                  <span>
                    Committed:{" "}
                    <b>{formatMoney(balance?.committed_amount, currency)}</b>
                  </span>

                  <span>
                    Disbursed:{" "}
                    <b>{formatMoney(balance?.disbursed_amount, currency)}</b>
                  </span>
                </div>
              </>
            )}
          </div>

          {balanceError && (
            <Alert
              type="error"
              showIcon
              className="rea-agreement-project-modal__notice"
              message="Unable to verify balance"
              description={balanceError}
            />
          )}

          {!loadingBalance &&
            !balanceError &&
            balance &&
            !hasAvailableBalance && (
              <Alert
                type="warning"
                showIcon
                className="rea-agreement-project-modal__notice"
                message="No balance available"
                description="This agreement has no remaining balance for additional disbursements."
              />
            )}

          {/* RECEIVED SWITCH */}
          <div className="rea-disbursement-modal__status">
            <div>
              <strong>Funds Already Received?</strong>
              <p>
                {formik.values.already_received
                  ? "The funds have already been received."
                  : "The funds are expected to be received in the future."}
              </p>
            </div>

            <Switch
              checked={formik.values.already_received}
              checkedChildren="Received"
              unCheckedChildren="Expected"
              onChange={handleReceivedChange}
              disabled={formik.isSubmitting}
            />
          </div>

          <div className="rea-name-modal__form-item">
            {/* AMOUNT */}
            <div className="row g-3 align-items-start mb-3">
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label className="rea-name-modal__label">
                    Disbursement Amount
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Amount covered by this disbursement.
                  </small>
                </div>
              </div>

              <div className="col-12 col-sm-8">
                <NumberInput
                  name="amount"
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
                    !hasAvailableBalance
                  }
                  status={
                    (formik.touched.amount && formik.errors.amount) ||
                    exceedsBalance
                      ? "error"
                      : undefined
                  }
                />

                <div className="rea-agreement-project-modal__amount-help">
                  <span>
                    Maximum available:
                    <strong>
                      {formatMoney(balance?.remaining_balance, currency)}
                    </strong>
                  </span>

                  {hasAvailableBalance && (
                    <Button
                      type="link"
                      size="small"
                      disabled={formik.isSubmitting}
                      onClick={() =>
                        formik.setFieldValue(
                          "amount",
                          balance.remaining_balance,
                        )
                      }
                    >
                      Use Max
                    </Button>
                  )}
                </div>

                {exceedsBalance ? (
                  <div className="rea-name-modal__error">
                    Amount exceeds the available balance.
                  </div>
                ) : (
                  renderError("amount")
                )}

                {afterDisbursementCents !== null && requestedCents > 0n && (
                  <div className="rea-agreement-project-modal__remaining">
                    Balance after disbursement:
                    <strong>{formatCents(afterDisbursementCents)}</strong>
                  </div>
                )}
              </div>
            </div>

            {/* EXPECTED DATE */}
            {!formik.values.already_received && (
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-sm-4">
                  <div className="rea-name-modal__label-group">
                    <label className="rea-name-modal__label">
                      Expected Date
                      <span className="rea-name-modal__required">*</span>
                    </label>

                    <small className="rea-name-modal__label-description">
                      When the funds are expected.
                    </small>
                  </div>
                </div>

                <div className="col-12 col-sm-8">
                  <DatePicker
                    size="large"
                    format="DD MMM YYYY"
                    style={{ width: "100%" }}
                    placeholder="Select expected date"
                    value={
                      formik.values.expected_date
                        ? dayjs(formik.values.expected_date)
                        : null
                    }
                    onChange={(date) =>
                      formik.setFieldValue(
                        "expected_date",
                        date ? date.format("YYYY-MM-DD") : null,
                      )
                    }
                    onBlur={() => formik.setFieldTouched("expected_date", true)}
                    disabled={formik.isSubmitting}
                    status={
                      formik.touched.expected_date &&
                      formik.errors.expected_date
                        ? "error"
                        : undefined
                    }
                  />

                  {renderError("expected_date")}
                </div>
              </div>
            )}

            {/* RECEIVED FIELDS */}
            {formik.values.already_received && (
              <>
                <div className="row g-3 align-items-start mb-3">
                  <div className="col-12 col-sm-4">
                    <div className="rea-name-modal__label-group">
                      <label className="rea-name-modal__label">
                        Received Date
                        <span className="rea-name-modal__required">*</span>
                      </label>

                      <small className="rea-name-modal__label-description">
                        Date the funds were received.
                      </small>
                    </div>
                  </div>

                  <div className="col-12 col-sm-8">
                    <DatePicker
                      size="large"
                      format="DD MMM YYYY"
                      style={{ width: "100%" }}
                      value={
                        formik.values.received_date
                          ? dayjs(formik.values.received_date)
                          : null
                      }
                      onChange={(date) =>
                        formik.setFieldValue(
                          "received_date",
                          date ? date.format("YYYY-MM-DD") : null,
                        )
                      }
                      onBlur={() =>
                        formik.setFieldTouched("received_date", true)
                      }
                      disabledDate={(date) => date.isAfter(dayjs(), "day")}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.received_date &&
                        formik.errors.received_date
                          ? "error"
                          : undefined
                      }
                    />

                    {renderError("received_date")}
                  </div>
                </div>

                {/* TRANSACTION REFERENCE */}
                <div className="row g-3 align-items-start mb-3">
                  <div className="col-12 col-sm-4">
                    <div className="rea-name-modal__label-group">
                      <label className="rea-name-modal__label">
                        Transaction Reference
                        <span className="rea-name-modal__required">*</span>
                      </label>

                      <small className="rea-name-modal__label-description">
                        Bank or payment transaction ID.
                      </small>
                    </div>
                  </div>

                  <div className="col-12 col-sm-8">
                    <Input
                      name="transaction_reference"
                      size="large"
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
                </div>

                {/* EVIDENCE */}
                <div className="row g-3 align-items-start mb-3">
                  <div className="col-12 col-sm-4">
                    <div className="rea-name-modal__label-group">
                      <label className="rea-name-modal__label">
                        Payment Evidence
                        <span className="rea-name-modal__required">*</span>
                      </label>

                      <small className="rea-name-modal__label-description">
                        Upload receipt or bank confirmation.
                      </small>
                    </div>
                  </div>

                  <div className="col-12 col-sm-8">
                    <FileUpload
                      value={formik.values.evidence}
                      onChange={(base64) => {
                        formik.setFieldValue("evidence", base64);
                      }}
                      showMessage={false}
                      allowedExtensions={["pdf", "doc", "docx"]}
                      maxSizeMB={10}
                      disabled={formik.isSubmitting}
                      error={
                        formik.touched.evidence
                          ? formik.errors.evidence
                          : undefined
                      }
                    />
                    {renderError("evidence")}
                  </div>
                </div>
              </>
            )}

            {/* DESCRIPTION */}
            <div className="row g-3 align-items-start mb-3">
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label className="rea-name-modal__label">Description</label>

                  <small className="rea-name-modal__label-description">
                    Additional information about the disbursement.
                  </small>
                </div>
              </div>

              <div className="col-12 col-sm-8">
                <Input.TextArea
                  name="description"
                  size="large"
                  rows={3}
                  maxLength={255}
                  placeholder="Enter disbursement description"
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
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="rea-name-modal__footer">
          <Button
            htmlType="button"
            onClick={handleCancel}
            disabled={formik.isSubmitting}
          >
            Cancel
          </Button>

          <Button
            type="primary"
            htmlType="submit"
            icon={<CheckOutlined />}
            loading={formik.isSubmitting}
            disabled={!canSave}
          >
            Save Disbursement
          </Button>
        </div>
      </form>
    </Modal>
  );
};
