"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal, Select, Button, Input, Switch, Spin } from "antd";
import { EditOutlined, CheckOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import { loadDictionaryItemAll } from "@/services/dictionaryService";
import {
  loadContractorBankDetail,
  updateContractorBank,
} from "@/services/procurementService";
import { toUpperCase } from "@/utils/char";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/components/form-modal.scss";

const validationSchema = Yup.object({
  bank: Yup.string().required("This field is required."),
  account_name: Yup.string().required("This field is required."),
  account_number: Yup.string().required("This field is required."),
  is_active: Yup.boolean(),
});

const initialValues = {
  bank: "",
  account_name: "",
  account_number: "",
  is_active: true,
};

const normalizeValues = (data) => ({
  bank: String(data?.bank?.id ?? data?.bank_id ?? data?.bank ?? ""),
  account_name: data?.account_name ?? "",
  account_number: String(data?.account_number ?? ""),
  is_active: data?.is_active ?? true,
});

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.error) return data.error;
  if (data?.detail) return data.detail;
  if (data?.message) return data.message;

  if (data && typeof data === "object") {
    const firstError = Object.values(data)[0];

    if (Array.isArray(firstError)) {
      return String(firstError[0]);
    }

    if (typeof firstError === "string") {
      return firstError;
    }
  }

  return "Unable to update bank account. Please try again.";
};

export const BankUpdateModal = ({ open = false, bankId, onClose }) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [banks, setBanks] = useState([]);
  const [loadBank, setLoadBank] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [originalValues, setOriginalValues] = useState(null);

  const formik = useFormik({
    initialValues,
    validationSchema,
    onSubmit: async (values, { setSubmitting }) => {
      if (!bankId || !originalValues) {
        setSubmitting(false);
        return;
      }

      const payload = {};

      Object.keys(initialValues).forEach((key) => {
        if (values[key] !== originalValues[key]) {
          payload[key] = values[key];
        }
      });

      // No changes: do not call the API.
      if (Object.keys(payload).length === 0) {
        setSubmitting(false);
        onClose?.();
        return;
      }

      showLoading({
        title: "Updating Bank Account",
        description: "Please wait while we update the bank account.",
      });

      try {
        await updateContractorBank(bankId, payload);

        showSuccess(
          "Bank Account Updated",
          "The bank account has been successfully updated.",
        );

        onClose?.();
      } catch (error) {
        showError("Error", getErrorMessage(error));
      } finally {
        hideLoading();
        setSubmitting(false);
      }
    },
  });

  const { resetForm } = formik;

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    const fetchBanks = async () => {
      setLoadBank(true);

      try {
        const data = await loadDictionaryItemAll({
          dictionary: "bb731ca1-20b8-4d13-a0e6-53a88c3c6e2b",
        });

        if (!cancelled) {
          setBanks(Array.isArray(data) ? data : data?.results || []);
        }
      } catch (error) {
        if (!cancelled) {
          showError("Error", "Unable to load banks.");
        }
      } finally {
        if (!cancelled) setLoadBank(false);
      }
    };

    fetchBanks();

    return () => {
      cancelled = true;
    };
  }, [open, showError]);

  useEffect(() => {
    if (!open || !bankId) return;

    let cancelled = false;

    const fetchDetail = async () => {
      setLoadingDetail(true);
      setOriginalValues(null);
      resetForm({ values: initialValues });

      try {
        const data = await loadContractorBankDetail(bankId);

        if (cancelled) return;

        const normalized = normalizeValues(data);

        setOriginalValues(normalized);
        resetForm({ values: normalized });
      } catch (error) {
        if (!cancelled) {
          showError("Error", getErrorMessage(error));
        }
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    };

    fetchDetail();

    return () => {
      cancelled = true;
    };
  }, [open, bankId, resetForm, showError]);

  const bankOptions = useMemo(
    () =>
      banks.map((item) => ({
        value: String(item.id),
        label: toUpperCase(item.name),
      })),
    [banks],
  );

  const changedFields = useMemo(() => {
    if (!originalValues) return {};

    const changes = {};

    Object.keys(initialValues).forEach((key) => {
      if (formik.values[key] !== originalValues[key]) {
        changes[key] = formik.values[key];
      }
    });

    return changes;
  }, [formik.values, originalValues]);

  const hasChanges = Object.keys(changedFields).length > 0;

  const handleCancel = () => {
    if (formik.isSubmitting) return;

    formik.resetForm();
    setOriginalValues(null);
    onClose?.();
  };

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
      className="rea-name-modal"
    >
      {/* Header */}
      <div className="rea-name-modal__header">
        <div className="rea-name-modal__icon">
          <EditOutlined />
        </div>

        <div className="rea-name-modal__heading">
          <h3>Edit Bank Account</h3>
          <p>Update the bank account information and account status.</p>
        </div>
      </div>

      <Spin spinning={loadingDetail}>
        <form
          className="rea-name-modal__form"
          onSubmit={formik.handleSubmit}
          noValidate
        >
          <div className="rea-name-modal__body">
            <div className="rea-name-modal__form-item">
              {/* Bank */}
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="bank">
                      Bank
                      <span className="required">*</span>
                    </label>
                    <p>Choose bank from the list.</p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Select
                      id="bank"
                      size="large"
                      showSearch
                      allowClear
                      optionFilterProp="label"
                      placeholder="Select bank"
                      className="rea-form__select"
                      style={{ width: "100%" }}
                      options={bankOptions}
                      value={formik.values.bank || undefined}
                      loading={loadBank}
                      disabled={formik.isSubmitting || loadingDetail}
                      onChange={(value) =>
                        formik.setFieldValue("bank", value ?? "")
                      }
                      onBlur={() => formik.setFieldTouched("bank", true)}
                      status={
                        formik.touched.bank && formik.errors.bank
                          ? "error"
                          : undefined
                      }
                    />

                    {formik.touched.bank && formik.errors.bank && (
                      <div className="rea-form__error">
                        {formik.errors.bank}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Account Name */}
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="account_name">
                      Account Name
                      <span className="required">*</span>
                    </label>
                    <p>
                      Enter the account name as it appears on the bank account.
                    </p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="account_name"
                      name="account_name"
                      size="large"
                      placeholder="Enter account name"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.account_name}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting || loadingDetail}
                      status={
                        formik.touched.account_name &&
                        formik.errors.account_name
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.account_name &&
                      formik.errors.account_name && (
                        <div className="rea-form__error">
                          {formik.errors.account_name}
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* Account Number */}
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="account_number">
                      Account Number
                      <span className="required">*</span>
                    </label>
                    <p>
                      Enter the account number as it appears on the bank
                      account.
                    </p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <Input
                      id="account_number"
                      name="account_number"
                      size="large"
                      placeholder="Enter account number"
                      maxLength={150}
                      className="rea-form__input"
                      value={formik.values.account_number}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      disabled={formik.isSubmitting || loadingDetail}
                      status={
                        formik.touched.account_number &&
                        formik.errors.account_number
                          ? "error"
                          : ""
                      }
                    />

                    {formik.touched.account_number &&
                      formik.errors.account_number && (
                        <div className="rea-form__error">
                          {formik.errors.account_number}
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* Account Status */}
              <div className="row g-3 align-items-start mb-3">
                <div className="col-12 col-md-4">
                  <div className="rea-form__label">
                    <label htmlFor="is_active">Account Status</label>
                    <p>
                      Enable or disable this bank account for use in the system.
                    </p>
                  </div>
                </div>

                <div className="col-12 col-md-8">
                  <div className="rea-form__control">
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        minHeight: 40,
                      }}
                    >
                      <Switch
                        id="is_active"
                        checked={formik.values.is_active}
                        disabled={formik.isSubmitting || loadingDetail}
                        onChange={(checked) =>
                          formik.setFieldValue("is_active", checked)
                        }
                      />

                      <span>
                        {formik.values.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="rea-name-modal__footer">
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
              icon={<CheckOutlined />}
              loading={formik.isSubmitting}
              disabled={
                formik.isSubmitting ||
                loadingDetail ||
                !originalValues ||
                !hasChanges
              }
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Spin>
    </Modal>
  );
};
