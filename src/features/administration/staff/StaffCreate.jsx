"use client";

import { useFormik } from "formik";
import { useRouter } from "next/navigation";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";
import { useState, useEffect, useMemo } from "react";
import { loadDepartmentAll } from "@/services/managementService";
import { toSmartTitleCase } from "@/utils/char";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createUser } from "@/services/userService";
import { useGlobalLoading } from "@/providers/LoadingProvider";

import "@/styles/components/form-layout.scss";

const validationSchema = Yup.object({
  full_name: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),
  email: Yup.string()
    .trim()
    .required("This field is required.")
    .email("Enter a valid email address."),
  phone_number: Yup.string()
    .trim()
    .matches(/^255\d{9}$/, "Phone number must be 12 digits and start with 255")
    .required("This field is required."),
  department: Yup.string().required("This field is required."),
});

export default function StaffCreate() {
  const { showSuccess, showError } = useNotification();
  const router = useRouter();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [departments, setDepartments] = useState([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  useEffect(() => {
    const fetchDepartments = async () => {
      setLoadingDepartments(true);
      try {
        const response = await loadDepartmentAll();
        setDepartments(response.results);
      } catch (error) {
      } finally {
        setLoadingDepartments(false);
      }
    };

    fetchDepartments();
  }, []);
  const formik = useFormik({
    initialValues: {
      full_name: "",
      email: "",
      phone_number: "",
      department: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Staff",
        description: "Please wait while we save your staff.",
      });
      try {
        const payload = {
          full_name: values.full_name.trim(),
          email: values.email.trim(),
          phone_number: values.phone_number.trim(),
          user_type: "staff",
          department: values.department,
          is_active: true,
        };

        await createUser(payload);

        showSuccess(
          "Staff Created",
          "The staff has been created successfully. You can now manage its items.",
        );

        router.push("/administration/staff");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create staff. Please try again.";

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

  const departmentOptions = useMemo(
    () =>
      departments?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [departments],
  );

  return (
    <FormPage
      title="Create Staff"
      description="Create a new staff for the READP platform."
      onBack={() => router.push("/administration/staff")}
      onSubmit={formik.submitForm}
      submitLabel="Create Staff"
      loading={formik.isSubmitting}
    >
      <div className="rea-dictionary-create">
        <section className="rea-dictionary-create__card">
          {/* Card Header */}
          <div className="rea-dictionary-create__card-header">
            <div className="rea-dictionary-create__card-icon">
              <BookOutlined />
            </div>

            <div>
              <h3>Staff Fields</h3>
              <p>Provide the basic information for your staff.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="full-name">
                      Full Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter the full name of the staff.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="full-name"
                      name="full_name"
                      size="large"
                      placeholder="Enter full name"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.full_name}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.full_name && formik.errors.full_name
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.full_name && formik.errors.full_name && (
                      <div className="rea-form__error">
                        {formik.errors.full_name}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="email">
                      Email
                      <span className="required">*</span>
                    </label>

                    <p>{`Enter the staff's email address.`}</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="email"
                      name="email"
                      size="large"
                      placeholder="Enter email"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.email}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.email && formik.errors.email
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.email && formik.errors.email && (
                      <div className="rea-form__error">
                        {formik.errors.email}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="phone_number">
                      Phone Number
                      <span className="required">*</span>
                    </label>

                    <p>{`Enter the staff's phone number.`}</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="phone_number"
                      name="phone_number"
                      size="large"
                      placeholder="Enter phone number"
                      maxLength={15}
                      className="rea-form__input"
                      value={formik.values.phone_number}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.phone_number &&
                        formik.errors.phone_number
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.phone_number &&
                      formik.errors.phone_number && (
                        <div className="rea-form__error">
                          {formik.errors.phone_number}
                        </div>
                      )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="department">
                      Department
                      <span className="required">*</span>
                    </label>

                    <p>Select the department this staff belongs to.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="department"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select department"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={departmentOptions}
                      value={formik.values.department || undefined}
                      loading={loadingDepartments}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("department", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() => formik.setFieldTouched("department", true)}
                      status={
                        formik.touched.department && formik.errors.department
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.department && formik.errors.department && (
                      <div className="rea-form__error">
                        {formik.errors.department}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Form Actions */}
            <div className="rea-dictionary-create__actions">
              <Button
                htmlType="button"
                onClick={() => router.push("/administration/staff")}
                disabled={formik.isSubmitting}
              >
                Cancel
              </Button>

              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={formik.isSubmitting}
                className="rea-dictionary-create__submit"
              >
                save
              </Button>
            </div>
          </form>
        </section>
      </div>
    </FormPage>
  );
}
