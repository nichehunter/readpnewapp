"use client";
import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";

import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createPermission } from "@/services/managementService";
import { useGlobalLoading } from "@/providers/LoadingProvider";

import "@/styles/components/form-layout.scss";

const validationSchema = Yup.object({
  name: Yup.string()
    .trim()
    .required("Permission name is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed.")
    .matches(
      /^[a-z][a-z0-9_]*$/,
      "Use lowercase letters, numbers, and underscores (_) only. Spaces are not allowed.",
    ),
  description: Yup.string().nullable(),
  allowed_user_types: Yup.array().of(Yup.string()).nullable(),
});

const USER_TYPE_OPTIONS = [
  { value: "staff", label: "Staff" },
  { value: "contractor", label: "Contractor" },
  { value: "sponsor", label: "Sponsor" },
  { value: "consultant", label: "Consultant" },
  { value: "other", label: "Other" },
];

export default function PermissionCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();
  const formik = useFormik({
    initialValues: {
      name: "",
      description: "",
      allowed_user_types: [],
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Permission",
        description: "Please wait while we save your permission.",
      });
      try {
        const payload = {
          name: values.name.trim(),
          description: values.description?.trim() || null,
          allowed_user_types: values.allowed_user_types || [],
        };

        await createPermission(payload);

        showSuccess(
          "Permission Created",
          "The permission has been created successfully. You can now manage its items.",
        );

        router.push(`/administration/permissions`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create permission. Please try again.";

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

  return (
    <FormPage
      title="Create Permission"
      description="Create a new permission for the READP platform."
      onBack={() => router.push(`/administration/permissions`)}
      onSubmit={formik.submitForm}
      submitLabel="Create Permission"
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
              <h3>Permission Fields</h3>
              <p>Provide the basic information for your permission.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="permission-name">
                      Permission Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter a unique name.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="permission-name"
                      name="name"
                      size="large"
                      placeholder="Enter permission name"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.name}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.name && formik.errors.name ? "error" : ""
                      }
                    />

                    {formik.touched.name && formik.errors.name && (
                      <div className="rea-form__error">
                        {formik.errors.name}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="allowed-user-types">
                      Allowed User Types
                    </label>

                    <p>Select the user types allowed.</p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="allowed-user-types"
                      mode="multiple"
                      size="large"
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      placeholder="Select allowed user types"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={USER_TYPE_OPTIONS}
                      value={formik.values.allowed_user_types}
                      onChange={(values) => {
                        formik.setFieldValue("allowed_user_types", values);
                      }}
                      onBlur={() => {
                        formik.setFieldTouched("allowed_user_types", true);
                      }}
                      disabled={formik.isSubmitting}
                      maxTagCount="responsive"
                      status={
                        formik.touched.allowed_user_types &&
                        formik.errors.allowed_user_types
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.allowed_user_types &&
                      formik.errors.allowed_user_types && (
                        <div className="rea-form__error">
                          {formik.errors.allowed_user_types}
                        </div>
                      )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="permission-name">Description</label>

                    <p>Enter a description for the permission.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="permission-description"
                      name="description"
                      size="large"
                      placeholder="Enter permission description"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.description}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.description && formik.errors.description
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.description &&
                      formik.errors.description && (
                        <div className="rea-form__error">
                          {formik.errors.description}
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
                onClick={() => router.push(`/administration/permissions`)}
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
