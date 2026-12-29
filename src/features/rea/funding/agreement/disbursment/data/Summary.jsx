"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Modal,
  Progress,
  Skeleton,
  Table,
  Tag,
  Tooltip,
} from "antd";
import {
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DownloadOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  LinkOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SwapOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { loadDisbursementSummary } from "@/services/fundingService";
import "@/styles/digital/funnding/disbursementsummary.scss";
import { toSentenceCase, toSmartTitleCase, toUpperCase } from "@/utils/char";

const STATUS_COLORS = {
  expected: "gold",
  received: "green",
  cancelled: "red",
  reversed: "volcano",
  draft: "default",
  submitted: "blue",
  approved: "green",
  rejected: "red",
};

const titleCase = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatMoney = (value, currency = "TZS") => {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return `${currency} ${number.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (value) =>
  value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY") : "—";

const display = (value) =>
  value !== null && value !== undefined && String(value).trim() !== ""
    ? String(value)
    : "—";

const getErrorMessage = (error) =>
  error?.response?.data?.detail ||
  error?.response?.data?.message ||
  error?.message ||
  "Unable to load disbursement summary.";

function DetailItem({ label, children, strong = false }) {
  return (
    <div className="rea-disbursement-summary__detail-item">
      <span className="rea-disbursement-summary__detail-label">{label}</span>
      <div
        className={
          strong
            ? "rea-disbursement-summary__detail-value is-strong"
            : "rea-disbursement-summary__detail-value"
        }
      >
        {children ?? "—"}
      </div>
    </div>
  );
}

function Section({ icon, title, action, children, className = "" }) {
  return (
    <section className={`rea-disbursement-summary__panel ${className}`}>
      <header className="rea-disbursement-summary__panel-head">
        <div className="rea-disbursement-summary__panel-title">
          <span className="rea-disbursement-summary__panel-icon">{icon}</span>
          <h3>{title}</h3>
        </div>
        {action && (
          <div className="rea-disbursement-summary__panel-action">{action}</div>
        )}
      </header>
      <div className="rea-disbursement-summary__panel-body">{children}</div>
    </section>
  );
}

function Metric({ icon, label, value, tone = "neutral", helper }) {
  return (
    <div className={`rea-disbursement-summary__metric is-${tone}`}>
      <div className="rea-disbursement-summary__metric-top">
        <span className="rea-disbursement-summary__metric-icon">{icon}</span>
        <span className="rea-disbursement-summary__metric-label">{label}</span>
      </div>
      <div className="rea-disbursement-summary__metric-value">{value}</div>
      {helper && (
        <div className="rea-disbursement-summary__metric-helper">{helper}</div>
      )}
    </div>
  );
}

function getEvidenceDataUrl(evidence) {
  if (typeof evidence !== "string" || !evidence.trim()) return null;
  const trimmed = evidence.trim();
  if (/^data:application\/pdf;base64,/i.test(trimmed)) return trimmed;
  if (/^[A-Za-z0-9+/=\s]+$/.test(trimmed)) {
    return `data:application/pdf;base64,${trimmed.replace(/\s/g, "")}`;
  }
  return null;
}

function downloadEvidence(dataUrl, filename) {
  if (!dataUrl || typeof document === "undefined") return;
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export const DisbursementSummaryTab = ({
  disbursementId,
  onAllocate,
  onViewAllocations,
  onOpenAgreement,
  onOpenAllocation,
  refreshKey = 0,
}) => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const fetchSummary = useCallback(
    async ({ silent = false } = {}) => {
      if (!disbursementId) {
        setSummary(null);
        setLoading(false);
        setError("Disbursement ID is required.");
        return;
      }
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const response = await loadDisbursementSummary(disbursementId);
        const result = response?.data ?? response;
        if (!result || typeof result !== "object" || !result.id) {
          throw new Error("Invalid disbursement summary response.");
        }
        setSummary(result);
      } catch (err) {
        setError(getErrorMessage(err));
        if (!silent) setSummary(null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [disbursementId],
  );

  useEffect(() => {
    let active = true;
    setSummary(null);
    setError("");
    setLoading(true);
    if (!disbursementId) {
      setError("Disbursement ID is required.");
      setLoading(false);
      return;
    }
    loadDisbursementSummary(disbursementId)
      .then((response) => {
        if (!active) return;
        const result = response?.data ?? response;
        if (!result || typeof result !== "object" || !result.id) {
          throw new Error("Invalid disbursement summary response.");
        }
        setSummary(result);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [disbursementId, refreshKey]);

  const currency = summary?.currency || summary?.agreement?.currency || "TZS";
  const allocation = summary?.allocation_summary || {};
  const agreement = summary?.agreement || {};
  const agreementBalance = summary?.agreement_balance || {};
  const allocations = Array.isArray(summary?.recent_allocations)
    ? summary.recent_allocations
    : [];
  const received = summary?.status === "received";
  const disbursementAmount = Number(
    allocation.disbursement_amount ?? summary?.amount ?? 0,
  );
  const receivedAmount = Number(
    allocation.received_amount ?? (received ? summary?.amount : 0) ?? 0,
  );
  const allocatedAmount = Number(allocation.allocated_amount ?? 0);
  const unallocatedBalance = Number(allocation.unallocated_balance ?? 0);
  const percentage = Number(allocation.allocation_percentage ?? 0);
  const allocationCount = Number(
    allocation.allocation_count ?? allocations.length,
  );
  const safePercentage = Number.isFinite(percentage)
    ? Math.max(0, Math.min(100, percentage))
    : 0;
  const evidenceUrl = useMemo(
    () => getEvidenceDataUrl(summary?.evidence),
    [summary?.evidence],
  );
  const evidenceFilename = `${summary?.reference_number || "disbursement"}-evidence.pdf`;
  const canAllocate = received && unallocatedBalance > 0;

  const columns = [
    {
      title: "Allocation Reference",
      key: "reference",
      render: (_, record) => {
        const label =
          record.reference_number || record.allocation?.reference_number || "—";
        return onOpenAllocation &&
          (record.allocation_id || record.allocation?.id) ? (
          <Button
            type="link"
            className="rea-disbursement-summary__table-link"
            onClick={() =>
              onOpenAllocation(
                record.allocation_id || record.allocation?.id,
                record,
              )
            }
          >
            {label}
          </Button>
        ) : (
          <span className="rea-disbursement-summary__reference">{label}</span>
        );
      },
    },
    {
      title: "Project",
      key: "project",
      render: (_, record) =>
        display(record.project?.name || record.allocation?.project?.name),
    },
    {
      title: "Lot / Scope",
      key: "scope",
      render: (_, record) =>
        display(
          record.lot?.name ||
            record.scope_variation?.reference_number ||
            record.allocation?.lot?.name ||
            record.allocation?.scope_variation?.reference_number,
        ),
    },
    {
      title: "Purpose",
      key: "purpose",
      render: (_, record) =>
        display(record.purpose || record.allocation?.purpose),
    },
    {
      title: "Status",
      key: "status",
      render: (_, record) => {
        const status = record.status || record.allocation?.status;
        return status ? (
          <Tag color={STATUS_COLORS[status] || "default"}>
            {titleCase(status)}
          </Tag>
        ) : (
          "—"
        );
      },
    },
    {
      title: `Amount (${currency})`,
      key: "amount",
      align: "right",
      render: (_, record) => (
        <strong>{formatMoney(record.amount, currency)}</strong>
      ),
    },
  ];

  if (loading && !summary) {
    return (
      <div className="rea-disbursement-summary rea-disbursement-summary--loading">
        <Skeleton active paragraph={{ rows: 2 }} />
        <div className="rea-disbursement-summary__metrics">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton.Node
              active
              key={i}
              className="rea-disbursement-summary__skeleton-card"
            />
          ))}
        </div>
        <Skeleton active paragraph={{ rows: 9 }} />
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="rea-disbursement-summary">
        <Alert
          type="error"
          showIcon
          title="Unable to load disbursement"
          description={error || "No summary found."}
        />
        <Button
          icon={<ReloadOutlined />}
          onClick={() => fetchSummary()}
          className="rea-disbursement-summary__retry"
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="rea-disbursement-summary">
      <div className="rea-disbursement-summary__toolbar">
        <div className="rea-disbursement-summary__identity">
          <span className="rea-disbursement-summary__eyebrow">
            Disbursement Summary
          </span>
          <div className="rea-disbursement-summary__identity-line">
            <h2>{toUpperCase(display(summary.reference_number))}</h2>
            <Tag color={STATUS_COLORS[summary.status] || "default"}>
              {titleCase(summary.status)}
            </Tag>
          </div>
          <p>
            Funding receipt, allocation usage, and remaining available funds.
          </p>
        </div>
        <div className="rea-disbursement-summary__toolbar-actions">
          <Button
            icon={<ReloadOutlined />}
            loading={refreshing}
            onClick={() => fetchSummary({ silent: true })}
          >
            Refresh
          </Button>
          {typeof onAllocate === "function" && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={!canAllocate}
              onClick={() => onAllocate(summary)}
            >
              Allocate Funds
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert
          type="warning"
          showIcon
          title="Refresh failed"
          description={error}
          className="rea-disbursement-summary__notice"
        />
      )}

      <div className="rea-disbursement-summary__metrics">
        <Metric
          icon={<WalletOutlined />}
          label="Disbursement Amount"
          value={formatMoney(disbursementAmount, currency)}
        />
        <Metric
          icon={<CheckCircleOutlined />}
          label="Received Amount"
          value={formatMoney(receivedAmount, currency)}
          tone="green"
          helper={received ? "Funds received" : "Not yet received"}
        />
        <Metric
          icon={<SafetyCertificateOutlined />}
          label="Allocated Amount"
          value={formatMoney(allocatedAmount, currency)}
          tone="green"
          helper={`${allocationCount} allocation${allocationCount === 1 ? "" : "s"}`}
        />
        <Metric
          icon={<SwapOutlined />}
          label="Unallocated Balance"
          value={formatMoney(unallocatedBalance, currency)}
          tone="amber"
          helper="Available within this disbursement"
        />
        <Metric
          icon={<BankOutlined />}
          label="Agreement Balance"
          value={formatMoney(agreementBalance.remaining_balance, currency)}
          tone="soft"
          helper="Not yet disbursed under agreement"
        />
      </div>

      <div className="rea-disbursement-summary__content">
        <div className="rea-disbursement-summary__main">
          <Section
            title="Allocation Summary"
            icon={<SafetyCertificateOutlined />}
            action={
              typeof onViewAllocations === "function" ? (
                <Button type="link" onClick={() => onViewAllocations(summary)}>
                  View All Allocations <LinkOutlined />
                </Button>
              ) : null
            }
          >
            <div className="rea-disbursement-summary__allocation-top">
              <div>
                <span>Allocated from this disbursement</span>
                <strong>
                  {formatMoney(allocatedAmount, currency)}{" "}
                  <small>of {formatMoney(disbursementAmount, currency)}</small>
                </strong>
              </div>
              <span className="rea-disbursement-summary__percentage">
                {safePercentage.toLocaleString("en-US", {
                  maximumFractionDigits: 1,
                })}
                %
              </span>
            </div>
            <Progress
              percent={safePercentage}
              showInfo={false}
              strokeColor="#6aa32f"
              railColor="#edf1eb"
              size={10}
            />
            <div className="rea-disbursement-summary__allocation-foot">
              <span>
                <i className="rea-disbursement-summary__dot is-allocated" />{" "}
                Allocated:{" "}
                <strong>{formatMoney(allocatedAmount, currency)}</strong>
              </span>
              <span>
                <i className="rea-disbursement-summary__dot is-available" />{" "}
                Unallocated:{" "}
                <strong>{formatMoney(unallocatedBalance, currency)}</strong>
              </span>
            </div>
            <div className="rea-disbursement-summary__table-wrap">
              <div className="rea-disbursement-summary__subheading">
                <h4>
                  Recent Allocations <span>({allocationCount})</span>
                </h4>
              </div>
              <Table
                rowKey={(record) =>
                  record.id || record.allocation_id || record.reference_number
                }
                columns={columns}
                dataSource={allocations}
                pagination={false}
                size="small"
                scroll={{ x: 780 }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="No funds allocated from this disbursement yet"
                    >
                      {canAllocate && typeof onAllocate === "function" && (
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => onAllocate(summary)}
                        >
                          Allocate Funds
                        </Button>
                      )}
                    </Empty>
                  ),
                }}
              />
            </div>
          </Section>

          <Section title="Disbursement Information" icon={<FileTextOutlined />}>
            <div className="rea-disbursement-summary__detail-grid">
              <DetailItem label="Reference Number" strong>
                {toUpperCase(display(summary.reference_number))}
              </DetailItem>
              <DetailItem label="Disbursement Amount" strong>
                {formatMoney(summary.amount, currency)}
              </DetailItem>
              <DetailItem label="Status">
                <Tag color={STATUS_COLORS[summary.status] || "default"}>
                  {titleCase(summary.status)}
                </Tag>
              </DetailItem>
              <DetailItem label="Currency">{currency}</DetailItem>
              <DetailItem label="Expected Date">
                <CalendarOutlined className="rea-disbursement-summary__inline-icon" />
                {formatDate(summary.expected_date)}
              </DetailItem>
              <DetailItem label="Received Date">
                <CalendarOutlined className="rea-disbursement-summary__inline-icon" />
                {formatDate(summary.received_date)}
              </DetailItem>
              <DetailItem label="Transaction Reference">
                {display(summary.transaction_reference)}
              </DetailItem>
              <DetailItem label="Description">
                {toSentenceCase(display(summary.description))}
              </DetailItem>
            </div>
          </Section>
        </div>

        <div className="rea-disbursement-summary__aside">
          <Section title="Funding Agreement" icon={<BankOutlined />}>
            <div className="rea-disbursement-summary__kv">
              <span>Agreement</span>
              {typeof onOpenAgreement === "function" ? (
                <Button type="link" onClick={() => onOpenAgreement()}>
                  {toUpperCase(display(agreement.reference_number))}
                </Button>
              ) : (
                <strong className="rea-disbursement-summary__green-text">
                  {toUpperCase(display(agreement.reference_number))}
                </strong>
              )}
              <span>Title</span>
              <strong>{toSmartTitleCase(display(agreement.title))}</strong>
              <span>Sponsor</span>
              <strong>
                {toSmartTitleCase(display(agreement.sponsor?.name))}
              </strong>
              <span>Committed Amount</span>
              <strong>
                {formatMoney(
                  agreementBalance.committed_amount ??
                    agreement.committed_amount,
                  currency,
                )}
              </strong>
              <span>Total Received</span>
              <strong>
                {formatMoney(agreementBalance.disbursed_amount, currency)}
              </strong>
            </div>
            <div className="rea-disbursement-summary__agreement-balance">
              <span>Agreement Remaining Balance</span>
              <strong>
                {formatMoney(agreementBalance.remaining_balance, currency)}
              </strong>
            </div>
          </Section>

          <Section title="Payment Evidence" icon={<FilePdfOutlined />}>
            {evidenceUrl ? (
              <div className="rea-disbursement-summary__evidence">
                <span className="rea-disbursement-summary__pdf-icon">
                  <FilePdfOutlined />
                </span>
                <div className="rea-disbursement-summary__evidence-info">
                  <strong>{evidenceFilename}</strong>
                  <span>PDF document</span>
                </div>
                <Tooltip title="Preview evidence">
                  <Button
                    icon={<EyeOutlined />}
                    onClick={() => setEvidenceOpen(true)}
                  />
                </Tooltip>
                <Tooltip title="Download evidence">
                  <Button
                    icon={<DownloadOutlined />}
                    onClick={() =>
                      downloadEvidence(evidenceUrl, evidenceFilename)
                    }
                  />
                </Tooltip>
              </div>
            ) : (
              <div className="rea-disbursement-summary__optional">
                <ClockCircleOutlined />
                <div>
                  <strong>No evidence attached</strong>
                  <p>
                    {received
                      ? "No payment evidence is available."
                      : "Evidence can be attached when funds are received."}
                  </p>
                </div>
              </div>
            )}
          </Section>
        </div>
      </div>

      <Modal
        open={evidenceOpen}
        onCancel={() => setEvidenceOpen(false)}
        footer={null}
        width={920}
        centered
        destroyOnHidden
        title={`Payment Evidence · ${display(summary.reference_number)}`}
        className="rea-disbursement-summary__preview-modal"
      >
        {evidenceUrl && (
          <iframe
            title="Disbursement payment evidence"
            src={evidenceUrl}
            className="rea-disbursement-summary__pdf-frame"
          />
        )}
        <div className="rea-disbursement-summary__preview-footer">
          <Button
            icon={<DownloadOutlined />}
            onClick={() => downloadEvidence(evidenceUrl, evidenceFilename)}
          >
            Download PDF
          </Button>
        </div>
      </Modal>
    </div>
  );
};
