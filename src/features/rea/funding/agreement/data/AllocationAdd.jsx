"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  loadDisbursementAll,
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
const minimum = (...values) => values.reduce((a, b) => (a < b ? a : b));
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
const projectIdOf = (item) => {
  if (!item) return "";
  return String(
    item.project__id ||
      item.project_id ||
      item.project?.id ||
      (typeof item.project === "string" ? item.project : "") ||
      "",
  );
};
const agreementIdOf = (item) =>
  String(
    item?.agreement_id || item?.agreement__id || item?.agreement?.id || "",
  );

// Both list endpoints must return the agreement UUID for reliable client filtering.
// A human-readable agreement reference is not sufficient for this comparison.
const matchesAgreement = (item, agreementId) =>
  Boolean(agreementIdOf(item)) && agreementIdOf(item) === String(agreementId);
// Agreement-project endpoint is already scoped server-side by agreement_id.
const projectMatchesAgreement = (item, agreementId) =>
  !agreementIdOf(item) || matchesAgreement(item, agreementId);

const validateBalanceResponses = ({ project, disbursement, lot, ids }) => {
  if (String(project?.id || "") !== String(ids.agreementProject))
    throw new Error("Agreement project balance response mismatch.");
  if (String(disbursement?.disbursement_id || "") !== String(ids.disbursement))
    throw new Error("Disbursement balance response mismatch.");
  if (String(lot?.lot_id || "") !== String(ids.lot))
    throw new Error("Lot balance response mismatch.");

  const projectCents = toCents(project?.balance_summary?.unallocated_balance);
  const disbursementCents = toCents(disbursement?.remaining_balance);
  const lotCents = toCents(lot?.unallocated_amount);
  if ([projectCents, disbursementCents, lotCents].some((v) => v === null))
    throw new Error("Unable to verify all three funding balances.");

  return minimum(projectCents, disbursementCents, lotCents);
};

export const AllocationAddModal = ({ open = false, onClose, agreementId }) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [agreementProjects, setAgreementProjects] = useState([]);
  const [disbursements, setDisbursements] = useState([]);
  const [lots, setLots] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [lotsLoading, setLotsLoading] = useState(false);
  const [lotsError, setLotsError] = useState("");
  const [balanceState, setBalanceState] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const [balanceVersion, setBalanceVersion] = useState(0);

  const validationSchema = useMemo(
    () =>
      Yup.object({
        disbursement: Yup.string().required("Select a disbursement."),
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
          }),
        allocation_date: Yup.string().nullable(),
        remarks: Yup.string()
          .trim()
          .max(255, "Maximum 255 characters allowed."),
      }),
    [],
  );

  const formik = useFormik({
    initialValues: {
      disbursement: "",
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
      if (!agreementId) {
        showError("Missing agreement", "Funding agreement ID is required.");
        return;
      }
      const selectedDisbursement = disbursements.find(
        (item) => String(item.id) === String(values.disbursement),
      );
      const selectedAgreementProject = agreementProjects.find(
        (item) => String(item.id) === String(values.agreement_project),
      );
      if (
        !selectedDisbursement ||
        !matchesAgreement(selectedDisbursement, agreementId) ||
        String(selectedDisbursement.status || "").toLowerCase() !== "received"
      ) {
        helpers.setFieldError(
          "disbursement",
          "Select a received disbursement for this agreement.",
        );
        return;
      }
      if (
        !selectedAgreementProject ||
        !projectMatchesAgreement(selectedAgreementProject, agreementId) ||
        String(selectedAgreementProject.status || "").toLowerCase() !==
          "approved"
      ) {
        helpers.setFieldError(
          "agreement_project",
          "Select an approved project for this agreement.",
        );
        return;
      }
      const selectedProjectId = projectIdOf(selectedAgreementProject);
      if (
        !selectedProjectId ||
        !lots.some((item) => String(item.id) === String(values.target_id))
      ) {
        helpers.setFieldError(
          "target_id",
          "Select a lot belonging to the chosen project.",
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
          "Rechecking disbursement, agreement project and lot balances.",
      });
      try {
        const [projectResponse, disbursementResponse, lotResponse] =
          await Promise.all([
            loadAgreementProjectBalance(values.agreement_project),
            loadDisbursementBalance(values.disbursement),
            loadLotUnallocated(values.target_id),
          ]);
        const project = unwrap(projectResponse);
        const disbursement = unwrap(disbursementResponse);
        const lot = unwrap(lotResponse);
        const ids = {
          agreementProject: values.agreement_project,
          disbursement: values.disbursement,
          lot: values.target_id,
        };
        const latestMaximum = validateBalanceResponses({
          project,
          disbursement,
          lot,
          ids,
        });
        setBalanceState({ project, disbursement, lot, ids });
        setBalanceError("");
        const currency = disbursement?.currency || project?.currency || "TZS";
        if (latestMaximum <= 0n || requested > latestMaximum) {
          const message = `Maximum available is ${formatMoney(latestMaximum, currency)}.`;
          helpers.setFieldTouched("amount", true, false);
          helpers.setFieldError("amount", message);
          showError("Insufficient funding balance", message);
          return;
        }

        await createAllocation({
          agreement_project: values.agreement_project,
          disbursement: values.disbursement,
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
        setBalanceState(null);
        onClose?.(true);
      } catch (error) {
        showError("Unable to Create Allocation", getErrorMessage(error));
      } finally {
        hideLoading();
      }
    },
  });

  const selectedDisbursementId = formik.values.disbursement;
  const selectedAgreementProjectId = formik.values.agreement_project;
  const selectedLotId = formik.values.target_id;
  const selectedAgreementProject = agreementProjects.find(
    (item) => String(item.id) === String(selectedAgreementProjectId),
  );
  const selectedProjectId = projectIdOf(selectedAgreementProject);

  // Fetch both lists when the modal opens. Filtering disbursements by agreement
  // is done locally because loadDisbursementAll accepts only a status parameter.
  useEffect(() => {
    if (!open || !agreementId) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setOptionsLoading(true);
      setOptionsError("");
      setAgreementProjects([]);
      setDisbursements([]);
      try {
        const [projectsResponse, disbursementsResponse] = await Promise.all([
          loadAgreementProjectAll({ status: "approved", agreementId }),
          loadDisbursementAll({ status: "received" }),
        ]);
        if (!active) return;
        setAgreementProjects(
          rowsOf(projectsResponse).filter(
            (item) =>
              projectMatchesAgreement(item, agreementId) &&
              String(item.status || "").toLowerCase() === "approved",
          ),
        );

        setDisbursements(
          rowsOf(disbursementsResponse).filter(
            (item) =>
              matchesAgreement(item, agreementId) &&
              String(item.status || "").toLowerCase() === "received",
          ),
        );
      } catch (error) {
        if (active) setOptionsError(getErrorMessage(error));
      } finally {
        if (active) setOptionsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, agreementId]);

  // Reload lots whenever the agreement-project selection changes, even when
  // two agreement-project records refer to the same underlying project.
  useEffect(() => {
    if (!open || !selectedProjectId || !selectedAgreementProjectId) return;

    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;
      setLotsLoading(true);
      setLotsError("");
      setLots([]);

      try {
        const response = await loadLotAll(selectedProjectId);
        if (!active) return;
        setLots(rowsOf(response));
      } catch (error) {
        if (!active) return;
        setLots([]);
        setLotsError(getErrorMessage(error));
      } finally {
        if (active) setLotsLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [open, selectedAgreementProjectId, selectedProjectId]);

  // Balance snapshot is tied to the exact three selected IDs. Even if a previous
  // request completes after a selection changes, that snapshot is never usable.
  const balanceIds = useMemo(
    () => ({
      agreementProject: selectedAgreementProjectId,
      disbursement: selectedDisbursementId,
      lot: selectedLotId,
    }),
    [selectedAgreementProjectId, selectedDisbursementId, selectedLotId],
  );
  const balanceKey = `${balanceIds.disbursement}:${balanceIds.agreementProject}:${balanceIds.lot}`;

  useEffect(() => {
    if (
      !open ||
      !balanceIds.disbursement ||
      !balanceIds.agreementProject ||
      !balanceIds.lot
    )
      return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setBalanceLoading(true);
      setBalanceError("");
      setBalanceState(null);
      try {
        const [projectResponse, disbursementResponse, lotResponse] =
          await Promise.all([
            loadAgreementProjectBalance(balanceIds.agreementProject),
            loadDisbursementBalance(balanceIds.disbursement),
            loadLotUnallocated(balanceIds.lot),
          ]);
        if (!active) return;
        const project = unwrap(projectResponse);
        const disbursement = unwrap(disbursementResponse);
        const lot = unwrap(lotResponse);
        validateBalanceResponses({
          project,
          disbursement,
          lot,
          ids: balanceIds,
        });
        setBalanceState({ project, disbursement, lot, ids: balanceIds });
      } catch (error) {
        if (active) setBalanceError(getErrorMessage(error));
      } finally {
        if (active) setBalanceLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, balanceIds, balanceVersion]);

  const balanceMatches =
    balanceState?.ids?.agreementProject === balanceIds.agreementProject &&
    balanceState?.ids?.disbursement === balanceIds.disbursement &&
    balanceState?.ids?.lot === balanceIds.lot;
  const projectBalance = balanceMatches ? balanceState.project : null;
  const disbursementBalance = balanceMatches ? balanceState.disbursement : null;
  const lotBalance = balanceMatches ? balanceState.lot : null;
  const projectCents = toCents(
    projectBalance?.balance_summary?.unallocated_balance,
  );
  const disbursementCents = toCents(disbursementBalance?.remaining_balance);
  const lotCents = toCents(lotBalance?.unallocated_amount);
  const maximumCents = [projectCents, disbursementCents, lotCents].some(
    (value) => value === null,
  )
    ? null
    : minimum(projectCents, disbursementCents, lotCents);
  const currency =
    disbursementBalance?.currency || projectBalance?.currency || "TZS";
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
  const balanceReady =
    balanceMatches && !balanceLoading && !balanceError && maximumCents !== null;
  const canSave =
    Boolean(
      open &&
      agreementId &&
      selectedProjectId &&
      selectedDisbursementId &&
      selectedLotId,
    ) &&
    !formik.isSubmitting &&
    !optionsLoading &&
    !lotsLoading &&
    !balanceLoading &&
    !optionsError &&
    !lotsError &&
    !balanceError &&
    balanceReady &&
    maximumCents > 0n &&
    requested !== null &&
    requested > 0n &&
    !exceedsBalance &&
    lots.some((item) => String(item.id) === String(selectedLotId));

  const handleCancel = () => {
    if (formik.isSubmitting) return;
    formik.resetForm();
    setLots([]);
    setBalanceState(null);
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
          <p>
            Allocate funds from a received agreement disbursement to an approved
            agreement project lot.
          </p>
        </div>
      </div>
      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          {!agreementId && (
            <Alert type="error" showIcon title="Missing funding agreement ID" />
          )}
          {optionsError && (
            <Alert
              type="error"
              showIcon
              title="Unable to load funding options"
              description={optionsError}
              className="rea-agreement-project-modal__notice"
            />
          )}
          {lotsError && (
            <Alert
              type="error"
              showIcon
              title="Unable to load project lots"
              description={lotsError}
              className="rea-agreement-project-modal__notice"
            />
          )}

          {fieldRow(
            "Disbursement",
            "Select a received disbursement belonging to this agreement.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select disbursement"
                loading={optionsLoading}
                disabled={optionsLoading || formik.isSubmitting || !agreementId}
                options={disbursements.map((item) => ({
                  value: String(item.id),
                  label: toUpperCase(
                    item.reference_number || item.code || String(item.id),
                  ),
                }))}
                value={selectedDisbursementId || undefined}
                onChange={(value) => {
                  formik.setFieldValue("disbursement", value || "");
                  formik.setFieldValue("amount", "");
                  setBalanceState(null);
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

          {fieldRow(
            "Agreement Project",
            "Select an approved project under this agreement.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select agreement project"
                loading={optionsLoading}
                disabled={optionsLoading || formik.isSubmitting || !agreementId}
                options={agreementProjects.map((item) => ({
                  value: String(item.id),
                  label: toUpperCase(
                    item.project__code ||
                      item.project?.code ||
                      item.project__name ||
                      item.project?.name ||
                      String(item.id),
                  ),
                }))}
                value={selectedAgreementProjectId || undefined}
                onChange={(value) => {
                  formik.setFieldValue("agreement_project", value || "");
                  formik.setFieldValue("target_id", "");
                  formik.setFieldValue("amount", "");
                  setLots([]);
                  setLotsError("");
                  setBalanceState(null);
                  setBalanceError("");
                }}
                onBlur={() => formik.setFieldTouched("agreement_project", true)}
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

          {fieldRow(
            "Allocation Type",
            "Choose the allocation target type.",
            <Radio.Group value="lot" disabled>
              <Radio value="lot">Lot</Radio>
              <Radio value="variation" disabled>
                Scope Variation
              </Radio>
            </Radio.Group>,
            true,
          )}

          {fieldRow(
            "Lot",
            "Lots are loaded from the selected agreement project's project.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select project lot"
                loading={lotsLoading}
                disabled={
                  !selectedProjectId || lotsLoading || formik.isSubmitting
                }
                options={lots.map((item) => ({
                  value: String(item.id),
                  label: toSmartTitleCase(
                    item.name || item.code || String(item.id),
                  ),
                }))}
                value={selectedLotId || undefined}
                onChange={(value) => {
                  formik.setFieldValue("target_id", value || "");
                  formik.setFieldValue("amount", "");
                  setBalanceState(null);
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

          {selectedDisbursementId &&
            selectedAgreementProjectId &&
            selectedLotId && (
              <div className="rea-agreement-project-modal__balance">
                <div className="rea-agreement-project-modal__balance-top">
                  <span>
                    <WalletOutlined /> Available Funding Balances
                  </span>
                  <Button
                    type="text"
                    size="small"
                    icon={<ReloadOutlined />}
                    loading={balanceLoading}
                    disabled={formik.isSubmitting}
                    onClick={() => {
                      setBalanceState(null);
                      setBalanceVersion((version) => version + 1);
                    }}
                  >
                    Refresh
                  </Button>
                </div>
                {balanceLoading || !balanceReady ? (
                  <Spin size="small" spinning={balanceLoading} />
                ) : (
                  <>
                    <strong className="rea-agreement-project-modal__balance-value">
                      {formatMoney(maximumCents, currency)}
                    </strong>
                    <div className="rea-agreement-project-modal__balance-details">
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
                        Agreement project unallocated:{" "}
                        <b>
                          {formatMoney(
                            projectBalance?.balance_summary
                              ?.unallocated_balance,
                            currency,
                          )}
                        </b>
                      </span>
                      <span>
                        Lot unallocated:{" "}
                        <b>
                          {formatMoney(
                            lotBalance?.unallocated_amount,
                            currency,
                          )}
                        </b>
                      </span>
                      <span>
                        Project committed:{" "}
                        <b>
                          {formatMoney(
                            projectBalance?.balance_summary?.committed_amount,
                            currency,
                          )}
                        </b>
                      </span>
                      <span>
                        Project allocated:{" "}
                        <b>
                          {formatMoney(
                            projectBalance?.balance_summary?.allocated_amount,
                            currency,
                          )}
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
              title="Unable to verify funding balances"
              description={balanceError}
              className="rea-agreement-project-modal__notice"
            />
          )}
          {balanceReady && maximumCents <= 0n && (
            <Alert
              type="warning"
              showIcon
              title="No funds available"
              description="At least one selected funding source has no remaining balance."
              className="rea-agreement-project-modal__notice"
            />
          )}

          {fieldRow(
            "Amount",
            "Cannot exceed the disbursement, agreement project, or lot balance.",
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
                  !balanceReady || maximumCents <= 0n || formik.isSubmitting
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
                    !balanceReady || maximumCents <= 0n || formik.isSubmitting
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
