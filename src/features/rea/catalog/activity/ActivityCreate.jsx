"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import { useState, useEffect, useMemo } from "react";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";

import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createActivity } from "@/services/catalogService";
import { loadDictionaryItemAll } from "@/services/dictionaryService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";
import { toSmartTitleCase } from "@/utils/char";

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
  unit: Yup.string().required("This field is required."),
});

export default function ActivityCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();
  const [units, setUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);

  useEffect(() => {
    const fetchUnits = async () => {
      setLoadingUnits(true);
      try {
        const data = await loadDictionaryItemAll({
          dictionary: "6820e313-e41b-409c-9eb1-ea1954448467",
        });
        setUnits(data.results);
      } catch (error) {
      } finally {
        setLoadingUnits(false);
      }
    };

    fetchUnits();
  }, []);

  const formik = useFormik({
    initialValues: {
      name: "",
      description: "",
      unit: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Activity",
        description: "Please wait while we save your activity.",
      });
      try {
        const payload = {
          name: values.name.trim(),
          unit: values.unit,
          costing_method: values.costing_method,
          description: values.description.trim(),
        };

        await createActivity(payload);

        showSuccess(
          "Activity Created",
          "The activity has been created successfully. You can now manage its items.",
        );

        router.push(`/catalog/activities`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create activity. Please try again.";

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

  const unitOptions = useMemo(
    () =>
      units?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [units],
  );

  return (
    <FormPage
      title="Create Activity"
      description="Create a new activity for the READP platform."
      onBack={() => router.push(`/catalog/activities`)}
      onSubmit={formik.submitForm}
      submitLabel="Create Activity"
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
              <h3>Activity Fields</h3>
              <p>Provide the basic information for your activity.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="name">
                      Activity Name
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
                      placeholder="Enter activity name"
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
                    <label htmlFor="unit">
                      Unit Measure
                      <span className="required">*</span>
                    </label>

                    <p>Select the unit this activity belongs to.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="unit"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select unit"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={unitOptions}
                      value={formik.values.unit || undefined}
                      loading={loadingUnits}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("unit", value ?? "");
                      }}
                      onBlur={() => formik.setFieldTouched("unit", true)}
                      status={
                        formik.touched.unit && formik.errors.unit
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.unit && formik.errors.unit && (
                      <div className="rea-form__error">
                        {formik.errors.unit}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="description">
                      Activity Description
                      <span className="required">*</span>
                    </label>

                    <p>Enter an activity description.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input.TextArea
                      id="description"
                      name="description"
                      size="large"
                      rows={4}
                      placeholder="Enter activity description"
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
                onClick={() => router.push(`/catalog/activities`)}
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
