/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Input,
  Modal,
  Pagination,
  Skeleton,
  Tag,
} from "antd";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FileProtectOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  HistoryOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  UserOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import useNotification from "@/hooks/useNotification";
import {
  loadContractDocuments,
  loadContractDocumentDetail,
} from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/contractsecurity.scss";

const DOCUMENT_STATUS = {
  pending: {
    color: "processing",
    label: "Pending Verification",
  },
  verified: {
    color: "success",
    label: "Verified",
  },
  rejected: {
    color: "error",
    label: "Rejected",
  },
  superseded: {
    color: "default",
    label: "Superseded",
  },
  expired: {
    color: "volcano",
    label: "Expired",
  },
};

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.detail || data?.message || data?.error) {
    return String(data.detail || data.message || data.error);
  }

  if (data && typeof data === "object") {
    const first = Object.values(data)[0];

    if (Array.isArray(first)) return String(first[0]);
    if (typeof first === "string") return first;
  }

  return error?.message || "Something went wrong.";
};

const getResponseData = (response) => response?.data ?? response;

const formatDate = (value) =>
  value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY") : "—";

const formatDateTime = (value) =>
  value && dayjs(value).isValid()
    ? dayjs(value).format("DD MMM YYYY, HH:mm")
    : "—";

const formatText = (value) =>
  value == null || value === "" ? "—" : toSmartTitleCase(String(value));

const formatUpper = (value) =>
  value == null || value === "" ? "—" : toUpperCase(String(value));

const getPersonName = (value) => {
  if (!value) return "—";

  if (typeof value === "object") {
    return value.full_name || value.name || value.email || "—";
  }

  return String(value);
};

const getUploader = (data) =>
  getPersonName(data?.uploader || data?.uploaded_by_name || data?.uploaded_by);

const getVerifier = (data) =>
  getPersonName(data?.verifier || data?.verified_by_name || data?.verified_by);

const createPdfBlob = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("No document file is attached.");
  }

  const trimmed = value.trim();

  const match = trimmed.match(/^data:([^;,]+);base64,([\s\S]+)$/i);

  if (match && match[1].toLowerCase() !== "application/pdf") {
    throw new Error("Only PDF documents can be previewed.");
  }

  const encoded = match ? match[2] : trimmed;

  if (!/^[A-Za-z0-9+/=\s]+$/.test(encoded)) {
    throw new Error("Invalid Base64 document.");
  }

  const decoded = atob(encoded.replace(/\s/g, ""));

  if (!decoded.startsWith("%PDF-")) {
    throw new Error("The attached document is not a valid PDF.");
  }

  const chunks = [];

  for (let offset = 0; offset < decoded.length; offset += 8192) {
    const slice = decoded.slice(offset, offset + 8192);
    const bytes = new Uint8Array(slice.length);

    for (let i = 0; i < slice.length; i++) {
      bytes[i] = slice.charCodeAt(i);
    }

    chunks.push(bytes);
  }

  return new Blob(chunks, { type: "application/pdf" });
};

function DocumentStatus({ status }) {
  const key = String(status || "").toLowerCase();

  const config = DOCUMENT_STATUS[key] || {
    color: "default",
    label: formatText(status),
  };

  return (
    <Tag color={config.color} className="contractor-security__status">
      {config.label}
    </Tag>
  );
}

function DocumentCard({ document, onClick }) {
  return (
    <button
      type="button"
      className="contractor-security__card contractor-document__card"
      onClick={onClick}
      aria-label={`View document ${document.title || document.reference_number}`}
    >
      <div className="contractor-security__card-top">
        <span className="contractor-security__card-icon">
          <FileTextOutlined />
        </span>

        <DocumentStatus status={document.status} />
      </div>

      <div className="contractor-security__card-identity">
        <h3>{formatText(document.title)}</h3>

        <span>{formatUpper(document.reference_number)}</span>
      </div>

      <div className="contractor-document__card-category">
        <span>Document Category</span>

        <strong>{formatText(document.category)}</strong>
      </div>

      <div className="contractor-security__card-divider" />

      <div className="contractor-security__card-info">
        <div>
          <span>
            <HistoryOutlined />
            Version
          </span>

          <strong>{document.version ?? 1}</strong>
        </div>

        <div>
          <span>
            <CalendarOutlined />
            Issue Date
          </span>

          <strong>{formatDate(document.issue_date)}</strong>
        </div>

        <div>
          <span>
            <CalendarOutlined />
            Effective Date
          </span>

          <strong>{formatDate(document.effective_date)}</strong>
        </div>

        <div>
          <span>
            <ClockCircleOutlined />
            Expiry Date
          </span>

          <strong>{formatDate(document.expiry_date)}</strong>
        </div>
      </div>

      <div className="contractor-security__card-footer">
        <span>View document details</span>
        <EyeOutlined />
      </div>
    </button>
  );
}

function DetailField({ label, value, icon, fullWidth = false }) {
  return (
    <div
      className={[
        "contractor-security__detail-field",
        fullWidth ? "is-full-width" : "",
      ].join(" ")}
    >
      <span className="contractor-security__detail-label">
        {icon}
        {label}
      </span>

      <div className="contractor-security__detail-value">
        {value == null || value === "" ? "—" : value}
      </div>
    </div>
  );
}

function DetailSection({ title, icon, children }) {
  return (
    <section className="contractor-security__detail-section">
      <h4>
        {icon}
        {title}
      </h4>

      <div className="contractor-security__detail-grid">{children}</div>
    </section>
  );
}

function DocumentDetailModal({ documentId, open, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [documentError, setDocumentError] = useState(null);

  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(async () => {
    if (!documentId) return;

    setLoading(true);
    setError(null);
    setDetail(null);
    setDocumentError(null);

    try {
      const response = await loadContractDocumentDetail(documentId);

      setDetail(getResponseData(response));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    if (!open || !documentId) return;

    let active = true;

    const loadDetail = async () => {
      setLoading(true);
      setError(null);
      setDetail(null);
      setDocumentError(null);

      try {
        const response = await loadContractDocumentDetail(documentId);

        if (active) {
          setDetail(getResponseData(response));
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadDetail();

    return () => {
      active = false;
    };
  }, [open, documentId]);

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      previewUrlsRef.current = [];
    };
  }, []);

  const handlePreviewDocument = () => {
    setDocumentError(null);

    if (!detail?.file) {
      setDocumentError("No document file is attached.");
      return;
    }

    const newTab = window.open("", "_blank");

    if (!newTab) {
      setDocumentError(
        "The browser blocked the preview tab. Please allow pop-ups.",
      );
      return;
    }

    try {
      const blob = createPdfBlob(detail.file);
      const url = URL.createObjectURL(blob);

      previewUrlsRef.current.push(url);
      newTab.location.replace(url);
    } catch (err) {
      newTab.close();

      setDocumentError(err.message || "Unable to preview document.");
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      centered
      width={800}
      destroyOnHidden
      title={
        <div className="contractor-security__modal-title">
          <FileTextOutlined />
          <span>Contract Document Details</span>
        </div>
      }
    >
      <div className="contractor-security__modal-content">
        {loading ? (
          <Skeleton active paragraph={{ rows: 12 }} />
        ) : error ? (
          <div className="contractor-security__modal-error">
            <Alert
              type="error"
              showIcon
              message="Unable to load document"
              description={error}
            />

            <Button icon={<ReloadOutlined />} onClick={fetchDetail}>
              Try Again
            </Button>
          </div>
        ) : detail ? (
          <>
            {/* Document Header */}
            <div className="contractor-security__detail-hero">
              <div>
                <span className="contractor-security__detail-eyebrow">
                  <FileProtectOutlined />
                  Contract Document
                </span>

                <h3>{formatText(detail.title)}</h3>

                <p>{formatUpper(detail.reference_number)}</p>
              </div>

              <DocumentStatus status={detail.status} />
            </div>

            {/* Document Summary */}
            <div className="contractor-document__detail-summary">
              <div>
                <span>Document Category</span>
                <strong>{formatText(detail.category)}</strong>
              </div>

              <div>
                <span>Current Version</span>
                <strong>Version {detail.version ?? 1}</strong>
              </div>
            </div>

            {/* General Information */}
            <DetailSection
              title="Document Information"
              icon={<FileTextOutlined />}
            >
              <DetailField
                label="Document Title"
                icon={<FileTextOutlined />}
                value={formatText(detail.title)}
              />

              <DetailField
                label="Reference Number"
                icon={<FileTextOutlined />}
                value={formatUpper(detail.reference_number)}
              />

              <DetailField
                label="Category"
                icon={<FolderOpenOutlined />}
                value={formatText(detail.category)}
              />

              <DetailField
                label="Contract"
                icon={<FileTextOutlined />}
                value={formatUpper(detail.contract_number)}
              />

              <DetailField
                label="Replaces Document"
                icon={<HistoryOutlined />}
                value={formatUpper(detail.old_ref)}
              />

              <DetailField
                label="Version"
                icon={<HistoryOutlined />}
                value={detail.version ?? 1}
              />
            </DetailSection>

            {/* Important Dates */}
            <DetailSection
              title="Validity & Important Dates"
              icon={<CalendarOutlined />}
            >
              <DetailField
                label="Issue Date"
                icon={<CalendarOutlined />}
                value={formatDate(detail.issue_date)}
              />

              <DetailField
                label="Effective Date"
                icon={<CalendarOutlined />}
                value={formatDate(detail.effective_date)}
              />

              <DetailField
                label="Expiry Date"
                icon={<ClockCircleOutlined />}
                value={formatDate(detail.expiry_date)}
              />
            </DetailSection>

            {/* Verification */}
            <DetailSection
              title="Upload & Verification"
              icon={<SafetyCertificateOutlined />}
            >
              <DetailField
                label="Uploaded By"
                icon={<UserOutlined />}
                value={getUploader(detail)}
              />

              <DetailField
                label="Verified By"
                icon={<CheckCircleOutlined />}
                value={getVerifier(detail)}
              />

              <DetailField
                label="Verified At"
                icon={<CalendarOutlined />}
                value={formatDateTime(detail.verified_at)}
              />
            </DetailSection>

            {/* Remarks */}
            {detail.remarks && (
              <DetailSection
                title="Additional Information"
                icon={<FileTextOutlined />}
              >
                <DetailField label="Remarks" value={detail.remarks} fullWidth />
              </DetailSection>
            )}

            {/* Document File */}
            <DetailSection title="Document File" icon={<FilePdfOutlined />}>
              <div className="contractor-security__document-section">
                {documentError && (
                  <Alert
                    type="error"
                    showIcon
                    closable
                    message={documentError}
                    onClose={() => setDocumentError(null)}
                    className="contractor-security__document-alert"
                  />
                )}

                {detail.file ? (
                  <div className="contractor-security__document">
                    <div className="contractor-security__document-icon">
                      <FilePdfOutlined />
                    </div>

                    <div className="contractor-security__document-info">
                      <strong>
                        {detail.reference_number || "Contract Document"}
                        .pdf
                      </strong>

                      <span>Attached contract document</span>
                    </div>

                    <Button
                      icon={<EyeOutlined />}
                      onClick={handlePreviewDocument}
                      className="contractor-security__document-preview"
                    >
                      Preview PDF
                    </Button>
                  </div>
                ) : (
                  <div className="contractor-security__document-empty">
                    <FileTextOutlined />
                    <span>No document file has been attached.</span>
                  </div>
                )}
              </div>
            </DetailSection>
          </>
        ) : (
          <Empty description="No document details available" />
        )}
      </div>
    </Modal>
  );
}

export const ContractDocumentTab = ({ contractId }) => {
  const { showError } = useNotification();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [total, setTotal] = useState(0);

  const [selectedDocumentId, setSelectedDocumentId] = useState(null);

  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!contractId) {
      setData([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    let active = true;

    const loadData = async () => {
      setLoading(true);

      try {
        const response = await loadContractDocuments({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          contractId,
          ordering: "-created_at",
          search: debouncedSearch,
        });

        if (!active) return;

        const result = getResponseData(response);

        const records = Array.isArray(result) ? result : result?.results || [];

        setData(records);

        setTotal(
          Array.isArray(result)
            ? result.length
            : (result?.count ?? records.length),
        );
      } catch (error) {
        if (!active) return;

        setData([]);
        setTotal(0);

        showError("Unable to load contract documents", getErrorMessage(error));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      active = false;
    };
  }, [contractId, page, pageSize, debouncedSearch, refreshIndex, showError]);

  const handleSearch = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  return (
    <div className="contractor-security contractor-document">
      {/* Header */}
      <div className="contractor-security__header">
        <div>
          <h2>Contract Documents</h2>

          <p>View official documents associated with this contract.</p>
        </div>

        <Button
          icon={<ReloadOutlined />}
          onClick={() => setRefreshIndex((prev) => prev + 1)}
          loading={loading}
        >
          Refresh
        </Button>
      </div>

      {/* Search */}
      <div className="contractor-security__toolbar">
        <Input
          prefix={<SearchOutlined />}
          placeholder="Search by title, reference or category..."
          value={search}
          onChange={handleSearch}
          allowClear
          size="large"
          className="contractor-security__search"
        />

        <span className="contractor-security__count">
          {total} {total === 1 ? "document" : "documents"}
        </span>
      </div>

      {/* Document Cards */}
      {loading ? (
        <div className="contractor-security__grid">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="contractor-security__skeleton">
              <Skeleton active paragraph={{ rows: 4 }} />
            </div>
          ))}
        </div>
      ) : data.length === 0 ? (
        <div className="contractor-security__empty">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              search
                ? "No documents match your search."
                : "No contract documents have been recorded."
            }
          />
        </div>
      ) : (
        <>
          <div className="contractor-security__grid">
            {data.map((document) => (
              <DocumentCard
                key={document.id}
                document={document}
                onClick={() => setSelectedDocumentId(document.id)}
              />
            ))}
          </div>

          {total > pageSize && (
            <div className="contractor-security__pagination">
              <Pagination
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                pageSizeOptions={["6", "12", "24", "48"]}
                showTotal={(count) => `Total ${count} documents`}
                onChange={(nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                }}
              />
            </div>
          )}
        </>
      )}

      {/* Read-only Detail Modal */}
      <DocumentDetailModal
        open={selectedDocumentId != null}
        documentId={selectedDocumentId}
        onClose={() => setSelectedDocumentId(null)}
      />
    </div>
  );
};
