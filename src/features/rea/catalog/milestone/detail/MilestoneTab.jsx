"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, Input, Select, Skeleton, Switch } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
import {
  loadMilestoneDetail,
  updateMilestone,
} from "@/services/catalogService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import { loadDictionaryItemAll } from "@/services/dictionaryService";
import useNotification from "@/hooks/useNotification";
import RecordDetail from "@/components/common/RecordDetail";
import { toSentenceCase, toSmartTitleCase } from "@/utils/char";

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
  unit: Yup.string().required("This field is required."),
  costing_method: Yup.string().required("This field is required."),
  is_active: Yup.boolean(),
});

// Replace or extend these values with your backend choices.
const COSTING_OPTIONS = [
  { value: "milestone", label: "Milestone Cost" },
  { value: "activity", label: "Activity Cost" },
  { value: "none", label: "No Cost" },
];

export const MilestoneTab = ({ milestoneId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [units, setUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const fetchUnits = async () => {
      setLoadingUnits(true);
      try {
        const data = await loadDictionaryItemAll({
          dictionary: "6820e313-e41b-409c-9eb1-ea1954448467",
        });
        setUnits(data.results);
      } catch (error) {
      } finally {
        setLoadingUnits(false);
      }
    };

    fetchUnits();
  }, []);

  const fetchDetail = useCallback(async () => {
    if (!milestoneId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadMilestoneDetail(milestoneId);

      setData(response?.data ?? response);
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to create project category. Please try again.";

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
  }, [milestoneId, showError]);

  useEffect(() => {
    setTimeout(() => {
      fetchDetail();
    }, 0);
  }, [fetchDetail]);

  const unitOptions = useMemo(
    () =>
      units?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [units],
  );

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      name: data?.name ?? "",
      unit: data?.unit ?? "",
      costing_method: data?.costing_method ?? "",
      description: data?.description ?? "",
      is_active: data?.is_active ?? true,
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        name: values.name.trim(),
        unit: values.unit,
        costing_method: values.costing_method,
        description: values.description.trim(),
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
          title: "Updating Milestone",
          description: "Please wait while we save your milestone.",
        });
        await updateMilestone(milestoneId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "Milestone updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to update milestone. Please try again.";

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
        <p>Unable to display milestone information.</p>
        <Button onClick={fetchDetail}>Try Again</Button>
      </div>
    );
  }

  const fields = [
    {
      key: "name",
      label: "Name",
      value: data.name ? toSmartTitleCase(data.name) : "—",
    },
    {
      key: "unit",
      label: "Unit Measure",
      value: data.unit ? toSmartTitleCase(data.unit) : "—",
    },
    {
      key: "costing_method",
      label: "Costing Method",
      value: data.costing_method ? toSmartTitleCase(data.costing_method) : "—",
    },
    {
      key: "created_at",
      label: "Created At",
      value: data.created_at
        ? dayjs(data.created_at).format("DD MMM YYYY, HH:mm")
        : "—",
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
      recordType="Milestone"
      recordId={data.id}
      status={data.is_active}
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
              Milestone Name <span>*</span>
            </label>

            <Input
              id="name"
              name="name"
              size="large"
              className="rea-form__input"
              placeholder="Enter milestone name"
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
              Unit Measure<span>*</span>
            </label>

            <Select
              id="category"
              size="large"
              showSearch
              className="rea-form__select"
              style={{ width: "100%" }}
              options={unitOptions}
              value={formik.values.unit || undefined}
              placeholder="Select unit measure"
              onChange={(value) => formik.setFieldValue("unit", value)}
              onBlur={() => formik.setFieldTouched("unit", true)}
              loading={loadingUnits}
              disabled={formik.isSubmitting}
              status={
                formik.touched.unit && formik.errors.unit ? "error" : undefined
              }
            />

            {formik.touched.unit && formik.errors.unit && (
              <div className="rea-form__error">{formik.errors.unit}</div>
            )}
          </div>

          <div className="col-md-4">
            <label
              htmlFor="costMethod"
              className="rea-record-detail__form-label"
            >
              Costing Method<span>*</span>
            </label>

            <Select
              id="costMethod"
              size="large"
              showSearch
              placeholder="Select cost method"
              className="rea-form__select"
              style={{ width: "100%" }}
              options={COSTING_OPTIONS}
              value={formik.values.costing_method || undefined}
              disabled={formik.isSubmitting}
              onChange={(value) => {
                formik.setFieldValue("costing_method", value ?? "");
              }}
              onBlur={() => formik.setFieldTouched("costing_method", true)}
              status={
                formik.touched.costing_method && formik.errors.costing_method
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.costing_method && formik.errors.costing_method && (
              <div className="rea-form__error">
                {formik.errors.costing_method}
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
