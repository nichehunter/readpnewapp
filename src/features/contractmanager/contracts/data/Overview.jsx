/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, Skeleton, Tag } from "antd";
import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FolderOpenOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ProjectOutlined,
  EnvironmentOutlined,
  UserOutlined,
  FileTextOutlined,
  BankOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import { loadContractDetail } from "@/services/procurementService";
import useNotification from "@/hooks/useNotification";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/contractoverview.scss";

const formatMoney = (value, currency = "TZS") => {
  if (value == null || value === "") return "—";

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return `${currency} ${value}`;
  }

  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (value) =>
  value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY") : "—";

const formatDateTime = (value) =>
  value && dayjs(value).isValid()
    ? dayjs(value).format("DD MMM YYYY, HH:mm")
    : "—";

const displayValue = (value) => (value == null || value === "" ? "—" : value);

const formatName = (value) => (value ? toSmartTitleCase(value) : "—");

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.detail || data?.message || data?.error) {
    return String(data.detail || data.message || data.error);
  }

  return error?.message || "Something went wrong.";
};

const createPdfBlob = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("No contract document is attached.");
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

const STATUS_COLORS = {
  draft: "default",
  approved: "blue",
  active: "green",
  suspended: "orange",
  completed: "cyan",
  terminated: "red",
  closed: "default",
};

function OverviewMetric({ icon, label, value, subtext, accent }) {
  return (
    <div className={`contractor-overview__metric ${accent || ""}`}>
      <div className="contractor-overview__metric-top">
        <span className="contractor-overview__metric-label">{label}</span>

        <span className="contractor-overview__metric-icon">{icon}</span>
      </div>

      <strong className="contractor-overview__metric-value">{value}</strong>

      {subtext && (
        <span className="contractor-overview__metric-subtext">{subtext}</span>
      )}
    </div>
  );
}

function DetailItem({ label, value, icon, fullWidth = false }) {
  return (
    <div
      className={[
        "contractor-overview__detail-item",
        fullWidth ? "is-full-width" : "",
      ].join(" ")}
    >
      <span className="contractor-overview__detail-label">
        {icon}
        {label}
      </span>

      <div className="contractor-overview__detail-value">
        {displayValue(value)}
      </div>
    </div>
  );
}

function Section({ title, subtitle, icon, children }) {
  return (
    <section className="contractor-overview__section">
      <div className="contractor-overview__section-header">
        <div className="contractor-overview__section-icon">{icon}</div>

        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      <div className="contractor-overview__section-body">{children}</div>
    </section>
  );
}

function TimelineItem({ label, date, icon, last = false }) {
  return (
    <div className="contractor-overview__timeline-item">
      <div className="contractor-overview__timeline-marker">
        <span>{icon}</span>
        {!last && <i />}
      </div>

      <div className="contractor-overview__timeline-content">
        <span>{label}</span>
        <strong>{formatDate(date)}</strong>
      </div>
    </div>
  );
}

export const ContractOverviewTab = ({ contractId }) => {
  const { showError } = useNotification();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [documentError, setDocumentError] = useState(null);

  const previewUrlsRef = useRef([]);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!contractId) {
        setData(null);
        setLoading(false);
        return;
      }

      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const response = await loadContractDetail(contractId);
        const result = response?.data ?? response;

        setData(result);
      } catch (error) {
        if (!silent) setData(null);

        showError("Unable to load contract", getErrorMessage(error));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [contractId, showError],
  );

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrlsRef.current = [];
    };
  }, []);

  const handlePreviewDocument = () => {
    setDocumentError(null);

    if (!data?.contract_document) {
      setDocumentError("No contract document is attached.");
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
      const blob = createPdfBlob(data.contract_document);
      const url = URL.createObjectURL(blob);

      previewUrlsRef.current.push(url);
      newTab.location.replace(url);
    } catch (error) {
      newTab.close();

      setDocumentError(error.message || "Unable to preview document.");
    }
  };

  if (loading && !data) {
    return (
      <div className="contractor-overview">
        <Skeleton active paragraph={{ rows: 12 }} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="contractor-overview__empty">
        <FolderOpenOutlined />

        <h3>Contract not available</h3>

        <p>Unable to display contract information.</p>

        <Button
          type="primary"
          icon={<ReloadOutlined />}
          onClick={() => fetchDetail()}
        >
          Try Again
        </Button>
      </div>
    );
  }

  const status = String(data.status || "").toLowerCase();
  const currency = data.currency || "TZS";

  const contractTitle =
    data.title || data.contract_number || "Contract Details";

  const signedDate = data.signed_date;
  const commencementDate = data.commencement_date;

  const originalCompletionDate = data.original_completion_date;

  const currentCompletionDate =
    data.current_completion_date || data.original_completion_date;

  const hasCompletionRevision =
    Boolean(data.current_completion_date) &&
    Boolean(data.original_completion_date) &&
    data.current_completion_date !== data.original_completion_date;

  const hasDocument = Boolean(data.contract_document);

  return (
    <div className="contractor-overview">
      {/* Contract Identity */}
      <div className="contractor-overview__hero">
        <div className="contractor-overview__hero-main">
          <div className="contractor-overview__hero-top">
            <span className="contractor-overview__eyebrow">
              <SafetyCertificateOutlined />
              Contract Agreement
            </span>

            <Tag color={STATUS_COLORS[status] || "default"}>
              {formatName(data.status)}
            </Tag>
          </div>

          <h2>{formatName(contractTitle)}</h2>

          <div className="contractor-overview__hero-meta">
            <span>
              <FileTextOutlined />
              {toUpperCase(data.contract_number || "—")}
            </span>

            <span>
              <ProjectOutlined />
              {formatName(data.project_name)}
            </span>
          </div>
        </div>

        <Button
          icon={<ReloadOutlined spin={refreshing} />}
          onClick={() => fetchDetail({ silent: true })}
          disabled={refreshing}
          className="contractor-overview__refresh"
        >
          Refresh
        </Button>
      </div>

      {/* Financial Summary */}
      <div className="contractor-overview__metrics">
        <OverviewMetric
          icon={<DollarOutlined />}
          label="Original Contract Value"
          value={formatMoney(data.original_amount, currency)}
          subtext="Initial signed contract amount"
        />

        <OverviewMetric
          icon={<BankOutlined />}
          label="Current Contract Value"
          value={formatMoney(data.current_amount, currency)}
          subtext="Current recorded contract amount"
          accent="is-primary"
        />

        <OverviewMetric
          icon={<SafetyCertificateOutlined />}
          label="Contract Status"
          value={formatName(data.status)}
          subtext="Current agreement status"
        />

        <OverviewMetric
          icon={<ClockCircleOutlined />}
          label="Completion Date"
          value={formatDate(currentCompletionDate)}
          subtext={
            hasCompletionRevision
              ? "Revised completion date"
              : "Contract completion date"
          }
        />
      </div>

      {/* Main Content */}
      <div className="contractor-overview__content">
        <div className="contractor-overview__main">
          {/* Project Information */}
          <Section
            title="Project & Contract Assignment"
            subtitle="Project and lot associated with this contract"
            icon={<ProjectOutlined />}
          >
            <div className="contractor-overview__detail-grid">
              <DetailItem
                label="Project"
                icon={<ProjectOutlined />}
                value={formatName(data.project_name)}
              />

              <DetailItem
                label="Assigned Project Lot"
                icon={<EnvironmentOutlined />}
                value={formatName(data.lot_name)}
              />

              <DetailItem
                label="Contractor"
                icon={<TeamOutlined />}
                value={formatName(data.contractor_name)}
              />

              <DetailItem
                label="Contract Manager"
                icon={<UserOutlined />}
                value={formatName(data.manager_name)}
              />

              <DetailItem
                label="Currency"
                icon={<DollarOutlined />}
                value={currency}
              />

              <DetailItem
                label="Contract Number"
                icon={<FileTextOutlined />}
                value={toUpperCase(data.contract_number || "—")}
              />
            </div>
          </Section>

          {/* Contract Description */}
          <Section
            title="Contract Description"
            subtitle="Overview of the agreed contract scope"
            icon={<FileTextOutlined />}
          >
            <p className="contractor-overview__description">
              {data.description || "No contract description has been provided."}
            </p>
          </Section>

          {/* Document */}
          <Section
            title="Contract Document"
            subtitle="Official contract agreement"
            icon={<FolderOpenOutlined />}
          >
            {documentError && (
              <Alert
                type="error"
                showIcon
                closable
                message={documentError}
                onClose={() => setDocumentError(null)}
                className="contractor-overview__alert"
              />
            )}

            {hasDocument ? (
              <div className="contractor-overview__document">
                <div className="contractor-overview__document-icon">
                  <FilePdfOutlined />
                </div>

                <div className="contractor-overview__document-info">
                  <strong>{data.contract_number || "Contract"}.pdf</strong>
                  <span>Official contract agreement</span>
                </div>

                <Button icon={<EyeOutlined />} onClick={handlePreviewDocument}>
                  View Document
                </Button>
              </div>
            ) : (
              <div className="contractor-overview__document-empty">
                <FolderOpenOutlined />
                <span>No contract document attached</span>
              </div>
            )}
          </Section>
        </div>

        {/* Right Sidebar */}
        <div className="contractor-overview__aside">
          {/* Timeline */}
          <Section
            title="Contract Timeline"
            subtitle="Key contractual dates"
            icon={<CalendarOutlined />}
          >
            <div className="contractor-overview__timeline">
              <TimelineItem
                label="Contract Signed"
                date={signedDate}
                icon={<CheckCircleOutlined />}
              />

              <TimelineItem
                label="Commencement"
                date={commencementDate}
                icon={<CalendarOutlined />}
              />

              <TimelineItem
                label="Original Completion"
                date={originalCompletionDate}
                icon={<ClockCircleOutlined />}
              />

              {hasCompletionRevision && (
                <TimelineItem
                  label="Revised Completion"
                  date={currentCompletionDate}
                  icon={<CalendarOutlined />}
                />
              )}

              <TimelineItem
                label="Approved"
                date={data.approved_at}
                icon={<SafetyCertificateOutlined />}
                last
              />
            </div>
          </Section>

          {/* Approval */}
          <Section
            title="Approval Information"
            subtitle="Contract authorization details"
            icon={<SafetyCertificateOutlined />}
          >
            <div className="contractor-overview__approval">
              <div>
                <span>Approved By</span>
                <strong>{formatName(data.approver)}</strong>
              </div>

              <div>
                <span>Approved At</span>
                <strong>{formatDateTime(data.approved_at)}</strong>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
};
