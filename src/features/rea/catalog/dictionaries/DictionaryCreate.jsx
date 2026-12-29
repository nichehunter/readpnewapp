"use client";

import { useFormik } from "formik";
import * as Yup from "yup";
import { Button, Input } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";

import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { useRouter } from "next/navigation";
import { createDictionary } from "@/services/dictionaryService";
import { useGlobalLoading } from "@/providers/LoadingProvider";

import "@/styles/components/form-layout.scss";

const validationSchema = Yup.object({
  code: Yup.string().nullable(),
  name: Yup.string()
    .trim()
    .required("Dictionary name is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),
});

export default function DictionaryCreate() {
  const router = useRouter();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const formik = useFormik({
    initialValues: {
      code: "",
      name: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Dictionary",
        description: "Please wait while we save your dictionary.",
      });
      try {
        const payload = {
          code: values.code?.trim() || null,
          name: values.name.trim(),
        };

        await createDictionary(payload);

        showSuccess(
          "Dictionary Created",
          "The dictionary has been created successfully. You can now manage its items.",
        );

        router.push(`/catalog/dictionaries`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create dictionary. Please try again.";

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
      title="Create Dictionary"
      description="Create a new dictionary for the READP platform."
      onBack={() => router.push(`/catalog/dictionaries`)}
      onSubmit={formik.submitForm}
      submitLabel="Create Dictionary"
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
              <h3>Dictionary Fields</h3>
              <p>Provide the basic information for your dictionary.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                {/* LABEL LEFT */}
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="dictionary-code">Dictionary Code</label>

                    <p>Optional. Enter a unique code.</p>
                  </div>
                </div>

                {/* INPUT RIGHT */}
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="dictionary-code"
                      name="code"
                      size="large"
                      placeholder="Enter dictionary code"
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
              <div className="row g-3 align-items-start">
                {/* LABEL LEFT */}
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="dictionary-name">
                      Dictionary Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter a unique name.</p>
                  </div>
                </div>

                {/* INPUT RIGHT */}
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="dictionary-name"
                      name="name"
                      size="large"
                      placeholder="Enter dictionary name"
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
            </div>

            {/* Form Actions */}
            <div className="rea-dictionary-create__actions">
              <Button
                htmlType="button"
                onClick={() => router.push(`/catalog/dictionaries`)}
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
