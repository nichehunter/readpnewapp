"use client";

import { useEffect, useState, useMemo } from "react";
import { Modal, Select, Button, Input } from "antd";
import { PlusOutlined, CheckOutlined } from "@ant-design/icons";
import { useFormik } from "formik";
import * as Yup from "yup";
import { loadDictionaryItemAll } from "@/services/dictionaryService";
import "@/styles/components/form-modal.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import { createContractorBank } from "@/services/procurementService";

const validationSchema = Yup.object({
  bank: Yup.string().required("This field is required."),
  account_number: Yup.string().required("This field is required."),
  account_name: Yup.string().required("This field is required."),
});

export const BankAddModal = ({ open = false, onClose, contractorId }) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [banks, setBanks] = useState([]);
  const [loadBank, setLoadBank] = useState(false);

  useEffect(() => {
    const fetchBanks = async () => {
      setLoadBank(true);
      try {
        const data = await loadDictionaryItemAll({
          dictionary: "bb731ca1-20b8-4d13-a0e6-53a88c3c6e2b",
        });
        setBanks(data.results);
      } catch (error) {
      } finally {
        setLoadBank(false);
      }
    };

    fetchBanks();
  }, []);

  const formik = useFormik({
    initialValues: {
      bank: "",
      account_number: "",
      account_name: "",
    },

    validationSchema,

    onSubmit: async (values, { setSubmitting, resetForm }) => {
      showLoading({
        title: "Creating Bank Account",
        description: "Please wait while we save your bank account.",
      });
      try {
        const payload = {
          contractor: contractorId,
          bank: values.bank,
          account_number: values.account_number,
          account_name: values.account_name,
        };

        await createContractorBank(payload);

        showSuccess(
          "Bank Account Created",
          "The bank account has been successfully created.",
        );
        onClose?.();
        resetForm();
      } catch (error) {
        const responseData = error?.response?.data;
        let errorMessage = "Unable to create bank account. Please try again.";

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

  const handleCancel = () => {
    if (formik.isSubmitting) return;
    formik.resetForm();
    onClose?.();
  };

  const bankOptions = useMemo(
    () =>
      banks?.map((item) => ({
        value: item.id,
        label: toUpperCase(item.name),
      })),
    [banks],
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
      className="rea-name-modal"
    >
      {/* Header */}
      <div className="rea-name-modal__header">
        <div className="rea-name-modal__icon">
          <PlusOutlined />
        </div>

        <div className="rea-name-modal__heading">
          <h3>New Bank Account</h3>
          <p>Provide the information below to create a new bank account.</p>
        </div>
      </div>

      {/* Form */}
      <form
        className="rea-name-modal__form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
        <div className="rea-name-modal__body">
          <div className="rea-name-modal__form-item">
            <div className="row g-3 align-items-start mb-3">
              {/* Left: Label and Description */}
              <div className="col-12 col-sm-4">
                <div className="rea-name-modal__label-group">
                  <label htmlFor="bank" className="rea-name-modal__label">
                    Bank
                    <span className="rea-name-modal__required">*</span>
                  </label>

                  <small className="rea-name-modal__label-description">
                    Choose bank from the list.
                  </small>
                </div>
              </div>

              {/* Right: Input */}
              <div className="col-12 col-sm-8">
                <div className="rea-name-modal__form-control">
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
                    disabled={formik.isSubmitting}
                    onChange={(value) => {
                      formik.setFieldValue("bank", value ?? "");
                    }}
                    onBlur={() => formik.setFieldTouched("bank", true)}
                    status={
                      formik.touched.bank && formik.errors.bank
                        ? "error"
                        : undefined
                    }
                  />

                  {formik.touched.bank && formik.errors.bank && (
                    <div id={`bank-error`} className="rea-name-modal__error">
                      {formik.errors.bank}
                    </div>
                  )}
                </div>
              </div>
            </div>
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
                    disabled={formik.isSubmitting}
                    status={
                      formik.touched.account_name && formik.errors.account_name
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
            <div className="row g-3 align-items-start mb-3">
              <div className="col-12 col-md-4">
                <div className="rea-form__label">
                  <label htmlFor="account_number">
                    Account Number
                    <span className="required">*</span>
                  </label>

                  <p>
                    Enter the account number as it appears on the bank account.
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
                    disabled={formik.isSubmitting}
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
            disabled={formik.isSubmitting}
          >
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
};
