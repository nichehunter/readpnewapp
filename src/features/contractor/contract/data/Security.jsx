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
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FileProtectOutlined,
  FileTextOutlined,
  PercentageOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  UserOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import useNotification from "@/hooks/useNotification";
import {
  loadContractSecurities,
  loadContractSecurityDetail,
} from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { fNumberDoublePoint } from "@/utils/number";

import "@/styles/contractor/contractsecurity.scss";

const SECURITY_STATUS = {
  draft: { color: "default", label: "Draft" },
  submitted: { color: "processing", label: "Submitted" },
  verified: { color: "success", label: "Verified" },
  released: { color: "cyan", label: "Released" },
  cancelled: { color: "error", label: "Cancelled" },
  claimed: { color: "warning", label: "Claimed" },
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

const formatAmount = (value, currency = "TZS") => {
  if (value == null || value === "") return "—";

  return `${toUpperCase(currency || "TZS")} ${fNumberDoublePoint(value)}`;
};

const getContractNumber = (data) => {
  if (!data) return "—";

  return (
    data.contract_number ||
    data.contract_name ||
    (typeof data.contract === "object"
      ? data.contract?.contract_number
      : data.contract) ||
    "—"
  );
};

const createPdfBlob = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("No security document is attached.");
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

function SecurityStatus({ status }) {
  const key = String(status || "").toLowerCase();

  const config = SECURITY_STATUS[key] || {
    color: "default",
    label: formatText(status),
  };

  return (
    <Tag color={config.color} className="contractor-security__status">
      {config.label}
    </Tag>
  );
}

function SecurityCard({ security, onClick }) {
  return (
    <button
      type="button"
      className="contractor-security__card"
      onClick={onClick}
      aria-label={`View security ${security.reference_number || security.id}`}
    >
      <div className="contractor-security__card-top">
        <span className="contractor-security__card-icon">
          <SafetyCertificateOutlined />
        </span>

        <SecurityStatus status={security.status} />
      </div>

      <div className="contractor-security__card-identity">
        <h3>{formatText(security.security_type)}</h3>

        <span>{toUpperCase(security.reference_number || "—")}</span>
      </div>

      <div className="contractor-security__card-amount">
        <span>Guaranteed Amount</span>

        <strong>{formatAmount(security.amount, security.currency)}</strong>
      </div>

      <div className="contractor-security__card-divider" />

      <div className="contractor-security__card-info">
        <div>
          <span>
            <BankOutlined />
            Issuing Institution
          </span>

          <strong>{formatText(security.issuing_institution)}</strong>
        </div>

        <div>
          <span>
            <CalendarOutlined />
            Expiry Date
          </span>

          <strong>{formatDate(security.current_expiry_date)}</strong>
        </div>
      </div>

      <div className="contractor-security__card-footer">
        <span>View security details</span>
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

function DetailSection({ title, icon, children, fullWidth = false }) {
  return (
    <section
      className={[
        "contractor-security__detail-section",
        fullWidth ? "is-full-width" : "",
      ].join(" ")}
    >
      <h4>
        {icon}
        {title}
      </h4>

      <div className="contractor-security__detail-grid">{children}</div>
    </section>
  );
}

function SecurityDetailModal({ securityId, open, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [documentError, setDocumentError] = useState(null);

  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(async () => {
    if (!securityId) return;

    setLoading(true);
    setError(null);
    setDetail(null);
    setDocumentError(null);

    try {
      const response = await loadContractSecurityDetail(securityId);

      setDetail(getResponseData(response));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [securityId]);

  useEffect(() => {
    if (!open || !securityId) return;

    let active = true;

    const loadDetail = async () => {
      setLoading(true);
      setError(null);
      setDetail(null);
      setDocumentError(null);

      try {
        const response = await loadContractSecurityDetail(securityId);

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
  }, [open, securityId]);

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

    if (!detail?.document) {
      setDocumentError("No security document is attached.");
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
      const blob = createPdfBlob(detail.document);
      const url = URL.createObjectURL(blob);

      previewUrlsRef.current.push(url);
      newTab.location.replace(url);
    } catch (err) {
      newTab.close();

      setDocumentError(err.message || "Unable to preview security document.");
    }
  };

  const hasDocument = Boolean(detail?.document);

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
          <SafetyCertificateOutlined />
          <span>Security Details</span>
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
              message="Unable to load security"
              description={error}
            />

            <Button icon={<ReloadOutlined />} onClick={fetchDetail}>
              Try Again
            </Button>
          </div>
        ) : detail ? (
          <>
            {/* Security Header */}
            <div className="contractor-security__detail-hero">
              <div>
                <span className="contractor-security__detail-eyebrow">
                  <FileProtectOutlined />
                  Contract Security
                </span>

                <h3>{formatText(detail.security_type)}</h3>

                <p>{toUpperCase(detail.reference_number || "—")}</p>
              </div>

              <SecurityStatus status={detail.status} />
            </div>

            {/* Financial Summary */}
            <div className="contractor-security__detail-amount">
              <span>Security Amount</span>

              <strong>{formatAmount(detail.amount, detail.currency)}</strong>
            </div>

            {/* Security Information */}
            <DetailSection
              title="Security Information"
              icon={<SafetyCertificateOutlined />}
            >
              <DetailField
                label="Security Type"
                icon={<SafetyCertificateOutlined />}
                value={formatText(detail.security_type)}
              />

              <DetailField
                label="Reference Number"
                icon={<FileTextOutlined />}
                value={toUpperCase(detail.reference_number || "—")}
              />

              <DetailField
                label="Contract"
                icon={<FileTextOutlined />}
                value={getContractNumber(detail)}
              />

              <DetailField
                label="Status"
                icon={<CheckCircleOutlined />}
                value={<SecurityStatus status={detail.status} />}
              />

              <DetailField
                label="Issuing Institution"
                icon={<BankOutlined />}
                value={formatText(detail.issuing_institution)}
              />
            </DetailSection>

            {/* Financial Information */}
            <DetailSection
              title="Financial Information"
              icon={<BankOutlined />}
            >
              <DetailField
                label="Security Amount"
                value={formatAmount(detail.amount, detail.currency)}
              />

              <DetailField
                label="Currency"
                value={toUpperCase(detail.currency || "—")}
              />

              <DetailField
                label="Rate"
                icon={<PercentageOutlined />}
                value={
                  detail.rate != null && detail.rate !== "" ? detail.rate : "—"
                }
              />
            </DetailSection>

            {/* Validity Dates */}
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
                label="Original Expiry Date"
                icon={<CalendarOutlined />}
                value={formatDate(detail.original_expiry_date)}
              />

              <DetailField
                label="Current Expiry Date"
                icon={<ClockCircleOutlined />}
                value={formatDate(detail.current_expiry_date)}
              />

              <DetailField
                label="Claim Deadline"
                icon={<CalendarOutlined />}
                value={formatDate(detail.claim_deadline)}
              />
            </DetailSection>

            {/* Verification Information */}
            <DetailSection
              title="Verification & Release"
              icon={<CheckCircleOutlined />}
            >
              <DetailField
                label="Verified By"
                icon={<UserOutlined />}
                value={formatText(detail.verifier)}
              />

              <DetailField
                label="Verified At"
                icon={<CheckCircleOutlined />}
                value={formatDateTime(detail.verified_at)}
              />

              <DetailField
                label="Released Date"
                icon={<CalendarOutlined />}
                value={formatDate(detail.released_date)}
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

            {/* Security Document */}
            <DetailSection
              title="Security Document"
              icon={<FilePdfOutlined />}
              fullWidth
            >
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

                {hasDocument ? (
                  <div className="contractor-security__document">
                    <div className="contractor-security__document-icon">
                      <FilePdfOutlined />
                    </div>

                    <div className="contractor-security__document-info">
                      <strong>
                        {detail.reference_number || "Security Document"}
                        .pdf
                      </strong>

                      <span>Attached security document</span>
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
                    <span>No security document has been attached.</span>
                  </div>
                )}
              </div>
            </DetailSection>
          </>
        ) : (
          <Empty description="No security details available" />
        )}
      </div>
    </Modal>
  );
}

export const ContractSecurityTab = ({ contractId }) => {
  const { showError } = useNotification();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [total, setTotal] = useState(0);

  const [selectedSecurityId, setSelectedSecurityId] = useState(null);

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
        const response = await loadContractSecurities({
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

        showError("Unable to load contract securities", getErrorMessage(error));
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
    <div className="contractor-security">
      {/* Header */}
      <div className="contractor-security__header">
        <div>
          <h2>Contract Securities</h2>

          <p>
            View financial guarantees and securities associated with this
            contract.
          </p>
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
          placeholder="Search by reference, type or institution..."
          value={search}
          onChange={handleSearch}
          allowClear
          size="large"
          className="contractor-security__search"
        />

        <span className="contractor-security__count">
          {total} {total === 1 ? "security" : "securities"}
        </span>
      </div>

      {/* Security Cards */}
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
                ? "No securities match your search."
                : "No contract securities have been recorded."
            }
          />
        </div>
      ) : (
        <>
          <div className="contractor-security__grid">
            {data.map((security) => (
              <SecurityCard
                key={security.id}
                security={security}
                onClick={() => setSelectedSecurityId(security.id)}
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
                showTotal={(count) => `Total ${count} securities`}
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
      <SecurityDetailModal
        open={selectedSecurityId != null}
        securityId={selectedSecurityId}
        onClose={() => setSelectedSecurityId(null)}
      />
    </div>
  );
};
