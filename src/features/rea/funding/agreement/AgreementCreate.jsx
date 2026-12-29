"use client";

import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import dayjs from "dayjs";
import * as Yup from "yup";
import { Button, Input, Select, DatePicker } from "antd";
import {
  BookOutlined,
  SaveOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import { createAgreement, loadSponsorAll } from "@/services/fundingService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";
import NumberInput from "@/components/common/NumberInput";
import FileUpload from "@/components/common/FileUpload";
import { useEffect, useMemo, useState } from "react";
import { toSmartTitleCase } from "@/utils/char";

const optionalDate = () =>
  Yup.date()
    .nullable()
    .transform((value, originalValue) =>
      originalValue === "" || originalValue == null ? null : value,
    )
    .typeError("Enter a valid date.");

const validationSchema = Yup.object({
  title: Yup.string()
    .trim()
    .required("This field is required.")
    .min(3, "Enter at least 3 characters.")
    .max(150, "Maximum 150 characters allowed."),

  sponsor: Yup.string().required("This field is required."),
  funding_type: Yup.string().required("This field is required."),

  currency: Yup.string().required("This field is required."),

  committed_amount: Yup.number()
    .nullable()
    .transform((value, originalValue) =>
      originalValue === "" || originalValue == null ? null : value,
    )
    .typeError("Enter a valid number.")
    .moreThan(0, "Amount must be greater than zero.")
    .test(
      "decimal-places",
      "Maximum 2 decimal places allowed.",
      (value) => value == null || /^\d+(\.\d{1,2})?$/.test(String(value)),
    ),

  description: Yup.string().trim().max(255, "Maximum 255 characters allowed."),
  document: Yup.string()
    .nullable()
    .test(
      "valid-document",
      "Please upload a valid PDF or Word document.",
      (value) =>
        !value ||
        /^data:(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,[A-Za-z0-9+/]+={0,2}$/.test(
          value,
        ),
    ),

  agreement_date: optionalDate(),

  signed_at: optionalDate()
    .test(
      "agreement-required",
      "Agreement date is required before signing.",
      function (value) {
        if (!value) return true;
        return Boolean(this.parent.agreement_date);
      },
    )
    .test(
      "signed-after-agreement",
      "Signed date cannot be earlier than agreement date.",
      function (value) {
        const { agreement_date } = this.parent;
        if (!value || !agreement_date) return true;

        return (
          new Date(value).toDateString() ===
            new Date(agreement_date).toDateString() ||
          new Date(value).setHours(0, 0, 0, 0) >=
            new Date(agreement_date).setHours(0, 0, 0, 0)
        );
      },
    ),

  start_date: optionalDate()
    .test(
      "signed-required",
      "Signed date is required before start date.",
      function (value) {
        if (!value) return true;
        return Boolean(this.parent.signed_at);
      },
    )
    .test(
      "start-after-signed",
      "Start date cannot be earlier than signed date.",
      function (value) {
        const { signed_at } = this.parent;
        if (!value || !signed_at) return true;

        return (
          new Date(value).setHours(0, 0, 0, 0) >=
          new Date(signed_at).setHours(0, 0, 0, 0)
        );
      },
    ),

  end_date: optionalDate()
    .test(
      "start-required",
      "Start date is required before end date.",
      function (value) {
        if (!value) return true;
        return Boolean(this.parent.start_date);
      },
    )
    .test(
      "end-after-start",
      "End date cannot be earlier than start date.",
      function (value) {
        const { start_date } = this.parent;
        if (!value || !start_date) return true;

        return (
          new Date(value).setHours(0, 0, 0, 0) >=
          new Date(start_date).setHours(0, 0, 0, 0)
        );
      },
    ),
});

const typeOptions = [
  { value: "grant", label: "Grant" },
  { value: "loan", label: "Loan" },
  { value: "government", label: "Government Budget" },
  { value: "other", label: "Other" },
];

const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
];

export default function AgreementCreate() {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const router = useRouter();
  const [sponsors, setSponsors] = useState([]);
  const [loadingSponsors, setLoadingSponsors] = useState(false);

  useEffect(() => {
    const fetchSponsors = async () => {
      setLoadingSponsors(true);
      try {
        const data = await loadSponsorAll();
        setSponsors(data.results);
      } catch (error) {
      } finally {
        setLoadingSponsors(false);
      }
    };

    fetchSponsors();
  }, []);

  const formik = useFormik({
    initialValues: {
      title: "",
      sponsor: "",
      funding_type: "",
      currency: "",
      description: "",
      agreement_date: "",
      signed_at: "",
      start_date: "",
      end_date: "",
      committed_amount: "",
      document: "",
    },

    validationSchema,

    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, { setFieldError, setSubmitting }) => {
      showLoading({
        title: "Creating Agreement",
        description: "Please wait while we save your agreement.",
      });
      try {
        const payload = {
          title: values.title.trim(),
          sponsor: values.sponsor.trim(),
          funding_type: values.funding_type,
          currency: values.currency,
          description: values.description.trim(),
          agreement_date: values.agreement_date,
          signed_at: values.signed_at,
          start_date: values.start_date,
          end_date: values.end_date,
          committed_amount: values.committed_amount
            ? parseFloat(values.committed_amount)
            : 0,
          document: values.document,
        };

        await createAgreement(payload);

        showSuccess(
          "Agreement Created",
          "The agreement has been created successfully. You can now manage its details.",
        );

        router.push(`/funding/agreements`);
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create agreement. Please try again.";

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

  const sponsorOptions = useMemo(
    () =>
      sponsors?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [sponsors],
  );

  return (
    <FormPage
      title="New Agreement"
      description="Create a new agreement for the READP platform."
      onBack={() => router.push(`/funding/agreements`)}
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
              <h3>Funding Agreement Fields</h3>
              <p>Provide the basic information for the funding agreement.</p>
            </div>
          </div>

          {/* Native HTML Form */}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="sponsor">
                      Sponsor
                      <span className="required">*</span>
                    </label>

                    <p>Select the sponsor for this agreement.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="sponsor"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select sponsor"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={sponsorOptions}
                      value={formik.values.sponsor || undefined}
                      loading={loadingSponsors}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("sponsor", value ?? "");
                      }}
                      onBlur={() => formik.setFieldTouched("sponsor", true)}
                      status={
                        formik.touched.sponsor && formik.errors.sponsor
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.sponsor && formik.errors.sponsor && (
                      <div className="rea-form__error">
                        {formik.errors.sponsor}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="title">
                      Title
                      <span className="required">*</span>
                    </label>

                    <p>Enter title for the agreement.</p>
                  </div>
                </div>
                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="title"
                      name="title"
                      size="large"
                      placeholder="Enter agreement title"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.title}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting}
                      status={
                        formik.touched.title && formik.errors.title
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.title && formik.errors.title && (
                      <div className="rea-form__error">
                        {formik.errors.title}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="category">
                      Funding Category
                      <span className="required">*</span>
                    </label>

                    <p>Select category for this agreement.</p>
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
                      value={formik.values.funding_type || undefined}
                      disabled={formik.isSubmitting}
                      onChange={(value) => {
                        formik.setFieldValue("funding_type", value ?? "");
                        formik.setFieldValue("parent", "");
                      }}
                      onBlur={() =>
                        formik.setFieldTouched("funding_type", true)
                      }
                      status={
                        formik.touched.funding_type &&
                        formik.errors.funding_type
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.funding_type &&
                      formik.errors.funding_type && (
                        <div className="rea-form__error">
                          {formik.errors.funding_type}
                        </div>
                      )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-sm-4">
                  <div className="rea-form__label">
                    <label htmlFor="category">
                      Currency
                      <span className="required">*</span>
                    </label>

                    <p>Select the currency for the agreement.</p>
                  </div>
                </div>
                <div className="col-12 col-sm-8">
                  <div className="rea-name-modal__form-control">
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
                      }}
                      onBlur={() => formik.setFieldTouched("currency", true)}
                      status={
                        formik.touched.currency && formik.errors.currency
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.currency && formik.errors.currency && (
                      <div
                        id={`currency-error`}
                        className="rea-name-modal__error"
                      >
                        {formik.errors.currency}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="agreement_date">Agreement Date</label>

                    <p>Select the date of the funding agreement.</p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <DatePicker
                      id="agreement_date"
                      size="large"
                      format="DD MMM YYYY"
                      placeholder="Select agreement date"
                      suffixIcon={<CalendarOutlined />}
                      className="rea-form__date-picker"
                      style={{ width: "100%" }}
                      allowClear
                      disabled={formik.isSubmitting}
                      value={
                        formik.values.agreement_date
                          ? dayjs(formik.values.agreement_date)
                          : null
                      }
                      onChange={(date) => {
                        formik.setFieldValue(
                          "agreement_date",
                          date ? date.format("YYYY-MM-DD") : "",
                        );
                      }}
                      onBlur={() => {
                        formik.setFieldTouched("agreement_date", true);
                      }}
                      status={
                        formik.touched.agreement_date &&
                        formik.errors.agreement_date
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.agreement_date &&
                      formik.errors.agreement_date && (
                        <div className="rea-form__error">
                          {formik.errors.agreement_date}
                        </div>
                      )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="signed_date">Signed Date</label>

                    <p>Select the date of the funding agreement.</p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <DatePicker
                      id="signed_date"
                      size="large"
                      format="DD MMM YYYY"
                      placeholder="Select signed date"
                      suffixIcon={<CalendarOutlined />}
                      className="rea-form__date-picker"
                      style={{ width: "100%" }}
                      allowClear
                      disabled={formik.isSubmitting}
                      value={
                        formik.values.signed_at
                          ? dayjs(formik.values.signed_at)
                          : null
                      }
                      onChange={(date) => {
                        formik.setFieldValue(
                          "signed_at",
                          date ? date.format("YYYY-MM-DD") : "",
                        );
                      }}
                      onBlur={() => {
                        formik.setFieldTouched("signed_at", true);
                      }}
                      status={
                        formik.touched.signed_at && formik.errors.signed_at
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.signed_at && formik.errors.signed_at && (
                      <div className="rea-form__error">
                        {formik.errors.signed_at}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="agreement_duration">
                      Agreement Duration
                    </label>

                    <p>Select the agreement start and end dates.</p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <DatePicker.RangePicker
                      id="agreement_duration"
                      size="large"
                      format="DD MMM YYYY"
                      placeholder={["Start date", "End date"]}
                      suffixIcon={<CalendarOutlined />}
                      className="rea-form__date-picker"
                      style={{ width: "100%" }}
                      allowClear
                      allowEmpty={true}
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
                <div className="col-12 col-sm-4">
                  <div className="rea-form__label">
                    <label htmlFor="title">Amount</label>

                    <p>Enter committed amount for the agreement.</p>
                  </div>
                </div>
                <div className="col-12 col-sm-8">
                  <div className="rea-name-modal__form-control">
                    <NumberInput
                      name="committed_amount"
                      placeholder="Enter committed amount"
                      value={formik.values.committed_amount}
                      onChange={(value) => {
                        formik.setFieldValue("committed_amount", value);
                      }}
                      onBlur={() => {
                        formik.setFieldTouched("committed_amount", true);
                      }}
                      min={0}
                      step={0.01}
                      precision={2}
                      status={
                        formik.touched.committed_amount &&
                        formik.errors.committed_amount
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.committed_amount &&
                      formik.errors.committed_amount && (
                        <div
                          id={`committed_amount-error`}
                          className="rea-name-modal__error"
                        >
                          {formik.errors.committed_amount}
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
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="agreement_document">
                      Agreement Document
                    </label>

                    <p>
                      Upload the signed agreement or supporting document.
                      Accepted formats: PDF, DOC and DOCX.
                    </p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <FileUpload
                      value={formik.values.document}
                      onChange={(base64) => {
                        formik.setFieldValue("document", base64);
                      }}
                      onBlur={() => {
                        formik.setFieldTouched("document", true);
                      }}
                      allowedExtensions={["pdf", "doc", "docx"]}
                      maxSizeMB={10}
                      disabled={formik.isSubmitting}
                      error={
                        formik.touched.document
                          ? formik.errors.document
                          : undefined
                      }
                    />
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
