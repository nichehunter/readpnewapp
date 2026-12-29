"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useFormik } from "formik";
import { Button, Input, Checkbox, Alert } from "antd";

import {
  MailOutlined,
  LockOutlined,
  ArrowRightOutlined,
  EyeInvisibleOutlined,
  EyeTwoTone,
  CustomerServiceOutlined,
} from "@ant-design/icons";

import Link from "next/link";
import toast from "react-hot-toast";

import { loginSchema } from "../validation/loginSchema";
import { loginUser } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

export default function LoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const setChangePassword = useAuthStore((state) => state.setChangePassword);
  const setOtpVerification = useAuthStore((state) => state.setOtpVerification);
  const logout = useAuthStore((state) => state.logout);

  useEffect(() => {
    setTimeout(() => {
      logout();
    }, 0);
  }, []);

  useEffect(() => {
    const loginMessage = sessionStorage.getItem("rea-login-message");

    if (loginMessage) {
      toast.error(loginMessage, {
        duration: 5000,
        position: "top-right",
      });

      sessionStorage.removeItem("rea-login-message");
    }
  }, []);

  const formik = useFormik({
    initialValues: {
      email: "",
      password: "",
    },

    validationSchema: loginSchema,

    onSubmit: async (values, { setSubmitting }) => {
      setServerError("");

      try {
        const response = await loginUser(values);

        if (response?.must_change_password === true) {
          setChangePassword({
            userId: response.user_id,
          });

          router.replace("/password");
          return;
        }

        if (response?.requires_otp === true) {
          setOtpVerification({
            userId: response.user_id,
            challengeId: response.challenge_id,
            expiresIn: response.expires_in,
          });

          router.replace("/otp");
          return;
        }

        setServerError("Unable to complete sign in. Please try again.");
      } catch (error) {
        const message =
          error?.response?.data?.detail ||
          error?.response?.data?.message ||
          "Sign in failed. Please check your credentials.";

        setServerError(
          typeof message === "string"
            ? message
            : "Sign in failed. Please try again.",
        );

        toast.error("Unable to sign in");
      } finally {
        setSubmitting(false);
      }
    },
  });

  const fieldError = (field) => formik.touched[field] && formik.errors[field];

  return (
    <form className="rea-login-form" onSubmit={formik.handleSubmit} noValidate>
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

      <div className="rea-login-form__field">
        <label htmlFor="email">
          Email address <span className="rea-login-form__required">*</span>
        </label>

        <Input
          id="email"
          name="email"
          size="large"
          prefix={<MailOutlined />}
          placeholder="Enter your email address"
          autoComplete="username"
          value={formik.values.email}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          status={fieldError("email") ? "error" : ""}
          aria-invalid={Boolean(fieldError("email"))}
        />

        {fieldError("email") && (
          <span className="rea-login-form__error">{formik.errors.email}</span>
        )}
      </div>

      <div className="rea-login-form__field">
        <div className="rea-login-form__label-row">
          <label htmlFor="password">
            Password <span className="rea-login-form__required">*</span>
          </label>
        </div>

        <Input.Password
          id="password"
          name="password"
          size="large"
          prefix={<LockOutlined />}
          placeholder="Enter your password"
          autoComplete="current-password"
          value={formik.values.password}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          status={fieldError("password") ? "error" : ""}
          iconRender={(visible) =>
            visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />
          }
          aria-invalid={Boolean(fieldError("password"))}
        />

        {fieldError("password") && (
          <span className="rea-login-form__error">
            {formik.errors.password}
          </span>
        )}
      </div>

      <div className="rea-login-form__options">
        <Checkbox
          checked={rememberMe}
          onChange={(event) => setRememberMe(event.target.checked)}
        >
          Remember me
        </Checkbox>

        <Link href="/reset-password" className="rea-login-form__forgot">
          Forgot password?
        </Link>
      </div>

      <Button
        type="primary"
        htmlType="submit"
        size="large"
        block
        loading={formik.isSubmitting}
        className="rea-login-form__submit"
      >
        {formik.isSubmitting ? (
          "Signing in..."
        ) : (
          <>
            Sign in to your account
            <ArrowRightOutlined />
          </>
        )}
      </Button>

      <div className="rea-login-form__divider">
        <span>SUPPORT</span>
      </div>

      <div className="rea-login-form__support">
        <div className="rea-login-form__support-icon">
          <CustomerServiceOutlined />
        </div>

        <div className="rea-login-form__support-text">
          <strong>Need assistance accessing your account?</strong>
          <span>Contact your system administrator.</span>
        </div>
      </div>
    </form>
  );
}
