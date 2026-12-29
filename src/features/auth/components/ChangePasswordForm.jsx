"use client";

import { useMemo, useState } from "react";
import { Formik, Form } from "formik";
import * as Yup from "yup";
import { Alert, Button, Input } from "antd";
import Link from "next/link";
import {
  LockOutlined,
  SafetyCertificateOutlined,
  CheckCircleFilled,
  CloseCircleOutlined,
  ArrowRightOutlined,
  EyeInvisibleOutlined,
  EyeTwoTone,
  ArrowLeftOutlined,
} from "@ant-design/icons";
import { useAuthStore } from "@/store/authStore";
import { changePassword } from "@/services/authService";

const passwordRequirements = [
  {
    id: "length",
    label: "At least 8 characters",
    test: (value) => value.length >= 8,
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    test: (value) => /[A-Z]/.test(value),
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    test: (value) => /[a-z]/.test(value),
  },
  {
    id: "number",
    label: "One number",
    test: (value) => /[0-9]/.test(value),
  },
  {
    id: "special",
    label: "One special character",
    test: (value) => /[^A-Za-z0-9]/.test(value),
  },
];

const validationSchema = Yup.object({
  currentPassword: Yup.string().required("Current password is required"),

  newPassword: Yup.string()
    .required("New password is required")
    .min(8, "Password must contain at least 8 characters")
    .matches(/[A-Z]/, "Include an uppercase letter")
    .matches(/[a-z]/, "Include a lowercase letter")
    .matches(/[0-9]/, "Include a number")
    .matches(/[^A-Za-z0-9]/, "Include a special character")
    .test(
      "different-password",
      "New password must differ from current password",
      function (value) {
        if (!value || !this.parent.currentPassword) {
          return true;
        }

        return value !== this.parent.currentPassword;
      },
    ),

  confirmPassword: Yup.string()
    .required("Please confirm your new password")
    .oneOf([Yup.ref("newPassword")], "Passwords do not match"),
});

const initialValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

function PasswordStrength({ password }) {
  const strength = useMemo(() => {
    const passed = passwordRequirements.filter((requirement) =>
      requirement.test(password),
    ).length;

    if (!password) {
      return {
        score: 0,
        label: "Enter a password",
        color: "#cbd5e1",
      };
    }

    if (passed <= 2) {
      return {
        score: 1,
        label: "Weak",
        color: "#dc2626",
      };
    }

    if (passed === 3) {
      return {
        score: 2,
        label: "Fair",
        color: "#f59e0b",
      };
    }

    if (passed === 4) {
      return {
        score: 3,
        label: "Good",
        color: "#84b93c",
      };
    }

    return {
      score: 4,
      label: "Strong",
      color: "#16a34a",
    };
  }, [password]);

  return (
    <div className="rea-password-strength">
      <div className="rea-password-strength__header">
        <span>Password strength</span>

        <strong style={{ color: strength.color }}>{strength.label}</strong>
      </div>

      <div className="rea-password-strength__bars">
        {[1, 2, 3, 4].map((bar) => (
          <span
            key={bar}
            className="rea-password-strength__bar"
            style={{
              background: bar <= strength.score ? strength.color : "#e5e9eb",
            }}
          />
        ))}
      </div>

      <div className="rea-password-strength__requirements">
        {passwordRequirements.map((requirement) => {
          const passed = requirement.test(password);

          return (
            <div
              key={requirement.id}
              className={`rea-password-strength__requirement ${
                passed ? "is-valid" : ""
              }`}
            >
              {passed ? <CheckCircleFilled /> : <CloseCircleOutlined />}

              <span>{requirement.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ChangePasswordForm() {
  const [serverError, setServerError] = useState("");
  const userId = useAuthStore((state) => state.userId);
  const setOtpVerification = useAuthStore((state) => state.setOtpVerification);

  const handleSubmit = async (values, helpers) => {
    const data = {
      user_id: userId,
      old_password: values.currentPassword,
      new_password: values.newPassword,
    };

    try {
      const response = await changePassword(data);
      if (response?.requires_otp === true) {
        setOtpVerification({
          userId: response.user_id,
          challengeId: response.challenge_id,
          expiresIn: response.expires_in,
        });

        router.replace("/otp");
        return;
      }
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to change password. Please try again.";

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

      setServerError(errorMessage);
    } finally {
      helpers.setSubmitting(false);
    }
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
        <Form className="rea-password-form" noValidate>
          {serverError && (
            <div className="rea-login-form__alert-wrapper">
              <Alert
                type="error"
                showIcon
                title={serverError}
                className="rea-login-form__alert"
              />
            </div>
          )}

          {/* Current password */}

          <div className="rea-password-form__field">
            <label htmlFor="currentPassword">
              Current password{" "}
              <span className="rea-login-form__required">*</span>
            </label>

            <Input.Password
              id="currentPassword"
              name="currentPassword"
              size="large"
              placeholder="Enter current password"
              prefix={<LockOutlined />}
              value={values.currentPassword}
              onChange={(event) => {
                handleChange(event);
              }}
              onBlur={handleBlur}
              status={
                touched.currentPassword && errors.currentPassword ? "error" : ""
              }
              iconRender={(visible) =>
                visible ? (
                  <EyeTwoTone twoToneColor="#176b3a" />
                ) : (
                  <EyeInvisibleOutlined />
                )
              }
            />

            {touched.currentPassword && errors.currentPassword && (
              <span className="rea-password-form__error">
                {errors.currentPassword}
              </span>
            )}
          </div>

          {/* New password */}

          <div className="rea-password-form__field">
            <label htmlFor="newPassword">
              New password <span className="rea-login-form__required">*</span>
            </label>

            <Input.Password
              id="newPassword"
              name="newPassword"
              size="large"
              placeholder="Create a strong password"
              prefix={<LockOutlined />}
              value={values.newPassword}
              onChange={(event) => {
                handleChange(event);
              }}
              onBlur={handleBlur}
              status={touched.newPassword && errors.newPassword ? "error" : ""}
              iconRender={(visible) =>
                visible ? (
                  <EyeTwoTone twoToneColor="#176b3a" />
                ) : (
                  <EyeInvisibleOutlined />
                )
              }
            />

            {touched.newPassword && errors.newPassword && (
              <span className="rea-password-form__error">
                {errors.newPassword}
              </span>
            )}
          </div>

          {/* Confirm password */}

          <div className="rea-password-form__field">
            <label htmlFor="confirmPassword">
              Confirm new password{" "}
              <span className="rea-login-form__required">*</span>
            </label>

            <Input.Password
              id="confirmPassword"
              name="confirmPassword"
              size="large"
              placeholder="Re-enter your new password"
              prefix={<LockOutlined />}
              value={values.confirmPassword}
              onChange={(event) => {
                handleChange(event);
              }}
              onBlur={handleBlur}
              status={
                touched.confirmPassword && errors.confirmPassword ? "error" : ""
              }
              iconRender={(visible) =>
                visible ? (
                  <EyeTwoTone twoToneColor="#176b3a" />
                ) : (
                  <EyeInvisibleOutlined />
                )
              }
            />

            {touched.confirmPassword && errors.confirmPassword && (
              <span className="rea-password-form__error">
                {errors.confirmPassword}
              </span>
            )}

            {values.confirmPassword &&
              values.newPassword === values.confirmPassword && (
                <div className="rea-password-form__match">
                  <CheckCircleFilled />
                  Passwords match
                </div>
              )}
          </div>

          <PasswordStrength password={values.newPassword} />

          {/* Submit */}

          <Button
            type="primary"
            htmlType="submit"
            block
            loading={isSubmitting}
            disabled={!dirty || !isValid || isSubmitting}
            className="rea-password-form__submit"
          >
            Update Password
            <ArrowRightOutlined />
          </Button>

          {/* Security message */}

          <Link href="/login" className="rea-reset-form__back">
            <ArrowLeftOutlined />
            Back to sign in
          </Link>
        </Form>
      )}
    </Formik>
  );
}
