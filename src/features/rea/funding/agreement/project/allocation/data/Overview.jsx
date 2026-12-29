"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Modal,
  Radio,
  Select,
  Skeleton,
} from "antd";
import { ReloadOutlined, WalletOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";

import RecordDetail from "@/components/common/RecordDetail";
import NumberInput from "@/components/common/NumberInput";
import useNotification from "@/hooks/useNotification";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import {
  loadAllocationDetail,
  loadDisbursementAll,
  loadDisbursementBalance,
  loadAgreementProjectBalance,
  updateAllocation,
  updateAllocationStatus,
} from "@/services/fundingService";
import { loadLotAll, loadLotUnallocated } from "@/services/planningService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import "@/styles/digital/funnding/agreementoverview.scss";

const unwrap = (response) => response?.data ?? response;
const rowsOf = (response) => {
  const data = unwrap(response);
  return Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : [];
};
const objectId = (value) =>
  value && typeof value === "object" ? String(value.id || "") : "";
const idOrBlank = (value) => objectId(value) || "";
const toCents = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const input = String(value).replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) return null;
  const [whole, fraction = ""] = input.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};
const amountString = (value) =>
  value === null
    ? ""
    : `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
const money = (value, currency = "TZS") => {
  const amount = typeof value === "bigint" ? value : toCents(value);
  if (amount === null) return "—";
  const absolute = amount < 0n ? -amount : amount;
  return `${amount < 0n ? "-" : ""}${currency} ${(absolute / 100n).toLocaleString("en-US")}.${String(absolute % 100n).padStart(2, "0")}`;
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

// These transitions must match the permissions and workflow enforced by Django.
const STATUS_ACTIONS = {
  draft: ["submit", "cancel"],
  submitted: ["approve", "reject", "cancel"],
  rejected: ["submit", "cancel"],
  approved: [],
  cancelled: [],
};
const ACTIONS = {
  submit: {
    label: "Submit",
    title: "Submit allocation?",
    description: "Submit this allocation for review.",
    status: "submitted",
  },
  approve: {
    label: "Approve",
    title: "Approve allocation?",
    description: "Approve this funding allocation.",
    status: "approved",
  },
  reject: {
    label: "Reject",
    title: "Reject allocation?",
    description: "Reject this submitted allocation.",
    status: "rejected",
    danger: true,
  },
  cancel: {
    label: "Cancel Allocation",
    title: "Cancel allocation?",
    description: "Cancel this funding allocation.",
    status: "cancelled",
    danger: true,
  },
};

export function AllocationOverviewTab({
  allocationId,
  agreementId,
  agreementProjectId,
  projectId,
}) {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [disbursements, setDisbursements] = useState([]);
  const [lots, setLots] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState("");
  const [balance, setBalance] = useState(null);
  const [agreementProjectBalance, setAgreementProjectBalance] = useState(null);
  const [lotBalance, setLotBalance] = useState(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const balanceRequest = useRef(0);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!allocationId) {
        setData(null);
        setLoading(false);
        return null;
      }
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const result = unwrap(await loadAllocationDetail(allocationId));
        setData(result);
        return result;
      } catch (error) {
        if (!silent) setData(null);
        showError("Unable to load allocation", getErrorMessage(error));
        throw error;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [allocationId, showError],
  );

  useEffect(() => {
    setTimeout(() => {
      fetchDetail().catch(() => {});
    }, 0);
  }, [fetchDetail]);

  // The serializer exposes display strings AND separate identifiers.
  // Never use data.disbursement, data.lot or data.project as an ID when strings.
  const currentDisbursementId = String(
    data?.disbursement_id || objectId(data?.disbursement) || "",
  );
  const currentLotId = String(data?.lot_id || objectId(data?.lot) || "");
  const currentVariationId = String(
    data?.scope_variation_id || objectId(data?.scope_variation) || "",
  );
  const hasVariation = Boolean(
    currentVariationId || data?.variation || data?.scope_variation,
  );
  const currentType = hasVariation ? "variation" : "lot";
  const resolvedProjectId = String(
    projectId ||
      data?.project_id ||
      objectId(data?.project) ||
      data?.agreement_project?.project_id ||
      objectId(data?.agreement_project?.project) ||
      "",
  );

  // Prefer the actual allocation's agreement-project ID. The route prop is
  // a fallback; the detail serializer should expose agreement_project_id.
  const currentAgreementProjectId = String(
    data?.agreement_project_id ||
      objectId(data?.agreement_project) ||
      (typeof data?.agreement_project === "string" &&
      /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(data.agreement_project)
        ? data.agreement_project
        : "") ||
      agreementProjectId ||
      "",
  );

  const currency =
    balance?.currency ||
    agreementProjectBalance?.currency ||
    data?.currency ||
    "TZS";
  const status = String(data?.status || "").toLowerCase();
  const editable = status === "draft" || status === "rejected";

  useEffect(() => {
    if (!editing) return;
    let active = true;
    setTimeout(() => {
      setLoadingOptions(true);
      setOptionsError("");
    }, 0);
    Promise.all([
      loadDisbursementAll({ status: "received" }),
      resolvedProjectId ? loadLotAll(resolvedProjectId) : Promise.resolve([]),
    ])
      .then(([disbursementResponse, lotResponse]) => {
        if (!active) return;
        setDisbursements(rowsOf(disbursementResponse));
        setLots(rowsOf(lotResponse));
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
  }, [editing, resolvedProjectId]);

  // IMPORTANT: Only add back the old allocation when Django's balance
  // endpoint already includes it in allocated_amount/total_allocated.
  // Match these statuses to ALL THREE backend balance implementations.
  const RESERVED_ALLOCATION_STATUSES = ["draft", "submitted", "approved"];
  const existingReserved = RESERVED_ALLOCATION_STATUSES.includes(status);
  const oldAmountCents = toCents(data?.amount) || 0n;

  const calculateMaximum = (
    disbursementData,
    projectData,
    lotData,
    selectedDisbursementId,
    selectedLotId,
  ) => {
    const d = toCents(disbursementData?.remaining_balance);
    const p = toCents(projectData?.balance_summary?.unallocated_balance);
    const l = toCents(lotData?.unallocated_amount);
    if (d === null || p === null || l === null) return null;
    const credit = existingReserved ? oldAmountCents : 0n;
    const disbursementLimit =
      d +
      (String(selectedDisbursementId) === currentDisbursementId ? credit : 0n);
    const projectLimit = p + credit;
    const lotLimit = l + (String(selectedLotId) === currentLotId ? credit : 0n);
    return [disbursementLimit, projectLimit, lotLimit].reduce(
      (minimum, amount) => (amount < minimum ? amount : minimum),
    );
  };

  // Keep balance selection independent of Formik initialization so validation
  // and balance requests can reference the selected IDs safely.
  const [selectedDisbursementId, setSelectedDisbursementId] = useState("");
  const [selectedLotId, setSelectedLotId] = useState("");
  useEffect(() => {
    setTimeout(() => {
      setSelectedDisbursementId(currentDisbursementId);
      setSelectedLotId(currentLotId);
    }, 0);
  }, [currentDisbursementId, currentLotId]);

  const maxEditable = calculateMaximum(
    balance,
    agreementProjectBalance,
    lotBalance,
    selectedDisbursementId,
    selectedLotId,
  );

  const validationSchema = useMemo(
    () =>
      Yup.object({
        disbursement: Yup.string().required("Select a received disbursement."),
        target_type: Yup.string().oneOf(["lot", "variation"]).required(),
        target_id: Yup.string().required("Select an allocation target."),
        amount: Yup.mixed()
          .required("Allocation amount is required.")
          .test(
            "format",
            "Enter a valid amount with up to two decimal places.",
            (value) => toCents(value) !== null,
          )
          .test("positive", "Amount must be greater than zero.", (value) => {
            const n = toCents(value);
            return n === null || n > 0n;
          })
          .test(
            "balance",
            "Amount exceeds the available disbursement, agreement project, or lot balance.",
            (value) => {
              const n = toCents(value);
              const maximum = calculateMaximum(
                balance,
                agreementProjectBalance,
                lotBalance,
                selectedDisbursementId,
                selectedLotId,
              );
              return n === null || (maximum !== null && n <= maximum);
            },
          ),
        allocation_date: Yup.string().nullable(),
        remarks: Yup.string()
          .trim()
          .max(255, "Maximum 255 characters allowed."),
      }),
    [
      balance,
      agreementProjectBalance,
      lotBalance,
      selectedDisbursementId,
      selectedLotId,
      data,
    ],
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      disbursement: currentDisbursementId,
      target_type: currentType,
      target_id: hasVariation ? currentVariationId : currentLotId,
      amount: data?.amount ?? "",
      allocation_date: data?.allocation_date || null,
      remarks: data?.remarks || "",
    },
    validationSchema,
    onSubmit: async (values, helpers) => {
      if (!editable) return;
      if (!currentDisbursementId) {
        helpers.setFieldError(
          "disbursement",
          "Disbursement ID is missing from the detail response.",
        );
        return;
      }
      if (values.target_type === "variation" && !currentVariationId) {
        helpers.setFieldError(
          "target_id",
          "Scope variation selection is not available yet.",
        );
        return;
      }
      if (values.target_type === "lot" && !values.target_id) return;

      const requested = toCents(values.amount);
      const oldAmount = toCents(data?.amount);
      const same = String(values.disbursement) === currentDisbursementId;
      const changes = {};
      if (!same) changes.disbursement = values.disbursement;
      if (
        values.target_type === "lot" &&
        String(values.target_id) !== currentLotId
      ) {
        changes.lot = values.target_id;
        changes.scope_variation = null;
      }
      if (requested !== oldAmount) changes.amount = amountString(requested);
      if ((values.allocation_date || null) !== (data?.allocation_date || null))
        changes.allocation_date = values.allocation_date || null;
      if (values.remarks.trim() !== String(data?.remarks || "").trim())
        changes.remarks = values.remarks.trim();
      if (!Object.keys(changes).length) {
        setEditing(false);
        return;
      }

      showLoading({
        title: "Updating Funding Allocation",
        description: "Checking the disbursement balance and saving changes.",
      });
      try {
        if (!currentAgreementProjectId || values.target_type !== "lot") {
          throw new Error(
            "A valid agreement_project_id and lot are required to verify all balances.",
          );
        }
        const [disbursementResponse, projectResponse, lotResponse] =
          await Promise.all([
            loadDisbursementBalance(values.disbursement),
            loadAgreementProjectBalance(currentAgreementProjectId),
            loadLotUnallocated(values.target_id),
          ]);
        const latest = unwrap(disbursementResponse);
        const latestProject = unwrap(projectResponse);
        const latestLot = unwrap(lotResponse);
        if (
          latest?.disbursement_id &&
          String(latest.disbursement_id) !== String(values.disbursement)
        )
          throw new Error("Disbursement balance response mismatch.");
        if (
          latestProject?.id &&
          String(latestProject.id) !== currentAgreementProjectId
        )
          throw new Error("Agreement project balance response mismatch.");
        if (
          latestLot?.lot_id &&
          String(latestLot.lot_id) !== String(values.target_id)
        )
          throw new Error("Lot balance response mismatch.");
        const maximum = calculateMaximum(
          latest,
          latestProject,
          latestLot,
          values.disbursement,
          values.target_id,
        );
        setBalance(latest);
        setAgreementProjectBalance(latestProject);
        setLotBalance(latestLot);
        if (
          maximum === null ||
          requested === null ||
          requested <= 0n ||
          requested > maximum
        ) {
          const message = `Maximum editable amount is ${money(maximum, latest?.currency || currency)}.`;
          helpers.setFieldTouched("amount", true, false);
          helpers.setFieldError("amount", message);
          showError("Insufficient funding balance", message);
          return;
        }
        await updateAllocation(allocationId, changes);
        await fetchDetail({ silent: true });
        setEditing(false);
        showSuccess("Allocation Updated", "Changes saved successfully.");
      } catch (error) {
        showError("Unable to update allocation", getErrorMessage(error));
      } finally {
        hideLoading();
      }
    },
  });

  const refreshBalance = useCallback(async () => {
    if (
      !editing ||
      !selectedDisbursementId ||
      !selectedLotId ||
      !currentAgreementProjectId
    )
      return;
    const request = ++balanceRequest.current;
    setBalance(null);
    setAgreementProjectBalance(null);
    setLotBalance(null);
    setBalanceError("");
    setLoadingBalance(true);
    try {
      const [dResponse, pResponse, lResponse] = await Promise.all([
        loadDisbursementBalance(selectedDisbursementId),
        loadAgreementProjectBalance(currentAgreementProjectId),
        loadLotUnallocated(selectedLotId),
      ]);
      const d = unwrap(dResponse);
      const p = unwrap(pResponse);
      const l = unwrap(lResponse);
      if (
        toCents(d?.remaining_balance) === null ||
        toCents(p?.balance_summary?.unallocated_balance) === null ||
        toCents(l?.unallocated_amount) === null
      )
        throw new Error(
          "Invalid balance response. All three balances are required.",
        );
      if (
        d?.disbursement_id &&
        String(d.disbursement_id) !== selectedDisbursementId
      )
        throw new Error("Disbursement balance response mismatch.");
      if (p?.id && String(p.id) !== currentAgreementProjectId)
        throw new Error("Agreement project balance response mismatch.");
      if (l?.lot_id && String(l.lot_id) !== selectedLotId)
        throw new Error("Lot balance response mismatch.");
      if (request === balanceRequest.current) {
        setBalance(d);
        setAgreementProjectBalance(p);
        setLotBalance(l);
      }
    } catch (error) {
      if (request === balanceRequest.current)
        setBalanceError(getErrorMessage(error));
    } finally {
      if (request === balanceRequest.current) setLoadingBalance(false);
    }
  }, [
    editing,
    selectedDisbursementId,
    selectedLotId,
    currentAgreementProjectId,
  ]);

  useEffect(() => {
    if (
      !editing ||
      !selectedDisbursementId ||
      !selectedLotId ||
      !currentAgreementProjectId
    ) {
      balanceRequest.current += 1;
      setTimeout(() => {
        setBalance(null);
        setAgreementProjectBalance(null);
        setLotBalance(null);
        setBalanceError("");
        setLoadingBalance(false);
      }, 0);
      return;
    }
    setTimeout(() => {
      refreshBalance();
    }, 0);
    return () => {
      balanceRequest.current += 1;
    };
  }, [
    editing,
    selectedDisbursementId,
    selectedLotId,
    currentAgreementProjectId,
    refreshBalance,
  ]);

  const disbursementOptions = useMemo(() => {
    const options = disbursements
      .filter((item) => String(item.status || "").toLowerCase() === "received")
      .map((item) => ({
        value: String(item.id),
        label: toUpperCase(item.reference_number || String(item.id)),
      }));
    if (
      currentDisbursementId &&
      !options.some((item) => item.value === currentDisbursementId)
    ) {
      options.unshift({
        value: currentDisbursementId,
        label: toUpperCase(
          typeof data?.disbursement === "string"
            ? data.disbursement
            : data?.disbursement?.reference_number ||
                data?.disbursement_reference ||
                currentDisbursementId,
        ),
      });
    }
    return options;
  }, [disbursements, currentDisbursementId, data]);

  const lotOptions = useMemo(() => {
    const options = lots.map((item) => ({
      value: String(item.id),
      label: toSmartTitleCase(item.name || item.code || String(item.id)),
    }));
    if (currentLotId && !options.some((item) => item.value === currentLotId)) {
      options.unshift({
        value: currentLotId,
        label: toSmartTitleCase(
          typeof data?.lot === "string"
            ? data.lot
            : data?.lot?.name || data?.lot_name || currentLotId,
        ),
      });
    }
    return options;
  }, [lots, currentLotId, data]);

  const requested = toCents(formik.values.amount);
  const exceedsBalance =
    requested !== null && maxEditable !== null && requested > maxEditable;
  const balanceReady = !loadingBalance && !balanceError && maxEditable !== null;
  const afterEdit =
    balanceReady &&
    requested !== null &&
    requested > 0n &&
    requested <= maxEditable
      ? maxEditable - requested
      : null;
  const targetReady =
    formik.values.target_type === "lot"
      ? Boolean(formik.values.target_id && resolvedProjectId)
      : Boolean(
          currentVariationId && formik.values.target_id === currentVariationId,
        );
  const canSave =
    formik.dirty &&
    balanceReady &&
    !loadingOptions &&
    !optionsError &&
    Boolean(currentAgreementProjectId) &&
    Boolean(formik.values.disbursement) &&
    targetReady &&
    requested !== null &&
    requested > 0n &&
    !exceedsBalance &&
    !formik.isSubmitting;

  const handleEdit = () => {
    setEditing(true);
    setBalance(null);
    setAgreementProjectBalance(null);
    setLotBalance(null);
    setBalanceError("");
  };
  const handleCancel = () => {
    formik.resetForm();
    setSelectedDisbursementId(currentDisbursementId);
    setSelectedLotId(currentLotId);
    setEditing(false);
    setBalanceError("");
  };
  const allowedActions = STATUS_ACTIONS[status] || [];
  const actions = allowedActions.map((key) => ({
    key,
    ...ACTIONS[key],
    onClick: () => setPendingAction(key),
  }));

  const handleConfirmStatusAction = async () => {
    if (
      !pendingAction ||
      !allowedActions.includes(pendingAction) ||
      actionLoading
    )
      return;
    const nextStatus = ACTIONS[pendingAction].status;
    setActionLoading(true);
    showLoading({
      title: "Updating Allocation Status",
      description: "Please wait while the allocation status is updated.",
    });
    try {
      await updateAllocationStatus(allocationId, { status: nextStatus });
      await fetchDetail({ silent: true });
      setPendingAction(null);
      showSuccess(
        "Status Updated",
        `Allocation status changed to ${nextStatus}.`,
      );
    } catch (error) {
      showError("Unable to update allocation status", getErrorMessage(error));
    } finally {
      hideLoading();
      setActionLoading(false);
    }
  };

  if (loading && !data)
    return (
      <div className="rea-agreement-overview">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  if (!data)
    return (
      <div className="rea-agreement-overview__empty">
        <WalletOutlined />
        <h3>Allocation not available</h3>
        <p>Unable to display allocation information.</p>
        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={() => fetchDetail().catch(() => {})}
        >
          Try Again
        </Button>
      </div>
    );

  const disbursementLabel =
    typeof data.disbursement === "string"
      ? data.disbursement
      : data.disbursement?.reference_number || data.disbursement_reference;
  const lotLabel =
    typeof data.lot === "string" ? data.lot : data.lot?.name || data.lot_name;
  const variationLabel =
    data.variation ||
    (typeof data.scope_variation === "string"
      ? data.scope_variation
      : data.scope_variation?.reference_number);
  const projectLabel =
    typeof data.project === "string"
      ? data.project
      : data.project?.name ||
        data.project_name ||
        data.agreement_project?.project?.name;

  const fields = [
    {
      key: "reference_number",
      label: "Reference Number",
      value: toUpperCase(data.reference_number || ""),
    },
    {
      key: "agreement",
      label: "Funding Agreement",
      value: toUpperCase(
        data.agreement?.reference_number || data.agreement || "—",
      ),
    },
    {
      key: "disbursement",
      label: "Disbursement",
      value: toUpperCase(disbursementLabel || "—"),
    },
    {
      key: "project_code",
      label: "Project",
      value: toUpperCase(data.project_code || "—"),
    },
    {
      key: "target",
      label: hasVariation ? "Scope Variation" : "Lot",
      value: hasVariation
        ? toUpperCase(variationLabel || "—")
        : toSmartTitleCase(lotLabel || "—"),
    },
    {
      key: "allocation_date",
      label: "Allocation Date",
      value: data.allocation_date
        ? dayjs(data.allocation_date).format("MMM DD, YYYY")
        : "—",
    },
    {
      key: "amount",
      label: "Allocation Amount",
      value: money(data.amount, currency),
    },
    {
      key: "status",
      label: "Status",
      value: toSmartTitleCase(data.status || ""),
    },
    {
      key: "remarks",
      label: "Remarks",
      value: data.remarks || "—",
      fullWidth: true,
    },
  ];
  const errorFor = (name) =>
    formik.touched[name] && formik.errors[name] ? (
      <div className="rea-form__error">{formik.errors[name]}</div>
    ) : null;

  return (
    <div className="rea-agreement-overview">
      <RecordDetail
        recordName={toUpperCase(data.reference_number || "Funding Allocation")}
        recordType="Funding Allocation"
        recordId={data.id}
        status={data.status}
        icon={<WalletOutlined />}
        fields={fields}
        editing={editing}
        saving={formik.isSubmitting}
        hasChanges={canSave}
        onEdit={editable ? handleEdit : undefined}
        onCancel={handleCancel}
        onSave={() => {
          if (canSave) formik.submitForm();
        }}
        actions={actions}
        actionLoading={actionLoading || refreshing}
      >
        <form
          className="rea-record-detail__edit-form"
          onSubmit={formik.handleSubmit}
          noValidate
        >
          {optionsError && (
            <Alert
              type="error"
              showIcon
              message="Unable to load allocation options"
              description={optionsError}
              style={{ marginBottom: 16 }}
            />
          )}
          {!currentDisbursementId && (
            <Alert
              type="error"
              showIcon
              message="Missing disbursement ID"
              description="The allocation detail endpoint must return disbursement_id."
              style={{ marginBottom: 16 }}
            />
          )}
          <div className="row g-3">
            <div className="col-12 col-md-4">
              <label className="rea-record-detail__form-label">
                Disbursement <span>*</span>
              </label>
              <Select
                size="large"
                showSearch
                optionFilterProp="label"
                allowClear
                style={{ width: "100%" }}
                placeholder="Select received disbursement"
                loading={loadingOptions}
                disabled={
                  formik.isSubmitting ||
                  loadingOptions ||
                  !currentDisbursementId
                }
                options={disbursementOptions}
                value={formik.values.disbursement || undefined}
                onChange={(value) => {
                  formik.setFieldValue("disbursement", value || "");
                  setSelectedDisbursementId(value || "");
                  formik.setFieldValue("amount", "");
                  setBalance(null);
                  setAgreementProjectBalance(null);
                  setLotBalance(null);
                }}
                onBlur={() => formik.setFieldTouched("disbursement", true)}
                status={
                  formik.touched.disbursement && formik.errors.disbursement
                    ? "error"
                    : undefined
                }
              />
              {errorFor("disbursement")}
            </div>
            <div className="col-12 col-md-4">
              <label className="rea-record-detail__form-label">
                Allocation Date
              </label>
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
                placeholder="Optional for drafts"
              />
            </div>
            <div className="col-12 col-md-4">
              <label className="rea-record-detail__form-label">
                Allocation Type <span>*</span>
              </label>
              <div style={{ paddingTop: 9 }}>
                <Radio.Group
                  value={formik.values.target_type}
                  disabled={formik.isSubmitting || hasVariation}
                  onChange={(event) => {
                    formik.setFieldValue("target_type", event.target.value);
                    formik.setFieldValue("target_id", "");
                    setSelectedLotId("");
                  }}
                >
                  <Radio value="lot">Lot</Radio>
                  <Radio value="variation" disabled>
                    Scope Variation
                  </Radio>
                </Radio.Group>
              </div>
            </div>
            <div className="col-12 col-md-6">
              <label className="rea-record-detail__form-label">
                {formik.values.target_type === "lot"
                  ? "Lot"
                  : "Scope Variation"}{" "}
                <span>*</span>
              </label>
              {formik.values.target_type === "lot" ? (
                <Select
                  size="large"
                  showSearch
                  optionFilterProp="label"
                  allowClear
                  style={{ width: "100%" }}
                  placeholder="Select lot"
                  loading={loadingOptions}
                  disabled={
                    formik.isSubmitting ||
                    loadingOptions ||
                    !resolvedProjectId ||
                    !currentLotId
                  }
                  options={lotOptions}
                  value={formik.values.target_id || undefined}
                  onChange={(value) => {
                    formik.setFieldValue("target_id", value || "");
                    setSelectedLotId(value || "");
                    formik.setFieldValue("amount", "");
                  }}
                  onBlur={() => formik.setFieldTouched("target_id", true)}
                  status={
                    formik.touched.target_id && formik.errors.target_id
                      ? "error"
                      : undefined
                  }
                />
              ) : (
                <Input
                  size="large"
                  value={variationLabel || currentVariationId || "—"}
                  disabled
                />
              )}
              {!hasVariation && !currentLotId && (
                <div className="rea-form__error">
                  The detail endpoint must return lot_id to edit the target.
                </div>
              )}
              {!hasVariation && !resolvedProjectId && (
                <div className="rea-form__error">
                  {`Provide projectId to load this project's lots.`}
                </div>
              )}
              {errorFor("target_id")}
            </div>
            <div className="col-12 col-md-6">
              <label className="rea-record-detail__form-label">
                Allocation Amount <span>*</span>
              </label>
              <NumberInput
                name="amount"
                size="large"
                placeholder="Enter allocation amount"
                value={formik.values.amount}
                onChange={(value) => formik.setFieldValue("amount", value)}
                onBlur={() => formik.setFieldTouched("amount", true)}
                min={0}
                step={0.01}
                precision={2}
                disabled={formik.isSubmitting || !balanceReady}
                status={
                  exceedsBalance ||
                  (formik.touched.amount && formik.errors.amount)
                    ? "error"
                    : undefined
                }
              />
              <div className="rea-agreement-project-modal__amount-help">
                <span>
                  Maximum editable:{" "}
                  <strong>
                    {loadingBalance
                      ? "Checking..."
                      : money(maxEditable, currency)}
                  </strong>
                </span>
                <Button
                  type="link"
                  size="small"
                  disabled={
                    formik.isSubmitting || !balanceReady || maxEditable <= 0n
                  }
                  onClick={() =>
                    formik.setFieldValue("amount", amountString(maxEditable))
                  }
                >
                  Use Max
                </Button>
                <Button
                  type="link"
                  size="small"
                  icon={<ReloadOutlined />}
                  disabled={
                    !formik.values.disbursement ||
                    formik.isSubmitting ||
                    loadingBalance
                  }
                  onClick={refreshBalance}
                >
                  Refresh
                </Button>
              </div>
              {balanceError && (
                <Alert type="error" showIcon message={balanceError} />
              )}
              {!currentAgreementProjectId && (
                <Alert
                  type="error"
                  showIcon
                  message="Missing agreement_project_id in allocation detail."
                />
              )}
              {balanceReady && (
                <div className="rea-agreement-project-modal__remaining">
                  Disbursement remaining:{" "}
                  <strong>{money(balance?.remaining_balance, currency)}</strong>
                  {" · "}Agreement project unallocated:{" "}
                  <strong>
                    {money(
                      agreementProjectBalance?.balance_summary
                        ?.unallocated_balance,
                      currency,
                    )}
                  </strong>
                  {" · "}Lot unallocated:{" "}
                  <strong>
                    {money(lotBalance?.unallocated_amount, currency)}
                  </strong>
                </div>
              )}
              {exceedsBalance ? (
                <div className="rea-form__error">
                  Amount exceeds the available balance.
                </div>
              ) : (
                errorFor("amount")
              )}
            </div>
            <div className="col-12">
              <label className="rea-record-detail__form-label">Remarks</label>
              <Input.TextArea
                name="remarks"
                rows={3}
                maxLength={255}
                showCount
                value={formik.values.remarks}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
                placeholder="Enter allocation remarks"
              />
              {errorFor("remarks")}
            </div>
          </div>
        </form>
      </RecordDetail>
      <Modal
        open={Boolean(pendingAction)}
        centered
        width={500}
        title={pendingAction ? ACTIONS[pendingAction]?.title : ""}
        onCancel={() => {
          if (!actionLoading) setPendingAction(null);
        }}
        onOk={handleConfirmStatusAction}
        okText={pendingAction ? ACTIONS[pendingAction]?.label : "Confirm"}
        okButtonProps={{
          danger: Boolean(ACTIONS[pendingAction]?.danger),
          loading: actionLoading,
        }}
        cancelButtonProps={{ disabled: actionLoading }}
        closable={!actionLoading}
        mask={{ closable: !actionLoading }}
        destroyOnHidden
      >
        <p>{pendingAction ? ACTIONS[pendingAction]?.description : ""}</p>
      </Modal>
    </div>
  );
}
