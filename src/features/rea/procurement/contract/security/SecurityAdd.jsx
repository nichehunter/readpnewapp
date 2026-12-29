"use client";

import { useRef } from "react";
import { Modal, Select, Button, Input, DatePicker } from "antd";
import dayjs from "dayjs";
import { PlusOutlined, SaveOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";

import { createContractSecurity } from "@/services/procurementService";
import NumberInput from "@/components/common/NumberInput";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/components/form-modal.scss";
import FileUpload from "@/components/common/FileUpload";

const validationSchema = Yup.object({
  reference_number: Yup.string().trim().required("This field is required."),
  security_type: Yup.string().trim().required("This field is required."),
  issuing_institution: Yup.string().trim().required("This field is required."),
  amount: Yup.number()
    .typeError("Enter a valid amount.")
    .required("This field is required."),
  currency: Yup.string().required("This field is required."),
  issue_date: Yup.string()
    .nullable()
    .test(
      "issue-not-future",
      "Issue date cannot be after today.",
      function (value) {
        if (!value) return true;

        const issue = dayjs(value);

        return issue.isValid() && !issue.isAfter(dayjs(), "day");
      },
    ),
  effective_date: Yup.string()
    .nullable()
    .test(
      "effective-on-or-after-issue",
      "Effective date must be on or after the issue date.",
      function (value) {
        const { issue_date } = this.parent;

        if (!value || !issue_date) return true;

        const issue = dayjs(issue_date);
        const effective = dayjs(value);

        if (!issue.isValid() || !effective.isValid()) {
          return false;
        }

        return !effective.isBefore(issue, "day");
      },
    ),
  original_expiry_date: Yup.string()
    .nullable()
    .test(
      "expiry-after-effective",
      "Expiry date must be at least 1 day after the effective date.",
      function (value) {
        const { effective_date } = this.parent;

        if (!value || !effective_date) return true;

        const effective = dayjs(effective_date);
        const expiry = dayjs(value);

        if (!effective.isValid() || !expiry.isValid()) {
          return false;
        }

        return expiry.isAfter(effective, "day");
      },
    ),
  claim_deadline: Yup.string()
    .nullable()
    .test(
      "claim-deadline-before-expiry",
      "Claim deadline must be before the expiry date.",
      function (value) {
        const { original_expiry_date, effective_date } = this.parent;

        if (!value) return true;

        const claim = dayjs(value);

        if (!claim.isValid()) return false;

        if (effective_date) {
          const effective = dayjs(effective_date);

          if (!effective.isValid() || claim.isBefore(effective, "day")) {
            return false;
          }
        }

        if (original_expiry_date) {
          const expiry = dayjs(original_expiry_date);

          if (!expiry.isValid() || !claim.isBefore(expiry, "day")) {
            return false;
          }
        }

        return true;
      },
    ),
  remarks: Yup.string().trim(),
});

const toCents = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const input = String(value).replace(/,/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) return null;
  const [whole, fraction = ""] = input.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};

const typeOptions = [
  { value: "performance", label: "Performance Guarantee" },
  { value: "advance_payment", label: "Advance Payment Guarantee" },
  { value: "retention", label: "Retention Guarantee" },
  { value: "letter_of_credit", label: "Letter of Credit" },
  { value: "bid", label: "Bid Security" },
  { value: "other", label: "Other Security" },
];

const currencyOptions = [
  { value: "TZS", label: "TZS" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
];

export const SecurityAddModal = ({ open = false, onClose, contractId }) => {
  const { showSuccess, showError } = useNotification();
  const submittingRef = useRef(false);
  const { showLoading, hideLoading } = useGlobalLoading();

  const formik = useFormik({
    initialValues: {
      reference_number: "",
      security_type: "",
      issuing_institution: "",
      amount: "",
      document: "",
      rate: "",
      currency: "",
      issue_date: "",
      effective_date: "",
      original_expiry_date: "",
      claim_deadline: "",
      remarks: "",
    },
    validationSchema,
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values, helpers) => {
      if (submittingRef.current) return;
      if (!contractId) return;
      const amount = toCents(values.amount);
      if (amount === null || amount <= 0n) {
        helpers.setFieldError("amount", "Enter a valid positive amount.");
        return;
      }
      submittingRef.current = true;
      showLoading({
        title: "Creating Contract Security",
        description: "Submitting security details.",
      });
      try {
        const securityData = {
          contract: contractId,
          reference_number: values.reference_number.trim() || null,
          security_type: values.security_type || null,
          issuing_institution: values.issuing_institution.trim() || null,
          amount: amount?.toString() || null,
          rate: values.rate || 1,
          currency: values.currency || null,
          issue_date: values.issue_date || null,
          effective_date: values.effective_date || null,
          original_expiry_date: values.original_expiry_date || null,
          current_expiry_date: values.original_expiry_date || null,
          claim_deadline: values.claim_deadline || null,
          document: values.document || null,
          remarks: values.remarks.trim(),
        };
        await createContractSecurity(securityData);
        showSuccess(
          "Contract Security Created",
          "The contract security was created successfully.",
        );
        helpers.resetForm();
        onClose?.(true);
      } catch (error) {
        showError(
          "Unable to Create Contract Security",
          error?.response?.data?.detail ||
            error?.message ||
            "Please try again.",
        );
      } finally {
        submittingRef.current = false;
        hideLoading();
      }
    },
  });

  const handleCancel = () => {
    if (formik.isSubmitting) return;
    formik.resetForm();
    onClose?.(false);
  };

  const fieldError = (name) =>
    formik.touched[name] && formik.errors[name] ? formik.errors[name] : null;
  const disabled = formik.isSubmitting;
  const renderField = (name, label, hint, control, required = false) => (
    <div className="row g-3 align-items-start mb-3" key={name}>
      <div className="col-12 col-md-4">
        <div className="rea-form__label">
          <label htmlFor={name}>
            {label}
            {required && <span className="required">*</span>}
          </label>
          <p>{hint}</p>
        </div>
      </div>
      <div className="col-12 col-md-8">
        <div className="rea-form__control">
          {control}
          {fieldError(name) && (
            <div className="rea-form__error">{fieldError(name)}</div>
          )}
        </div>
      </div>
    </div>
  );
  const selectField = (name, options, placeholder, extraDisabled = false) => (
    <Select
      id={name}
      size="large"
      showSearch
      optionFilterProp="label"
      placeholder={placeholder}
      options={options}
      value={formik.values[name] || undefined}
      onChange={(value) => {
        formik.setFieldValue(name, value);
        formik.setFieldTouched(name, true, false);
      }}
      onBlur={() => formik.setFieldTouched(name, true)}
      disabled={disabled || extraDisabled}
      status={fieldError(name) ? "error" : ""}
      className="rea-form__select"
      style={{ width: "100%" }}
      allowClear
      onClear={() => {
        formik.setFieldValue(name, "");
      }}
    />
  );
  const inputField = (name, placeholder, props = {}) => (
    <Input
      id={name}
      name={name}
      size="large"
      placeholder={placeholder}
      value={formik.values[name]}
      onChange={formik.handleChange}
      onBlur={formik.handleBlur}
      disabled={disabled}
      status={fieldError(name) ? "error" : ""}
      className="rea-form__input"
      {...props}
    />
  );

  const dateField = (name) => (
    <DatePicker
      id={name}
      format="DD MMM YYYY"
      style={{ width: "100%" }}
      value={formik.values[name] ? dayjs(formik.values[name]) : null}
      onChange={(date) =>
        formik.setFieldValue(name, date ? date.format("YYYY-MM-DD") : null)
      }
      onBlur={() => formik.setFieldTouched(name, true)}
      disabled={disabled}
      status={fieldError(name) ? "error" : ""}
    />
  );

  return (
    <Modal
      open={open}
      width={800}
      centered
      footer={null}
      destroyOnHidden
      mask={{ closable: false }}
      keyboard={!formik.isSubmitting}
      closable={!formik.isSubmitting}
      onCancel={handleCancel}
      className="rea-name-modal rea-agreement-project-modal rea-security-modal"
    >
      <div className="rea-name-modal__header">
        <div className="rea-name-modal__icon">
          <PlusOutlined />
        </div>
        <div className="rea-name-modal__heading">
          <h3>New Contract Security</h3>
          <p>Commit security details for the contract.</p>
        </div>
      </div>
      <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
        <div
          className="rea-form__field"
          tabIndex={0}
          aria-label="Contract security form fields"
        >
          {renderField(
            "reference_number",
            "Reference Number",
            "Enter the unique contract security reference number.",
            inputField("reference_number", "Enter reference number", {
              maxLength: 255,
            }),
            true,
          )}
          {renderField(
            "security_type",
            "Security Category",
            "Select the type of contract security.",
            selectField(
              "security_type",
              typeOptions,
              "Select security category",
            ),
            true,
          )}
          {renderField(
            "issuing_institution",
            "Issuing Institution",
            "Enter the institution issuing the contract security.",
            inputField("issuing_institution", "Enter issuing institution", {
              maxLength: 255,
            }),
            true,
          )}
          {renderField(
            "currency",
            "Currency",
            "Select the contract currency.",
            selectField("currency", currencyOptions, "Select currency"),
            true,
          )}
          {renderField(
            "rate",
            "Rate",
            "Enter the contract rate.",
            <NumberInput
              name="rate"
              placeholder="Enter rate"
              value={formik.values.rate}
              onChange={(value) => {
                formik.setFieldValue("rate", value);
              }}
              onBlur={() => {
                formik.setFieldTouched("rate", true);
              }}
              min={0}
              step={0.01}
              precision={2}
              status={
                formik.touched.rate && formik.errors.rate ? "error" : undefined
              }
            />,
          )}
          {renderField(
            "amount",
            "Amount",
            "Enter the contract award amount.",
            <NumberInput
              name="amount"
              placeholder="Enter original amount"
              value={formik.values.amount}
              onChange={(value) => {
                formik.setFieldValue("amount", value);
              }}
              onBlur={() => {
                formik.setFieldTouched("amount", true);
              }}
              min={0}
              step={0.01}
              precision={2}
              status={
                formik.touched.amount && formik.errors.amount
                  ? "error"
                  : undefined
              }
            />,
            true,
          )}
          {renderField(
            "issue_date",
            "Issue Date",
            "Date the contract was issued.",
            dateField("issue_date"),
          )}
          {renderField(
            "effective_date",
            "Effective Date",
            "Date contract implementation begins.",
            dateField("effective_date"),
          )}
          {renderField(
            "original_expiry_date",
            "Expiry Date",
            "Original contractual expiry date.",
            dateField("original_expiry_date"),
          )}
          {renderField(
            "claim_deadline",
            "Claim Deadline",
            "Deadline for submitting claims.",
            dateField("claim_deadline"),
          )}
          {renderField(
            "document",
            "Security Document",
            "Upload the Security document.",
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
                formik.touched.document ? formik.errors.document : undefined
              }
            />,
          )}
          {renderField(
            "remarks",
            "Remarks",
            "Enter any remarks regarding the contract.",
            <Input.TextArea
              id="remarks"
              name="remarks"
              rows={3}
              value={formik.values.remarks}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={disabled}
              status={fieldError("remarks") ? "error" : ""}
              placeholder="Enter contract remarks"
            />,
          )}
        </div>
        <div className="rea-dictionary-create__actions">
          <Button
            htmlType="button"
            onClick={handleCancel}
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
    </Modal>
  );
};
