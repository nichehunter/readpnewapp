"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, Input, Select, Skeleton, Switch } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
import {
  loadMilestoneActivityDetail,
  updateMilestoneActivity,
} from "@/services/catalogService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import { loadDictionaryItemAll } from "@/services/dictionaryService";
import useNotification from "@/hooks/useNotification";
import RecordDetail from "@/components/common/RecordDetail";
import { toSentenceCase, toSmartTitleCase } from "@/utils/char";
import { fNumber, fNumberPoint } from "@/utils/number";
import NumberInput from "@/components/common/NumberInput";

const validationSchema = Yup.object({
  sequence: Yup.number()
    .typeError("This field must be a valid number.")
    .required("This field is required.")
    .integer("This field must be a whole number.")
    .min(0, "This field cannot be negative."),
  weight: Yup.number()
    .typeError("This field must be a valid number.")
    .required("This field is required.")
    .moreThan(0, "Weight must be greater than 0."),
  unit: Yup.string().required("This field is required."),
  is_active: Yup.boolean(),
});

// Replace or extend these values with your backend choices.
const COSTING_OPTIONS = [
  { value: "milestone", label: "Milestone Cost" },
  { value: "activity", label: "Activity Cost" },
  { value: "none", label: "No Cost" },
];

export const MilestoneActivityTab = ({ milestoneActivityId }) => {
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
    if (!milestoneActivityId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadMilestoneActivityDetail(milestoneActivityId);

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
  }, [milestoneActivityId, showError]);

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
      sequence: data?.sequence ?? 0,
      weight: data?.weight ?? 0,
      unit: data?.unit ?? "",
      is_active: data?.is_active ?? true,
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        sequence: values.sequence,
        weight: values.weight,
        unit: values.unit,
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
        await updateMilestoneActivity(milestoneActivityId, changedFields);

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
      key: "activity",
      label: "Activity",
      value: data.activity ? toSmartTitleCase(data.activity) : "—",
    },
    {
      key: "unit",
      label: "Unit Measure",
      value: data.unit ? toSmartTitleCase(data.unit) : "—",
    },
    {
      key: "sequence",
      label: "Sequence",
      value: data.sequence ? fNumber(data.sequence) : "0",
    },
    {
      key: "weight",
      label: "Weight",
      value: data.weight ? fNumberPoint(data.weight) : "—",
    },
  ];

  return (
    <RecordDetail
      recordName={toSmartTitleCase(data.activity)}
      recordType={`${toSmartTitleCase(data.milestone)} Activity`}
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
            <label htmlFor="sequence" className="rea-record-detail__form-label">
              Sequence<span>*</span>
            </label>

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
              <div className="rea-form__error">{formik.errors.sequence}</div>
            )}
          </div>

          <div className="col-md-4">
            <label htmlFor="weight" className="rea-record-detail__form-label">
              Weight<span>*</span>
            </label>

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
              min={0}
              step={0.01}
              precision={2}
              status={
                formik.touched.weight && formik.errors.weight
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.weight && formik.errors.weight && (
              <div className="rea-form__error">{formik.errors.weight}</div>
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
