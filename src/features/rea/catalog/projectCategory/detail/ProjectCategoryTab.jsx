"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, Input, Select, Skeleton, Switch } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
import {
  loadProjectCategoryDetail,
  updateProjectCategory,
} from "@/services/catalogService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import { loadDictionaryItemAll } from "@/services/dictionaryService";
import useNotification from "@/hooks/useNotification";
import RecordDetail from "@/components/common/RecordDetail";
import { toSentenceCase, toSmartTitleCase } from "@/utils/char";

const validationSchema = Yup.object({
  name: Yup.string()
    .trim()
    .required("Category name is required.")
    .max(150, "Maximum 150 characters allowed."),

  category: Yup.string().required("Category type is required."),

  description: Yup.string().trim().max(255, "Maximum 255 characters allowed."),

  is_active: Yup.boolean(),
});

// Replace or extend these values with your backend choices.
const CATEGORY_OPTIONS = [
  { value: "electrification", label: "Electrification" },
];

export const ProjectCategoryTab = ({ projectCategoryId }) => {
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
        const data = await loadDictionaryItemAll({
          dictionary: "7116ff3f-02ec-421e-a26a-a6286e1d982c",
        });
        setCategories(data.results);
      } catch (error) {
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  const fetchDetail = useCallback(async () => {
    if (!projectCategoryId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadProjectCategoryDetail(projectCategoryId);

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
  }, [projectCategoryId, showError]);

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
      name: data?.name ?? "",
      category: data?.category ?? "",
      description: data?.description ?? "",
      is_active: data?.is_active ?? true,
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        name: values.name.trim(),
        category: values.category,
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
          title: "Updating Project Category",
          description: "Please wait while we save your project category.",
        });
        await updateProjectCategory(projectCategoryId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "Project category updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to create project category. Please try again.";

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
        <p>Unable to display project category information.</p>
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
      key: "category",
      label: "Category",
      value: data.category ? toSmartTitleCase(data.category) : "—",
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
      recordType="Project Category"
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
          <div className="col-md-6">
            <label htmlFor="name" className="rea-record-detail__form-label">
              Category Name <span>*</span>
            </label>

            <Input
              id="name"
              name="name"
              size="large"
              className="rea-form__input"
              placeholder="Enter category name"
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

          <div className="col-md-6">
            <label htmlFor="category" className="rea-record-detail__form-label">
              Category Type <span>*</span>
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
