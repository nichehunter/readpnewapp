"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createContractor } from "@/services/procurementService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";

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

export default function ContractorCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();

  const formik = useFormik({
    initialValues: {
      name: "",
      tin_number: "",
      contact_person: "",
      address: "",
      phone_number: "",
      email: "",
      remarks: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Contractor",
        description: "Please wait while we save your contractor.",
      });
      try {
        const payload = {
          name: values.name.trim(),
          tin_number: values.tin_number.trim(),
          remarks: values.remarks.trim(),
          contact_person: values.contact_person.trim(),
          address: values.address.trim(),
          phone_number: values.phone_number.trim(),
          email: values.email.trim(),
        };

        await createContractor(payload);

        showSuccess(
          "Contractor Created",
          "The contractor has been created successfully. You can now manage its details.",
        );

        router.push(`/procurement/contractors`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create contractor. Please try again.";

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
      title="New Contractor"
      description="Create a new contractor for the READP platform."
      onBack={() => router.push(`/procurement/contractors`)}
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
              <h3>Contractor Fields</h3>
              <p>Provide the basic information for the contractor.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="name">
                      Contractor Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter name for the contractor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="name"
                      name="name"
                      size="large"
                      placeholder="Enter contractor name"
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
                    <label htmlFor="tin_number">
                      TIN Number
                      <span className="required">*</span>
                    </label>

                    <p>Enter the TIN number for the contractor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="tin_number"
                      name="tin_number"
                      size="large"
                      placeholder="Enter TIN number"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.tin_number}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.tin_number && formik.errors.tin_number
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.tin_number && formik.errors.tin_number && (
                      <div className="rea-form__error">
                        {formik.errors.tin_number}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="address">Address</label>

                    <p>Enter address for the contractor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="address"
                      name="address"
                      size="large"
                      placeholder="Enter contractor address"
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

                    <p>Enter email address for the contractor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="email"
                      name="email"
                      size="large"
                      placeholder="Enter contractor email"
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

                    <p>Enter phone number for the contractor.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="phone_number"
                      name="phone_number"
                      size="large"
                      placeholder="Enter contractor phone number"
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

                    <p>Enter contact person for the contractor.</p>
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
                    <label htmlFor="remarks">
                      Remarks
                      <span className="required">*</span>
                    </label>

                    <p>Enter contractor remarks.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input.TextArea
                      id="remarks"
                      name="remarks"
                      size="large"
                      rows={3}
                      placeholder="Enter contractor remarks"
                      maxLength={255}
                      className="rea-form__input"
                      value={formik.values.remarks}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.remarks && formik.errors.remarks
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.remarks && formik.errors.remarks && (
                      <div className="rea-form__error">
                        {formik.errors.remarks}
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
