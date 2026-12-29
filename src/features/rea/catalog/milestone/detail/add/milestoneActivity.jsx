"use client";

import { useEffect, useState, useMemo } from "react";
import { Modal, Select, Button } from "antd";
import { PlusOutlined, CheckOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  createMilestoneActivity,
  loadActivityAll,
} from "@/services/catalogService";
import "@/styles/components/form-modal.scss";
import { toSmartTitleCase } from "@/utils/char";
import NumberInput from "@/components/common/NumberInput";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

const validationSchema = Yup.object({
  activity: Yup.string().required("This field is required."),
  sequence: Yup.number()
    .typeError("This field must be a valid number.")
    .required("This field is required.")
    .integer("This field must be a whole number.")
    .min(0, "This field cannot be negative."),
  weight: Yup.number()
    .typeError("This field must be a valid number.")
    .required("This field is required.")
    .moreThan(0, "Weight must be greater than 0."),
});

export const MilestoneActivityAddModal = ({
  open = false,
  onClose,
  milestoneId,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [activities, setActivities] = useState([]);
  const [loadActivities, setLoadActivities] = useState(false);

  useEffect(() => {
    const fetchActivities = async () => {
      setLoadActivities(true);
      try {
        const data = await loadActivityAll();
        setActivities(data.results);
      } catch (error) {
      } finally {
        setLoadActivities(false);
      }
    };

    fetchActivities();
  }, []);

  const formik = useFormik({
    initialValues: {
      activity: "",
      sequence: 0,
      weight: 1,
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting, resetForm }) => {
      showLoading({
        title: "Creating Milestone Activity",
        description: "Please wait while we save your milestone activity.",
      });
      try {
        const payload = {
          milestone: milestoneId,
          activity: values.activity,
          sequence: values.sequence,
          weight: values.weight,
        };

        await createMilestoneActivity(payload);

        showSuccess(
          "Milestone Activity Created",
          "The milestone activity has been successfully created.",
        );
        onClose?.();
        resetForm();
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to create milestone activity. Please try again.";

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
      activities?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [activities],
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
          <h3>Add New Activity</h3>
          <p>Provide the information below to create a new activity.</p>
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
              {/* Left: Label and Description */}
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label htmlFor="activity" className="rea-name-modal__label">
                    Activity
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Choose activity from the list.
                  </small>
                </div>
              </div>

              {/* Right: Input */}
              <div className="col-12 col-sm-8">
                <div className="rea-name-modal__form-control">
                  <Select
                    id="activity"
                    size="large"
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    placeholder="Select activity"
                    className="rea-form__select"
                    style={{ width: "100%" }}
                    options={activityOptions}
                    value={formik.values.activity || undefined}
                    loading={loadActivities}
                    disabled={formik.isSubmitting}
                    onChange={(value) => {
                      formik.setFieldValue("activity", value ?? "");
                    }}
                    onBlur={() => formik.setFieldTouched("activity", true)}
                    status={
                      formik.touched.activity && formik.errors.activity
                        ? "error"
                        : undefined
                    }
                  />

                  {formik.touched.activity && formik.errors.activity && (
                    <div
                      id={`activity-error`}
                      className="rea-name-modal__error"
                    >
                      {formik.errors.activity}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="row g-3 align-items-start mb-3">
              {/* Left: Label and Description */}
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label htmlFor="sequence" className="rea-name-modal__label">
                    Sequence
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Enter the sequence number.
                  </small>
                </div>
              </div>

              {/* Right: Input */}
              <div className="col-12 col-sm-8">
                <div className="rea-name-modal__form-control">
                  <NumberInput
                    name="sequence"
                    placeholder="Enter sequence"
                    value={formik.values.sequence}
                    onChange={(value) => {
                      formik.setFieldValue("sequence", value);
                    }}
                    onBlur={() => {
                      formik.setFieldTouched("sequence", true);
                    }}
                    min={0}
                    step={0.01}
                    precision={2}
                    status={
                      formik.touched.sequence && formik.errors.sequence
                        ? "error"
                        : undefined
                    }
                  />

                  {formik.touched.sequence && formik.errors.sequence && (
                    <div
                      id={`sequence-error`}
                      className="rea-name-modal__error"
                    >
                      {formik.errors.sequence}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="row g-3 align-items-start mb-3">
              {/* Left: Label and Description */}
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label htmlFor="weight" className="rea-name-modal__label">
                    Weight
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Enter the weight value.
                  </small>
                </div>
              </div>

              {/* Right: Input */}
              <div className="col-12 col-sm-8">
                <div className="rea-name-modal__form-control">
                  <NumberInput
                    name="weight"
                    placeholder="Enter weight"
                    value={formik.values.weight}
                    onChange={(value) => {
                      formik.setFieldValue("weight", value);
                    }}
                    onBlur={() => {
                      formik.setFieldTouched("weight", true);
                    }}
                    min={0.1}
                    step={0.01}
                    precision={2}
                    status={
                      formik.touched.weight && formik.errors.weight
                        ? "error"
                        : undefined
                    }
                  />

                  {formik.touched.weight && formik.errors.weight && (
                    <div id={`weight-error`} className="rea-name-modal__error">
                      {formik.errors.weight}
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
