/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Button, DatePicker, Input, Select, Alert } from "antd";
import { BookOutlined, SaveOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import FormPage from "@/components/common/FormPage";
import useNotification from "@/hooks/useNotification";
import {
  createContract,
  loadContractorAll,
} from "@/services/procurementService";
import { loadProjectAll } from "@/services/projectService";
import { loadLotAll } from "@/services/planningService";
import { loadUserAll } from "@/services/userService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import "@/styles/components/form-layout.scss";
import NumberInput from "@/components/common/NumberInput";
import FileUpload from "@/components/common/FileUpload";

// Accept both plain arrays and common DRF list envelopes.
const getItems = (data) =>
  Array.isArray(data)
    ? data
    : Array.isArray(data?.results)
      ? data.results
      : Array.isArray(data?.data)
        ? data.data
        : [];

const getLabel = (item, ...keys) =>
  keys
    .map((key) => item?.[key])
    .find(
      (value) => value !== null && value !== undefined && String(value).trim(),
    ) || String(item?.id || "");

const validationSchema = Yup.object({
  project: Yup.string().required("Select a project."),

  lot: Yup.string().required("Select a project lot."),

  contractor: Yup.string().required("Select a contractor."),

  contract_manager: Yup.string().required("Select a contract manager."),

  contract_number: Yup.string()
    .trim()
    .required("Enter the contract number.")
    .max(100),

  title: Yup.string().trim().max(255),

  description: Yup.string().trim(),

  original_amount: Yup.number()
    .typeError("Enter a valid amount.")
    .min(0)
    .required("Enter the original amount."),

  currency: Yup.string().required("Select a currency.").length(3),

  signed_date: Yup.string().nullable(),

  commencement_date: Yup.string()
    .nullable()
    .test(
      "commencement-after-signed",
      "Commencement date must be at least 1 day after the signing date.",
      function (value) {
        const { signed_date } = this.parent;

        if (!value || !signed_date) return true;

        const signed = dayjs(signed_date);
        const commencement = dayjs(value);

        if (!signed.isValid() || !commencement.isValid()) {
          return false;
        }

        return commencement.isAfter(signed, "day");
      },
    ),

  original_completion_date: Yup.string()
    .nullable()
    .test(
      "completion-after-commencement",
      "Completion date must be at least 1 day after the commencement date.",
      function (value) {
        const { commencement_date } = this.parent;

        if (!value || !commencement_date) return true;

        const commencement = dayjs(commencement_date);
        const completion = dayjs(value);

        if (!commencement.isValid() || !completion.isValid()) {
          return false;
        }

        return completion.isAfter(commencement, "day");
      },
    ),

  remarks: Yup.string().trim(),
});

export default function ContractCreate() {
  const router = useRouter();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [projects, setProjects] = useState([]);
  const [lots, setLots] = useState([]);
  const [contractors, setContractors] = useState([]);
  const [managers, setManagers] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [lotsLoading, setLotsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState("");

  const formik = useFormik({
    initialValues: {
      project: "",
      lot: "",
      contractor: "",
      contract_manager: "",
      contract_number: "",
      title: "",
      description: "",
      original_amount: "",
      currency: "TZS",
      signed_date: null,
      commencement_date: null,
      original_completion_date: null,
      remarks: "",
      contract_document: "",
    },
    validationSchema,
    validateOnBlur: true,
    validateOnChange: true,
    onSubmit: async (values, { setSubmitting, setFieldError }) => {
      showLoading({
        title: "Creating Contract",
        description: "Please wait while we save your contract.",
      });
      try {
        const payload = {
          lot: values.lot,
          contractor: values.contractor,
          contract_manager: values.contract_manager,
          contract_number: values.contract_number.trim(),
          title: values.title.trim() || null,
          description: values.description.trim() || null,
          original_amount: String(values.original_amount),
          current_amount: String(values.original_amount),
          currency: values.currency,
          signed_date: values.signed_date || null,
          commencement_date: values.commencement_date || null,
          original_completion_date: values.original_completion_date || null,
          current_completion_date: values.original_completion_date || null,
          remarks: values.remarks.trim() || null,
          contract_document: values.contract_document || null,
        };
        await createContract(payload);
        showSuccess(
          "Contract Created",
          "The contract has been created successfully.",
        );
        router.push("/procurement/contracts");
      } catch (error) {
        const data = error?.response?.data;
        if (data && typeof data === "object" && !Array.isArray(data)) {
          Object.entries(data).forEach(([field, message]) => {
            if (field in formik.values)
              setFieldError(
                field,
                Array.isArray(message) ? String(message[0]) : String(message),
              );
          });
        }
        const firstError =
          data && typeof data === "object" ? Object.values(data)[0] : null;
        const message =
          typeof data === "string"
            ? data
            : data?.detail ||
              data?.message ||
              data?.error ||
              (Array.isArray(firstError)
                ? firstError[0]
                : typeof firstError === "string"
                  ? firstError
                  : null) ||
              "Unable to create contract. Please try again.";
        showError("Error", String(message));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  useEffect(() => {
    let alive = true;
    async function loadOptions() {
      setOptionsLoading(true);
      setOptionsError("");
      try {
        const [projectData, contractorData, userData] = await Promise.all([
          loadProjectAll(),
          loadContractorAll(),
          loadUserAll({ userType: "staff" }),
        ]);
        if (!alive) return;
        setProjects(getItems(projectData));
        setContractors(getItems(contractorData));
        setManagers(getItems(userData));
      } catch (error) {
        if (alive)
          setOptionsError(
            error?.response?.data?.detail ||
              "Unable to load form options. Please try refreshing the page.",
          );
      } finally {
        if (alive) setOptionsLoading(false);
      }
    }
    loadOptions();
    return () => {
      alive = false;
    };
  }, []);

  const projectId = formik.values.project;
  useEffect(() => {
    let alive = true;
    if (!projectId) {
      setLots([]);
      setLotsLoading(false);
      return;
    }
    async function fetchLots() {
      setLotsLoading(true);
      try {
        const data = await loadLotAll(projectId);
        if (alive) setLots(getItems(data));
      } catch (error) {
        if (alive) {
          setLots([]);
          showError("Error", "Unable to load lots for the selected project.");
        }
      } finally {
        if (alive) setLotsLoading(false);
      }
    }
    fetchLots();
    return () => {
      alive = false;
    };
  }, [projectId, showError]);

  const projectOptions = projects.map((item) => ({
    value: String(item.id),
    label: getLabel(item, "name", "title", "code"),
  }));
  const lotOptions = lots.map((item) => ({
    value: String(item.id),
    label:
      [item.code, item.name].filter(Boolean).join(" — ") || String(item.id),
  }));
  const contractorOptions = contractors.map((item) => ({
    value: String(item.id),
    label: getLabel(item, "name", "registered_name", "company_name"),
  }));
  const managerOptions = managers.map((item) => ({
    value: String(item.id),
    label: getLabel(item, "full_name", "name", "email"),
  }));

  const fieldError = (name) =>
    formik.touched[name] && formik.errors[name] ? formik.errors[name] : null;
  const disabled = formik.isSubmitting || optionsLoading;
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
  const selectField = (
    name,
    options,
    placeholder,
    loading = optionsLoading,
    extraDisabled = false,
  ) => (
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
        if (name === "project") {
          formik.setFieldValue("lot", "");
          formik.setFieldTouched("lot", false, false);
          setLots([]);
        }
      }}
      onBlur={() => formik.setFieldTouched(name, true)}
      loading={loading}
      disabled={disabled || extraDisabled}
      status={fieldError(name) ? "error" : ""}
      className="rea-form__select"
      style={{ width: "100%" }}
      allowClear
      onClear={() => {
        formik.setFieldValue(name, "");
        if (name === "project") {
          formik.setFieldValue("lot", "");
          setLots([]);
        }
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
    <FormPage
      title="New Contract"
      description="Create a new contract for the READP platform."
      onBack={() => router.push("/procurement/contracts")}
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
              <h3>Contract Fields</h3>
              <p>Provide the basic information for the contract.</p>
            </div>
          </div>
          {optionsError && (
            <Alert
              type="error"
              showIcon
              message={optionsError}
              style={{ marginBottom: 18 }}
            />
          )}
          <form onSubmit={formik.handleSubmit} className="rea-form" noValidate>
            <div className="rea-form__field">
              {renderField(
                "project",
                "Project",
                "Select the project to see its lots.",
                selectField("project", projectOptions, "Select project"),
                true,
              )}
              {renderField(
                "lot",
                "Project Lot",
                "Select the lot covered by this contract.",
                selectField(
                  "lot",
                  lotOptions,
                  projectId ? "Select lot" : "Select project first",
                  lotsLoading,
                  !projectId,
                ),
                true,
              )}
              {renderField(
                "contractor",
                "Contractor",
                "Select the contractor awarded this contract.",
                selectField(
                  "contractor",
                  contractorOptions,
                  "Select contractor",
                ),
                true,
              )}
              {renderField(
                "contract_manager",
                "Contract Manager",
                "Select the responsible REA staff member.",
                selectField(
                  "contract_manager",
                  managerOptions,
                  "Select contract manager",
                ),
                true,
              )}
              {renderField(
                "contract_number",
                "Contract Number",
                "Enter the unique contract reference.",
                inputField("contract_number", "e.g. REA/CTR/2026/017", {
                  maxLength: 100,
                }),
                true,
              )}
              {renderField(
                "title",
                "Contract Title",
                "Enter a descriptive contract title.",
                inputField("title", "Enter contract title", { maxLength: 255 }),
              )}
              {renderField(
                "original_amount",
                "Amount",
                "Enter the contract award amount.",
                <NumberInput
                  name="original_amount"
                  placeholder="Enter original amount"
                  value={formik.values.original_amount}
                  onChange={(value) => {
                    formik.setFieldValue("original_amount", value);
                  }}
                  onBlur={() => {
                    formik.setFieldTouched("original_amount", true);
                  }}
                  min={0}
                  step={0.01}
                  precision={2}
                  status={
                    formik.touched.original_amount &&
                    formik.errors.original_amount
                      ? "error"
                      : undefined
                  }
                />,
                true,
              )}
              {renderField(
                "currency",
                "Currency",
                "Select the contract currency.",
                selectField(
                  "currency",
                  [
                    { value: "TZS", label: "TZS" },
                    { value: "USD", label: "USD" },
                    { value: "EUR", label: "EUR" },
                  ],
                  "Select currency",
                ),
                true,
              )}
              {renderField(
                "signed_date",
                "Signed Date",
                "Date the contract was signed.",
                dateField("signed_date"),
              )}
              {renderField(
                "commencement_date",
                "Commencement Date",
                "Date contract implementation begins.",
                dateField("commencement_date"),
              )}
              {renderField(
                "original_completion_date",
                "Completion Date",
                "Original contractual completion date.",
                dateField("original_completion_date"),
              )}
              {renderField(
                "contract_document",
                "Contract Document",
                "Upload the contract document.",
                <FileUpload
                  value={formik.values.contract_document}
                  onChange={(base64) => {
                    formik.setFieldValue("contract_document", base64);
                  }}
                  onBlur={() => {
                    formik.setFieldTouched("contract_document", true);
                  }}
                  allowedExtensions={["pdf", "doc", "docx"]}
                  maxSizeMB={10}
                  disabled={formik.isSubmitting}
                  error={
                    formik.touched.contract_document
                      ? formik.errors.contract_document
                      : undefined
                  }
                />,
              )}
              {renderField(
                "description",
                "Description",
                "Describe the contract scope.",
                <Input.TextArea
                  id="description"
                  name="description"
                  rows={3}
                  value={formik.values.description}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  disabled={disabled}
                  status={fieldError("description") ? "error" : ""}
                  placeholder="Enter contract description"
                />,
              )}
            </div>
            <div className="rea-dictionary-create__actions">
              <Button
                htmlType="button"
                onClick={() => router.push("/procurement/contracts")}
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
