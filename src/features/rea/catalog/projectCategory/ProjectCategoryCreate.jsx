"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import { useState, useEffect, useMemo } from "react";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";

import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createProjectCategory } from "@/services/catalogService";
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
  category: Yup.string().required("This field is required."),
});

export default function ProjectCategoryCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      setLoadingCategories(true);
      try {
        const data = await loadDictionaryItemAll({
          dictionary: "7116ff3f-02ec-421e-a26a-a6286e1d982c",
        });
        setCategories(data.results);
      } catch (error) {
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  const formik = useFormik({
    initialValues: {
      name: "",
      description: "",
      category: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Project Category",
        description: "Please wait while we save your project category.",
      });
      try {
        const payload = {
          name: values.name.trim(),
          category: values.category,
          description: values.description.trim(),
        };

        await createProjectCategory(payload);

        showSuccess(
          "Project Category Created",
          "The project category has been created successfully. You can now manage its items.",
        );

        router.push(`/catalog/project-categories`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to create project category. Please try again.";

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

  const categoryOptions = useMemo(
    () =>
      categories?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [categories],
  );

  return (
    <FormPage
      title="Create Project Category"
      description="Create a new project category for the READP platform."
      onBack={() => router.push(`/catalog/project-categories`)}
      onSubmit={formik.submitForm}
      submitLabel="Create Project Category"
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
              <h3>Project Category Fields</h3>
              <p>Provide the basic information for your project category.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="category">
                      Category
                      <span className="required">*</span>
                    </label>

                    <p>Select the category this item belongs to.</p>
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
                      options={categoryOptions}
                      value={formik.values.category || undefined}
                      loading={loadingCategories}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("category", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() => formik.setFieldTouched("category", true)}
                      status={
                        formik.touched.category && formik.errors.category
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.category && formik.errors.category && (
                      <div className="rea-form__error">
                        {formik.errors.category}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="name">
                      Project Category Name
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
                      placeholder="Enter project category name"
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
                    <label htmlFor="description">
                      Project Category Description
                      <span className="required">*</span>
                    </label>

                    <p>Enter a unique description.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input.TextArea
                      id="description"
                      name="description"
                      size="large"
                      rows={4}
                      placeholder="Enter project category description"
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
