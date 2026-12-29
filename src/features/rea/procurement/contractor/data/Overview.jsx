"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { Button, Input, Skeleton, Select } from "antd";
import { FolderOpenOutlined, UserOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  loadContractorDetail,
  updateContractor,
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
  tin_number: Yup.string().required("This field is required."),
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
  remarks: Yup.string().trim().max(255, "Maximum 255 characters allowed."),
});

export const ContractorOverviewTab = ({ contractorId }) => {
  const { showError, showSuccess } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!contractorId) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const response = await loadContractorDetail(contractorId);

      setData(response?.data ?? response);
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to load contractor details. Please try again.";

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
  }, [contractorId, showError]);

  useEffect(() => {
    setTimeout(() => {
      fetchDetail();
    }, 0);
  }, [fetchDetail]);

  const formik = useFormik({
    enableReinitialize: true,

    initialValues: {
      name: data?.name ?? "",
      tin_number: data?.tin_number ?? "",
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
        tin_number: values.tin_number.trim(),
        name: values.name.trim(),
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
          title: "Updating Contractor Details",
          description: "Please wait while we save your contractor information.",
        });
        await updateContractor(contractorId, changedFields);

        await fetchDetail();

        setEditing(false);

        showSuccess("Success", "Contractor details updated successfully.");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to update contractor details. Please try again.";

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
        <p>Unable to display contractor information.</p>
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
      key: "tin_number",
      label: "TIN Number",
      value: data.tin_number ? toUpperCase(data.tin_number) : "—",
    },
    {
      key: "email",
      label: "Email",
      value: data.email ? data.email : "—",
    },
    {
      key: "phone_number",
      label: "Phone Number",
      value: data.phone_number ? `+${data.phone_number}` : "—",
    },
    {
      key: "address",
      label: "Address",
      value: data.address ? toSmartTitleCase(data.address) : "—",
      halfWidth: true,
    },
    {
      key: "contact_person",
      label: "Contact Person",
      value: data.contact_person ? toSmartTitleCase(data.contact_person) : "—",
      halfWidth: true,
    },
    {
      key: "remarks",
      label: "Remarks",
      value: data.remarks ? toSentenceCase(data.remarks) : "—",
      fullWidth: true,
    },
  ];

  return (
    <RecordDetail
      recordName={data.name}
      recordType="Contractor"
      recordId={data.id}
      status={data.status ? toSmartTitleCase(data.status) : "—"}
      icon={<UserOutlined />}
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
            <label
              htmlFor="tin_number"
              className="rea-record-detail__form-label"
            >
              TIN Number <span>*</span>
            </label>

            <Input
              id="tin_number"
              name="tin_number"
              size="large"
              className="rea-form__input"
              placeholder="Enter TIN number"
              value={formik.values.tin_number}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.tin_number && formik.errors.tin_number
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.tin_number && formik.errors.tin_number && (
              <div className="rea-form__error">{formik.errors.tin_number}</div>
            )}
          </div>
          <div className="col-md-4">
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

          <div className="col-md-4">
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

          <div className="col-md-4">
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

          <div className="col-md-4">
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
            <label htmlFor="remarks" className="rea-record-detail__form-label">
              Remarks
            </label>

            <Input.TextArea
              id="remarks"
              name="remarks"
              rows={4}
              maxLength={255}
              showCount
              className="rea-form__input"
              placeholder="Enter remarks"
              value={formik.values.remarks}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={
                formik.touched.remarks && formik.errors.remarks
                  ? "error"
                  : undefined
              }
            />

            {formik.touched.remarks && formik.errors.remarks && (
              <div className="rea-form__error">{formik.errors.remarks}</div>
            )}
          </div>
        </div>
      </form>
    </RecordDetail>
  );
};
