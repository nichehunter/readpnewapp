/* eslint-disable react-hooks/preserve-manual-memoization */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal, Select, Button, Input, Alert, Spin } from "antd";
import {
  PlusOutlined,
  CheckOutlined,
  WalletOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";

import {
  createAgreementProject,
  loadAgreementAll,
  loadAgreementBalance,
} from "@/services/fundingService";
import { loadProjectUnallocated } from "@/services/projectService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import NumberInput from "@/components/common/NumberInput";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/components/form-modal.scss";
import "@/styles/digital/funnding/agreementprojectadd.scss";

const unwrap = (response) => response?.data ?? response;
const rowsOf = (response) => {
  const data = unwrap(response);
  return Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : [];
};

const toCents = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const input = String(value).replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) return null;
  const [whole, fraction = ""] = input.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};
const centsString = (cents) =>
  cents === null
    ? ""
    : `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
const money = (value, currency = "TZS") => {
  const cents = typeof value === "bigint" ? value : toCents(value);
  return cents === null
    ? "—"
    : `${currency} ${(cents / 100n).toLocaleString("en-US")}.${String(cents % 100n).padStart(2, "0")}`;
};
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
  return error?.message || "Unable to complete the request.";
};
const minCents = (a, b) => (a === null || b === null ? null : a < b ? a : b);
const agreementLabel = (item) => {
  const reference = item.reference_number || item.code || String(item.id);
  const title = item.title || item.name;
  return title
    ? `${toUpperCase(reference)} - ${toSmartTitleCase(title)}`
    : toUpperCase(reference);
};

// Open this modal from a Project tab; projectId is fixed by the parent.
export const ProjectAgreementAddModal = ({
  open = false,
  onClose,
  projectId,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [agreementsState, setAgreementsState] = useState({
    projectId: "",
    items: [],
    loading: false,
    error: "",
  });
  const [balanceState, setBalanceState] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceError, setBalanceError] = useState("");
  const [balanceVersion, setBalanceVersion] = useState(0);

  const validationSchema = useMemo(
    () =>
      Yup.object({
        agreement: Yup.string().required("Select an active funding agreement."),
        committed_amount: Yup.mixed()
          .required("Committed amount is required.")
          .test(
            "format",
            "Enter a valid amount with up to two decimal places.",
            (value) => toCents(value) !== null,
          )
          .test(
            "positive",
            "Committed amount must be greater than zero.",
            (value) => {
              const cents = toCents(value);
              return cents === null || cents > 0n;
            },
          ),
        remarks: Yup.string()
          .trim()
          .max(255, "Maximum 255 characters allowed."),
      }),
    [],
  );

  const formik = useFormik({
    initialValues: { agreement: "", committed_amount: "", remarks: "" },
    validationSchema,
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values, helpers) => {
      if (!projectId) {
        showError("Missing project", "Project ID is required.");
        return;
      }
      const selectedAgreement = agreements.find(
        (item) => String(item.id) === String(values.agreement),
      );
      if (
        !selectedAgreement ||
        String(selectedAgreement.status || "").toLowerCase() !== "active"
      ) {
        helpers.setFieldError(
          "agreement",
          "Select an active funding agreement.",
        );
        return;
      }
      const amount = toCents(values.committed_amount);
      if (amount === null || amount <= 0n) {
        helpers.setFieldError(
          "committed_amount",
          "Enter a valid positive amount.",
        );
        return;
      }

      showLoading({
        title: "Creating Project Agreement",
        description: "Rechecking agreement and project funding balances.",
      });
      try {
        // Fresh server-side balances are required immediately before creation.
        const [agreementResponse, projectResponse] = await Promise.all([
          loadAgreementBalance(values.agreement),
          loadProjectUnallocated(projectId),
        ]);
        const agreement = unwrap(agreementResponse);
        const project = unwrap(projectResponse);
        const agreementCents = toCents(agreement?.remaining_balance);
        const projectCents = toCents(project?.unallocated_balance);
        if (agreementCents === null || projectCents === null)
          throw new Error("Unable to verify both funding balances.");
        if (
          agreement?.agreement_id &&
          String(agreement.agreement_id) !== String(values.agreement)
        )
          throw new Error("Agreement balance response mismatch.");
        if (
          project?.project_id &&
          String(project.project_id) !== String(projectId)
        )
          throw new Error("Project balance response mismatch.");

        setBalanceState({
          ids: { agreement: values.agreement, project: String(projectId) },
          agreement,
          project,
        });
        setBalanceError("");
        const max = minCents(agreementCents, projectCents);
        if (max <= 0n || amount > max) {
          const message = `Maximum available is ${money(max, agreement?.currency || "TZS")}.`;
          helpers.setFieldTouched("committed_amount", true, false);
          helpers.setFieldError("committed_amount", message);
          showError("Insufficient Funding Balance", message);
          return;
        }

        await createAgreementProject({
          agreement: values.agreement,
          project: projectId,
          committed_amount: centsString(amount),
          remarks: values.remarks.trim(),
        });
        showSuccess(
          "Project Agreement Created",
          "The funding agreement was linked to this project successfully.",
        );
        helpers.resetForm();
        setBalanceState(null);
        onClose?.(true);
      } catch (error) {
        showError("Unable to Create Project Agreement", errorText(error));
      } finally {
        hideLoading();
      }
    },
  });

  const selectedAgreementId = formik.values.agreement;
  const agreements =
    agreementsState.projectId === String(projectId || "")
      ? agreementsState.items
      : [];
  const loadingAgreements = agreementsState.loading;
  const agreementsError = agreementsState.error;

  useEffect(() => {
    if (!open || !projectId) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setAgreementsState({
        projectId: String(projectId),
        items: [],
        loading: true,
        error: "",
      });
      try {
        const response = await loadAgreementAll({ status: "active" });
        if (!active) return;
        const items = rowsOf(response).filter(
          (item) => String(item.status || "").toLowerCase() === "active",
        );

        setAgreementsState({
          projectId: String(projectId),
          items,
          loading: false,
          error: "",
        });
      } catch (error) {
        if (!active) return;
        setAgreementsState({
          projectId: String(projectId),
          items: [],
          loading: false,
          error: errorText(error),
        });
      }
    });
    return () => {
      active = false;
    };
  }, [open, projectId]);

  // The fetched snapshot is usable only for the exact selected agreement/project.
  const balanceMatches =
    Boolean(balanceState) &&
    balanceState.ids.agreement === String(selectedAgreementId) &&
    balanceState.ids.project === String(projectId || "");
  const agreementBalance = balanceMatches ? balanceState.agreement : null;
  const projectBalance = balanceMatches ? balanceState.project : null;
  const currency = agreementBalance?.currency || "TZS";
  const agreementCents = toCents(agreementBalance?.remaining_balance);
  const projectCents = toCents(projectBalance?.unallocated_balance);
  const maximumCents = minCents(agreementCents, projectCents);
  const balanceReady =
    balanceMatches && !balanceLoading && !balanceError && maximumCents !== null;

  useEffect(() => {
    if (!open || !projectId || !selectedAgreementId) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setBalanceLoading(true);
      setBalanceError("");
      setBalanceState(null);
      try {
        const [agreementResponse, projectResponse] = await Promise.all([
          loadAgreementBalance(selectedAgreementId),
          loadProjectUnallocated(projectId),
        ]);
        if (!active) return;
        const agreement = unwrap(agreementResponse);
        const project = unwrap(projectResponse);
        if (
          toCents(agreement?.remaining_balance) === null ||
          toCents(project?.unallocated_balance) === null
        )
          throw new Error("Invalid funding balance response.");
        if (
          agreement?.agreement_id &&
          String(agreement.agreement_id) !== String(selectedAgreementId)
        )
          throw new Error("Agreement balance response mismatch.");
        if (
          project?.project_id &&
          String(project.project_id) !== String(projectId)
        )
          throw new Error("Project balance response mismatch.");
        setBalanceState({
          ids: {
            agreement: String(selectedAgreementId),
            project: String(projectId),
          },
          agreement,
          project,
        });
      } catch (error) {
        if (active) setBalanceError(errorText(error));
      } finally {
        if (active) setBalanceLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, projectId, selectedAgreementId, balanceVersion]);

  const requestedCents = toCents(formik.values.committed_amount);
  const exceedsBalance =
    requestedCents !== null &&
    maximumCents !== null &&
    requestedCents > maximumCents;
  const canSave =
    Boolean(open && projectId && selectedAgreementId) &&
    agreements.some(
      (item) => String(item.id) === String(selectedAgreementId),
    ) &&
    !loadingAgreements &&
    !agreementsError &&
    balanceReady &&
    maximumCents > 0n &&
    requestedCents !== null &&
    requestedCents > 0n &&
    !exceedsBalance &&
    !formik.isSubmitting;
  const remaining =
    maximumCents !== null &&
    requestedCents !== null &&
    requestedCents > 0n &&
    requestedCents <= maximumCents
      ? maximumCents - requestedCents
      : null;

  const agreementOptions = useMemo(
    () =>
      agreements.map((item) => ({
        value: String(item.id),
        label: agreementLabel(item),
      })),
    [agreements],
  );

  const handleCancel = () => {
    if (formik.isSubmitting) return;
    formik.resetForm();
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
      width={800}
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
          <h3>Add Project Funding Agreement</h3>
          <p>
            Select an active funding agreement to commit funds to this project.
          </p>
        </div>
      </div>
      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          {!projectId && (
            <Alert
              type="error"
              showIcon
              title="Project ID is required."
              className="rea-agreement-project-modal__notice"
            />
          )}
          {agreementsError && (
            <Alert
              type="error"
              showIcon
              title="Unable to load active agreements"
              description={agreementsError}
              className="rea-agreement-project-modal__notice"
            />
          )}
          {fieldRow(
            "Funding Agreement",
            "Choose the active agreement providing funding to this project.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select active funding agreement"
                loading={loadingAgreements}
                options={agreementOptions}
                value={selectedAgreementId || undefined}
                disabled={
                  loadingAgreements || formik.isSubmitting || !projectId
                }
                onChange={(value) => {
                  formik.setFieldValue("agreement", value || "");
                  formik.setFieldValue("committed_amount", "");
                  setBalanceState(null);
                  setBalanceError("");
                }}
                onBlur={() => formik.setFieldTouched("agreement", true)}
                status={
                  formik.touched.agreement && formik.errors.agreement
                    ? "error"
                    : undefined
                }
              />
              {fieldError("agreement")}
            </>,
            true,
          )}
          {selectedAgreementId && (
            <div className="rea-agreement-project-modal__balance">
              <div className="rea-agreement-project-modal__balance-top">
                <span>
                  <WalletOutlined /> Available Agreement Balance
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
              {balanceLoading ? (
                <Spin size="small" />
              ) : (
                <>
                  <strong className="rea-agreement-project-modal__balance-value">
                    {money(agreementBalance?.remaining_balance, currency)}
                  </strong>
                  <div className="rea-agreement-project-modal__balance-details">
                    <span>
                      Committed:{" "}
                      <b>
                        {money(agreementBalance?.committed_amount, currency)}
                      </b>
                    </span>
                    <span>
                      Assigned:{" "}
                      <b>
                        {money(agreementBalance?.assigned_amount, currency)}
                      </b>
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
          {projectId && (
            <div className="rea-agreement-project-modal__balance">
              <div className="rea-agreement-project-modal__balance-top">
                <span>
                  <WalletOutlined /> Available Project Balance
                </span>
                <Button
                  type="text"
                  size="small"
                  icon={<ReloadOutlined />}
                  loading={balanceLoading}
                  disabled={!selectedAgreementId || formik.isSubmitting}
                  onClick={() => {
                    setBalanceState(null);
                    setBalanceVersion((version) => version + 1);
                  }}
                >
                  Refresh
                </Button>
              </div>
              {balanceLoading ? (
                <Spin size="small" />
              ) : (
                <>
                  <strong className="rea-agreement-project-modal__balance-value">
                    {money(projectBalance?.unallocated_balance, currency)}
                  </strong>
                  <div className="rea-agreement-project-modal__balance-details">
                    <span>
                      Estimated budget:{" "}
                      <b>{money(projectBalance?.estimated_budget, currency)}</b>
                    </span>
                    <span>
                      Committed funding:{" "}
                      <b>
                        {money(
                          projectBalance?.total_committed_funding,
                          currency,
                        )}
                      </b>
                    </span>
                    <span>
                      Allocated:{" "}
                      <b>{money(projectBalance?.total_allocated, currency)}</b>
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
              title="No funding available"
              description="The selected agreement or this project has no unallocated balance."
              className="rea-agreement-project-modal__notice"
            />
          )}
          {fieldRow(
            "Committed Amount",
            "Cannot exceed the agreement's remaining balance or this project's unallocated budget.",
            <>
              <NumberInput
                name="committed_amount"
                placeholder="Enter committed amount"
                value={formik.values.committed_amount}
                onChange={(value) =>
                  formik.setFieldValue("committed_amount", value)
                }
                onBlur={() => formik.setFieldTouched("committed_amount", true)}
                min={0}
                step={0.01}
                precision={2}
                disabled={
                  formik.isSubmitting || !balanceReady || maximumCents <= 0n
                }
                status={
                  exceedsBalance ||
                  (formik.touched.committed_amount &&
                    formik.errors.committed_amount)
                    ? "error"
                    : undefined
                }
              />
              <div className="rea-agreement-project-modal__amount-help">
                <span>
                  Maximum available:{" "}
                  <strong>{money(maximumCents, currency)}</strong>
                </span>
                <Button
                  type="link"
                  size="small"
                  disabled={
                    !balanceReady || maximumCents <= 0n || formik.isSubmitting
                  }
                  onClick={() =>
                    formik.setFieldValue(
                      "committed_amount",
                      centsString(maximumCents),
                    )
                  }
                >
                  Use Max
                </Button>
              </div>
              {exceedsBalance ? (
                <div className="rea-name-modal__error">
                  Amount exceeds the available agreement or project balance.
                </div>
              ) : (
                fieldError("committed_amount")
              )}
              {remaining !== null && (
                <div className="rea-agreement-project-modal__remaining">
                  Remaining usable funds after commitment:{" "}
                  <strong>{money(remaining, currency)}</strong>
                </div>
              )}
            </>,
            true,
          )}
          {fieldRow(
            "Description",
            "Optional description of this project funding commitment.",
            <>
              <Input.TextArea
                name="remarks"
                rows={3}
                maxLength={255}
                showCount
                placeholder="Enter project agreement description"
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
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
};
