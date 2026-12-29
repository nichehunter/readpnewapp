/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

import { Alert, Button, DatePicker, Input, Modal, Select, Spin } from "antd";

import {
  AimOutlined,
  CalendarOutlined,
  CheckOutlined,
  EnvironmentOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
} from "@ant-design/icons";

import { useFormik } from "formik";
import * as Yup from "yup";

import dayjs from "dayjs";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import { loadContractLocations } from "@/services/contractorService";
import { createWorkSurvey } from "@/services/executionService";

import { toSmartTitleCase } from "@/utils/char";

import "@/styles/contractor/worksurveycreatemodal.scss";

const { TextArea } = Input;

const validationSchema = Yup.object({
  location: Yup.string().required("Please select a survey location."),

  title: Yup.string()
    .trim()
    .required("Please enter the survey title.")
    .max(255, "Survey title cannot exceed 255 characters."),

  survey_date: Yup.string()
    .required("Please select the survey date.")
    .test("valid-date", "Please select a valid survey date.", (value) => {
      if (!value) return true;

      const date = dayjs(value);

      return date.isValid() && date.format("YYYY-MM-DD") === value;
    })
    .test(
      "not-future-date",
      "Survey date cannot be in the future.",
      (value) => {
        if (!value) return true;

        return !dayjs(value).isAfter(dayjs(), "day");
      },
    ),

  description: Yup.string().nullable().notRequired(),
});

const getInitialValues = () => ({
  location: "",
  title: "",
  survey_date: dayjs().format("YYYY-MM-DD"),
  description: "",
});

const FORM_FIELDS = ["location", "title", "survey_date", "description"];

const getErrorMessage = (
  error,
  fallback = "Something went wrong. Please try again.",
) => {
  const data = error?.response?.data;

  if (typeof data === "string") {
    return data;
  }

  if (data?.error) {
    return String(data.error);
  }

  if (data?.detail) {
    return String(data.detail);
  }

  if (data?.message) {
    return String(data.message);
  }

  if (data?.non_field_errors) {
    return Array.isArray(data.non_field_errors)
      ? data.non_field_errors.join(" ")
      : String(data.non_field_errors);
  }

  if (data && typeof data === "object") {
    const messages = Object.values(data).flat();

    if (messages.length > 0) {
      return messages.map(String).join(" ");
    }
  }

  return error?.message || fallback;
};

export const WorkSurveyCreateModal = ({
  open = false,
  contractId,
  onClose,
  onSuccess,
}) => {
  const { showSuccess, showError } = useNotification();

  const { showLoading, hideLoading } = useGlobalLoading();

  const [locations, setLocations] = useState([]);

  const [loadingLocations, setLoadingLocations] = useState(false);

  const [locationError, setLocationError] = useState(null);

  const [submitError, setSubmitError] = useState(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const formik = useFormik({
    initialValues: getInitialValues(),

    validationSchema,

    onSubmit: async (values, { setSubmitting, setErrors, resetForm }) => {
      if (!contractId) {
        showError("Error", "Contract information is missing.");

        setSubmitting(false);
        return;
      }

      setSubmitError(null);

      showLoading({
        title: "Creating Field Survey",
        description: "Please wait while we save your field survey.",
      });

      let response;

      try {
        const payload = {
          contract: contractId,
          location: values.location,
          title: values.title.trim(),
          survey_date: values.survey_date,
          description: values.description?.trim() || null,
          is_active: true,
        };

        response = await createWorkSurvey(payload);
        showSuccess(
          "Survey Created",
          response?.reference_number
            ? `Field survey ${response.reference_number.toUpperCase()} has been successfully created.`
            : "The field survey has been successfully created.",
        );
        resetForm({
          values: getInitialValues(),
        });

        setSubmitError(null);
        setLocationError(null);
        setLocations([]);

        onClose?.();

        onSuccess?.(response);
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

  const { resetForm } = formik;

  useEffect(() => {
    if (!open) return;

    resetForm({
      values: getInitialValues(),
    });

    setLocations([]);
    setLocationError(null);
    setSubmitError(null);
  }, [open, contractId, resetForm]);

  useEffect(() => {
    if (!open || !contractId) return;

    let cancelled = false;

    const fetchLocations = async () => {
      setLoadingLocations(true);
      setLocationError(null);

      try {
        const response = await loadContractLocations({
          contractId,
        });

        if (cancelled) return;

        if (!Array.isArray(response)) {
          throw new Error("Invalid contract locations response.");
        }

        setLocations(response);
      } catch (error) {
        if (cancelled) return;

        setLocations([]);

        setLocationError(
          getErrorMessage(error, "Unable to load contract locations."),
        );
      } finally {
        if (!cancelled) {
          setLoadingLocations(false);
        }
      }
    };

    fetchLocations();

    return () => {
      cancelled = true;
    };
  }, [open, contractId, refreshKey]);

  const locationOptions = locations.map((location) => ({
    value: location.id,

    label: location.administrative_level
      ? `${toSmartTitleCase(location.name)} — ${toSmartTitleCase(
          location.administrative_level,
        )}`
      : toSmartTitleCase(location.name),
  }));

  const getFieldError = (field) => {
    return formik.touched[field] && formik.errors[field]
      ? formik.errors[field]
      : null;
  };

  const getFieldStatus = (field) => {
    return getFieldError(field) ? "error" : undefined;
  };

  const handleFieldChange = (field, value) => {
    if (submitError) {
      setSubmitError(null);
    }

    formik.setFieldValue(field, value);
  };

  const handleInputChange = (event) => {
    if (submitError) {
      setSubmitError(null);
    }

    formik.handleChange(event);
  };

  const handleRetryLocations = () => {
    setRefreshKey((previous) => previous + 1);
  };

  const handleClose = () => {
    if (formik.isSubmitting) return;

    formik.resetForm({
      values: getInitialValues(),
    });

    setLocations([]);
    setLocationError(null);
    setSubmitError(null);
    setLoadingLocations(false);

    onClose?.();
  };

  return (
    <Modal
      open={open}
      width={580}
      centered
      footer={null}
      destroyOnHidden
      onCancel={handleClose}
      closable={!formik.isSubmitting}
      mask={{ closable: false }}
      keyboard={!formik.isSubmitting}
      rootClassName="work-survey-create-modal"
      title={
        <div className="work-survey-create-modal__header">
          <div className="work-survey-create-modal__header-icon">
            <AimOutlined />
          </div>

          <div className="work-survey-create-modal__header-content">
            <h3>Create Field Survey</h3>

            <p>Register a field survey for a contract location.</p>
          </div>
        </div>
      }
    >
      {/* Heading divider */}

      <hr className="work-survey-create-modal__divider" />

      {/* Form */}

      <form
        className="work-survey-create-modal__form"
        onSubmit={formik.handleSubmit}
        autoComplete="off"
        noValidate
      >
        {/* Submission error */}

        {submitError && (
          <Alert
            type="error"
            showIcon
            title="Unable to create survey"
            description={submitError}
            className="work-survey-create-modal__alert"
          />
        )}

        {/* Survey location */}

        <div className="work-survey-create-modal__form-item mt-2">
          <label htmlFor="location" className="work-survey-create-modal__label">
            Survey Location
            <span className="work-survey-create-modal__required">*</span>
          </label>

          <div className="work-survey-create-modal__form-control">
            <Select
              id="survey-contract-location"
              autoComplete="off"
              showSearch
              allowClear
              loading={loadingLocations}
              disabled={formik.isSubmitting}
              placeholder="Select contract location"
              options={locationOptions}
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={formik.values.location || undefined}
              onChange={(value) => {
                handleFieldChange("location", value ?? "");
              }}
              onBlur={() => {
                formik.setFieldTouched("location", true);
              }}
              status={getFieldStatus("location")}
              aria-required="true"
              aria-invalid={!!getFieldError("location")}
              aria-describedby={
                getFieldError("location") ? "location-error" : "location-hint"
              }
              notFoundContent={
                loadingLocations ? (
                  <div className="text-center py-2">
                    <Spin size="small" />
                    <span className="ms-2">Loading locations...</span>
                  </div>
                ) : (
                  "No contract locations found."
                )
              }
            />

            {getFieldError("location") && (
              <div
                id="location-error"
                className="work-survey-create-modal__error"
              >
                {getFieldError("location")}
              </div>
            )}

            <small
              id="location-hint"
              className="work-survey-create-modal__field-hint"
            >
              Select the surveyed location.
            </small>
          </div>
        </div>

        {/* Survey title */}

        <div className="work-survey-create-modal__form-item">
          <label htmlFor="title" className="work-survey-create-modal__label">
            Survey Title
            <span className="work-survey-create-modal__required">*</span>
          </label>

          <div className="work-survey-create-modal__form-control">
            <Input
              id="title"
              name="title"
              placeholder="Enter survey title"
              maxLength={255}
              value={formik.values.title}
              onChange={handleInputChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={getFieldStatus("title")}
              aria-required="true"
              aria-invalid={!!getFieldError("title")}
              aria-describedby={
                getFieldError("title") ? "title-error" : undefined
              }
            />

            {getFieldError("title") && (
              <div id="title-error" className="work-survey-create-modal__error">
                {getFieldError("title")}
              </div>
            )}
          </div>
        </div>

        {/* Survey date */}

        <div className="work-survey-create-modal__form-item">
          <label
            htmlFor="survey_date"
            className="work-survey-create-modal__label"
          >
            Survey Date
            <span className="work-survey-create-modal__required">*</span>
          </label>

          <div className="work-survey-create-modal__form-control">
            <DatePicker
              id="survey_date"
              name="survey_date"
              format="DD MMM YYYY"
              placeholder="Select survey date"
              suffixIcon={<CalendarOutlined />}
              style={{ width: "100%" }}
              allowClear
              disabled={formik.isSubmitting}
              value={
                formik.values.survey_date
                  ? dayjs(formik.values.survey_date)
                  : null
              }
              onChange={(date) => {
                handleFieldChange(
                  "survey_date",
                  date ? date.format("YYYY-MM-DD") : "",
                );
              }}
              onBlur={() => {
                formik.setFieldTouched("survey_date", true);
              }}
              disabledDate={(current) =>
                current && current.isAfter(dayjs(), "day")
              }
              status={getFieldStatus("survey_date")}
              aria-required="true"
              aria-invalid={!!getFieldError("survey_date")}
              aria-describedby={
                getFieldError("survey_date") ? "survey-date-error" : undefined
              }
            />

            {getFieldError("survey_date") && (
              <div
                id="survey-date-error"
                className="work-survey-create-modal__error"
              >
                {getFieldError("survey_date")}
              </div>
            )}
          </div>
        </div>

        {/* Description */}

        <div className="work-survey-create-modal__form-item">
          <label
            htmlFor="description"
            className="work-survey-create-modal__label"
          >
            Description
            <span className="work-survey-create-modal__optional">
              (Optional)
            </span>
          </label>

          <div className="work-survey-create-modal__form-control">
            <TextArea
              id="description"
              name="description"
              rows={4}
              placeholder="Enter a brief description of the field survey..."
              value={formik.values.description}
              onChange={handleInputChange}
              onBlur={formik.handleBlur}
              disabled={formik.isSubmitting}
              status={getFieldStatus("description")}
            />

            {getFieldError("description") && (
              <div
                id="description-error"
                className="work-survey-create-modal__error"
              >
                {getFieldError("description")}
              </div>
            )}
          </div>
        </div>

        {/* Information */}

        <div className="work-survey-create-modal__information">
          <div className="work-survey-create-modal__information-icon">
            <InfoCircleOutlined />
          </div>

          <div className="work-survey-create-modal__information-content">
            <h4>Survey Registration</h4>

            <p>
              The survey reference number will be generated automatically. Only
              one survey record is allowed per contract location. Additional
              measurements can be registered through survey versions.
            </p>
          </div>
        </div>

        {/* Footer */}

        <div className="work-survey-create-modal__footer">
          <Button
            htmlType="button"
            onClick={handleClose}
            disabled={formik.isSubmitting}
            className="work-survey-create-modal__cancel-button"
          >
            Cancel
          </Button>

          <Button
            type="primary"
            htmlType="submit"
            icon={<CheckOutlined />}
            loading={formik.isSubmitting}
            disabled={
              formik.isSubmitting ||
              !contractId ||
              loadingLocations ||
              !!locationError ||
              locations.length === 0
            }
            className="work-survey-create-modal__submit-button"
          >
            Create Survey
          </Button>
        </div>
      </form>
    </Modal>
  );
};
