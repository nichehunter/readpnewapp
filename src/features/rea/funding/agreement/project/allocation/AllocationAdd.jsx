"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Modal,
  Radio,
  Select,
  Spin,
} from "antd";
import {
  CheckOutlined,
  PlusOutlined,
  ReloadOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";

import NumberInput from "@/components/common/NumberInput";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import {
  loadDisbursementAll,
  loadDisbursementBalance,
  createAllocation,
} from "@/services/fundingService";

import { loadLotAll } from "@/services/planningService";

import "@/styles/components/form-modal.scss";
import "@/styles/digital/funnding/agreementprojectadd.scss";

// Convert financial values to cents for exact comparisons.
const toCents = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const input = String(value).replace(/,/g, "").trim();

  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) {
    return null;
  }

  const [whole, fraction = ""] = input.split(".");

  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};

const centsAsString = (value) => {
  if (value === null) return "";

  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
};

const formatMoney = (value, currency = "TZS") => {
  const cents = toCents(value);

  if (cents === null) return "—";

  const whole = cents / 100n;
  const fraction = cents % 100n;

  return `${currency} ${whole.toLocaleString("en-US")}.${String(
    fraction,
  ).padStart(2, "0")}`;
};

const rowsOf = (response) => {
  const data = response?.data ?? response;
  const rows = data?.results ?? data;

  return Array.isArray(rows) ? rows : [];
};

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.detail || data?.message || data?.error) {
    return String(data.detail || data.message || data.error);
  }

  if (data && typeof data === "object") {
    const first = Object.values(data)[0];

    if (Array.isArray(first)) return String(first[0]);
    if (typeof first === "string") return first;
  }

  return error?.message || "Unable to complete the request.";
};

export const AllocationAddModal = ({
  open = false,
  onClose,
  agreementId,
  projectId,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [disbursements, setDisbursements] = useState([]);
  const [lots, setLots] = useState([]);

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [balance, setBalance] = useState(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState("");

  const balanceRequest = useRef(0);

  const availableCents = useMemo(
    () => toCents(balance?.remaining_balance),
    [balance?.remaining_balance],
  );

  const currency = balance?.currency || "TZS";

  const validationSchema = useMemo(
    () =>
      Yup.object({
        disbursement: Yup.string().required("Select a received disbursement."),

        target_type: Yup.string().oneOf(["lot", "variation"]).required(),

        target_id: Yup.string().required("Select an allocation target."),

        amount: Yup.mixed()
          .required("Allocation amount is required.")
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
            "available-balance",
            "Amount exceeds the available disbursement balance.",
            (value) => {
              const amount = toCents(value);

              if (amount === null) return true;

              return availableCents !== null && amount <= availableCents;
            },
          ),

        allocation_date: Yup.string().nullable(),

        remarks: Yup.string()
          .trim()
          .max(255, "Maximum 255 characters allowed."),
      }),
    [availableCents],
  );

  const formik = useFormik({
    initialValues: {
      disbursement: "",
      target_type: "lot",
      target_id: "",
      amount: "",
      allocation_date: null,
      remarks: "",
    },

    validationSchema,
    validateOnChange: true,
    validateOnBlur: true,

    onSubmit: async (values, { resetForm, setFieldError, setSubmitting }) => {
      if (!agreementId) {
        showError(
          "Missing Agreement Project",
          "An agreement project ID is required.",
        );
        return;
      }

      if (values.target_type !== "lot") {
        setFieldError(
          "target_id",
          "Scope variation allocation is not available yet.",
        );
        return;
      }

      const selectedDisbursement = disbursements.find(
        (item) => String(item.id) === String(values.disbursement),
      );

      if (!selectedDisbursement) {
        setFieldError("disbursement", "Select a valid received disbursement.");
        return;
      }

      setSubmitting(true);

      showLoading({
        title: "Creating Funding Allocation",
        description: "Verifying the disbursement balance and saving the draft.",
      });

      try {
        // Recheck the balance immediately before saving.
        const latest = await loadDisbursementBalance(values.disbursement);

        const latestBalance = latest?.data ?? latest;

        const remaining = toCents(latestBalance?.remaining_balance);

        const requested = toCents(values.amount);

        setBalance(latestBalance);
        setBalanceError("");

        if (
          remaining === null ||
          requested === null ||
          requested <= 0n ||
          requested > remaining
        ) {
          setFieldError(
            "amount",
            `Available balance is ${formatMoney(
              latestBalance?.remaining_balance,
              currency,
            )}.`,
          );

          showError(
            "Insufficient Disbursement Balance",
            "Please review the available amount.",
          );

          return;
        }

        const payload = {
          agreement_project: agreementId,
          disbursement: values.disbursement,
          lot: values.target_id,
          scope_variation: null,
          amount: centsAsString(requested),
          allocation_date: values.allocation_date || null,
          remarks: values.remarks.trim(),
        };

        await createAllocation(payload);

        showSuccess(
          "Allocation Created",
          "Funding allocation draft created successfully.",
        );

        resetForm();
        onClose?.(true);
      } catch (error) {
        showError("Unable to Create Allocation", getErrorMessage(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  // Load received disbursements and lots.
  useEffect(() => {
    if (!open) return;

    let active = true;

    setTimeout(() => {
      setLoadingOptions(true);
      setLoadError("");

      setDisbursements([]);
      setLots([]);
    });

    Promise.all([
      loadDisbursementAll({ status: "received" }),
      loadLotAll(projectId),
    ])
      .then(([disbursementResponse, lotResponse]) => {
        if (!active) return;

        setDisbursements(rowsOf(disbursementResponse));
        setLots(rowsOf(lotResponse));
      })
      .catch((error) => {
        if (active) {
          setLoadError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setLoadingOptions(false);
        }
      });

    return () => {
      active = false;
    };
  }, [open]);

  // Fetch the balance whenever the selected disbursement changes.
  useEffect(() => {
    if (!open || !formik.values.disbursement) {
      balanceRequest.current += 1;
      setTimeout(() => {
        setBalance(null);
        setBalanceError("");
        setLoadingBalance(false);
      });
      return;
    }

    const request = ++balanceRequest.current;

    setTimeout(() => {
      setBalance(null);
      setBalanceError("");
      setLoadingBalance(true);
    });

    loadDisbursementBalance(formik.values.disbursement)
      .then((response) => {
        if (request !== balanceRequest.current) return;

        const result = response?.data ?? response;

        if (toCents(result?.remaining_balance) === null) {
          throw new Error("Invalid disbursement balance response.");
        }

        setBalance(result);
      })
      .catch((error) => {
        if (request === balanceRequest.current) {
          setBalanceError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (request === balanceRequest.current) {
          setLoadingBalance(false);
        }
      });

    return () => {
      balanceRequest.current += 1;
    };
  }, [open, formik.values.disbursement]);

  const refreshBalance = async () => {
    if (!formik.values.disbursement) return;

    const request = ++balanceRequest.current;

    setBalance(null);
    setLoadingBalance(true);
    setBalanceError("");

    try {
      const response = await loadDisbursementBalance(
        formik.values.disbursement,
      );

      const result = response?.data ?? response;

      if (toCents(result?.remaining_balance) === null) {
        throw new Error("Invalid disbursement balance response.");
      }

      if (request === balanceRequest.current) {
        setBalance(result);
      }
    } catch (error) {
      if (request === balanceRequest.current) {
        setBalanceError(getErrorMessage(error));
      }
    } finally {
      if (request === balanceRequest.current) {
        setLoadingBalance(false);
      }
    }
  };

  const selectedDisbursement = disbursements.find(
    (item) => String(item.id) === String(formik.values.disbursement),
  );

  const available = availableCents;
  const requested = toCents(formik.values.amount);

  const exceedsBalance =
    available !== null && requested !== null && requested > available;

  const afterAllocation =
    available !== null &&
    requested !== null &&
    requested > 0n &&
    requested <= available
      ? available - requested
      : null;

  const disbursementOptions = useMemo(
    () =>
      disbursements
        .filter(
          (item) => String(item.status || "").toLowerCase() === "received",
        )
        .map((item) => ({
          value: item.id,
          label: toUpperCase(item.reference_number || String(item.id)),
        })),
    [disbursements],
  );

  const lotOptions = useMemo(
    () =>
      lots.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name || item.code || String(item.id)),
      })),
    [lots],
  );

  const canSave =
    Boolean(agreementId) &&
    !formik.isSubmitting &&
    !loadingOptions &&
    !loadingBalance &&
    !loadError &&
    !balanceError &&
    available !== null &&
    available > 0n &&
    requested !== null &&
    requested > 0n &&
    !exceedsBalance &&
    formik.values.target_type === "lot" &&
    Boolean(formik.values.disbursement) &&
    Boolean(formik.values.target_id);

  const handleCancel = () => {
    if (formik.isSubmitting) return;

    formik.resetForm();
    setBalance(null);
    setBalanceError("");
    onClose?.(false);
  };

  const fieldError = (name) =>
    formik.touched[name] && formik.errors[name] ? (
      <div className="rea-name-modal__error">{formik.errors[name]}</div>
    ) : null;

  const fieldRow = (label, help, control, required = false) => (
    <div className="row g-3 align-items-start mb-3">
      <div className="col-12 col-sm-4">
        <div className="rea-name-modal__label-group">
          <label className="rea-name-modal__label">
            {label}
            {required && <span className="rea-name-modal__required">*</span>}
          </label>

          <small className="rea-name-modal__label-description">{help}</small>
        </div>
      </div>

      <div className="col-12 col-sm-8">
        <div className="rea-name-modal__form-control">{control}</div>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      width={820}
      centered
      footer={null}
      destroyOnHidden
      mask={{ closable: false }}
      keyboard={!formik.isSubmitting}
      closable={!formik.isSubmitting}
      onCancel={handleCancel}
      className="rea-name-modal rea-agreement-project-modal"
    >
      <div className="rea-name-modal__header">
        <div className="rea-name-modal__icon">
          <PlusOutlined />
        </div>

        <div className="rea-name-modal__heading">
          <h3>Add Funding Allocation</h3>
          <p>Allocate received funds to a project lot or scope variation.</p>
        </div>
      </div>

      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          {loadError && (
            <Alert
              type="error"
              showIcon
              message="Unable to load allocation options"
              description={loadError}
              className="rea-agreement-project-modal__notice"
            />
          )}

          {fieldRow(
            "Disbursement",
            "Select the received disbursement to allocate.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select received disbursement"
                loading={loadingOptions}
                disabled={loadingOptions || formik.isSubmitting}
                options={disbursementOptions}
                value={formik.values.disbursement || undefined}
                onChange={(value) => {
                  formik.setFieldValue("disbursement", value || "");

                  formik.setFieldValue("amount", "");
                  setBalance(null);
                }}
                onBlur={() => formik.setFieldTouched("disbursement", true)}
                status={
                  formik.touched.disbursement && formik.errors.disbursement
                    ? "error"
                    : undefined
                }
              />

              {fieldError("disbursement")}
            </>,
            true,
          )}

          {formik.values.disbursement && (
            <div className="rea-agreement-project-modal__balance">
              <div className="rea-agreement-project-modal__balance-top">
                <span>
                  <WalletOutlined />
                  Available Disbursement Balance
                </span>

                <Button
                  type="text"
                  size="small"
                  icon={<ReloadOutlined />}
                  loading={loadingBalance}
                  disabled={formik.isSubmitting}
                  onClick={refreshBalance}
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
                      Total:{" "}
                      <b>
                        {formatMoney(balance?.disbursement_amount, currency)}
                      </b>
                    </span>

                    <span>
                      Allocated:{" "}
                      <b>{formatMoney(balance?.allocated_amount, currency)}</b>
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          {balanceError && (
            <Alert
              type="error"
              showIcon
              message="Unable to verify disbursement balance"
              description={balanceError}
              className="rea-agreement-project-modal__notice"
            />
          )}

          {formik.values.disbursement &&
            available === 0n &&
            !loadingBalance && (
              <Alert
                type="warning"
                showIcon
                message="No available funds"
                description="This disbursement has no remaining balance."
                className="rea-agreement-project-modal__notice"
              />
            )}

          {fieldRow(
            "Allocation Type",
            "Choose the type of allocation target.",
            <Radio.Group
              value={formik.values.target_type}
              disabled={formik.isSubmitting}
              onChange={(event) => {
                formik.setFieldValue("target_type", event.target.value);

                formik.setFieldValue("target_id", "");
              }}
            >
              <Radio value="lot">Lot</Radio>
              <Radio value="variation" disabled>
                Scope Variation
              </Radio>
            </Radio.Group>,
            true,
          )}

          {fieldRow(
            "Lot",
            "Select the project lot receiving the funds.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select lot"
                loading={loadingOptions}
                disabled={loadingOptions || formik.isSubmitting}
                options={lotOptions}
                value={formik.values.target_id || undefined}
                onChange={(value) =>
                  formik.setFieldValue("target_id", value || "")
                }
                onBlur={() => formik.setFieldTouched("target_id", true)}
                status={
                  formik.touched.target_id && formik.errors.target_id
                    ? "error"
                    : undefined
                }
              />

              {fieldError("target_id")}
            </>,
            true,
          )}

          {fieldRow(
            "Amount",
            "Enter the amount to allocate from the selected disbursement.",
            <>
              <NumberInput
                name="amount"
                placeholder="Enter allocation amount"
                value={formik.values.amount}
                onChange={(value) => formik.setFieldValue("amount", value)}
                onBlur={() => formik.setFieldTouched("amount", true)}
                min={0}
                step={0.01}
                precision={2}
                disabled={
                  !formik.values.disbursement ||
                  loadingBalance ||
                  available === null ||
                  available <= 0n ||
                  formik.isSubmitting
                }
                status={
                  exceedsBalance ||
                  (formik.touched.amount && formik.errors.amount)
                    ? "error"
                    : undefined
                }
              />

              <div className="rea-agreement-project-modal__amount-help">
                <span>
                  Maximum available:{" "}
                  <strong>
                    {formatMoney(balance?.remaining_balance, currency)}
                  </strong>
                </span>

                <Button
                  type="link"
                  size="small"
                  disabled={
                    available === null || available <= 0n || formik.isSubmitting
                  }
                  onClick={() =>
                    formik.setFieldValue("amount", centsAsString(available))
                  }
                >
                  Use Max
                </Button>
              </div>

              {exceedsBalance ? (
                <div className="rea-name-modal__error">
                  Amount exceeds the available disbursement balance.
                </div>
              ) : (
                fieldError("amount")
              )}

              {afterAllocation !== null && (
                <div className="rea-agreement-project-modal__remaining">
                  Balance after allocation:{" "}
                  <strong>
                    {formatMoney(centsAsString(afterAllocation), currency)}
                  </strong>
                </div>
              )}
            </>,
            true,
          )}

          {fieldRow(
            "Allocation Date",
            "Optional for draft allocations.",
            <>
              <DatePicker
                size="large"
                style={{ width: "100%" }}
                format="DD MMM YYYY"
                value={
                  formik.values.allocation_date
                    ? dayjs(formik.values.allocation_date)
                    : null
                }
                onChange={(date) =>
                  formik.setFieldValue(
                    "allocation_date",
                    date ? date.format("YYYY-MM-DD") : null,
                  )
                }
                disabled={formik.isSubmitting}
                placeholder="Select allocation date (optional)"
              />

              {fieldError("allocation_date")}
            </>,
          )}

          {fieldRow(
            "Remarks",
            "Optional notes about this allocation.",
            <>
              <Input.TextArea
                name="remarks"
                rows={3}
                maxLength={255}
                showCount
                placeholder="Enter allocation remarks"
                value={formik.values.remarks}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
              />

              {fieldError("remarks")}
            </>,
          )}
        </div>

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
            Save Draft
          </Button>
        </div>
      </form>
    </Modal>
  );
};
