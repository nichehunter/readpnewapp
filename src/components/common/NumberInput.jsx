"use client";

import { InputNumber } from "antd";

const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const stringValue = String(value);
  const [integerPart, decimalPart] = stringValue.split(".");

  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return decimalPart !== undefined
    ? `${formattedInteger}.${decimalPart}`
    : formattedInteger;
};

const parseNumber = (value) => {
  if (!value) return "";

  // Remove commas and reject non-numeric characters.
  let cleaned = String(value)
    .replace(/,/g, "")
    .replace(/[^\d.]/g, "");

  // Allow only one decimal point.
  const parts = cleaned.split(".");

  if (parts.length > 1) {
    cleaned = `${parts[0]}.${parts.slice(1).join("")}`;
  }

  return cleaned;
};

export default function NumberInput({
  value,
  onChange,
  onBlur,
  placeholder = "Enter amount",
  min = 0,
  max,
  precision,
  step = 0.01,
  disabled = false,
  size = "large",
  status,
  className = "",
  ...rest
}) {
  const handleKeyDown = (event) => {
    // Allow keyboard shortcuts: copy, paste, select all, undo.
    if (
      (event.ctrlKey || event.metaKey) &&
      ["a", "c", "v", "x", "z"].includes(event.key.toLowerCase())
    ) {
      return;
    }

    // Allow navigation and editing keys.
    const allowedKeys = [
      "Backspace",
      "Delete",
      "Tab",
      "Enter",
      "Escape",
      "ArrowLeft",
      "ArrowRight",
      "Home",
      "End",
    ];

    if (allowedKeys.includes(event.key)) {
      return;
    }

    // Allow digits 0-9.
    if (/^\d$/.test(event.key)) {
      return;
    }

    // Allow one decimal point when precision permits decimals.
    if (
      event.key === "." &&
      precision !== 0 &&
      !event.currentTarget.value.includes(".")
    ) {
      return;
    }

    // Block letters, symbols, minus, plus, e, E, etc.
    event.preventDefault();
  };

  const handleChange = (nextValue) => {
    if (nextValue === null) {
      onChange?.(null);
      return;
    }

    // InputNumber returns a numeric value.
    if (
      typeof nextValue === "number" &&
      Number.isFinite(nextValue) &&
      nextValue >= min &&
      (max === undefined || nextValue <= max)
    ) {
      onChange?.(nextValue);
    }
  };

  return (
    <InputNumber
      {...rest}
      value={value === "" || value === undefined ? null : value}
      onChange={handleChange}
      onBlur={onBlur}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      min={min}
      max={max}
      precision={precision}
      step={step}
      disabled={disabled}
      size={size}
      status={status}
      controls={false}
      keyboard={false}
      inputMode={precision === 0 ? "numeric" : "decimal"}
      formatter={formatNumber}
      parser={parseNumber}
      className={`rea-number-input ${className}`}
      style={{
        width: "100%",
        ...rest.style,
      }}
    />
  );
}
