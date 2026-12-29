"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createSponsor } from "@/services/fundingService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";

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

export default function SponsorCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();

  const formik = useFormik({
    initialValues: {
      code: "",
      name: "",
      sponsor_type: "",
      contact_person: "",
      address: "",
      phone_number: "",
      email: "",
      description: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Sponsor",
        description: "Please wait while we save your sponsor.",
      });
      try {
        const payload = {
          code: values.code.trim(),
          name: values.name.trim(),
          sponsor_type: values.sponsor_type,
          description: values.description.trim(),
          contact_person: values.contact_person.trim(),
          address: values.address.trim(),
          phone_number: values.phone_number.trim(),
          email: values.email.trim(),
        };

        await createSponsor(payload);

        showSuccess(
          "Sponsor Created",
          "The sponsor has been created successfully. You can now manage its details.",
        );

        router.push(`/funding/sponsors`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create sponsor. Please try again.";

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
      title="New Sponsor"
      description="Create a new sponsor for the READP platform."
      onBack={() => router.push(`/funding/sponsors`)}
      onSubmit={formik.submitForm}
      loading={formik.isSubmitting}
    >
      <div className="rea-dictionary-create">
        <section className="rea-dictionary-create__card">
          <div className="rea-dictionary-create__card-header">
            <div className="rea-dictionary-create__card-icon">
              <BookOutlined />
            </div>

            <div>
              <h3>Sponsor Fields</h3>
              <p>Provide the basic information for the sponsor.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="code">
                      Code (abbreviation)
                      <span className="required">*</span>
                    </label>

                    <p>Enter a unique code for the sponsor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="code"
                      name="code"
                      size="large"
                      placeholder="Enter sponsor code"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.code}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.code && formik.errors.code ? "error" : ""
                      }
                    />

                    {formik.touched.code && formik.errors.code && (
                      <div className="rea-form__error">
                        {formik.errors.code}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="name">
                      Sponsor Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter name for the sponsor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="name"
                      name="name"
                      size="large"
                      placeholder="Enter sponsor name"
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
                    <label htmlFor="category">
                      Sponsor Category
                      <span className="required">*</span>
                    </label>

                    <p>Select the category this sponsor belongs to.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="category"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select category"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={typeOptions}
                      value={formik.values.sponsor_type || undefined}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("sponsor_type", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() =>
                        formik.setFieldTouched("sponsor_type", true)
                      }
                      status={
                        formik.touched.sponsor_type &&
                        formik.errors.sponsor_type
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.sponsor_type &&
                      formik.errors.sponsor_type && (
                        <div className="rea-form__error">
                          {formik.errors.sponsor_type}
                        </div>
                      )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="address">Address</label>

                    <p>Enter address for the sponsor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="address"
                      name="address"
                      size="large"
                      placeholder="Enter sponsor address"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.address}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.address && formik.errors.address
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.address && formik.errors.address && (
                      <div className="rea-form__error">
                        {formik.errors.address}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="email">Email Address</label>

                    <p>Enter email address for the sponsor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="email"
                      name="email"
                      size="large"
                      placeholder="Enter sponsor email"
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
                    <label htmlFor="phone_number">Phone Number</label>

                    <p>Enter phone number for the sponsor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="phone_number"
                      name="phone_number"
                      size="large"
                      placeholder="Enter sponsor phone number"
                      maxLength={150}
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
                    <label htmlFor="contact_person">Contact Person</label>

                    <p>Enter contact person for the sponsor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="contact_person"
                      name="contact_person"
                      size="large"
                      placeholder="Enter contact person"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.contact_person}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.contact_person &&
                        formik.errors.contact_person
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.contact_person &&
                      formik.errors.contact_person && (
                        <div className="rea-form__error">
                          {formik.errors.contact_person}
                        </div>
                      )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="description">
                      Description
                      <span className="required">*</span>
                    </label>

                    <p>Enter sponsor description.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input.TextArea
                      id="description"
                      name="description"
                      size="large"
                      rows={3}
                      placeholder="Enter sponsor description"
                      maxLength={255}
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
                onClick={() => router.push(`/funding/sponsors`)}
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
                Save
              </Button>
            </div>
          </form>
        </section>
      </div>
    </FormPage>
  );
}
