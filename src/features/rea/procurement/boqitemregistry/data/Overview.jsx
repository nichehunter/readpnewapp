"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, Input, Select, Skeleton, Switch } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";
import {
  loadBOQItemRegistryDetail,
  updateBOQItemRegistry,
} from "@/services/procurementService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import RecordDetail from "@/components/common/RecordDetail";
import { toSentenceCase, toSmartTitleCase, toUpperCase } from "@/utils/char";

const validationSchema = Yup.object({
  name: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),
  item_type: Yup.string().required("This field is required."),
  unit: Yup.string().required("This field is required."),
  description: Yup.string().trim().max(255, "Maximum 255 characters allowed."),
  is_active: Yup.boolean(),
});

// Replace or extend these values with your backend choices.
const itemTypeOptions = [
  { value: "material", label: "Material / Equipment" },
  { value: "preliminary", label: "Preliminary" },
  { value: "work", label: "Other Construction Work" },
  { value: "service", label: "Service / Testing" },
  { value: "provisional", label: "Provisional Sum" },
  { value: "other", label: "Other" },
];

const unitOptions = [
  { value: "Ea", label: "Each (Ea)" },
  { value: "Pcs", label: "Piece (Pcs)" },
  { value: "Set", label: "Set (Set)" },
  { value: "Pair", label: "Pair (Pair)" },
  { value: "Kit", label: "Kit (Kit)" },
  { value: "mm", label: "Millimetre (mm)" },
  { value: "cm", label: "Centimetre (cm)" },
  { value: "m", label: "Metre (m)" },
  { value: "km", label: "Kilometre (km)" },
  { value: "m2", label: "Square Metre (m²)" },
  { value: "km2", label: "Square Kilometre (km²)" },
  { value: "ha", label: "Hectare (ha)" },
  { value: "m3", label: "Cubic Metre (m³)" },
  { value: "L", label: "Litre (L)" },
  { value: "mL", label: "Millilitre (mL)" },
  { value: "g", label: "Gram (g)" },
  { value: "kg", label: "Kilogram (kg)" },
  { value: "t", label: "Tonne (t)" },
  { value: "W", label: "Watt (W)" },
  { value: "kW", label: "Kilowatt (kW)" },
  { value: "MW", label: "Megawatt (MW)" },
  { value: "kVA", label: "Kilovolt-Ampere (kVA)" },
  { value: "MVA", label: "Megavolt-Ampere (MVA)" },
  { value: "V", label: "Volt (V)" },
  { value: "kV", label: "Kilovolt (kV)" },
  { value: "A", label: "Ampere (A)" },
  { value: "Wh", label: "Watt-Hour (Wh)" },
  { value: "kWh", label: "Kilowatt-Hour (kWh)" },
  { value: "MWh", label: "Megawatt-Hour (MWh)" },
  { value: "MJ", label: "Megajoule (MJ)" },
  { value: "GJ", label: "Gigajoule (GJ)" },
  { value: "hr", label: "Hour (hr)" },
  { value: "day", label: "Day (day)" },
  { value: "week", label: "Week (week)" },
  { value: "month", label: "Month (month)" },
  { value: "year", label: "Year (year)" },
  { value: "LS", label: "Lump Sum (LS)" },
  { value: "Lot", label: "Lot (Lot)" },
  { value: "Point", label: "Point (Point)" },
  { value: "Conn", label: "Connection (Conn)" },
  { value: "Test", label: "Test (Test)" },
  { value: "Visit", label: "Visit (Visit)" },
];

export const RegistryOverviewTab = ({ registryId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!registryId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadBOQItemRegistryDetail(registryId);

      setData(response?.data ?? response);
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to load BOQ item registry. Please try again.";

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
  }, [registryId, showError]);

  useEffect(() => {
    setTimeout(() => {
      fetchDetail();
    }, 0);
  }, [fetchDetail]);

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      name: data?.name ?? "",
      item_type: data?.item_type ?? "",
      unit: data?.unit ?? "",
      description: data?.description ?? "",
      is_active: data?.is_active ?? true,
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        name: values.name.trim(),
        item_type: values.item_type,
        unit: values.unit,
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
          title: "Updating BOQ Item Registry",
          description: "Please wait while we save your BOQ item registry.",
        });
        await updateBOQItemRegistry(registryId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "BOQ item registry updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to update BOQ item registry. Please try again.";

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
        <p>Unable to display BOQ item registry information.</p>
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
      key: "item_type",
      label: "Item Type",
      value: data.item_type ? toSmartTitleCase(data.item_type) : "—",
    },
    {
      key: "unit",
      label: "Unit Measure",
      value: data.unit ? data.unit : "—",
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
      recordType="BOQ Item Registry"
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
              BOQ Item Name <span>*</span>
            </label>

            <Input
              id="name"
              name="name"
              size="large"
              className="rea-form__input"
              placeholder="Enter BOQ item name"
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
            <label
              htmlFor="item_type"
              className="rea-record-detail__form-label"
            >
              Item Type <span>*</span>
            </label>

            <Select
              id="item_type"
              size="large"
              className="rea-form__select"
              style={{ width: "100%" }}
              options={itemTypeOptions}
              value={formik.values.item_type || undefined}
              placeholder="Select item type"
              onChange={(value) => formik.setFieldValue("item_type", value)}
              onBlur={() => formik.setFieldTouched("item_type", true)}
              disabled={formik.isSubmitting}
              status={
                formik.touched.item_type && formik.errors.item_type
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.item_type && formik.errors.item_type && (
              <div className="rea-form__error">{formik.errors.item_type}</div>
            )}
          </div>

          <div className="col-md-4">
            <label htmlFor="unit" className="rea-record-detail__form-label">
              Unit Measure <span>*</span>
            </label>

            <Select
              id="unit"
              size="large"
              className="rea-form__select"
              style={{ width: "100%" }}
              options={unitOptions}
              value={formik.values.unit || undefined}
              placeholder="Select unit measure"
              onChange={(value) => formik.setFieldValue("unit", value)}
              onBlur={() => formik.setFieldTouched("unit", true)}
              disabled={formik.isSubmitting}
              status={
                formik.touched.unit && formik.errors.unit ? "error" : undefined
              }
            />

            {formik.touched.unit && formik.errors.unit && (
              <div className="rea-form__error">{formik.errors.unit}</div>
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
              placeholder="Enter BOQ item description"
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
