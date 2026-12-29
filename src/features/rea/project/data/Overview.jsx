"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, DatePicker, Input, Select, Skeleton, Switch } from "antd";
import { FolderOpenOutlined, CalendarOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
import { loadProjectDetail, updateProject } from "@/services/projectService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import { loadProjectCategoryAll } from "@/services/catalogService";
import useNotification from "@/hooks/useNotification";
import RecordDetail from "@/components/common/RecordDetail";
import { toSentenceCase, toSmartTitleCase, toUpperCase } from "@/utils/char";
import ProjectOverviewExtra from "./OverviewExtra";
import NumberInput from "@/components/common/NumberInput";

const validationSchema = Yup.object({
  code: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),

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

  category: Yup.string().required("This field is required."),

  planned_start_date: Yup.date()
    .typeError("Invalid date.")
    .required("This field is required.")
    .test(
      "future-start-date",
      "Start date must be later than today.",
      (value) => {
        if (!value) return true;

        return dayjs(value).isAfter(dayjs(), "day");
      },
    ),

  planned_end_date: Yup.date()
    .typeError("Invalid date.")
    .required("This field is required.")
    .test(
      "after-start-date",
      "End date must be at least one day after the start date.",
      function (value) {
        const { planned_start_date } = this.parent;

        if (!value || !planned_start_date) return true;

        return dayjs(value).isAfter(dayjs(planned_start_date), "day");
      },
    ),
  is_active: Yup.boolean(),
});

// Replace or extend these values with your backend choices.
const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EURO", label: "EURO" },
];

export const ProjectOverviewTab = ({ projectId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      setLoadingCategories(true);
      try {
        const data = await loadProjectCategoryAll();
        setCategories(data.results);
      } catch (error) {
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  const fetchDetail = useCallback(async () => {
    if (!projectId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadProjectDetail(projectId);

      setData(response?.data ?? response);
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to load project. Please try again.";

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
  }, [projectId, showError]);

  useEffect(() => {
    setTimeout(() => {
      fetchDetail();
    }, 0);
  }, [fetchDetail]);

  const categoryOptions = useMemo(
    () =>
      categories?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [categories],
  );

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      code: data?.code ?? "",
      name: data?.name ?? "",
      category: data?.category ?? "",
      description: data?.description ?? "",
      planned_start_date: data?.planned_start_date ?? "",
      planned_end_date: data?.planned_end_date ?? "",
      currency: data?.currency ?? "",
      estimated_budget: data?.estimated_budget ?? "",
      is_active: data?.is_active ?? true,
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        code: values.code.trim(),
        name: values.name.trim(),
        category: values.category,
        description: values.description.trim(),
        planned_start_date: values.planned_start_date,
        planned_end_date: values.planned_end_date,
        currency: values.currency,
        estimated_budget: values.estimated_budget,
        is_active: values.is_active,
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
          title: "Updating Project",
          description: "Please wait while we save your project information.",
        });
        await updateProject(projectId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "Project updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to update project. Please try again.";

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

  const initialStartDate = formik.initialValues.planned_start_date;
  const initialEndDate = formik.initialValues.planned_end_date;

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
        <p>Unable to display project information.</p>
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
      key: "category",
      label: "Category",
      value: data.category ? toSmartTitleCase(data.category) : "—",
    },
    {
      key: "currency",
      label: "Currency",
      value: data.currency ? toUpperCase(data.currency) : "—",
    },
    {
      key: "planned_dates",
      label: "Planned Date Period",
      value:
        data.planned_start_date && data.planned_end_date
          ? `${dayjs(data.planned_start_date).format("DD MMM YYYY")} — ${dayjs(data.planned_end_date).format("DD MMM YYYY")}`
          : "—",
      halfWidth: true,
    },
    {
      key: "actual_dates",
      label: "Actual Date Period",
      value:
        data.actual_start_date && data.actual_end_date
          ? `${dayjs(data.actual_start_date).format("DD MMM YYYY")} — ${dayjs(data.actual_end_date).format("DD MMM YYYY")}`
          : "—",
      halfWidth: true,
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
      recordType="Project"
      recordId={data.id}
      status={data.is_active}
      icon={<FolderOpenOutlined />}
      extra={<ProjectOverviewExtra project={data} />}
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
            <label htmlFor="code" className="rea-record-detail__form-label">
              Code <span>*</span>
            </label>

            <Input
              id="code"
              name="code"
              size="large"
              className="rea-form__input"
              placeholder="Enter project code"
              value={formik.values.code}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.code && formik.errors.code ? "error" : undefined
              }
            />

            {formik.touched.code && formik.errors.code && (
              <div className="rea-form__error">{formik.errors.code}</div>
            )}
          </div>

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
            <label htmlFor="category" className="rea-record-detail__form-label">
              Category <span>*</span>
            </label>

            <Select
              id="category"
              size="large"
              className="rea-form__select"
              style={{ width: "100%" }}
              options={categoryOptions}
              value={formik.values.category || undefined}
              placeholder="Select category type"
              onChange={(value) => formik.setFieldValue("category", value)}
              onBlur={() => formik.setFieldTouched("category", true)}
              loading={loadingCategories}
              disabled={formik.isSubmitting}
              status={
                formik.touched.category && formik.errors.category
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.category && formik.errors.category && (
              <div className="rea-form__error">{formik.errors.category}</div>
            )}
          </div>

          <div className="col-md-4">
            <label htmlFor="category" className="rea-record-detail__form-label">
              Planned Duration <span>*</span>
            </label>

            <DatePicker.RangePicker
              key={`${initialStartDate || ""}-${initialEndDate || ""}`}
              id="planned_dates"
              size="large"
              format="DD MMM YYYY"
              placeholder={["Start date", "End date"]}
              suffixIcon={<CalendarOutlined />}
              className="rea-form__date-picker"
              style={{ width: "100%" }}
              allowClear
              disabled={formik.isSubmitting}
              defaultValue={
                initialStartDate && initialEndDate
                  ? [dayjs(initialStartDate), dayjs(initialEndDate)]
                  : undefined
              }
              disabledDate={(current, info) => {
                if (!current) return false;

                // Prevent past dates when selecting new dates.
                // Existing project dates can still be displayed.
                if (current.isBefore(dayjs(), "day")) {
                  return true;
                }

                // Prevent same-day start and end dates.
                if (info?.from && current.isSame(info.from, "day")) {
                  return true;
                }

                return false;
              }}
              onChange={(dates) => {
                formik.setValues({
                  ...formik.values,
                  planned_start_date: dates?.[0]?.format("YYYY-MM-DD") ?? "",
                  planned_end_date: dates?.[1]?.format("YYYY-MM-DD") ?? "",
                });
              }}
              onBlur={() => {
                formik.setFieldTouched("planned_start_date", true);
                formik.setFieldTouched("planned_end_date", true);
              }}
              status={
                (formik.touched.planned_start_date &&
                  formik.errors.planned_start_date) ||
                (formik.touched.planned_end_date &&
                  formik.errors.planned_end_date)
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.planned_start_date &&
              formik.errors.planned_start_date && (
                <div className="rea-form__error">
                  <span className="me-5">
                    {formik.errors.planned_start_date}
                  </span>
                  <span className="justify-content-end align-self-end">
                    {formik.errors.planned_end_date}
                  </span>
                </div>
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
              htmlFor="estimated_budget"
              className="rea-record-detail__form-label"
            >
              Estimated Budget <span>*</span>
            </label>

            <NumberInput
              name="estimated_budget"
              placeholder="Enter estimated budget"
              value={formik.values.estimated_budget}
              onChange={(value) => {
                formik.setFieldValue("estimated_budget", value);
              }}
              onBlur={() => {
                formik.setFieldTouched("estimated_budget", true);
              }}
              min={0}
              step={0.01}
              precision={2}
              status={
                formik.touched.estimated_budget &&
                formik.errors.estimated_budget
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.estimated_budget &&
              formik.errors.estimated_budget && (
                <div className="rea-form__error">
                  {formik.errors.estimated_budget}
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
