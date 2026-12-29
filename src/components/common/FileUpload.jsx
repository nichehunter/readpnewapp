"use client";

import { useId, useRef, useState } from "react";
import { Button } from "antd";
import {
  CloudUploadOutlined,
  DeleteOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileOutlined,
  FolderOpenOutlined,
} from "@ant-design/icons";
import "@/styles/components/file-upload.scss";

const DEFAULT_EXTENSIONS = ["pdf", "doc", "docx"];
const MIME_TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FileUpload({
  value = "",
  onChange,
  onBlur,
  disabled = false,
  error,
  showMessage = true,
  maxSizeMB = 10,
  allowedExtensions = DEFAULT_EXTENSIONS,
  placeholder = "Drag and drop a document here",
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [fileInfo, setFileInfo] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState("");

  const extensions = allowedExtensions.map((ext) =>
    ext.toLowerCase().replace(/^\./, ""),
  );
  const accept = extensions.map((ext) => `.${ext}`).join(",");

  const processFile = async (file) => {
    if (!file || disabled || processing) return;
    setLocalError("");
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    if (!extensions.includes(extension)) {
      setLocalError(
        `Unsupported file type. Allowed: ${extensions.join(", ").toUpperCase()}.`,
      );
      onBlur?.();
      return;
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      setLocalError(`File must be ${maxSizeMB} MB or smaller.`);
      onBlur?.();
      return;
    }
    if (file.size === 0) {
      setLocalError("The selected file is empty.");
      onBlur?.();
      return;
    }
    setProcessing(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () =>
          reject(new Error("Unable to read the selected file."));
        reader.readAsDataURL(file);
      });
      // Use the validated filename extension for a consistent MIME prefix.
      const base64 = String(dataUrl).split(",")[1];
      if (!base64) throw new Error("File conversion failed.");
      const normalized = `data:${MIME_TYPES[extension] || file.type || "application/octet-stream"};base64,${base64}`;
      setFileInfo({ name: file.name, size: file.size, extension });
      onChange?.(normalized, {
        name: file.name,
        size: file.size,
        extension,
        mimeType: MIME_TYPES[extension],
      });
      onBlur?.();
    } catch (err) {
      setLocalError(err?.message || "Unable to process file.");
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const removeFile = () => {
    setFileInfo(null);
    setLocalError("");
    onChange?.("", null);
    onBlur?.();
    if (inputRef.current) inputRef.current.value = "";
  };

  const Icon =
    fileInfo?.extension === "pdf"
      ? FilePdfOutlined
      : fileInfo?.extension?.startsWith("doc")
        ? FileWordOutlined
        : FileOutlined;
  const message = localError || error;

  return (
    <div className="rea-file-upload">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="rea-file-upload__native"
        disabled={disabled || processing}
        onChange={(event) => processFile(event.target.files?.[0])}
        onBlur={onBlur}
      />
      {!value ? (
        <div
          className={`rea-file-upload__dropzone${dragging ? " is-dragging" : ""}${message ? " is-invalid" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!disabled) processFile(event.dataTransfer.files?.[0]);
          }}
        >
          <span className="rea-file-upload__symbol">
            <CloudUploadOutlined />
          </span>
          <strong>{placeholder}</strong>
          <span>or choose a file from your device</span>
          <Button
            icon={<FolderOpenOutlined />}
            onClick={() => inputRef.current?.click()}
            disabled={disabled || processing}
            loading={processing}
          >
            Browse files
          </Button>
          <small>
            {extensions.join(", ").toUpperCase()} · Maximum {maxSizeMB} MB
          </small>
        </div>
      ) : (
        <div className="rea-file-upload__selected">
          <span className="rea-file-upload__file-icon">
            <Icon />
          </span>
          <div className="rea-file-upload__file-details">
            <strong>{fileInfo?.name || "Uploaded document"}</strong>
            <span>
              {fileInfo ? `${formatBytes(fileInfo.size)} · ` : ""}Ready to
              submit
            </span>
          </div>
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            onClick={removeFile}
            disabled={disabled}
            aria-label="Remove document"
          />
        </div>
      )}
      {showMessage && message && (
        <div className="rea-form__error" role="alert">
          {message}
        </div>
      )}
    </div>
  );
}
