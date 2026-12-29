"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, Input, Skeleton, Select } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import { loadSponsorDetail, updateSponsor } from "@/services/fundingService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import RecordDetail from "@/components/common/RecordDetail";
import { toSentenceCase, toSmartTitleCase, toUpperCase } from "@/utils/char";
import NumberInput from "@/components/common/NumberInput";
import { fNumberDoublePoint } from "@/utils/number";

const validationSchema = Yup.object({
  code: Yup.string()
    .trim()
    .required("This field is required.")
    .min(2, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),

  name: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),
  sponsor_type: Yup.string().required("This field is required."),
  contact_person: Yup.string()
    .trim()
    .max(150, "Maximum 150 characters allowed."),

  address: Yup.string().trim().max(150, "Maximum 150 characters allowed."),

  phone_number: Yup.string()
    .trim()
    .matches(/^255\d{9}$/, {
      message: "Enter a valid 12-digit number starting with 255.",
      excludeEmptyString: true,
    }),

  email: Yup.string().trim().email("Enter a valid email address."),

  description: Yup.string().trim().max(255, "Maximum 255 characters allowed."),
});

const typeOptions = [
  { value: "government", label: "Government" },
  { value: "partner", label: "Development Partner" },
  { value: "other", label: "Other" },
];

export const SponsorOverviewTab = ({ sponsorId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!sponsorId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadSponsorDetail(sponsorId);

      setData(response?.data ?? response);
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to load sponsor details. Please try again.";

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
  }, [sponsorId, showError]);

  useEffect(() => {
    setTimeout(() => {
      fetchDetail();
    }, 0);
  }, [fetchDetail]);

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      code: data?.code ?? "",
      name: data?.name ?? "",
      sponsor_type: data?.sponsor_type ?? "",
      contact_person: data?.contact_person ?? "",
      email: data?.email ?? "",
      address: data?.address ?? "",
      phone_number: data?.phone_number ?? "",
      description: data?.description ?? "",
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      const initialValues = formik.initialValues;

      const normalizeValues = (values) => ({
        code: values.code.trim(),
        name: values.name.trim(),
        sponsor_type: values.sponsor_type.trim(),
        contact_person: values.contact_person.trim(),
        email: values.email.trim(),
        address: values.address.trim(),
        phone_number: values.phone_number.trim(),
        description: values.description.trim(),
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
          title: "Updating Sponsor Details",
          description: "Please wait while we save your sponsor information.",
        });
        await updateSponsor(sponsorId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "Sponsor details updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to update sponsor details. Please try again.";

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
        <p>Unable to display sponsor information.</p>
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
      key: "sponsor_type",
      label: "Sponsor Category",
      value: data.sponsor_type ? toSmartTitleCase(data.sponsor_type) : "—",
    },
    {
      key: "email",
      label: "Email",
      value: data.email ? toSmartTitleCase(data.email) : "—",
    },
    {
      key: "address",
      label: "Address",
      value: data.address ? toSmartTitleCase(data.address) : "—",
    },
    {
      key: "phone_number",
      label: "Phone Number",
      value: data.phone_number ? toSmartTitleCase(data.phone_number) : "—",
    },
    {
      key: "contact_person",
      label: "Contact Person",
      value: data.contact_person ? toSmartTitleCase(data.contact_person) : "—",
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
      recordType="Sponsor"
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
          <div className="col-md-4">
            <label htmlFor="code" className="rea-record-detail__form-label">
              Code <span>*</span>
            </label>

            <Input
              id="code"
              name="code"
              size="large"
              className="rea-form__input"
              placeholder="Enter sponsor code"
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
              placeholder="Enter sponsor name"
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
              options={typeOptions}
              value={formik.values.sponsor_type || undefined}
              placeholder="Select sponsor category"
              onChange={(value) => formik.setFieldValue("sponsor_type", value)}
              onBlur={() => formik.setFieldTouched("sponsor_type", true)}
              disabled={formik.isSubmitting}
              status={
                formik.touched.sponsor_type && formik.errors.sponsor_type
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.sponsor_type && formik.errors.sponsor_type && (
              <div className="rea-form__error">
                {formik.errors.sponsor_type}
              </div>
            )}
          </div>

          <div className="col-md-3">
            <label htmlFor="address" className="rea-record-detail__form-label">
              Address
            </label>

            <Input
              id="address"
              name="address"
              size="large"
              className="rea-form__input"
              placeholder="Enter sponsor address"
              value={formik.values.address}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.address && formik.errors.address
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.address && formik.errors.address && (
              <div className="rea-form__error">{formik.errors.address}</div>
            )}
          </div>

          <div className="col-md-3">
            <label htmlFor="email" className="rea-record-detail__form-label">
              Email Address
            </label>

            <Input
              id="email"
              name="email"
              size="large"
              className="rea-form__input"
              placeholder="Enter sponsor email address"
              value={formik.values.email}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.email && formik.errors.email
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.email && formik.errors.email && (
              <div className="rea-form__error">{formik.errors.email}</div>
            )}
          </div>

          <div className="col-md-3">
            <label htmlFor="phone" className="rea-record-detail__form-label">
              Phone Number
            </label>

            <Input
              id="phone"
              name="phone"
              size="large"
              className="rea-form__input"
              placeholder="Enter sponsor phone number"
              value={formik.values.phone_number}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.phone_number && formik.errors.phone_number
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.phone_number && formik.errors.phone_number && (
              <div className="rea-form__error">
                {formik.errors.phone_number}
              </div>
            )}
          </div>

          <div className="col-md-3">
            <label
              htmlFor="contact_person"
              className="rea-record-detail__form-label"
            >
              Contact Person
            </label>

            <Input
              id="contact_person"
              name="contact_person"
              size="large"
              className="rea-form__input"
              placeholder="Enter contact person name"
              value={formik.values.contact_person}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.contact_person && formik.errors.contact_person
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.contact_person && formik.errors.contact_person && (
              <div className="rea-form__error">
                {formik.errors.contact_person}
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
              placeholder="Enter sponsor description"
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
