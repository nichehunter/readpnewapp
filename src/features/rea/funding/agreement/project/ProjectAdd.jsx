"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  loadAgreementBalance,
} from "@/services/fundingService";
import {
  loadProjectAll,
  loadProjectUnallocated,
} from "@/services/projectService";
import { toSmartTitleCase } from "@/utils/char";
import NumberInput from "@/components/common/NumberInput";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/components/form-modal.scss";
import "@/styles/digital/funnding/agreementprojectadd.scss";

const PROJECT_STAGE_ID = "9f2db3bf-f8a9-401e-9fa4-a033d1c3b6ef";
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

export const AgreementProjectAddModal = ({
  open = false,
  onClose,
  agreementId,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [projectsError, setProjectsError] = useState("");
  const [agreementBalance, setAgreementBalance] = useState(null);
  const [projectBalance, setProjectBalance] = useState(null);
  const [loadingAgreement, setLoadingAgreement] = useState(false);
  const [loadingProject, setLoadingProject] = useState(false);
  const [agreementError, setAgreementError] = useState("");
  const [projectError, setProjectError] = useState("");
  const agreementRequest = useRef(0);
  const projectRequest = useRef(0);
  const selectedProjectRef = useRef("");
  const submittingRef = useRef(false);

  const currency = agreementBalance?.currency || "TZS";
  const agreementCents = toCents(agreementBalance?.remaining_balance);
  const projectCents = toCents(projectBalance?.unallocated_balance);
  const maximumCents = minCents(agreementCents, projectCents);

  const validationSchema = useMemo(
    () =>
      Yup.object({
        project: Yup.string().required("Select a project."),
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
              const n = toCents(value);
              return n === null || n > 0n;
            },
          )
          .test(
            "balance",
            "Amount exceeds the available agreement or project balance.",
            (value) => {
              const n = toCents(value);
              return n === null || (maximumCents !== null && n <= maximumCents);
            },
          ),
        remarks: Yup.string()
          .trim()
          .max(255, "Maximum 255 characters allowed."),
      }),
    [maximumCents],
  );

  const formik = useFormik({
    initialValues: { project: "", committed_amount: "", remarks: "" },
    validationSchema,
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values, helpers) => {
      if (submittingRef.current) return;
      if (!agreementId || !values.project) return;
      const amount = toCents(values.committed_amount);
      if (amount === null || amount <= 0n) {
        helpers.setFieldError(
          "committed_amount",
          "Enter a valid positive amount.",
        );
        return;
      }
      if (
        !projects.some((item) => String(item.id) === String(values.project))
      ) {
        helpers.setFieldError("project", "Select a valid project.");
        return;
      }
      submittingRef.current = true;
      showLoading({
        title: "Creating Project Agreement",
        description: "Rechecking agreement and project funding balances.",
      });
      try {
        const [agreementResponse, projectResponse] = await Promise.all([
          loadAgreementBalance(agreementId),
          loadProjectUnallocated(values.project),
        ]);
        const latestAgreement = unwrap(agreementResponse);
        const latestProject = unwrap(projectResponse);
        const a = toCents(latestAgreement?.remaining_balance);
        const p = toCents(latestProject?.unallocated_balance);
        if (a === null || p === null)
          throw new Error("Unable to verify both balances.");
        if (
          latestProject?.project_id &&
          String(latestProject.project_id) !== String(values.project)
        )
          throw new Error(
            "Project balance response does not match the selected project.",
          );
        if (
          latestAgreement?.agreement_id &&
          String(latestAgreement.agreement_id) !== String(agreementId)
        )
          throw new Error(
            "Agreement balance response does not match this agreement.",
          );
        setAgreementBalance(latestAgreement);
        setProjectBalance(latestProject);
        setAgreementError("");
        setProjectError("");
        const max = minCents(a, p);
        if (amount > max) {
          const message = `Maximum available is ${money(max, latestAgreement?.currency || currency)} (agreement: ${money(a, currency)}, project: ${money(p, currency)}).`;
          helpers.setFieldTouched("committed_amount", true, false);
          helpers.setFieldError("committed_amount", message);
          showError("Insufficient Funding Balance", message);
          return;
        }
        await createAgreementProject({
          agreement: agreementId,
          project: values.project,
          committed_amount: centsString(amount),
          remarks: values.remarks.trim(),
        });
        showSuccess(
          "Project Agreement Created",
          "The project funding commitment was created successfully.",
        );
        helpers.resetForm();
        selectedProjectRef.current = "";
        setProjectBalance(null);
        onClose?.(true);
      } catch (error) {
        showError("Unable to Create Project Agreement", errorText(error));
      } finally {
        submittingRef.current = false;
        hideLoading();
      }
    },
  });

  const selectedProjectId = formik.values.project;
  useEffect(() => {
    selectedProjectRef.current = selectedProjectId;
  }, [selectedProjectId]);

  const refreshAgreementBalance = useCallback(async () => {
    if (!agreementId) return;
    const request = ++agreementRequest.current;
    setAgreementBalance(null);
    setAgreementError("");
    setLoadingAgreement(true);
    try {
      const result = unwrap(await loadAgreementBalance(agreementId));
      if (toCents(result?.remaining_balance) === null)
        throw new Error("Invalid agreement balance response.");
      if (
        result?.agreement_id &&
        String(result.agreement_id) !== String(agreementId)
      )
        throw new Error("Agreement balance response mismatch.");
      if (request === agreementRequest.current) setAgreementBalance(result);
    } catch (error) {
      if (request === agreementRequest.current)
        setAgreementError(errorText(error));
    } finally {
      if (request === agreementRequest.current) setLoadingAgreement(false);
    }
  }, [agreementId]);

  const refreshProjectBalance = useCallback(async () => {
    if (!selectedProjectId) return;
    const request = ++projectRequest.current;
    setProjectBalance(null);
    setProjectError("");
    setLoadingProject(true);
    try {
      const result = unwrap(await loadProjectUnallocated(selectedProjectId));
      if (toCents(result?.unallocated_balance) === null)
        throw new Error("Invalid project balance response.");
      if (
        result?.project_id &&
        String(result.project_id) !== String(selectedProjectId)
      )
        throw new Error("Project balance response mismatch.");
      if (request === projectRequest.current) setProjectBalance(result);
    } catch (error) {
      if (request === projectRequest.current) setProjectError(errorText(error));
    } finally {
      if (request === projectRequest.current) setLoadingProject(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    if (!open || !agreementId) {
      agreementRequest.current += 1;
      setTimeout(() => {
        setAgreementBalance(null);
        setLoadingAgreement(false);
      }, 0);
      return;
    }
    setTimeout(() => {
      refreshAgreementBalance();
    }, 0);
    return () => {
      agreementRequest.current += 1;
    };
  }, [open, agreementId, refreshAgreementBalance]);

  useEffect(() => {
    if (!open || !selectedProjectId) {
      projectRequest.current += 1;
      setTimeout(() => {
        setProjectBalance(null);
        setProjectError("");
        setLoadingProject(false);
      }, 0);
      return;
    }
    setTimeout(() => {
      refreshProjectBalance();
    }, 0);
    return () => {
      projectRequest.current += 1;
    };
  }, [open, selectedProjectId, refreshProjectBalance]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setTimeout(() => {
      setProjects([]);
      setProjectsError("");
      setLoadingProjects(true);
    }, 0);
    loadProjectAll({ stage: PROJECT_STAGE_ID })
      .then((response) => {
        if (active) setProjects(rowsOf(response));
      })
      .catch((error) => {
        if (active) setProjectsError(errorText(error));
      })
      .finally(() => {
        if (active) setLoadingProjects(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const requestedCents = toCents(formik.values.committed_amount);
  const exceedsBalance =
    requestedCents !== null &&
    maximumCents !== null &&
    requestedCents > maximumCents;
  const balanceReady =
    !loadingAgreement &&
    !loadingProject &&
    !agreementError &&
    !projectError &&
    maximumCents !== null;
  const canSave =
    Boolean(agreementId && selectedProjectId) &&
    projects.some((item) => String(item.id) === String(selectedProjectId)) &&
    !loadingProjects &&
    !projectsError &&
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

  const projectOptions = useMemo(
    () =>
      projects.map((item) => ({
        value: String(item.id),
        label: toSmartTitleCase(item.name || item.code || String(item.id)),
      })),
    [projects],
  );

  const handleCancel = () => {
    if (formik.isSubmitting) return;
    formik.resetForm();
    setProjectBalance(null);
    setAgreementBalance(null);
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
          <h3>Add New Project Agreement</h3>
          <p>
            Commit agreement funds to a project within both available balances.
          </p>
        </div>
      </div>
      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          {projectsError && (
            <Alert
              type="error"
              showIcon
              message="Unable to load projects"
              description={projectsError}
              className="rea-agreement-project-modal__notice"
            />
          )}
          {!agreementId && (
            <Alert
              type="error"
              showIcon
              message="Agreement ID is required."
              className="rea-agreement-project-modal__notice"
            />
          )}
          <div className="rea-agreement-project-modal__balance">
            <div className="rea-agreement-project-modal__balance-top">
              <span>
                <WalletOutlined /> Available Agreement Balance
              </span>
              <Button
                type="text"
                size="small"
                icon={<ReloadOutlined />}
                loading={loadingAgreement}
                disabled={!agreementId || formik.isSubmitting}
                onClick={refreshAgreementBalance}
              >
                Refresh
              </Button>
            </div>
            {loadingAgreement ? (
              <Spin size="small" />
            ) : (
              <>
                <strong className="rea-agreement-project-modal__balance-value">
                  {money(agreementBalance?.remaining_balance, currency)}
                </strong>
                <div className="rea-agreement-project-modal__balance-details">
                  <span>
                    Committed:{" "}
                    <b>{money(agreementBalance?.committed_amount, currency)}</b>
                  </span>
                  <span>
                    Assigned:{" "}
                    <b>{money(agreementBalance?.assigned_amount, currency)}</b>
                  </span>
                </div>
              </>
            )}
          </div>
          {agreementError && (
            <Alert
              type="error"
              showIcon
              message="Unable to verify agreement balance"
              description={agreementError}
              className="rea-agreement-project-modal__notice"
            />
          )}
          {fieldRow(
            "Project",
            "Choose the project receiving this funding commitment.",
            <>
              <Select
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                style={{ width: "100%" }}
                placeholder="Select project"
                loading={loadingProjects}
                options={projectOptions}
                value={selectedProjectId || undefined}
                disabled={
                  loadingProjects || formik.isSubmitting || !agreementId
                }
                onChange={(value) => {
                  formik.setFieldValue("project", value || "");
                  formik.setFieldValue("committed_amount", "");
                  setProjectBalance(null);
                }}
                onBlur={() => formik.setFieldTouched("project", true)}
                status={
                  formik.touched.project && formik.errors.project
                    ? "error"
                    : undefined
                }
              />
              {fieldError("project")}
            </>,
            true,
          )}
          {selectedProjectId && (
            <>
              <div className="rea-agreement-project-modal__balance">
                <div className="rea-agreement-project-modal__balance-top">
                  <span>
                    <WalletOutlined /> Available Project Balance
                  </span>
                  <Button
                    type="text"
                    size="small"
                    icon={<ReloadOutlined />}
                    loading={loadingProject}
                    disabled={formik.isSubmitting}
                    onClick={refreshProjectBalance}
                  >
                    Refresh
                  </Button>
                </div>
                {loadingProject ? (
                  <Spin size="small" />
                ) : (
                  <>
                    <strong className="rea-agreement-project-modal__balance-value">
                      {money(projectBalance?.unallocated_balance, currency)}
                    </strong>
                    <div className="rea-agreement-project-modal__balance-details">
                      <span>
                        Estimated budget:{" "}
                        <b>
                          {money(projectBalance?.estimated_budget, currency)}
                        </b>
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
                        <b>
                          {money(projectBalance?.total_allocated, currency)}
                        </b>
                      </span>
                    </div>
                  </>
                )}
              </div>
              {projectError && (
                <Alert
                  type="error"
                  showIcon
                  message="Unable to verify project balance"
                  description={projectError}
                  className="rea-agreement-project-modal__notice"
                />
              )}
            </>
          )}
          {balanceReady && maximumCents === 0n && (
            <Alert
              type="warning"
              showIcon
              message="No funding available"
              description="The agreement or selected project has no unallocated balance."
              className="rea-agreement-project-modal__notice"
            />
          )}
          {fieldRow(
            "Committed Amount",
            "Cannot exceed the agreement's remaining balance or the project's unallocated balance.",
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
            "Optional description of this project commitment.",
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
