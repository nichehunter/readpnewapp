"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useFormik } from "formik";
import * as Yup from "yup";

import { Avatar, Alert, Button, Input, message } from "antd";

import {
  LockOutlined,
  UserOutlined,
  ArrowRightOutlined,
  EyeTwoTone,
  EyeInvisibleOutlined,
  LogoutOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";

import { useAuthStore } from "@/store/authStore";
import { unlockSession } from "@/services/authService";

import "@/styles/auth/lock.scss";

const validationSchema = Yup.object({
  password: Yup.string().required("Please enter your account password."),
});

const DEFAULT_RETURN_PAGE = "/dashboard";

const getSafeReturnPath = (path) => {
  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.startsWith("/\\")
  ) {
    return DEFAULT_RETURN_PAGE;
  }

  const pathname = path.split(/[?#]/)[0];

  const excluded = ["/login", "/lock", "/otp", "/password", "/reset-password"];

  if (excluded.includes(pathname)) {
    return DEFAULT_RETURN_PAGE;
  }

  return path;
};

export default function LockForm() {
  const router = useRouter();

  const [messageApi, contextHolder] = message.useMessage();
  const [serverError, setServerError] = useState("");

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const displayName = user?.full_name || user?.email || "READP User";

  const initials = useMemo(() => {
    return displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("");
  }, [displayName]);

  const redirectToLogin = (text) => {
    const errorMessage =
      text || "Your session has expired. Please log in again.";

    // Save the message across navigation.
    sessionStorage.setItem("rea-login-message", errorMessage);

    useAuthStore.getState().logout();

    router.replace("/login");
  };

  const formik = useFormik({
    initialValues: {
      password: "",
    },

    validationSchema,

    onSubmit: async (values, helpers) => {
      setServerError("");

      try {
        const state = useAuthStore.getState();

        const sessionId = state.session?.session_id;

        if (!sessionId) {
          redirectToLogin(
            "Your session is no longer available. Please log in again.",
          );
          return;
        }

        const response = await unlockSession({
          email: user?.email,
          password: values.password,
        });

        const data = response;

        // Case 1: Backend requires a new login.
        if (data?.new_login === true) {
          redirectToLogin(data.message);
          return;
        }

        // Case 2: Unexpected or incomplete response.
        if (
          data?.new_login !== false ||
          !data?.access ||
          !data?.refresh ||
          !data?.user ||
          !data?.session?.session_id ||
          !data?.session?.expires_at
        ) {
          setServerError(
            data?.message || "Unable to unlock your session. Please try again.",
          );
          return;
        }

        // Case 3: Unlock successful.
        const latestState = useAuthStore.getState();

        const returnPage = getSafeReturnPath(latestState.returnTo);

        // Save the entire refreshed authentication response.
        latestState.setAuthenticated({
          access: data.access,
          refresh: data.refresh,
          user: data.user,
          titles: data.titles || [],
          permissions: data.permissions || [],
          session: data.session,
        });

        // Clear the saved page after reading it.
        useAuthStore.getState().clearReturnTo();

        // Remove the password from the form.
        helpers.resetForm();

        messageApi.success(data.message || "Screen unlocked successfully.");

        router.replace(returnPage);
      } catch (error) {
        const data = error?.response?.data;

        // Important: Django may return new_login=true
        // with HTTP 400, 401, or 403.
        if (data?.new_login === true) {
          redirectToLogin(data.message);
          return;
        }

        // Otherwise remain on the lock screen.
        const errorMessage =
          data?.message ||
          data?.detail ||
          "Unable to unlock your session. Please try again.";

        setServerError(
          typeof errorMessage === "string"
            ? errorMessage
            : "Unable to unlock your session. Please try again.",
        );

        // Do not logout or redirect for an incorrect password.
        helpers.setFieldValue("password", "", false);
      } finally {
        helpers.setSubmitting(false);
      }
    },
  });

  const fieldError = (name) => formik.touched[name] && formik.errors[name];

  const handleSignOut = () => {
    logout();
    router.replace("/login");
  };

  return (
    <div className="rea-lock">
      {contextHolder}

      <div className="rea-lock__user">
        <Avatar
          size={46}
          icon={!initials ? <UserOutlined /> : null}
          className="rea-lock__avatar"
        >
          {initials}
        </Avatar>

        <div className="rea-lock__user-info">
          <strong>{displayName}</strong>
          <span>{user?.email || "Authenticated account"}</span>
        </div>

        <div className="rea-lock__status">
          <LockOutlined />
          <span>Locked</span>
        </div>
      </div>

      <form
        className="rea-login-form"
        onSubmit={formik.handleSubmit}
        noValidate
      >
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
          <div className="rea-login-form__label-row">
            <label htmlFor="password">
              Account Password{" "}
              <span className="rea-login-form__required">*</span>
            </label>
          </div>

          <Input.Password
            id="password"
            name="password"
            size="large"
            prefix={<LockOutlined />}
            placeholder="Enter your account password"
            autoComplete="current-password"
            value={formik.values.password}
            onChange={(event) => {
              if (serverError) {
                setServerError("");
              }

              formik.handleChange(event);
            }}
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

        <Button
          type="primary"
          htmlType="submit"
          size="large"
          block
          loading={formik.isSubmitting}
          className="rea-login-form__submit"
        >
          {formik.isSubmitting ? (
            "Unlocking session..."
          ) : (
            <>
              Unlock Session
              <ArrowRightOutlined />
            </>
          )}
        </Button>

        <button
          type="button"
          className="rea-lock__signout"
          onClick={handleSignOut}
        >
          <LogoutOutlined />
          <span>Sign out and switch account</span>
        </button>

        <div className="rea-login-form__divider">
          <span>SECURITY NOTICE</span>
        </div>

        <div className="rea-login-form__support">
          <div className="rea-login-form__support-icon">
            <SafetyCertificateOutlined />
          </div>

          <div className="rea-login-form__support-text">
            <strong>Your workspace is protected</strong>
            <span>
              Your session was locked to prevent unauthorized access. Enter your
              password to resume securely.
            </span>
          </div>
        </div>
      </form>
    </div>
  );
}
