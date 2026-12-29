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
  loadAgreementProjectAll,
  loadAgreementProjectBalance,
  loadDisbursementBalance,
  createAllocation,
} from "@/services/fundingService";
import { loadLotAll, loadLotUnallocated } from "@/services/planningService";

import "@/styles/components/form-modal.scss";
import "@/styles/digital/funnding/agreementprojectadd.scss";

const unwrap = (response) => response?.data ?? response;
const rowsOf = (response) => {
  const value = unwrap(response);
  return Array.isArray(value)
    ? value
    : Array.isArray(value?.results)
      ? value.results
      : [];
};
const toCents = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value).replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};
const centsAsString = (value) =>
  value === null
    ? ""
    : `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
const formatMoney = (value, currency = "TZS") => {
  const cents = typeof value === "bigint" ? value : toCents(value);
  if (cents === null) return "—";
  return `${currency} ${(cents / 100n).toLocaleString("en-US")}.${String(cents % 100n).padStart(2, "0")}`;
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
  return error?.message || "Unable to complete the request.";
};
const projectIdOf = (item) =>
  String(item?.project__id || item?.project?.id || item?.project_id || "");
const minimum = (...amounts) => amounts.reduce((a, b) => (a < b ? a : b));

export const AllocationAddModal = ({
  open = false,
  onClose,
  disbursementId,
  agreementId,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [agreementProjects, setAgreementProjects] = useState([]);
  const [lots, setLots] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loadingLots, setLoadingLots] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [lotsError, setLotsError] = useState("");

  const [projectBalance, setProjectBalance] = useState(null);
  const [disbursementBalance, setDisbursementBalance] = useState(null);
  const [lotBalance, setLotBalance] = useState(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const requestRef = useRef(0);
  const lotRequestRef = useRef(0);

  const [selectedAgreementProjectId, setSelectedAgreementProjectId] =
    useState("");
  const selectedAgreementProject = agreementProjects.find(
    (item) => String(item.id) === String(selectedAgreementProjectId),
  );
  const selectedProjectId = projectIdOf(selectedAgreementProject);

  const unallocatedCents = toCents(
    projectBalance?.balance_summary?.unallocated_balance,
  );
  const disbursementCents = toCents(disbursementBalance?.remaining_balance);
  const lotCents = toCents(lotBalance?.unallocated_amount);
  const maximumCents =
    unallocatedCents === null || disbursementCents === null || lotCents === null
      ? null
      : minimum(unallocatedCents, disbursementCents, lotCents);
  const currency =
    projectBalance?.currency || disbursementBalance?.currency || "TZS";

  const validationSchema = useMemo(
    () =>
      Yup.object({
        agreement_project: Yup.string().required(
          "Select an agreement project.",
        ),
        target_type: Yup.string().oneOf(["lot"]).required(),
        target_id: Yup.string().required("Select a project lot."),
        amount: Yup.mixed()
          .required("Allocation amount is required.")
          .test(
            "format",
            "Enter a valid amount with up to two decimal places.",
            (value) => toCents(value) !== null,
          )
          .test("positive", "Amount must be greater than zero.", (value) => {
            const cents = toCents(value);
            return cents === null || cents > 0n;
          })
          .test(
            "balance",
            "Amount exceeds the available funding balance.",
            (value) => {
              const cents = toCents(value);
              return (
                cents === null ||
                (maximumCents !== null && cents <= maximumCents)
              );
            },
          ),
        allocation_date: Yup.string().nullable(),
        remarks: Yup.string()
          .trim()
          .max(255, "Maximum 255 characters allowed."),
      }),
    [maximumCents],
  );

  const formik = useFormik({
    initialValues: {
      agreement_project: "",
      target_type: "lot",
      target_id: "",
      amount: "",
      allocation_date: null,
      remarks: "",
    },
    validationSchema,
    validateOnChange: true,
    validateOnBlur: true,
    onSubmit: async (values, helpers) => {
      if (!disbursementId || !agreementId) {
        showError(
          "Missing information",
          "Disbursement ID and agreement ID are required.",
        );
        return;
      }
      const agreementProject = agreementProjects.find(
        (item) => String(item.id) === String(values.agreement_project),
      );
      if (
        !agreementProject ||
        String(agreementProject.status).toLowerCase() !== "approved"
      ) {
        helpers.setFieldError(
          "agreement_project",
          "Select an approved agreement project.",
        );
        return;
      }
      if (!lots.some((lot) => String(lot.id) === String(values.target_id))) {
        helpers.setFieldError(
          "target_id",
          "Select a valid lot for this project.",
        );
        return;
      }
      const requested = toCents(values.amount);
      if (requested === null || requested <= 0n) {
        helpers.setFieldError("amount", "Enter a valid positive amount.");
        return;
      }

      showLoading({
        title: "Creating Funding Allocation",
        description:
          "Verifying disbursement, agreement project and lot balances.",
      });
      try {
        // Recheck all three balances immediately before saving.
        const [projectResponse, disbursementResponse, lotResponse] =
          await Promise.all([
            loadAgreementProjectBalance(values.agreement_project),
            loadDisbursementBalance(disbursementId),
            loadLotUnallocated(values.target_id),
          ]);
        const latestProject = unwrap(projectResponse);
        const latestDisbursement = unwrap(disbursementResponse);
        const latestLot = unwrap(lotResponse);
        const latestUnallocated = toCents(
          latestProject?.balance_summary?.unallocated_balance,
        );
        const latestDisbursementRemaining = toCents(
          latestDisbursement?.remaining_balance,
        );
        const latestLotRemaining = toCents(latestLot?.unallocated_amount);
        setProjectBalance(latestProject);
        setDisbursementBalance(latestDisbursement);
        setLotBalance(latestLot);

        if (
          latestProject?.id &&
          String(latestProject.id) !== String(values.agreement_project)
        ) {
          throw new Error("Agreement project balance response mismatch.");
        }
        if (
          latestDisbursement?.disbursement_id &&
          String(latestDisbursement.disbursement_id) !== String(disbursementId)
        ) {
          throw new Error("Disbursement balance response mismatch.");
        }
        if (String(latestLot?.lot_id || "") !== String(values.target_id)) {
          throw new Error("Lot balance response mismatch.");
        }
        if (
          [
            latestUnallocated,
            latestDisbursementRemaining,
            latestLotRemaining,
          ].some((value) => value === null)
        ) {
          throw new Error("Unable to verify all three funding balances.");
        }
        const latestMaximum = minimum(
          latestUnallocated,
          latestDisbursementRemaining,
          latestLotRemaining,
        );
        if (requested > latestMaximum) {
          const message = `Maximum available is ${formatMoney(latestMaximum, currency)}.`;
          helpers.setFieldTouched("amount", true, false);
          helpers.setFieldError("amount", message);
          showError("Insufficient funding balance", message);
          return;
        }

        await createAllocation({
          agreement_project: values.agreement_project,
          disbursement: disbursementId,
          lot: values.target_id,
          scope_variation: null,
          amount: centsAsString(requested),
          allocation_date: values.allocation_date || null,
          remarks: values.remarks.trim(),
        });
        showSuccess(
          "Allocation Created",
          "Funding allocation draft created successfully.",
        );
        helpers.resetForm();
        setSelectedAgreementProjectId("");
        setLotBalance(null);
        onClose?.(true);
      } catch (error) {
        showError("Unable to Create Allocation", getErrorMessage(error));
      } finally {
        hideLoading();
      }
    },
  });

  useEffect(() => {
    if (!open) return;
    let active = true;
    setTimeout(() => {
      setLoadingOptions(true);
      setOptionsError("");
      setAgreementProjects([]);
    }, 0);
    loadAgreementProjectAll({ status: "approved", agreementId })
      .then((response) => {
        if (active) setAgreementProjects(rowsOf(response));
      })
      .catch((error) => {
        if (active) setOptionsError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, [open, agreementId]);

  useEffect(() => {
    if (!open || !selectedProjectId) {
      lotRequestRef.current += 1;
      setTimeout(() => {
        setLots([]);
        setLoadingLots(false);
        setLotsError("");
      }, 0);
      return;
    }
    const request = ++lotRequestRef.current;
    setTimeout(() => {
      setLots([]);
      setLoadingLots(true);
      setLotsError("");
    }, 0);
    loadLotAll(selectedProjectId)
      .then((response) => {
        if (request === lotRequestRef.current) setLots(rowsOf(response));
      })
      .catch((error) => {
        if (request === lotRequestRef.current)
          setLotsError(getErrorMessage(error));
      })
      .finally(() => {
        if (request === lotRequestRef.current) setLoadingLots(false);
      });
    return () => {
      lotRequestRef.current += 1;
    };
  }, [open, selectedProjectId]);

  const selectedLotId = formik.values.target_id;

  const refreshBalances = async () => {
    if (
      !open ||
      !disbursementId ||
      !selectedAgreementProjectId ||
      !selectedLotId
    )
      return;
    const request = ++requestRef.current;
    setLoadingBalance(true);
    setBalanceError("");
    setProjectBalance(null);
    setDisbursementBalance(null);
    setLotBalance(null);
    try {
      const [projectResponse, disbursementResponse, lotResponse] =
        await Promise.all([
          loadAgreementProjectBalance(selectedAgreementProjectId),
          loadDisbursementBalance(disbursementId),
          loadLotUnallocated(selectedLotId),
        ]);
      if (request !== requestRef.current) return;
      const projectResult = unwrap(projectResponse);
      const disbursementResult = unwrap(disbursementResponse);
      const lotResult = unwrap(lotResponse);
      if (
        toCents(projectResult?.balance_summary?.unallocated_balance) === null ||
        toCents(disbursementResult?.remaining_balance) === null ||
        toCents(lotResult?.unallocated_amount) === null
      ) {
        throw new Error("Invalid balance response from the server.");
      }
      if (
        projectResult?.id &&
        String(projectResult.id) !== String(selectedAgreementProjectId)
      ) {
        throw new Error("Agreement project balance response mismatch.");
      }
      if (
        disbursementResult?.disbursement_id &&
        String(disbursementResult.disbursement_id) !== String(disbursementId)
      ) {
        throw new Error("Disbursement balance response mismatch.");
      }
      if (String(lotResult?.lot_id || "") !== String(selectedLotId)) {
        throw new Error("Lot balance response mismatch.");
      }
      setProjectBalance(projectResult);
      setDisbursementBalance(disbursementResult);
      setLotBalance(lotResult);
    } catch (error) {
      if (request === requestRef.current)
        setBalanceError(getErrorMessage(error));
    } finally {
      if (request === requestRef.current) setLoadingBalance(false);
    }
  };

  useEffect(() => {
    if (!open || !selectedAgreementProjectId || !selectedLotId) {
      requestRef.current += 1;
      setTimeout(() => {
        setProjectBalance(null);
        setDisbursementBalance(null);
        setLotBalance(null);
        setBalanceError("");
        setLoadingBalance(false);
      }, 0);

      return;
    }
    setTimeout(() => {
      refreshBalances();
    }, 0);
    return () => {
      requestRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectedAgreementProjectId, selectedLotId, disbursementId]);

  const requested = toCents(formik.values.amount);
  const exceedsBalance =
    maximumCents !== null && requested !== null && requested > maximumCents;
  const afterAllocation =
    maximumCents !== null &&
    requested !== null &&
    requested > 0n &&
    requested <= maximumCents
      ? maximumCents - requested
      : null;
  const canSave =
    Boolean(disbursementId && agreementId && selectedProjectId) &&
    !formik.isSubmitting &&
    !loadingOptions &&
    !loadingLots &&
    !loadingBalance &&
    !optionsError &&
    !lotsError &&
    !balanceError &&
    maximumCents !== null &&
    maximumCents > 0n &&
    requested !== null &&
    requested > 0n &&
    !exceedsBalance &&
    Boolean(formik.values.agreement_project) &&
    Boolean(formik.values.target_id) &&
    !loadingBalance &&
    lots.some((lot) => String(lot.id) === String(formik.values.target_id));

  const handleCancel = () => {
    if (formik.isSubmitting) return;
    formik.resetForm();
    setSelectedAgreementProjectId("");
    setProjectBalance(null);
    setDisbursementBalance(null);
    setLotBalance(null);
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
          <p>
            Allocate funds from this disbursement to an approved agreement
            project lot.
          </p>
        </div>
      </div>
      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          {(!disbursementId || !agreementId) && (
            <Alert
              type="error"
              showIcon
              message="Missing disbursement or agreement ID"
            />
          )}
          {optionsError && (
            <Alert
              type="error"
              showIcon
              message="Unable to load agreement projects"
              description={optionsError}
              className="rea-agreement-project-modal__notice"
            />
          )}
          {lotsError && (
            <Alert
              type="error"
              showIcon
              message="Unable to load project lots"
              description={lotsError}
              className="rea-agreement-project-modal__notice"
            />
          )}

          {fieldRow(
            "Agreement Project",
            "Select the approved project receiving this allocation.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select agreement project"
                loading={loadingOptions}
                disabled={loadingOptions || formik.isSubmitting || !agreementId}
                options={agreementProjects
                  .filter(
                    (item) =>
                      String(item.status || "").toLowerCase() === "approved",
                  )
                  .map((item) => ({
                    value: String(item.id),
                    label: `${toUpperCase(item?.project__code)} `,
                  }))}
                value={formik.values.agreement_project || undefined}
                onChange={(value) => {
                  const id = value || "";
                  formik.setFieldValue("agreement_project", id);
                  formik.setFieldValue("target_id", "");
                  formik.setFieldValue("amount", "");
                  setSelectedAgreementProjectId(id);
                  setProjectBalance(null);
                  setDisbursementBalance(null);
                  setLotBalance(null);
                }}
                status={
                  formik.touched.agreement_project &&
                  formik.errors.agreement_project
                    ? "error"
                    : undefined
                }
              />
              {fieldError("agreement_project")}
            </>,
            true,
          )}

          {selectedAgreementProjectId && selectedLotId && (
            <div className="rea-agreement-project-modal__balance">
              <div className="rea-agreement-project-modal__balance-top">
                <span>
                  <WalletOutlined /> Available Funding Balances
                </span>
                <Button
                  type="text"
                  size="small"
                  icon={<ReloadOutlined />}
                  loading={loadingBalance}
                  disabled={formik.isSubmitting}
                  onClick={refreshBalances}
                >
                  Refresh
                </Button>
              </div>
              {loadingBalance ? (
                <Spin size="small" />
              ) : (
                <>
                  <strong className="rea-agreement-project-modal__balance-value">
                    {formatMoney(
                      projectBalance?.balance_summary?.unallocated_balance,
                      currency,
                    )}
                  </strong>
                  <div className="rea-agreement-project-modal__balance-details">
                    <span>
                      Committed:{" "}
                      <b>
                        {formatMoney(
                          projectBalance?.balance_summary?.committed_amount,
                          currency,
                        )}
                      </b>
                    </span>
                    <span>
                      Allocated:{" "}
                      <b>
                        {formatMoney(
                          projectBalance?.balance_summary?.allocated_amount,
                          currency,
                        )}
                      </b>
                    </span>
                    <span>
                      Disbursement remaining:{" "}
                      <b>
                        {formatMoney(
                          disbursementBalance?.remaining_balance,
                          currency,
                        )}
                      </b>
                    </span>
                    <span>
                      Lot unallocated:{" "}
                      <b>
                        {formatMoney(lotBalance?.unallocated_amount, currency)}
                      </b>
                    </span>
                    <span>
                      Lot baseline budget:{" "}
                      <b>
                        {formatMoney(lotBalance?.baseline_budget, currency)}
                      </b>
                    </span>
                    <span>
                      Lot allocated:{" "}
                      <b>
                        {formatMoney(lotBalance?.total_allocated, currency)}
                      </b>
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
              message="Unable to verify funding balances"
              description={balanceError}
              className="rea-agreement-project-modal__notice"
            />
          )}

          {fieldRow(
            "Allocation Type",
            "Choose the allocation target type.",
            <Radio.Group value={formik.values.target_type} disabled>
              <Radio value="lot">Lot</Radio>
              <Radio value="variation" disabled>
                Scope Variation
              </Radio>
            </Radio.Group>,
            true,
          )}

          {fieldRow(
            "Lot",
            "Select a lot belonging to the chosen agreement project.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select project lot"
                loading={loadingLots}
                disabled={
                  !selectedProjectId || loadingLots || formik.isSubmitting
                }
                options={lots.map((item) => ({
                  value: String(item.id),
                  label: toSmartTitleCase(
                    item.name || item.code || String(item.id),
                  ),
                }))}
                value={formik.values.target_id || undefined}
                onChange={(value) => {
                  formik.setFieldValue("target_id", value || "");
                  formik.setFieldValue("amount", "");
                  setLotBalance(null);
                }}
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
            "Cannot exceed the disbursement, agreement project, or lot available balance.",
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
                  !selectedAgreementProjectId ||
                  !selectedLotId ||
                  loadingBalance ||
                  maximumCents === null ||
                  maximumCents <= 0n ||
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
                  Maximum available (lowest of all three):{" "}
                  <strong>{formatMoney(maximumCents, currency)}</strong>
                </span>
                <Button
                  type="link"
                  size="small"
                  disabled={
                    maximumCents === null ||
                    maximumCents <= 0n ||
                    formik.isSubmitting
                  }
                  onClick={() =>
                    formik.setFieldValue("amount", centsAsString(maximumCents))
                  }
                >
                  Use Max
                </Button>
              </div>
              {exceedsBalance ? (
                <div className="rea-name-modal__error">
                  Amount exceeds the available funding balance.
                </div>
              ) : (
                fieldError("amount")
              )}
              {afterAllocation !== null && (
                <div className="rea-agreement-project-modal__remaining">
                  Remaining usable funds after allocation:{" "}
                  <strong>{formatMoney(afterAllocation, currency)}</strong>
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
