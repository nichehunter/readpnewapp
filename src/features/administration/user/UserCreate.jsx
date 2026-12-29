"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";
import { useState, useEffect, useMemo } from "react";
import { loadOrganizationAll } from "@/services/managementService";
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
  organization: Yup.string().required("This field is required."),
  user_type: Yup.string().required("This field is required."),
});

const USER_TYPE_OPTIONS = [
  { value: "contractor", label: "Contractor" },
  { value: "sponsor", label: "Sponsor" },
  { value: "consultant", label: "Consultant" },
  { value: "other", label: "Other" },
];

export default function UserCreate() {
  const { showSuccess, showError } = useNotification();
  const router = useRouter();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [organizations, setOrganizations] = useState([]);
  const [loadingOrganizations, setLoadingOrganizations] = useState(false);
  useEffect(() => {
    const fetchOrganizations = async () => {
      setLoadingOrganizations(true);
      try {
        const response = await loadOrganizationAll();
        setOrganizations(response.results);
      } catch (error) {
      } finally {
        setLoadingOrganizations(false);
      }
    };

    fetchOrganizations();
  }, []);
  const formik = useFormik({
    initialValues: {
      full_name: "",
      email: "",
      phone_number: "",
      organization: "",
      user_type: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating User",
        description: "Please wait while we save your user.",
      });
      try {
        const payload = {
          full_name: values.full_name.trim(),
          email: values.email.trim(),
          phone_number: values.phone_number.trim(),
          user_type: values.user_type.trim(),
          organization: values.organization,
          is_active: true,
        };

        await createUser(payload);

        showSuccess(
          "User Created",
          "The user has been created successfully. You can now manage its items.",
        );

        router.push("/administration/users");
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create user. Please try again.";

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

  const organizationOptions = useMemo(
    () =>
      organizations?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [organizations],
  );

  return (
    <FormPage
      title="Create User"
      description="Create a new user for the READP platform."
      onBack={() => router.push("/administration/users")}
      onSubmit={formik.submitForm}
      submitLabel="Create User"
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
              <h3>User Fields</h3>
              <p>Provide the basic information for your user.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="department">
                      User Type
                      <span className="required">*</span>
                    </label>

                    <p>Select the type of user you want to create.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="user-type"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select user type"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={USER_TYPE_OPTIONS}
                      value={formik.values.user_type || undefined}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("user_type", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() => formik.setFieldTouched("user_type", true)}
                      status={
                        formik.touched.user_type && formik.errors.user_type
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.user_type && formik.errors.user_type && (
                      <div className="rea-form__error">
                        {formik.errors.user_type}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="full-name">
                      Full Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter the full name of the user.</p>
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

                    <p>{`Enter the user's email address.`}</p>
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

                    <p>{`Enter the user's phone number.`}</p>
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
                      Organization
                      <span className="required">*</span>
                    </label>

                    <p>Select the organization this user belongs to.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="organization"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select organization"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={organizationOptions}
                      value={formik.values.organization || undefined}
                      loading={loadingOrganizations}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("organization", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() =>
                        formik.setFieldTouched("organization", true)
                      }
                      status={
                        formik.touched.organization &&
                        formik.errors.organization
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.organization &&
                      formik.errors.organization && (
                        <div className="rea-form__error">
                          {formik.errors.organization}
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
                onClick={() => router.back()}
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
