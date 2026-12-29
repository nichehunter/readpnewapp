"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, Input, Skeleton } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import { loadLotDetail, updateProjectLot } from "@/services/planningService";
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
  budget_limit: Yup.number()
    .typeError("Invalid number.")
    .required("This field is required.")
    .min(0, "Budget limit must be a positive number."),
});

export const ProjectLotOverviewTab = ({ lotId, project }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!lotId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadLotDetail(lotId);

      setData(response?.data ?? response);
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to load project lot. Please try again.";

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
  }, [lotId, showError]);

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
      budget_limit: data?.budget_limit ?? "",
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        name: values.name.trim(),
        description: values.description.trim(),
        budget_limit: values.budget_limit,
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
          title: "Updating Project Lot",
          description:
            "Please wait while we save your project lot information.",
        });
        await updateProjectLot(lotId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "Project lot updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to update project lot. Please try again.";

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
        <p>Unable to display project lot information.</p>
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
      recordType="Project Lot"
      recordId={data.id}
      status={"Active"}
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
          <div className={project?.has_baseline ? "col-md-12" : "col-md-6"}>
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

          {!project?.has_baseline && (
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
          )}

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
        </div>
      </form>
    </RecordDetail>
  );
};
