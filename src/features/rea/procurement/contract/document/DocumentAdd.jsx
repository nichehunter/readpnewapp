"use client";

import { useRef } from "react";
import { Modal, Select, Button, Input, DatePicker } from "antd";
import { PlusOutlined, SaveOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";

import { createContractDocument } from "@/services/procurementService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import FileUpload from "@/components/common/FileUpload";
import "@/styles/components/form-modal.scss";

const categoryOptions = [
  { value: "agreement", label: "Agreement" },
  { value: "security", label: "Security" },
  { value: "insurance", label: "Insurance" },
  { value: "compliance", label: "Compliance" },
  { value: "certificate", label: "Certificate" },
  { value: "other", label: "Other" },
];

const validationSchema = Yup.object({
  title: Yup.string().trim().required("Document title is required."),
  category: Yup.string().required("Document category is required."),
  file: Yup.string().required("Document file is required."),
  issue_date: Yup.string()
    .required("Issue date is required.")
    .test(
      "issue-not-future",
      "Issue date cannot be in the future.",
      (value) => {
        if (!value) return true;

        const issue = dayjs(value);

        return issue.isValid() && !issue.isAfter(dayjs(), "day");
      },
    ),

  effective_date: Yup.string()
    .required("Effective date is required.")
    .test(
      "effective-after-issue",
      "Effective date cannot be before issue date.",
      function (value) {
        const { issue_date } = this.parent;

        if (!value || !issue_date) return true;

        const issue = dayjs(issue_date);
        const effective = dayjs(value);

        return (
          issue.isValid() &&
          effective.isValid() &&
          !effective.isBefore(issue, "day")
        );
      },
    ),

  expiry_date: Yup.string()
    .required("Expiry date is required.")
    .test(
      "expiry-after-effective",
      "Expiry date must be after effective date.",
      function (value) {
        const { effective_date } = this.parent;

        if (!value || !effective_date) return true;

        const effective = dayjs(effective_date);
        const expiry = dayjs(value);

        return (
          effective.isValid() &&
          expiry.isValid() &&
          expiry.isAfter(effective, "day")
        );
      },
    ),

  remarks: Yup.string().trim(),
});

const initialValues = {
  title: "",
  category: "",
  issue_date: "",
  effective_date: "",
  expiry_date: "",
  file: "",
  remarks: "",
};

export const DocumentAddModal = ({ open = false, onClose, contractId }) => {
  const submittingRef = useRef(false);

  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const formik = useFormik({
    initialValues,
    validationSchema,
    validateOnBlur: true,
    validateOnChange: true,

    onSubmit: async (values, helpers) => {
      if (submittingRef.current) return;

      if (!contractId) {
        showError("Missing Contract", "Contract ID is required.");
        return;
      }

      submittingRef.current = true;

      showLoading({
        title: "Creating Contract Document",
        description: "Submitting document details.",
      });

      try {
        const payload = {
          contract: contractId,
          title: values.title.trim(),
          category: values.category,
          issue_date: values.issue_date,
          effective_date: values.effective_date,
          expiry_date: values.expiry_date,
          file: values.file || null,
          remarks: values.remarks.trim(),
        };

        await createContractDocument(payload);

        showSuccess(
          "Contract Document Created",
          "The contract document was created successfully.",
        );

        helpers.resetForm();
        onClose?.(true);
      } catch (error) {
        const responseData = error?.response?.data;

        const message =
          responseData?.detail ||
          responseData?.error ||
          responseData?.message ||
          error?.message ||
          "Unable to create contract document.";

        showError("Unable to Create Document", message);
      } finally {
        submittingRef.current = false;
        hideLoading();
      }
    },
  });

  const disabled = formik.isSubmitting;

  const fieldError = (name) =>
    formik.touched[name] && formik.errors[name] ? formik.errors[name] : null;

  const handleCancel = () => {
    if (disabled) return;

    formik.resetForm();
    onClose?.(false);
  };

  // Date restrictions

  const disabledIssueDate = (current) => {
    if (!current) return false;

    return current.isAfter(dayjs(), "day");
  };

  const disabledEffectiveDate = (current) => {
    if (!current) return false;

    const issueDate = formik.values.issue_date;

    if (!issueDate) return true;

    return current.isBefore(dayjs(issueDate), "day");
  };

  const disabledExpiryDate = (current) => {
    if (!current) return false;

    const effectiveDate = formik.values.effective_date;

    if (!effectiveDate) return true;

    return !current.isAfter(dayjs(effectiveDate), "day");
  };

  // Clear dependent dates when parent date changes

  const handleIssueDateChange = (date) => {
    const value = date ? date.format("YYYY-MM-DD") : "";

    formik.setValues({
      ...formik.values,
      issue_date: value,
      effective_date: "",
      expiry_date: "",
    });
  };

  const handleEffectiveDateChange = (date) => {
    const value = date ? date.format("YYYY-MM-DD") : "";

    formik.setValues({
      ...formik.values,
      effective_date: value,
      expiry_date: "",
    });
  };

  const handleExpiryDateChange = (date) => {
    formik.setFieldValue("expiry_date", date ? date.format("YYYY-MM-DD") : "");
  };

  const inputField = (name, placeholder) => (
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
    />
  );

  const dateField = (name) => {
    const dateConfig = {
      issue_date: {
        disabledDate: disabledIssueDate,
        onChange: handleIssueDateChange,
        disabled: disabled,
      },
      effective_date: {
        disabledDate: disabledEffectiveDate,
        onChange: handleEffectiveDateChange,
        disabled: disabled || !formik.values.issue_date,
      },
      expiry_date: {
        disabledDate: disabledExpiryDate,
        onChange: handleExpiryDateChange,
        disabled: disabled || !formik.values.effective_date,
      },
    };

    const config = dateConfig[name];

    return (
      <DatePicker
        id={name}
        name={name}
        size="large"
        format="DD MMM YYYY"
        style={{ width: "100%" }}
        placeholder="Select date"
        value={formik.values[name] ? dayjs(formik.values[name]) : null}
        onChange={config.onChange}
        onBlur={() => formik.setFieldTouched(name, true)}
        disabledDate={config.disabledDate}
        disabled={config.disabled}
        status={fieldError(name) ? "error" : ""}
      />
    );
  };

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

  return (
    <Modal
      open={open}
      width={800}
      centered
      footer={null}
      destroyOnHidden
      mask={{ closable: false }}
      keyboard={!disabled}
      closable={!disabled}
      onCancel={handleCancel}
      className="rea-name-modal rea-security-modal"
    >
      <div className="rea-name-modal__header">
        <div className="rea-name-modal__icon">
          <PlusOutlined />
        </div>

        <div className="rea-name-modal__heading">
          <h3>New Contract Document</h3>
          <p>Add a new document to the contract.</p>
        </div>
      </div>

      <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
        <div className="rea-form__field">
          {renderField(
            "title",
            "Document Title",
            "Enter the title of the contract document.",
            inputField("title", "Enter document title"),
            true,
          )}

          {renderField(
            "category",
            "Document Category",
            "Select the category of the document.",
            <Select
              id="category"
              size="large"
              showSearch
              allowClear
              optionFilterProp="label"
              placeholder="Select document category"
              options={categoryOptions}
              value={formik.values.category || undefined}
              onChange={(value) =>
                formik.setFieldValue("category", value || "")
              }
              onBlur={() => formik.setFieldTouched("category", true)}
              disabled={disabled}
              status={fieldError("category") ? "error" : ""}
              style={{ width: "100%" }}
            />,
            true,
          )}

          {renderField(
            "issue_date",
            "Issue Date",
            "The date the document was issued. Future dates are not allowed.",
            dateField("issue_date"),
            true,
          )}

          {renderField(
            "effective_date",
            "Effective Date",
            "Must be on or after the issue date.",
            dateField("effective_date"),
            true,
          )}

          {renderField(
            "expiry_date",
            "Expiry Date",
            "Must be at least one day after the effective date.",
            dateField("expiry_date"),
            true,
          )}

          {renderField(
            "file",
            "Document Attachment",
            "Upload the contract document.",
            <FileUpload
              value={formik.values.file}
              onChange={(base64) => formik.setFieldValue("file", base64)}
              onBlur={() => formik.setFieldTouched("file", true)}
              allowedExtensions={["pdf", "doc", "docx"]}
              maxSizeMB={10}
              disabled={disabled}
              error={formik.touched.file ? formik.errors.file : undefined}
              showMessage={false}
            />,
          )}

          {renderField(
            "remarks",
            "Remarks",
            "Enter any additional information about the document.",
            <Input.TextArea
              id="remarks"
              name="remarks"
              rows={3}
              placeholder="Enter remarks"
              value={formik.values.remarks}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              disabled={disabled}
              status={fieldError("remarks") ? "error" : ""}
            />,
          )}
        </div>

        <div className="rea-dictionary-create__actions">
          <Button htmlType="button" onClick={handleCancel} disabled={disabled}>
            Cancel
          </Button>

          <Button
            type="primary"
            htmlType="submit"
            icon={<SaveOutlined />}
            loading={disabled}
            className="rea-dictionary-create__submit"
          >
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
};
