"use client";

import { useState } from "react";
import { Formik, Form } from "formik";
import * as Yup from "yup";
import { Button, Input } from "antd";
import {
  MailOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
  SafetyCertificateOutlined,
  CheckCircleFilled,
} from "@ant-design/icons";
import Link from "next/link";

const validationSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email("Please enter a valid email address")
    .required("Email address is required"),
});

const initialValues = {
  email: "",
};

export default function ResetPasswordForm() {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (values, helpers) => {
    // UI only.
    // Later connect the password reset request API here.
    // Do not treat this as confirmation that an email was sent.

    setSubmitted(true);
    helpers.setSubmitting(false);
  };

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={validationSchema}
      onSubmit={handleSubmit}
    >
      {({
        values,
        errors,
        touched,
        handleChange,
        handleBlur,
        isSubmitting,
        isValid,
        dirty,
      }) => (
        <Form className="rea-reset-form" noValidate>
          {submitted ? (
            <div className="rea-reset-form__success">
              <div className="rea-reset-form__success-icon">
                <CheckCircleFilled />
              </div>

              <h2>Request details ready</h2>

              <p>
                Your email address has passed validation. Once the reset service
                is connected, you will receive a verification code if your
                account is eligible.
              </p>

              <div className="rea-reset-form__email-preview">
                <MailOutlined />
                <span>{values.email}</span>
              </div>

              <Button
                type="primary"
                block
                className="rea-reset-form__submit"
                onClick={() => setSubmitted(false)}
              >
                Edit email address
              </Button>
            </div>
          ) : (
            <>
              <div className="rea-reset-form__field">
                <label htmlFor="reset-email">Registered email address</label>

                <Input
                  id="reset-email"
                  name="email"
                  type="email"
                  size="large"
                  placeholder="Enter your email address"
                  prefix={<MailOutlined />}
                  autoComplete="email"
                  value={values.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  status={touched.email && errors.email ? "error" : ""}
                />

                {touched.email && errors.email && (
                  <span className="rea-reset-form__error">{errors.email}</span>
                )}

                <div className="rea-reset-form__field-hint">
                  Use the email address associated with your REA account.
                </div>
              </div>

              <Button
                type="primary"
                htmlType="submit"
                block
                loading={isSubmitting}
                disabled={!dirty || !isValid || isSubmitting}
                className="rea-reset-form__submit"
              >
                Send Reset Code
                <ArrowRightOutlined />
              </Button>
            </>
          )}

          <div className="rea-reset-form__divider">
            <span>SECURE ACCOUNT RECOVERY</span>
          </div>

          <div className="rea-reset-form__security">
            <div className="rea-reset-form__security-icon">
              <SafetyCertificateOutlined />
            </div>

            <div>
              <strong>Your security matters</strong>
              <span>
                Password recovery is protected by additional verification to
                keep your account secure.
              </span>
            </div>
          </div>

          <Link href="/login" className="rea-reset-form__back">
            <ArrowLeftOutlined />
            Back to sign in
          </Link>
        </Form>
      )}
    </Formik>
  );
}
