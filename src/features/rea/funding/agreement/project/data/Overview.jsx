/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Button, Input, Modal, Select, Skeleton } from "antd";
import { FolderOpenOutlined, ReloadOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";

import RecordDetail from "@/components/common/RecordDetail";
import NumberInput from "@/components/common/NumberInput";
import useNotification from "@/hooks/useNotification";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import { loadProjectAll } from "@/services/projectService";
import {
  loadAgreementProjectDetail,
  loadAgreementBalance,
  updateAgreementProject,
  updateAgreementProjectStatus,
} from "@/services/fundingService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { PROJECT_ACTIONS, ACTION_DEFINITIONS } from "./projectActions";
import "@/styles/digital/funnding/agreementoverview.scss";

// Assumes balance.assigned_amount includes this agreement project's commitment.
// Backend must also enforce commitment limits atomically.
const PROJECT_STAGE_ID = "9f2db3bf-f8a9-401e-9fa4-a033d1c3b6ef";

function cents(value) {
  if (value === null || value === undefined || value === "") return null;
  const cleaned = String(value).replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}

function money(value, currency = "TZS") {
  if (value === null || value === undefined) return "—";
  const sign = value < 0n ? "-" : "";
  const abs = value < 0n ? -value : value;
  return `${sign}${currency} ${(abs / 100n).toLocaleString("en-US")}.${String(abs % 100n).padStart(2, "0")}`;
}

function amountString(value) {
  if (value === null) return "";
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

function getErrorMessage(error) {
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
}

function projectIdOf(value) {
  return typeof value === "object" && value !== null
    ? value.id || ""
    : value || "";
}

export function AgreementProjectOverviewTab({
  agreementProjectId,
  agreementId,
}) {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [balance, setBalance] = useState(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!agreementProjectId) {
        setData(null);
        setLoading(false);
        return;
      }
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const response = await loadAgreementProjectDetail(agreementProjectId);
        const result = response?.data ?? response;
        setData(result);
        return result;
      } catch (error) {
        if (!silent) setData(null);
        showError("Unable to load project agreement", getErrorMessage(error));
        throw error;
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [agreementProjectId, showError],
  );

  useEffect(() => {
    fetchDetail().catch(() => {});
  }, [fetchDetail]);

  useEffect(() => {
    let active = true;
    setLoadingProjects(true);
    loadProjectAll({ stage: PROJECT_STAGE_ID })
      .then((response) => {
        const items =
          response?.data?.results ??
          response?.results ??
          response?.data ??
          response;
        if (active) setProjects(Array.isArray(items) ? items : []);
      })
      .catch((error) => {
        if (active)
          showError("Unable to load projects", getErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoadingProjects(false);
      });
    return () => {
      active = false;
    };
  }, [showError]);

  const resolvedAgreementId =
    agreementId || data?.agreement?.id || data?.agreement_id;

  const fetchBalance = useCallback(async () => {
    if (!resolvedAgreementId)
      throw new Error("Funding agreement ID is unavailable.");
    setLoadingBalance(true);
    setBalanceError("");
    try {
      const response = await loadAgreementBalance(
        resolvedAgreementId,
        "project",
      );
      const result = response?.data ?? response;
      if (result?.calculation_type !== "project")
        throw new Error("Unexpected agreement balance calculation type.");
      if (
        cents(result.remaining_balance) === null ||
        cents(result.assigned_amount) === null ||
        cents(result.committed_amount) === null
      )
        throw new Error("Invalid financial balance response.");
      setBalance(result);
      return result;
    } catch (error) {
      setBalance(null);
      setBalanceError(getErrorMessage(error));
      throw error;
    } finally {
      setLoadingBalance(false);
    }
  }, [resolvedAgreementId]);

  const currentCents = cents(data?.committed_amount);
  const remainingCents = cents(balance?.remaining_balance);
  const assignedCents = cents(balance?.assigned_amount);
  const agreementCents = cents(balance?.committed_amount);
  const currency = balance?.currency || data?.currency || "TZS";

  // Current project commitment is already counted in assigned_amount.
  // This is equivalent to agreement total - (assigned total - current commitment).
  const maximumEditableCents =
    remainingCents !== null &&
    currentCents !== null &&
    assignedCents !== null &&
    agreementCents !== null &&
    assignedCents >= currentCents &&
    agreementCents - assignedCents === remainingCents
      ? remainingCents + currentCents
      : null;

  const schema = useMemo(
    () =>
      Yup.object({
        project: Yup.string().required("Project is required."),
        committed_amount: Yup.mixed()
          .required("Committed amount is required.")
          .test(
            "format",
            "Enter a valid amount (maximum 2 decimal places).",
            (value) => cents(value) !== null,
          )
          .test("positive", "Amount must be greater than zero.", (value) => {
            const n = cents(value);
            return n === null || n > 0n;
          })
          .test(
            "balance",
            `Maximum allowed is ${money(maximumEditableCents, currency)}.`,
            (value) => {
              const n = cents(value);
              return (
                n === null ||
                (maximumEditableCents !== null && n <= maximumEditableCents)
              );
            },
          ),
        remarks: Yup.string().max(255, "Maximum 255 characters allowed."),
      }),
    [maximumEditableCents, currency],
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      project: projectIdOf(data?.project),
      committed_amount: data?.committed_amount ?? "",
      remarks: data?.remarks ?? "",
    },
    validationSchema: schema,
    onSubmit: async (values, helpers) => {
      const changedFields = {};
      if (values.project !== projectIdOf(data?.project))
        changedFields.project = values.project;
      if (cents(values.committed_amount) !== cents(data?.committed_amount))
        changedFields.committed_amount = amountString(
          cents(values.committed_amount),
        );
      if (values.remarks.trim() !== (data?.remarks || "").trim())
        changedFields.remarks = values.remarks.trim();

      if (!Object.keys(changedFields).length) {
        setEditing(false);
        return;
      }

      showLoading({
        title: "Updating Project Agreement",
        description: "Checking funding commitment and saving changes.",
      });
      try {
        if (Object.hasOwn(changedFields, "committed_amount")) {
          const latest = await fetchBalance();
          const latestRemaining = cents(latest.remaining_balance);
          const latestAssigned = cents(latest.assigned_amount);
          const latestTotal = cents(latest.committed_amount);
          const existing = cents(data?.committed_amount);
          const proposed = cents(values.committed_amount);
          if (
            latestRemaining === null ||
            latestAssigned === null ||
            latestTotal === null ||
            existing === null ||
            latestAssigned < existing ||
            latestTotal - latestAssigned !== latestRemaining
          )
            throw new Error(
              "Agreement balance is inconsistent. Please refresh before saving.",
            );
          const max = latestRemaining + existing;
          if (proposed === null || proposed <= 0n || proposed > max) {
            const message = `Maximum editable commitment is ${money(max, latest.currency || currency)}.`;
            helpers.setFieldTouched("committed_amount", true, false);
            helpers.setFieldError("committed_amount", message);
            showError("Insufficient agreement balance", message);
            return;
          }
        }
        await updateAgreementProject(agreementProjectId, changedFields);
        await fetchDetail({ silent: true });
        setEditing(false);
        showSuccess("Project Agreement Updated", "Changes saved successfully.");
      } catch (error) {
        showError("Unable to update project agreement", getErrorMessage(error));
      } finally {
        hideLoading();
      }
    },
  });

  const projectOptions = useMemo(() => {
    const options = projects.map((item) => ({
      value: item.id,
      label: toSmartTitleCase(item.name || item.code || item.id),
    }));
    const currentId = projectIdOf(data?.project);
    if (currentId && !options.some((item) => item.value === currentId)) {
      options.unshift({
        value: currentId,
        label: toSmartTitleCase(
          data?.project_name ||
            data?.project?.name ||
            data?.project_code ||
            currentId,
        ),
      });
    }
    return options;
  }, [projects, data]);

  const enteredCents = cents(formik.values.committed_amount);
  const exceedsBalance =
    enteredCents !== null &&
    maximumEditableCents !== null &&
    enteredCents > maximumEditableCents;
  const remainingAfterEdit =
    enteredCents !== null && maximumEditableCents !== null
      ? maximumEditableCents - enteredCents
      : null;
  const balanceReady =
    !loadingBalance && !balanceError && maximumEditableCents !== null;

  const handleEdit = () => {
    setBalance(null);
    setBalanceError("");
    setEditing(true);
    fetchBalance().catch((error) =>
      showError("Unable to load agreement balance", getErrorMessage(error)),
    );
  };

  const handleCancel = () => {
    formik.resetForm();
    setEditing(false);
    setBalanceError("");
  };

  const currentStatus = String(data?.status || "").toLowerCase();
  const allowedActions = PROJECT_ACTIONS[currentStatus] || [];
  const actions = allowedActions
    .filter((key) => ACTION_DEFINITIONS[key])
    .map((key) => ({
      key,
      ...ACTION_DEFINITIONS[key],
      onClick: () => setPendingAction(key),
    }));

  const handleConfirmStatusAction = async () => {
    if (
      !pendingAction ||
      !allowedActions.includes(pendingAction) ||
      actionLoading
    ) {
      return;
    }

    const nextStatus = {
      submit: "submitted",
      approve: "approved",
      reject: "rejected",
      cancel: "cancelled",
    }[pendingAction];
    if (!nextStatus) return;

    setActionLoading(true);
    showLoading({
      title: "Updating Project Agreement",
      description: "Please wait while the agreement status is updated.",
    });

    try {
      await updateAgreementProjectStatus(agreementProjectId, {
        status: nextStatus,
      });
      await fetchDetail({ silent: true });
      setPendingAction(null);
      showSuccess(
        "Status Updated",
        `Project agreement status changed to ${nextStatus}.`,
      );
    } catch (error) {
      showError(
        "Unable to update project agreement status",
        getErrorMessage(error),
      );
    } finally {
      hideLoading();
      setActionLoading(false);
    }
  };

  // All React hooks are above the conditional returns.
  if (loading && !data)
    return (
      <div className="rea-agreement-overview">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );

  if (!data)
    return (
      <div className="rea-agreement-overview__empty">
        <FolderOpenOutlined />
        <h3>Agreement Project not available</h3>
        <p>Unable to display agreement project information.</p>
        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={() => fetchDetail().catch(() => {})}
        >
          Try Again
        </Button>
      </div>
    );

  const fields = [
    {
      key: "project_code",
      label: "Project Code",
      value: data.project_code
        ? toUpperCase(data.project_code)
        : data.project?.code,
      halfWidth: true,
    },
    {
      key: "project",
      label: "Project",
      value: toSmartTitleCase(
        data.project_name ||
          data.project?.name ||
          (typeof data.project === "string" ? data.project : ""),
      ),
      halfWidth: true,
    },
    {
      key: "committed_amount",
      label: "Committed Amount",
      value: money(cents(data.committed_amount), currency),
      halfWidth: true,
    },
    {
      key: "status",
      label: "Status",
      value: toSmartTitleCase(data.status || ""),
      halfWidth: true,
    },
    {
      key: "remarks",
      label: "Remarks",
      value: data.remarks || "—",
      fullWidth: true,
    },
  ];

  return (
    <div className="rea-agreement-overview">
      <RecordDetail
        recordName={toUpperCase(
          data.agreement?.reference_number ||
            data.agreement ||
            "Project Agreement",
        )}
        recordType="Funding Agreement Project"
        recordId={data.id}
        status={data.status}
        icon={<FolderOpenOutlined />}
        fields={fields}
        editing={editing}
        saving={formik.isSubmitting}
        hasChanges={
          formik.dirty &&
          balanceReady &&
          !exceedsBalance &&
          enteredCents !== null &&
          enteredCents > 0n
        }
        onEdit={data?.status !== "approved" ? handleEdit : undefined}
        onCancel={handleCancel}
        onSave={() => {
          if (balanceReady && !exceedsBalance) formik.submitForm();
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
            <div className="col-12 col-md-6">
              <label
                htmlFor="project"
                className="rea-record-detail__form-label"
              >
                Project <span>*</span>
              </label>
              <Select
                id="project"
                size="large"
                showSearch
                optionFilterProp="label"
                allowClear
                placeholder="Select project"
                className="rea-form__select"
                style={{ width: "100%" }}
                options={projectOptions}
                loading={loadingProjects}
                value={formik.values.project || undefined}
                disabled={formik.isSubmitting}
                onChange={(value) =>
                  formik.setFieldValue("project", value || "")
                }
                onBlur={() => formik.setFieldTouched("project", true)}
                status={
                  formik.touched.project && formik.errors.project
                    ? "error"
                    : undefined
                }
              />
              {formik.touched.project && formik.errors.project && (
                <div className="rea-form__error">{formik.errors.project}</div>
              )}
            </div>
            <div className="col-12 col-md-6">
              <label
                htmlFor="committed_amount"
                className="rea-record-detail__form-label"
              >
                Committed Amount <span>*</span>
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
                disabled={formik.isSubmitting || !balanceReady}
                status={
                  (formik.touched.committed_amount &&
                    formik.errors.committed_amount) ||
                  exceedsBalance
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
                      : money(maximumEditableCents, currency)}
                  </strong>
                </span>
                <Button
                  type="link"
                  size="small"
                  disabled={formik.isSubmitting || !balanceReady}
                  onClick={() =>
                    formik.setFieldValue(
                      "committed_amount",
                      amountString(maximumEditableCents),
                    )
                  }
                >
                  Use Max
                </Button>
              </div>
              {balanceError && (
                <Alert type="error" showIcon message={balanceError} />
              )}
              {!balanceError && balance && maximumEditableCents === null && (
                <Alert
                  type="error"
                  showIcon
                  message="Agreement balance is inconsistent with the current project commitment."
                />
              )}
              {exceedsBalance ? (
                <div className="rea-form__error">
                  Amount exceeds the maximum editable agreement balance.
                </div>
              ) : (
                formik.touched.committed_amount &&
                formik.errors.committed_amount && (
                  <div className="rea-form__error">
                    {formik.errors.committed_amount}
                  </div>
                )
              )}
              {balanceReady &&
                remainingAfterEdit !== null &&
                remainingAfterEdit >= 0n && (
                  <div className="rea-agreement-overview__help">
                    Remaining agreement balance after saving:{" "}
                    <strong>{money(remainingAfterEdit, currency)}</strong>
                  </div>
                )}
            </div>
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
                maxLength={255}
                showCount
                placeholder="Enter project agreement remarks"
                className="rea-form__input"
                value={formik.values.remarks}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                disabled={formik.isSubmitting}
                status={
                  formik.touched.remarks && formik.errors.remarks
                    ? "error"
                    : undefined
                }
              />
              {formik.touched.remarks && formik.errors.remarks && (
                <div className="rea-form__error">{formik.errors.remarks}</div>
              )}
            </div>
          </div>
        </form>
      </RecordDetail>

      <Modal
        open={Boolean(pendingAction)}
        centered
        width={500}
        title={pendingAction ? ACTION_DEFINITIONS[pendingAction]?.title : ""}
        onCancel={() => {
          if (!actionLoading) setPendingAction(null);
        }}
        onOk={handleConfirmStatusAction}
        okText={
          pendingAction ? ACTION_DEFINITIONS[pendingAction]?.label : "Confirm"
        }
        okButtonProps={{
          danger: Boolean(ACTION_DEFINITIONS[pendingAction]?.danger),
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
}
