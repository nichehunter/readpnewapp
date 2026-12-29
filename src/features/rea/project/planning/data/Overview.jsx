"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, DatePicker, Input, Select, Skeleton, Switch } from "antd";
import { FolderOpenOutlined, CalendarOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
import { loadScenarioDetail, updateScenario } from "@/services/planningService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import RecordDetail from "@/components/common/RecordDetail";
import { toSentenceCase, toSmartTitleCase, toUpperCase } from "@/utils/char";
import NumberInput from "@/components/common/NumberInput";
import { fNumberDoublePoint } from "@/utils/number";

const validationSchema = Yup.object({
  name: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),
  description: Yup.string()
    .trim()
    .required("This field is required.")
    .min(10, "Enter at least 10 characters.")
    .max(255, "Maximum 255 characters allowed."),
  currency: Yup.string().required("This field is required."),
  budget_limit: Yup.number()
    .typeError("Invalid number.")
    .required("This field is required.")
    .min(0, "Budget limit must be a positive number."),
});

// Replace or extend these values with your backend choices.
const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EURO", label: "EURO" },
];

export const PlanningScenarioOverviewTab = ({ scenarioId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!scenarioId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadScenarioDetail(scenarioId);

      setData(response?.data ?? response);
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to load scenario. Please try again.";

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
      setLoading(false);
    }
  }, [scenarioId, showError]);

  useEffect(() => {
    setTimeout(() => {
      fetchDetail();
    }, 0);
  }, [fetchDetail]);

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      name: data?.name ?? "",
      description: data?.description ?? "",
      currency: data?.currency ?? "",
      budget_limit: data?.budget_limit ?? "",
      is_baseline: data?.is_baseline ?? true,
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        name: values.name.trim(),
        description: values.description.trim(),
        currency: values.currency,
        budget_limit: values.budget_limit,
        is_baseline: values.is_baseline,
      });

      const currentValues = normalizeValues(values);
      const originalValues = normalizeValues(initialValues);

      // Include only modified fields
      const changedFields = Object.fromEntries(
        Object.entries(currentValues).filter(
          ([key, value]) => value !== originalValues[key],
        ),
      );

      // Nothing changed: don't call the API
      if (Object.keys(changedFields).length === 0) {
        setEditing(false);
        setSubmitting(false);
        return;
      }

      try {
        showLoading({
          title: "Updating Planning Scenario",
          description:
            "Please wait while we save your planning scenario information.",
        });
        await updateScenario(scenarioId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "Planning scenario updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to update planning scenario. Please try again.";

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
    formik.resetForm();
    setEditing(false);
  };

  if (loading && !data) {
    return (
      <div className="rea-record-detail">
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rea-record-detail__empty">
        <p>Unable to display planning scenario information.</p>
        <Button onClick={fetchDetail}>Try Again</Button>
      </div>
    );
  }

  const fields = [
    {
      key: "code",
      label: "Code",
      value: data.code ? toUpperCase(data.code) : "—",
    },
    {
      key: "name",
      label: "Name",
      value: data.name ? toSmartTitleCase(data.name) : "—",
    },
    {
      key: "currency",
      label: "Currency",
      value: data.currency ? toUpperCase(data.currency) : "—",
    },
    {
      key: "budget_limit",
      label: "Budget Limit",
      value: data.budget_limit ? fNumberDoublePoint(data.budget_limit) : "—",
    },
    {
      key: "description",
      label: "Description",
      value: data.description ? toSentenceCase(data.description) : "—",
      fullWidth: true,
    },
  ];

  return (
    <RecordDetail
      recordName={data.name}
      recordType="Planning Scenario"
      recordId={data.id}
      status={data.is_baseline ? "approved" : "alternative"}
      icon={<FolderOpenOutlined />}
      fields={fields}
      editing={editing}
      saving={formik.isSubmitting}
      hasChanges={formik.dirty}
      onEdit={() => setEditing(true)}
      onCancel={handleCancel}
      onSave={formik.submitForm}
    >
      <form
        className="rea-record-detail__edit-form"
        onSubmit={formik.handleSubmit}
      >
        <div className="row g-3">
          <div className="col-md-4">
            <label htmlFor="name" className="rea-record-detail__form-label">
              Name <span>*</span>
            </label>

            <Input
              id="name"
              name="name"
              size="large"
              className="rea-form__input"
              placeholder="Enter project name"
              value={formik.values.name}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.name && formik.errors.name ? "error" : undefined
              }
            />

            {formik.touched.name && formik.errors.name && (
              <div className="rea-form__error">{formik.errors.name}</div>
            )}
          </div>

          <div className="col-md-4">
            <label htmlFor="currency" className="rea-record-detail__form-label">
              Currency <span>*</span>
            </label>

            <Select
              id="currency"
              size="large"
              className="rea-form__select"
              style={{ width: "100%" }}
              options={currencyOptions}
              value={formik.values.currency || undefined}
              placeholder="Select currency"
              onChange={(value) => formik.setFieldValue("currency", value)}
              onBlur={() => formik.setFieldTouched("currency", true)}
              disabled={formik.isSubmitting}
              status={
                formik.touched.currency && formik.errors.currency
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.currency && formik.errors.currency && (
              <div className="rea-form__error">{formik.errors.currency}</div>
            )}
          </div>

          <div className="col-md-4">
            <label
              htmlFor="budget_limit"
              className="rea-record-detail__form-label"
            >
              Estimated Budget <span>*</span>
            </label>

            <NumberInput
              name="budget_limit"
              placeholder="Enter estimated budget"
              value={formik.values.budget_limit}
              onChange={(value) => {
                formik.setFieldValue("budget_limit", value);
              }}
              onBlur={() => {
                formik.setFieldTouched("budget_limit", true);
              }}
              min={0}
              step={0.01}
              precision={2}
              status={
                formik.touched.budget_limit && formik.errors.budget_limit
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.budget_limit && formik.errors.budget_limit && (
              <div className="rea-form__error">
                {formik.errors.budget_limit}
              </div>
            )}
          </div>

          <div className="col-12">
            <label
              htmlFor="description"
              className="rea-record-detail__form-label"
            >
              Description
            </label>

            <Input.TextArea
              id="description"
              name="description"
              rows={4}
              maxLength={255}
              showCount
              className="rea-form__input"
              placeholder="Enter category description"
              value={formik.values.description}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.description && formik.errors.description
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.description && formik.errors.description && (
              <div className="rea-form__error">{formik.errors.description}</div>
            )}
          </div>

          <div className="col-12">
            <div className="rea-record-detail__switch-row">
              <div>
                <strong>Active Status</strong>
                <p>Allow this record to be available for selection.</p>
              </div>

              <Switch
                checked={formik.values.is_active}
                onChange={(checked) =>
                  formik.setFieldValue("is_active", checked)
                }
                disabled={formik.isSubmitting}
              />
            </div>
          </div>
        </div>
      </form>
    </RecordDetail>
  );
};
