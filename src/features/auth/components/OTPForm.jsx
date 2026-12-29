"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Spin } from "antd";
import {
  ArrowLeftOutlined,
  SafetyCertificateOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import Link from "next/link";
import { useAuthStore } from "@/store/authStore";
import { verifyOtp, resendOtp } from "@/services/authService";
import { getHomeRoute } from "@/config/navigation/workspace";

const OTP_LENGTH = 6;
const EMPTY_OTP = () => Array(OTP_LENGTH).fill("");

export default function OTPForm() {
  const router = useRouter();

  const challengeId = useAuthStore((state) => state.challengeId);
  const userId = useAuthStore((state) => state.userId);
  const expiresAt = useAuthStore((state) => state.expiresAt);
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const setOtpVerification = useAuthStore((state) => state.setOtpVerification);

  const [otp, setOtp] = useState(EMPTY_OTP);
  const [remainingTime, setRemainingTime] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");

  const inputRefs = useRef([]);
  const submittingRef = useRef(false);
  const attemptedCodeRef = useRef(null);

  const isExpired = hydrated && remainingTime <= 0;

  // Wait for persisted Zustand state
  useEffect(() => {
    setTimeout(() => {
      setHydrated(useAuthStore.persist.hasHydrated());
    }, 0);

    const unsubscribe = useAuthStore.persist.onFinishHydration(() => {
      setHydrated(true);
    });

    return unsubscribe;
  }, []);

  // Countdown based on the actual expiry timestamp
  useEffect(() => {
    if (!hydrated || !expiresAt) return;

    const updateCountdown = () => {
      const seconds = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));

      setRemainingTime(seconds);
    };

    updateCountdown();

    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [hydrated, expiresAt]);

  const minutes = Math.floor(remainingTime / 60);
  const seconds = remainingTime % 60;

  const formattedTime = `${String(minutes).padStart(2, "0")}:${String(
    seconds,
  ).padStart(2, "0")}`;

  const focusInput = (index) => {
    inputRefs.current[index]?.focus();
  };

  // Find first unfilled position
  const getFirstEmptyIndex = (values) => {
    const index = values.findIndex((value) => !value);
    return index === -1 ? OTP_LENGTH - 1 : index;
  };

  const resetInputs = () => {
    setOtp(EMPTY_OTP());
    attemptedCodeRef.current = null;

    requestAnimationFrame(() => {
      focusInput(0);
    });
  };

  // Verify OTP automatically
  const submitOtp = useCallback(
    async (code) => {
      if (
        !challengeId ||
        !expiresAt ||
        Date.now() >= expiresAt ||
        submittingRef.current ||
        attemptedCodeRef.current === code
      ) {
        return;
      }

      attemptedCodeRef.current = code;
      submittingRef.current = true;

      setVerifying(true);
      setError("");

      try {
        const response = await verifyOtp({
          challenge_id: challengeId,
          otp_code: code,
        });

        if (!response?.access || !response?.refresh) {
          throw new Error(
            "Verification succeeded but authentication tokens were not returned.",
          );
        }

        const homeRoute = getHomeRoute(response.user, response.titles ?? []);

        setAuthenticated(response);
        router.replace(homeRoute);
      } catch (err) {
        const responseData = err?.response?.data;
        let errorMessage = "Unable to verify OTP. Please try again.";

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

        setError(errorMessage);

        setOtp(EMPTY_OTP());
        attemptedCodeRef.current = null;

        requestAnimationFrame(() => {
          focusInput(0);
        });
      } finally {
        submittingRef.current = false;
        setVerifying(false);
      }
    },
    [challengeId, expiresAt, setAuthenticated, router],
  );

  // Automatically submit when all six boxes are filled
  useEffect(() => {
    const code = otp.join("");

    if (code.length === OTP_LENGTH && !isExpired && !verifying && hydrated) {
      setTimeout(() => {
        submitOtp(code);
      }, 0);
    }
  }, [otp, isExpired, verifying, hydrated, submitOtp]);

  const handleChange = (index, value) => {
    if (isExpired || verifying || resending) return;

    const firstEmpty = otp.findIndex((char) => !char);

    // Prevent skipping empty boxes
    if (firstEmpty !== -1 && index > firstEmpty) {
      focusInput(firstEmpty);
      return;
    }

    const sanitized = value.toUpperCase().replace(/[^A-Z0-9]/g, "");

    if (!sanitized) {
      const next = [...otp];
      next[index] = "";
      setOtp(next);
      return;
    }

    const next = [...otp];

    // Supports autofill with multiple characters
    sanitized
      .slice(0, OTP_LENGTH - index)
      .split("")
      .forEach((char, offset) => {
        next[index + offset] = char;
      });

    setError("");
    setOtp(next);

    const nextIndex = getFirstEmptyIndex(next);

    requestAnimationFrame(() => {
      focusInput(nextIndex);
    });
  };

  const handleKeyDown = (index, event) => {
    if (isExpired || verifying || resending) {
      event.preventDefault();
      return;
    }

    if (event.key === "Backspace") {
      event.preventDefault();

      const next = [...otp];

      if (next[index]) {
        next[index] = "";
        setOtp(next);
      } else if (index > 0) {
        next[index - 1] = "";
        setOtp(next);
        focusInput(index - 1);
      }

      setError("");
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      focusInput(index - 1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();

      if (index < OTP_LENGTH - 1 && otp[index]) {
        focusInput(index + 1);
      }
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();

    if (isExpired || verifying || resending) return;

    const pasted = event.clipboardData
      .getData("text")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, OTP_LENGTH);

    if (!pasted) return;

    const next = EMPTY_OTP();

    pasted.split("").forEach((char, index) => {
      next[index] = char;
    });

    setError("");
    setOtp(next);

    requestAnimationFrame(() => {
      focusInput(getFirstEmptyIndex(next));
    });
  };

  const handleFocus = (index, event) => {
    const firstEmpty = otp.findIndex((char) => !char);

    if (firstEmpty !== -1 && index > firstEmpty) {
      focusInput(firstEmpty);
      return;
    }

    event.target.select();
  };

  // Resend only when OTP expires
  const handleResend = async () => {
    if (!isExpired || resending || verifying || !userId) {
      return;
    }

    setResending(true);
    setError("");

    try {
      const response = await resendOtp({
        user_id: userId,
      });

      if (!response?.challenge_id || !response?.expires_in) {
        throw new Error("Unable to start a new verification session.");
      }

      setOtpVerification({
        userId: response.user_id,
        challengeId: response.challenge_id,
        expiresIn: response.expires_in,
      });

      resetInputs();
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          "Unable to resend verification code.",
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <form
      className="rea-otp-form"
      onSubmit={(event) => event.preventDefault()}
      noValidate
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          className="rea-otp-form__alert"
        />
      )}

      <div className="rea-otp-form__label-row">
        <label htmlFor="otp-0">
          Verification code
          <span className="rea-login-form__required">*</span>
        </label>

        <span className="rea-otp-form__length">6 characters</span>
      </div>

      <div
        className="rea-otp-form__inputs"
        role="group"
        aria-label="Six-character verification code"
      >
        {otp.map((char, index) => {
          const firstEmpty = otp.findIndex((value) => !value);

          const canEdit = firstEmpty === -1 || index <= firstEmpty;

          return (
            <input
              key={index}
              id={`otp-${index}`}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="text"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={6}
              value={char}
              disabled={
                !hydrated || isExpired || verifying || resending || !canEdit
              }
              onChange={(event) => handleChange(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={handlePaste}
              onFocus={(event) => handleFocus(index, event)}
              aria-label={`Character ${index + 1} of 6`}
              className={["rea-otp-form__input", char ? "is-filled" : ""]
                .filter(Boolean)
                .join(" ")}
            />
          );
        })}
      </div>

      <div className="rea-otp-form__hint">
        {verifying ? (
          <>
            <Spin indicator={<LoadingOutlined spin />} size="small" />
            <span>Verifying your code...</span>
          </>
        ) : (
          <>
            <SafetyCertificateOutlined />
            <span>Use uppercase letters A–Z and numbers 0–9</span>
          </>
        )}
      </div>

      {/* Countdown */}
      <div
        className={["rea-otp-form__timer", isExpired ? "is-expired" : ""].join(
          " ",
        )}
      >
        <div className="rea-otp-form__timer-content">
          <ClockCircleOutlined />

          <span>
            {isExpired
              ? "Verification code has expired"
              : "Verification code expires in"}
          </span>

          <strong className="rea-otp-form__timer-value">{formattedTime}</strong>
        </div>
      </div>

      {/* Resend */}
      <div className="rea-otp-form__resend">
        <p>
          {isExpired
            ? "Your code has expired. Request a new one."
            : "Didn't receive the code?"}
        </p>

        <button
          type="button"
          className="rea-otp-form__resend-btn"
          onClick={handleResend}
          disabled={!isExpired || resending || verifying}
        >
          {resending ? <LoadingOutlined spin /> : <ReloadOutlined />}

          {resending ? "Sending new code..." : "Resend verification code"}
        </button>
      </div>

      <div className="rea-otp-form__divider">
        <span>ACCOUNT SECURITY</span>
      </div>

      <div className="rea-otp-form__security">
        <div className="rea-otp-form__security-icon">
          <SafetyCertificateOutlined />
        </div>

        <div>
          <strong>Your account is protected</strong>
          <span>
            This additional security step helps keep your account and project
            data safe.
          </span>
        </div>
      </div>

      <Link href="/login" className="rea-otp-form__back">
        <ArrowLeftOutlined />
        Back to sign in
      </Link>
    </form>
  );
}
