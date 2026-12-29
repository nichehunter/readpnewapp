"use client";

import { useEffect, useState, useMemo } from "react";
import { loadMilestoneActivityAll } from "@/services/catalogService";
import { Modal, Select, Button } from "antd";
import { PlusOutlined, CheckOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import { createCostRate } from "@/services/catalogService";
import "@/styles/components/form-modal.scss";
import { toSmartTitleCase } from "@/utils/char";
import NumberInput from "@/components/common/NumberInput";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import dayjs from "dayjs";

const validationSchema = Yup.object({
  milestone_activity: Yup.string().required("This field is required."),
  currency: Yup.string().required("This field is required."),
  unit_rate: Yup.number()
    .typeError("This field must be a valid number.")
    .required("This field is required.")
    .moreThan(0, "Weight must be greater than 0."),
});

const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EURO", label: "EURO" },
];

export const MilestoneActivityRateAddModal = ({
  open = false,
  onClose,
  milestoneId,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [milestoneActivity, setMilestoneActivity] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  useEffect(() => {
    if (!milestoneId) return;
    const fetchMilestoneActivities = async () => {
      setLoadingActivities(true);
      try {
        const response = await loadMilestoneActivityAll(milestoneId);
        setMilestoneActivity(response?.results);
      } catch (error) {
      } finally {
        setLoadingActivities(false);
      }
    };
    fetchMilestoneActivities();
  }, [milestoneId]);

  const formik = useFormik({
    initialValues: {
      milestone_activity: "",
      currency: "",
      unit_rate: 0,
      effective_from: dayjs(new Date()).format("YYYY-MM-DD"),
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting, resetForm }) => {
      showLoading({
        title: "Creating Milestone Rate",
        description: "Please wait while we save your milestone rate.",
      });
      try {
        const payload = {
          milestone: null,
          milestone_activity: values.milestone_activity,
          currency: values.currency,
          unit_rate: values.unit_rate,
          effective_from: values.effective_from,
        };

        await createCostRate(payload);

        showSuccess(
          "Milestone Rate Created",
          "The milestone rate has been successfully created.",
        );
        onClose?.();
        resetForm();
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create milestone rate. Please try again.";

        if (typeof responseData === "string") {
          errorMessage = responseData;
        } else if (responseData?.error) {
          errorMessage = responseData.error;
        } else if (responseData?.detail) {
          errorMessage = responseData.detail;
        } else if (responseData?.message) {
          errorMessage = responseData.message;
        } else if (typeof responseData === "object") {
          const firstKey = Object.keys(responseData)[0];
          const firstError = responseData[firstKey];
          if (Array.isArray(firstError)) {
            errorMessage = `${firstError[0]}`;
          }
        }
        showError("Error", errorMessage);
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const handleCancel = () => {
    if (formik.isSubmitting) return;
    formik.resetForm();
    onClose?.();
  };

  const activityOptions = useMemo(
    () =>
      milestoneActivity?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [milestoneActivity],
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
      className="rea-name-modal"
    >
      {/* Header */}
      <div className="rea-name-modal__header">
        <div className="rea-name-modal__icon">
          <PlusOutlined />
        </div>

        <div className="rea-name-modal__heading">
          <h3>Add New Milestone Rate</h3>
          <p>Provide the information below to create a new milestone rate.</p>
        </div>
      </div>

      {/* Form */}
      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          <div className="rea-name-modal__form-item">
            <div className="row g-3 align-items-start mb-3">
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label
                    htmlFor="milestoneActivity"
                    className="rea-name-modal__label"
                  >
                    Milestone Activity
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Choose milestone activity from the list.
                  </small>
                </div>
              </div>
              <div className="col-12 col-sm-8">
                <div className="rea-name-modal__form-control">
                  <Select
                    id="milestoneActivity"
                    size="large"
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    placeholder="Select milestone activity"
                    className="rea-form__select"
                    style={{ width: "100%" }}
                    options={activityOptions}
                    loading={loadingActivities}
                    value={formik.values.milestone_activity || undefined}
                    disabled={formik.isSubmitting}
                    onChange={(value) => {
                      formik.setFieldValue("milestone_activity", value ?? "");
                    }}
                    onBlur={() =>
                      formik.setFieldTouched("milestone_activity", true)
                    }
                    status={
                      formik.touched.milestone_activity &&
                      formik.errors.milestone_activity
                        ? "error"
                        : undefined
                    }
                  />

                  {formik.touched.milestone_activity &&
                    formik.errors.milestone_activity && (
                      <div
                        id={`milestoneActivity-error`}
                        className="rea-name-modal__error"
                      >
                        {formik.errors.milestone_activity}
                      </div>
                    )}
                </div>
              </div>
            </div>
            <div className="row g-3 align-items-start mb-3">
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label htmlFor="currency" className="rea-name-modal__label">
                    Currency
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Choose currency from the list.
                  </small>
                </div>
              </div>
              <div className="col-12 col-sm-8">
                <div className="rea-name-modal__form-control">
                  <Select
                    id="currency"
                    size="large"
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    placeholder="Select currency"
                    className="rea-form__select"
                    style={{ width: "100%" }}
                    options={currencyOptions}
                    value={formik.values.currency || undefined}
                    disabled={formik.isSubmitting}
                    onChange={(value) => {
                      formik.setFieldValue("currency", value ?? "");
                    }}
                    onBlur={() => formik.setFieldTouched("currency", true)}
                    status={
                      formik.touched.currency && formik.errors.currency
                        ? "error"
                        : undefined
                    }
                  />

                  {formik.touched.currency && formik.errors.currency && (
                    <div
                      id={`currency-error`}
                      className="rea-name-modal__error"
                    >
                      {formik.errors.currency}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="row g-3 align-items-start mb-3">
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label htmlFor="rate" className="rea-name-modal__label">
                    Rate
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Enter the rate.
                  </small>
                </div>
              </div>
              <div className="col-12 col-sm-8">
                <div className="rea-name-modal__form-control">
                  <NumberInput
                    name="rate"
                    placeholder="Enter rate"
                    value={formik.values.unit_rate}
                    onChange={(value) => {
                      formik.setFieldValue("unit_rate", value);
                    }}
                    onBlur={() => {
                      formik.setFieldTouched("unit_rate", true);
                    }}
                    min={0}
                    step={0.01}
                    precision={2}
                    status={
                      formik.touched.unit_rate && formik.errors.unit_rate
                        ? "error"
                        : undefined
                    }
                  />

                  {formik.touched.unit_rate && formik.errors.unit_rate && (
                    <div id={`rate-error`} className="rea-name-modal__error">
                      {formik.errors.unit_rate}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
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
            disabled={formik.isSubmitting}
          >
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
};
