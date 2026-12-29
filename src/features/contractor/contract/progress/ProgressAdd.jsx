"use client";

import { useState } from "react";
import { Alert, Button, Form, Modal, Steps, Tag } from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckOutlined,
  FundProjectionScreenOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { createWorkProgress } from "@/services/executionService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import WorkProgressInformation from "./WorkProgressInformation";
import WorkProgressEvidence from "./WorkProgressEvidence";
import PoleInstallationItems from "./items/PoleInstallationItems";
import TransformerInstallationItems from "./items/TransformerInstallationItems";
import LineInstallationItems from "./items/LineInstallationItems";
import EquipmentInstallationItems from "./items/EquipmentInstallationItems";
import BeneficiaryInstallationItems from "./items/BeneficiaryInstallationItems";
import {
  PROGRESS_TYPES,
  calculateCompletedQuantity,
  getErrorMessage,
} from "./utils";
import "@/styles/contractor/workprogressmodal.scss";

const ITEM_COMPONENTS = {
  pole: PoleInstallationItems,
  transformer: TransformerInstallationItems,
  line: LineInstallationItems,
  equipment: EquipmentInstallationItems,
  beneficiary: BeneficiaryInstallationItems,
};

export const WorkProgressAddModal = ({
  open,
  contractId,
  onClose,
  onSuccess,
  lookups,
}) => {
  const [form] = Form.useForm();
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();
  const [step, setStep] = useState(0);
  const [items, setItems] = useState([]);
  const [evidence, setEvidence] = useState([]);
  const [materialUsage, setMaterialUsage] = useState([]);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const progressType = Form.useWatch("progress_type", form) || "quantity";
  const workDate = Form.useWatch("work_date", form);
  const locationId = Form.useWatch("location", form);
  const milestoneId = Form.useWatch("location_milestone", form);
  const voltageType = Form.useWatch("voltage_type", form);
  const manualQuantity = Form.useWatch("completed_quantity", form);
  const isQuantityOnly = progressType === "quantity";
  const isLineInstallation = progressType === "line";
  const completedQuantity = isQuantityOnly
    ? Number(manualQuantity || 0)
    : calculateCompletedQuantity(progressType, items);
  const steps = [
    { title: "Work Information", content: "Select work scope" },
    ...(!isQuantityOnly
      ? [{ title: "Installation Items", content: "Add completed items" }]
      : []),
    { title: "Evidence", content: "Attach supporting documents" },
  ];
  const lastStep = steps.length - 1;
  const ItemComponent = ITEM_COMPONENTS[progressType];
  const resetModal = () => {
    form.resetFields();
    setStep(0);
    setItems([]);
    setEvidence([]);
    setMaterialUsage([]);
    setSubmitError("");
  };
  const handleClose = () => {
    if (saving) return;
    resetModal();
    onClose?.();
  };
  const handleValuesChange = (changedValues) => {
    if (
      [
        "progress_type",
        "location",
        "location_milestone",
        "location_activity",
        "work_date",
      ].some((key) => Object.hasOwn(changedValues, key))
    )
      setItems([]);
    setSubmitError("");
  };
  const validateWorkInformation = async () => {
    const fields = [
      "progress_type",
      "work_date",
      "location",
      "location_milestone",
      "boq_row",
      "description",
    ];
    if (!isLineInstallation) fields.push("location_activity");
    if (isQuantityOnly) fields.push("completed_quantity");
    await form.validateFields(fields);
  };
  const validateItems = () => {
    if (isQuantityOnly) return true;
    if (isLineInstallation && !["mv", "lv", "other"].includes(voltageType)) {
      setSubmitError("Select a milestone with a valid line voltage type.");
      return false;
    }
    if (!items.length) {
      setSubmitError("Add at least one completed installation item.");
      return false;
    }
    if (!Number.isFinite(completedQuantity) || completedQuantity <= 0) {
      setSubmitError("Completed quantity must be greater than zero.");
      return false;
    }
    return true;
  };
  const handleNext = async () => {
    setSubmitError("");
    if (step === 0) {
      try {
        await validateWorkInformation();
      } catch {
        return;
      }
    }
    if (step === 1 && !isQuantityOnly && !validateItems()) return;
    setStep((previous) => Math.min(previous + 1, lastStep));
  };
  const handlePrevious = () => {
    setSubmitError("");
    setStep((previous) => Math.max(previous - 1, 0));
  };
  const handleSave = async () => {
    if (!contractId || saving) return;
    setSubmitError("");
    try {
      await validateWorkInformation();
    } catch {
      setStep(0);
      return;
    }
    if (!validateItems()) {
      setStep(1);
      return;
    }
    const values = form.getFieldsValue(true);
    const payload = {
      contract: contractId,
      location: values.location,
      location_milestone: values.location_milestone,
      location_activity: isLineInstallation
        ? null
        : values.location_activity || null,
      boq_row: values.boq_row || null,
      progress_type: values.progress_type,
      work_date: values.work_date.format("YYYY-MM-DD"),
      completed_quantity: completedQuantity.toFixed(3),
      description: values.description?.trim() || null,
      items: isQuantityOnly ? [] : items.map(({ _key, ...item }) => item),
      material_usage: materialUsage.map(({ _key, ...item }) => item),
      evidence: evidence.map(({ _key, ...item }) => item),
    };
    setSaving(true);
    showLoading({
      title: "Saving work progress",
      description: "Please wait while completed work is being recorded.",
    });
    try {
      const response = await createWorkProgress(payload);
      showSuccess(
        "Work progress recorded",
        response?.message || "Work progress saved successfully.",
      );
      resetModal();
      onSuccess?.(response?.data);
      onClose?.();
    } catch (error) {
      const message = getErrorMessage(error, "Unable to save work progress.");
      setSubmitError(message);
      showError("Unable to save work progress", message);
    } finally {
      setSaving(false);
      hideLoading();
    }
  };
  return (
    <Modal
      open={open}
      width={1100}
      centered
      forceRender
      className="work-progress-modal"
      title={
        <div className="wpm-title">
          <div className="wpm-title-icon">
            <FundProjectionScreenOutlined />
          </div>
          <div>
            <h2>Record Work Progress</h2>
            <p>
              Record completed works and installations under the current
              contract.
            </p>
          </div>
        </div>
      }
      onCancel={handleClose}
      closable={!saving}
      keyboard={!saving}
      mask={{ closable: false }}
      footer={
        <div className="wpm-footer">
          <div className="wpm-footer-summary">
            <span>
              Step {step + 1} of {steps.length}
            </span>
            <Tag color="green">
              {isLineInstallation
                ? "Line Installation"
                : PROGRESS_TYPES[progressType]?.label}
            </Tag>
          </div>
          <div className="wpm-footer-actions">
            <Button disabled={saving} onClick={handleClose}>
              Cancel
            </Button>
            {step > 0 && (
              <Button
                icon={<ArrowLeftOutlined />}
                onClick={handlePrevious}
                disabled={saving}
              >
                Previous
              </Button>
            )}
            {step < lastStep ? (
              <Button type="primary" onClick={handleNext}>
                Next <ArrowRightOutlined />
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<CheckOutlined />}
                loading={saving}
                onClick={handleSave}
              >
                Save Work Progress
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="wpm-steps">
        <Steps current={step} items={steps} size="small" responsive />
      </div>
      <div className="wpm-content">
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          disabled={saving}
          onValuesChange={handleValuesChange}
          initialValues={{ progress_type: "quantity", work_date: dayjs() }}
        >
          <div hidden={step !== 0}>
            <WorkProgressInformation
              form={form}
              contractId={contractId}
              progressType={progressType}
              completedQuantity={completedQuantity}
              materialUsage={materialUsage}
              onMaterialUsageChange={setMaterialUsage}
              lookups={lookups}
            />
          </div>
        </Form>
        {!isQuantityOnly && step === 1 && ItemComponent && (
          <ItemComponent
            contractId={contractId}
            locationId={locationId}
            milestoneId={milestoneId}
            voltageType={voltageType}
            workDate={workDate?.format("YYYY-MM-DD")}
            items={items}
            onChange={setItems}
            lookups={lookups}
            disabled={saving}
          />
        )}
        {step === lastStep && (
          <WorkProgressEvidence
            evidence={evidence}
            onChange={setEvidence}
            progressType={progressType}
            completedQuantity={completedQuantity}
            totalItems={items.length}
            totalMaterials={materialUsage.length}
            workDate={workDate}
            disabled={saving}
          />
        )}
        {submitError && (
          <Alert
            type="error"
            showIcon
            title="Unable to continue"
            description={submitError}
            className="wpm-error"
          />
        )}
      </div>
    </Modal>
  );
};
