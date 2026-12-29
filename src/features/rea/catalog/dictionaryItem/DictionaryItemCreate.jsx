"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import { useState, useEffect, useMemo } from "react";
import * as Yup from "yup";
import { Button, Input, Select } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";

import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import {
  createDictionaryItem,
  loadDictionaryAll,
  loadDictionaryItemAll,
} from "@/services/dictionaryService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";
import { toSmartTitleCase } from "@/utils/char";

const validationSchema = Yup.object({
  code: Yup.string().nullable(),
  name: Yup.string()
    .trim()
    .required("Dictionary name is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),
  dictionary: Yup.string().required("Dictionary is required."),
  parent: Yup.string().nullable(),
});

export default function DictionaryItemCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();
  const [dictionaries, setDictionaries] = useState([]);
  const [parentItems, setParentItems] = useState([]);
  const [loadingDictionaries, setLoadingDictionaries] = useState(false);
  const [loadingParents, setLoadingParents] = useState(false);

  useEffect(() => {
    const fetchDictionaries = async () => {
      setLoadingDictionaries(true);
      try {
        const data = await loadDictionaryAll();
        setDictionaries(data.results);
      } catch (error) {
      } finally {
        setLoadingDictionaries(false);
      }
    };

    fetchDictionaries();
  }, []);

  const formik = useFormik({
    initialValues: {
      code: "",
      name: "",
      dictionary: "",
      parent: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Dictionary Item",
        description: "Please wait while we save your dictionary item.",
      });
      try {
        const payload = {
          name: values.name.trim(),
          dictionary: values.dictionary,
          parent: values.parent,
        };

        await createDictionaryItem(payload);

        showSuccess(
          "Dictionary Item Created",
          "The dictionary item has been created successfully. You can now manage its items.",
        );

        router.push(`/catalog/dictionary-items`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to create dictionary item. Please try again.";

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

  useEffect(() => {
    const fetchParentItems = async () => {
      if (!formik.values.dictionary) return;
      setLoadingParents(true);
      try {
        const data = await loadDictionaryItemAll({
          dictionary: formik.values.dictionary,
        });
        setParentItems(data.results);
      } catch (error) {
      } finally {
        setLoadingParents(false);
      }
    };

    fetchParentItems();
  }, [formik.values.dictionary]);

  const dictionaryOptions = useMemo(
    () =>
      dictionaries?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [dictionaries],
  );

  const parentOptions = useMemo(
    () =>
      parentItems?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [parentItems],
  );

  return (
    <FormPage
      title="Create Dictionary Item"
      description="Create a new dictionary item for the READP platform."
      onBack={() => router.push(`/catalog/dictionary-items`)}
      onSubmit={formik.submitForm}
      submitLabel="Create Dictionary Item"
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
              <h3>Dictionary Item Fields</h3>
              <p>Provide the basic information for your dictionary item.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="dictionary">
                      Dictionary
                      <span className="required">*</span>
                    </label>

                    <p>Select the dictionary this item belongs to.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="dictionary"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select dictionary"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={dictionaryOptions}
                      value={formik.values.dictionary || undefined}
                      loading={loadingDictionaries}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("dictionary", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() => formik.setFieldTouched("dictionary", true)}
                      status={
                        formik.touched.dictionary && formik.errors.dictionary
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.dictionary && formik.errors.dictionary && (
                      <div className="rea-form__error">
                        {formik.errors.dictionary}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="dictionary-code">
                      Dictionary Item Code
                      <span className="required">*</span>
                    </label>

                    <p>Optional. Enter a unique code.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="dictionary-code"
                      name="code"
                      size="large"
                      placeholder="Enter dictionary item code"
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
                    <label htmlFor="dictionary-name">
                      Dictionary Item Name
                      <span className="required">*</span>
                    </label>

                    <p>Enter a unique name.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="dictionary-name"
                      name="name"
                      size="large"
                      placeholder="Enter dictionary item name"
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
              <div className="row g-3 align-items-start">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="parent-item">Parent Item</label>

                    <p>Optional, Select the parent item belongs to.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="parent-item"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder={
                        formik.values.dictionary
                          ? "Select parent item (optional)"
                          : "Select a dictionary first"
                      }
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={parentOptions}
                      value={formik.values.parent || undefined}
                      loading={loadingParents}
                      disabled={
                        !formik.values.dictionary ||
                        loadingParents ||
                        formik.isSubmitting
                      }
                      onChange={(value) => {
                        formik.setFieldValue("parent", value ?? "");
                      }}
                      onBlur={() => formik.setFieldTouched("parent", true)}
                      status={
                        formik.touched.parent && formik.errors.parent
                          ? "error"
                          : undefined
                      }
                      notFoundContent={
                        loadingParents
                          ? "Loading parent items..."
                          : "No parent items available"
                      }
                    />

                    {formik.touched.parent && formik.errors.parent && (
                      <div className="rea-form__error">
                        {formik.errors.parent}
                      </div>
                    )}

                    {formik.touched.parent && formik.errors.parent && (
                      <div className="rea-form__error">
                        {formik.errors.parent}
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
                onClick={() => router.push(`/catalog/dictionary-items`)}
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
