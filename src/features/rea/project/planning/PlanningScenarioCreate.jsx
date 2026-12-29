"use client";

import { useParams, useRouter } from "next/navigation";
import { useFormik } from "formik";
import { useState, useEffect } from "react";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { loadProjectShort } from "@/services/projectService";
import { createScenario } from "@/services/planningService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import NumberInput from "@/components/common/NumberInput";

const validationSchema = Yup.object({
  name: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),
  description: Yup.string()
    .trim()
    .required("This field is required.")
    .min(10, "Enter at least 10 characters.")
    .max(255, "Maximum 255 characters allowed."),
  currency: Yup.string().required("This field is required."),
  budget_limit: Yup.number()
    .typeError("Invalid number.")
    .required("This field is required.")
    .min(0, "Budget limit must be a positive number."),
});

const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EURO", label: "EURO" },
];

export default function PlanningScenarioCreate() {
  const { projectId } = useParams();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();
  const [project, setProject] = useState(null);

  useEffect(() => {
    const fetchProject = async () => {
      try {
        const data = await loadProjectShort(projectId);

        setProject(data);
      } catch (error) {}
    };

    if (projectId) {
      fetchProject();
    }
  }, [projectId]);

  const handleBack = () => {
    const params = new URLSearchParams();
    params.set("tab", "planning");
    const query = params.toString();

    router.push(
      `/projects/${encodeURIComponent(projectId)}${query ? `?${query}` : ""}`,
    );
  };

  const formik = useFormik({
    initialValues: {
      name: "",
      description: "",
      currency: "",
      budget_limit: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Scenario",
        description: "Please wait while we save your scenario.",
      });
      try {
        const payload = {
          project: projectId,
          name: values.name.trim(),
          description: values.description.trim(),
          currency: values.currency,
          budget_limit: values.budget_limit,
          next_stage_id: "21b56dd8-b6dc-4850-a992-908619306c71",
        };

        await createScenario(payload);

        showSuccess(
          "Scenario Created",
          "The scenario has been created successfully. You can now manage its items.",
        );

        handleBack();
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create scenario. Please try again.";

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
      title={
        <>
          <span>{toUpperCase(project?.code)} - </span>
          <span>{toSmartTitleCase(project?.name)}</span>
        </>
      }
      description="New scenario will be created under this project."
      onBack={handleBack}
      onSubmit={formik.submitForm}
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
              <h3>Planning Scenario</h3>
              <p>Provide the basic information for your planning scenario.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="name">
                      Scenario Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter a unique name.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="name"
                      name="name"
                      size="large"
                      placeholder="Enter scenario name"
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
                    <label htmlFor="currency">
                      Currency
                      <span className="required">*</span>
                    </label>

                    <p>Select the currency for this scenario.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="currency"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select currency"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={currencyOptions}
                      value={formik.values.currency || undefined}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("currency", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() => formik.setFieldTouched("currency", true)}
                      status={
                        formik.touched.currency && formik.errors.currency
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.currency && formik.errors.currency && (
                      <div className="rea-form__error">
                        {formik.errors.currency}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="budget_limit">
                      Budget Limit
                      <span className="required">*</span>
                    </label>

                    <p>Enter the budget limit for this scenario.</p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <NumberInput
                      name="budget_limit"
                      placeholder="Enter budget limit"
                      value={formik.values.budget_limit}
                      onChange={(value) => {
                        formik.setFieldValue("budget_limit", value);
                      }}
                      onBlur={() => {
                        formik.setFieldTouched("budget_limit", true);
                      }}
                      min={0}
                      step={0.01}
                      precision={2}
                      status={
                        formik.touched.budget_limit &&
                        formik.errors.budget_limit
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.budget_limit &&
                      formik.errors.budget_limit && (
                        <div
                          id={`budget-limit-error`}
                          className="rea-name-modal__error"
                        >
                          {formik.errors.budget_limit}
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

                    <p>Enter a scenario description.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input.TextArea
                      id="description"
                      name="description"
                      size="large"
                      rows={4}
                      placeholder="Enter scenario description"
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
                onClick={() => router.push(`/catalog/project-categories`)}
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
