"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import { useState, useEffect, useMemo } from "react";
import dayjs from "dayjs";
import * as Yup from "yup";
import { Button, DatePicker, Input, Select } from "antd";
import {
  BookOutlined,
  SaveOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createProject } from "@/services/projectService";
import { loadProjectCategoryAll } from "@/services/catalogService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";
import { toSmartTitleCase } from "@/utils/char";

const validationSchema = Yup.object({
  code: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),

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

  planned_start_date: Yup.date()
    .typeError("Invalid date.")
    .required("This field is required.")
    .test(
      "future-start-date",
      "Start date must be later than today.",
      (value) => {
        if (!value) return true;

        return dayjs(value).isAfter(dayjs(), "day");
      },
    ),

  planned_end_date: Yup.date()
    .typeError("Invalid date.")
    .required("This field is required.")
    .test(
      "after-start-date",
      "End date must be at least one day after the start date.",
      function (value) {
        const { planned_start_date } = this.parent;

        if (!value || !planned_start_date) return true;

        return dayjs(value).isAfter(dayjs(planned_start_date), "day");
      },
    ),
});

export default function ProjectCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      setLoadingCategories(true);
      try {
        const data = await loadProjectCategoryAll();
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
      code: "",
      name: "",
      description: "",
      category: "",
      planned_start_date: "",
      planned_end_date: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Project",
        description: "Please wait while we save your project.",
      });
      try {
        const payload = {
          code: values.code.trim(),
          name: values.name.trim(),
          category: values.category,
          description: values.description.trim(),
          planned_start_date: dayjs(values.planned_start_date).format(
            "YYYY-MM-DD",
          ),
          planned_end_date: dayjs(values.planned_end_date).format("YYYY-MM-DD"),
        };

        await createProject(payload);

        showSuccess(
          "Project Created",
          "The project has been created successfully. You can now manage its items.",
        );

        router.push(`/projects`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create project. Please try again.";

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
      title="New Project"
      description="Create a new project for the READP platform."
      onBack={() => router.push(`/projects`)}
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
              <h3>Project Fields</h3>
              <p>Provide the basic information for your project.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="code">
                      Project Code
                      <span className="required">*</span>
                    </label>

                    <p>Enter a unique code for the project.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="code"
                      name="code"
                      size="large"
                      placeholder="Enter project code"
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
                      Project Name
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
                      placeholder="Enter project name"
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
                      Project Category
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
                    <label htmlFor="planned_dates">
                      Planned Project Duration
                      <span className="required">*</span>
                    </label>

                    <p>Select the planned start and end dates.</p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <DatePicker.RangePicker
                      id="planned_dates"
                      size="large"
                      format="DD MMM YYYY"
                      placeholder={["Start date", "End date"]}
                      suffixIcon={<CalendarOutlined />}
                      className="rea-form__date-picker"
                      style={{ width: "100%" }}
                      allowClear
                      disabled={formik.isSubmitting}
                      disabledDate={(current, info) => {
                        if (!current.isAfter(dayjs(), "day")) {
                          return true;
                        }

                        if (info?.from && current.isSame(info.from, "day")) {
                          return true;
                        }

                        return false;
                      }}
                      onChange={(dates) => {
                        formik.setValues({
                          ...formik.values,
                          planned_start_date:
                            dates?.[0]?.format("YYYY-MM-DD") ?? "",
                          planned_end_date:
                            dates?.[1]?.format("YYYY-MM-DD") ?? "",
                        });
                      }}
                      onBlur={() => {
                        formik.setFieldTouched("planned_start_date", true);
                        formik.setFieldTouched("planned_end_date", true);
                      }}
                      status={
                        (formik.touched.planned_start_date &&
                          formik.errors.planned_start_date) ||
                        (formik.touched.planned_end_date &&
                          formik.errors.planned_end_date)
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.planned_start_date &&
                      formik.errors.planned_start_date && (
                        <div className="rea-form__error">
                          <span className="me-5">
                            {formik.errors.planned_start_date}
                          </span>
                          <span className="justify-content-end align-self-end">
                            {formik.errors.planned_end_date}
                          </span>
                        </div>
                      )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="description">
                      Project Description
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
                      placeholder="Enter project description"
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
