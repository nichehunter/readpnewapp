"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
  Alert,
  Button,
  Empty,
  Progress,
  Skeleton,
  Table,
  Tag,
  Tooltip,
} from "antd";

import {
  ApartmentOutlined,
  ArrowRightOutlined,
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  FileTextOutlined,
  FundOutlined,
  InfoCircleOutlined,
  LinkOutlined,
  PieChartOutlined,
  ProjectOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  WalletOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";

import { loadAgreementProjectSummary } from "@/services/fundingService";

import "@/styles/digital/funnding/agreementprojectsummary.scss";

const STATUS_COLORS = {
  draft: "default",
  submitted: "processing",
  approved: "success",
  rejected: "error",
  cancelled: "default",
  active: "success",
  suspended: "warning",
  completed: "success",
};

const formatMoney = (value, currency = "TZS") => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  return `${currency} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid() ? date.format("DD MMM YYYY") : "—";
};

const formatDateTime = (value) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid() ? date.format("DD MMM YYYY, HH:mm") : "—";
};

const formatStatus = (status) => {
  if (!status) return "Unknown";

  return String(status)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const StatusTag = ({ status }) => (
  <Tag color={STATUS_COLORS[status] || "default"} className="rea-aps__status">
    {formatStatus(status)}
  </Tag>
);

const SectionHeader = ({ icon, title, extra, description }) => (
  <div className="rea-aps__section-header">
    <div className="rea-aps__section-heading">
      <span className="rea-aps__section-icon">{icon}</span>

      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
    </div>

    {extra && <div className="rea-aps__section-extra">{extra}</div>}
  </div>
);

const MetricCard = ({ icon, label, value, description, variant = "green" }) => (
  <div className={`rea-aps__metric rea-aps__metric--${variant}`}>
    <div className="rea-aps__metric-top">
      <span className="rea-aps__metric-icon">{icon}</span>
    </div>

    <div className="rea-aps__metric-label">{label}</div>

    <div className="rea-aps__metric-value">{value}</div>

    {description && (
      <div className="rea-aps__metric-description">{description}</div>
    )}
  </div>
);

const InfoRow = ({ label, children }) => (
  <div className="rea-aps__info-row">
    <span className="rea-aps__info-label">{label}</span>
    <span className="rea-aps__info-value">{children ?? "—"}</span>
  </div>
);

const AllocationStatusItem = ({ label, count, color }) => (
  <div className="rea-aps__breakdown-row">
    <span className="rea-aps__breakdown-label">
      <span
        className="rea-aps__breakdown-dot"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>

    <strong>{count ?? 0}</strong>
  </div>
);

const getErrorMessage = (error) => {
  return (
    error?.response?.data?.detail ||
    error?.response?.data?.message ||
    error?.message ||
    "Unable to load project agreement summary."
  );
};

export const AgreementProjectSummaryTab = ({
  agreementProjectId,
  onViewAgreement,
  onViewProject,
  onViewAllocations,
  onViewAllocation,
}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchSummary = useCallback(
    async (isRefresh = false) => {
      if (!agreementProjectId) {
        setData(null);
        setError("Project agreement ID is required.");
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const response = await loadAgreementProjectSummary(agreementProjectId);

        const result = response?.data ?? response;

        if (!result || typeof result !== "object") {
          throw new Error("Invalid summary response.");
        }

        setData(result);
      } catch (err) {
        setError(getErrorMessage(err));

        if (!isRefresh) {
          setData(null);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [agreementProjectId],
  );

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const currency = data?.currency || data?.agreement?.currency || "TZS";

  const financial = data?.financial_summary || {};
  const allocationSummary = data?.allocation_summary || {};

  const committed = Number(
    financial.committed_amount ?? data?.committed_amount ?? 0,
  );

  const approved = Number(
    financial.approved_allocated_amount ??
      allocationSummary.approved_amount ??
      0,
  );

  const pending = Number(
    financial.pending_allocated_amount ??
      allocationSummary.submitted_amount ??
      0,
  );

  const remaining = Number(financial.remaining_allocatable_amount ?? 0);

  const progress = Math.max(
    0,
    Math.min(
      100,
      Number(
        financial.allocation_progress_percentage ??
          (committed > 0 ? (approved / committed) * 100 : 0),
      ) || 0,
    ),
  );

  const reservedPercentage =
    committed > 0 ? Math.max(0, Math.min(100, (pending / committed) * 100)) : 0;

  const approvedPercentage = committed > 0 ? (approved / committed) * 100 : 0;

  const remainingPercentage = committed > 0 ? (remaining / committed) * 100 : 0;

  const allocations = Array.isArray(data?.recent_allocations)
    ? data.recent_allocations
    : [];

  const columns = useMemo(
    () => [
      {
        title: "Reference No.",
        dataIndex: "reference_number",
        key: "reference_number",
        width: 170,
        render: (value, record) => (
          <button
            type="button"
            className="rea-aps__table-link"
            disabled={!onViewAllocation}
            onClick={() => onViewAllocation?.(record)}
          >
            {value || "—"}
          </button>
        ),
      },
      {
        title: "Lot / Scope",
        key: "lot",
        render: (_, record) => (
          <div className="rea-aps__lot-cell">
            <strong>
              {record.lot?.name ||
                record.scope_variation?.reference_number ||
                "General Allocation"}
            </strong>

            <span>
              {record.lot?.code ||
                record.scope_variation?.code ||
                (record.scope_variation ? "Scope Variation" : "Project Level")}
            </span>
          </div>
        ),
      },
      {
        title: "Amount",
        dataIndex: "amount",
        key: "amount",
        align: "right",
        width: 190,
        render: (value) => (
          <span className="rea-aps__amount">
            {formatMoney(value, currency)}
          </span>
        ),
      },
      {
        title: "Status",
        dataIndex: "status",
        key: "status",
        width: 125,
        render: (status) => <StatusTag status={status} />,
      },
      {
        title: "Date",
        dataIndex: "allocation_date",
        key: "allocation_date",
        width: 135,
        render: formatDate,
      },
      {
        title: "Funding",
        key: "funding",
        width: 140,
        render: (_, record) => (
          <div className="rea-aps__funding-cell">
            <strong>
              {record.disbursement_count ?? 0}{" "}
              {record.disbursement_count === 1
                ? "Disbursement"
                : "Disbursements"}
            </strong>

            <span>{formatMoney(record.funded_amount, currency)}</span>
          </div>
        ),
      },
    ],
    [currency, onViewAllocation],
  );

  if (loading) {
    return (
      <div className="rea-aps">
        <div className="rea-aps__loading">
          <Skeleton active paragraph={{ rows: 2 }} />

          <div className="rea-aps__metrics">
            {[1, 2, 3, 4].map((item) => (
              <div className="rea-aps__loading-card" key={item}>
                <Skeleton active paragraph={{ rows: 2 }} />
              </div>
            ))}
          </div>

          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rea-aps">
        <Alert
          type="error"
          showIcon
          title="Unable to load summary"
          description={error || "No project agreement data found."}
          action={
            <Button size="small" onClick={() => fetchSummary()}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="rea-aps">
      {error && (
        <Alert
          type="warning"
          showIcon
          title="Unable to refresh summary"
          description={error}
          closable
          onClose={() => setError("")}
          className="rea-aps__alert"
        />
      )}

      {/* Header */}
      <div className="rea-aps__header">
        <div className="rea-aps__header-left">
          <div className="rea-aps__header-icon">
            <ProjectOutlined />
          </div>

          <div className="rea-aps__header-content">
            <div className="rea-aps__title-line">
              <h2>Project Funding Summary</h2>
              <StatusTag status={data.status} />
            </div>

            <div className="rea-aps__subtitle">
              <span>{data.project?.name || "Project Agreement"}</span>

              <span className="rea-aps__separator">•</span>

              <span>{data.agreement?.reference_number || "—"}</span>
            </div>
          </div>
        </div>

        <div className="rea-aps__header-actions">
          <Tooltip title="Refresh summary">
            <Button
              icon={<ReloadOutlined />}
              loading={refreshing}
              onClick={() => fetchSummary(true)}
            >
              Refresh
            </Button>
          </Tooltip>

          {onViewAllocations && (
            <Button
              type="primary"
              icon={<ApartmentOutlined />}
              onClick={onViewAllocations}
            >
              View Allocations
            </Button>
          )}
        </div>
      </div>

      {/* Financial Indicators */}
      <div className="rea-aps__metrics">
        <MetricCard
          icon={<WalletOutlined />}
          label="Project Commitment"
          value={formatMoney(committed, currency)}
          description="Total committed to this project"
          variant="green"
        />

        <MetricCard
          icon={<CheckCircleOutlined />}
          label="Approved Allocations"
          value={formatMoney(approved, currency)}
          description={`${
            financial.approved_allocation_count ??
            allocationSummary.approved_count ??
            0
          } approved allocations`}
          variant="blue"
        />

        <MetricCard
          icon={<ClockCircleOutlined />}
          label="Pending Allocations"
          value={formatMoney(pending, currency)}
          description={`${
            financial.pending_allocation_count ??
            allocationSummary.submitted_count ??
            0
          } awaiting approval`}
          variant="gold"
        />

        <MetricCard
          icon={<DollarOutlined />}
          label="Available to Allocate"
          value={formatMoney(remaining, currency)}
          description="Commitment not yet reserved"
          variant="purple"
        />
      </div>

      {/* Progress and Agreement Details */}
      <div className="rea-aps__two-column">
        <section className="rea-aps__panel">
          <SectionHeader
            icon={<PieChartOutlined />}
            title="Allocation Progress"
            description="Approved allocations against project commitment"
          />

          <div className="rea-aps__panel-body">
            <div className="rea-aps__progress-heading">
              <div>
                <span>Approved Allocation Coverage</span>
                <strong>{progress.toFixed(1)}%</strong>
              </div>
            </div>

            <Progress
              percent={progress}
              showInfo={false}
              strokeColor="#7bb73d"
              railColor="#edf1eb"
              size={13}
            />

            <div className="rea-aps__progress-legend">
              <div className="rea-aps__legend-item">
                <span className="rea-aps__legend-name">
                  <i className="rea-aps__dot rea-aps__dot--green" />
                  Approved
                </span>
                <span>
                  {formatMoney(approved, currency)}
                  <small>{approvedPercentage.toFixed(1)}%</small>
                </span>
              </div>

              <div className="rea-aps__legend-item">
                <span className="rea-aps__legend-name">
                  <i className="rea-aps__dot rea-aps__dot--gold" />
                  Submitted / Reserved
                </span>
                <span>
                  {formatMoney(pending, currency)}
                  <small>{reservedPercentage.toFixed(1)}%</small>
                </span>
              </div>

              <div className="rea-aps__legend-item">
                <span className="rea-aps__legend-name">
                  <i className="rea-aps__dot rea-aps__dot--gray" />
                  Available
                </span>
                <span>
                  {formatMoney(remaining, currency)}
                  <small>{remainingPercentage.toFixed(1)}%</small>
                </span>
              </div>
            </div>

            <div className="rea-aps__progress-note">
              <InfoCircleOutlined />
              <span>
                Submitted allocations are reserved until approved, rejected, or
                cancelled.
              </span>
            </div>
          </div>
        </section>

        <section className="rea-aps__panel">
          <SectionHeader
            icon={<SafetyCertificateOutlined />}
            title="Project Agreement Details"
          />

          <div className="rea-aps__panel-body">
            <InfoRow label="Status">
              <StatusTag status={data.status} />
            </InfoRow>

            <InfoRow label="Committed Amount">
              {formatMoney(data.committed_amount, currency)}
            </InfoRow>

            <InfoRow label="Currency">{currency}</InfoRow>

            <InfoRow label="Approved By">
              {data.approved_by?.full_name || "—"}
            </InfoRow>

            <InfoRow label="Approved At">
              {formatDateTime(data.approved_at)}
            </InfoRow>

            <InfoRow label="Project Code">{data.project?.code || "—"}</InfoRow>
          </div>
        </section>
      </div>

      {/* Allocation List + Breakdown */}
      <div className="rea-aps__allocation-grid">
        <section className="rea-aps__panel rea-aps__panel--table">
          <SectionHeader
            icon={<ApartmentOutlined />}
            title="Recent Funding Allocations"
            description="Latest allocations assigned to this project"
            extra={
              onViewAllocations && (
                <Button
                  type="link"
                  onClick={onViewAllocations}
                  className="rea-aps__view-all"
                >
                  View All <ArrowRightOutlined />
                </Button>
              )
            }
          />

          <div className="rea-aps__table-wrap">
            <Table
              columns={columns}
              dataSource={allocations}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ x: 900 }}
              locale={{
                emptyText: (
                  <Empty
                    description="No funding allocations found"
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                  />
                ),
              }}
            />
          </div>
        </section>

        <section className="rea-aps__panel">
          <SectionHeader
            icon={<FundOutlined />}
            title="Allocation Summary"
            description="Allocation status breakdown"
          />

          <div className="rea-aps__panel-body">
            <div className="rea-aps__allocation-total">
              <span>Total Allocations</span>
              <strong>{allocationSummary.total_count ?? 0}</strong>
            </div>

            <div className="rea-aps__breakdown">
              <AllocationStatusItem
                label="Approved"
                count={allocationSummary.approved_count}
                color="#389e0d"
              />

              <AllocationStatusItem
                label="Submitted"
                count={allocationSummary.submitted_count}
                color="#1677ff"
              />

              <AllocationStatusItem
                label="Draft"
                count={allocationSummary.draft_count}
                color="#94a3b8"
              />

              <AllocationStatusItem
                label="Rejected"
                count={allocationSummary.rejected_count}
                color="#ef4444"
              />

              <AllocationStatusItem
                label="Cancelled"
                count={allocationSummary.cancelled_count}
                color="#64748b"
              />
            </div>

            <div className="rea-aps__summary-divider" />

            <div className="rea-aps__summary-amount">
              <span>Approved Amount</span>
              <strong>
                {formatMoney(allocationSummary.approved_amount, currency)}
              </strong>
            </div>

            <div className="rea-aps__summary-amount">
              <span>Submitted Amount</span>
              <strong>
                {formatMoney(allocationSummary.submitted_amount, currency)}
              </strong>
            </div>

            <div className="rea-aps__summary-amount">
              <span>Draft Amount</span>
              <strong>
                {formatMoney(allocationSummary.draft_amount, currency)}
              </strong>
            </div>
          </div>
        </section>
      </div>

      {/* Project and Parent Agreement */}
      <div className="rea-aps__two-column">
        <section className="rea-aps__panel">
          <SectionHeader
            icon={<ProjectOutlined />}
            title="Project Information"
            extra={
              onViewProject && (
                <Button
                  type="link"
                  icon={<LinkOutlined />}
                  onClick={() => onViewProject(data.project)}
                >
                  View Project
                </Button>
              )
            }
          />

          <div className="rea-aps__panel-body">
            <div className="rea-aps__entity-title">
              {data.project?.name || "—"}
            </div>

            <InfoRow label="Project Code">{data.project?.code || "—"}</InfoRow>

            <InfoRow label="Project ID">
              <span className="rea-aps__uuid">{data.project?.id || "—"}</span>
            </InfoRow>
          </div>
        </section>

        <section className="rea-aps__panel">
          <SectionHeader
            icon={<FileTextOutlined />}
            title="Parent Funding Agreement"
            extra={
              onViewAgreement && (
                <Button
                  type="link"
                  icon={<LinkOutlined />}
                  onClick={() => onViewAgreement(data.agreement)}
                >
                  View Agreement
                </Button>
              )
            }
          />

          <div className="rea-aps__panel-body">
            <div className="rea-aps__entity-title">
              {data.agreement?.title || "—"}
            </div>

            <InfoRow label="Reference No.">
              {data.agreement?.reference_number || "—"}
            </InfoRow>

            <InfoRow label="Sponsor">
              <span className="rea-aps__sponsor">
                <BankOutlined />
                {data.agreement?.sponsor?.name || "—"}
              </span>
            </InfoRow>

            <InfoRow label="Funding Type">
              {formatStatus(data.agreement?.funding_type)}
            </InfoRow>

            <InfoRow label="Agreement Status">
              <StatusTag status={data.agreement?.status} />
            </InfoRow>

            <InfoRow label="Currency">
              {data.agreement?.currency || "—"}
            </InfoRow>
          </div>
        </section>
      </div>

      {/* Remarks */}
      {data.remarks && (
        <section className="rea-aps__panel">
          <SectionHeader icon={<FileTextOutlined />} title="Remarks" />

          <div className="rea-aps__panel-body">
            <p className="rea-aps__remarks">{data.remarks}</p>
          </div>
        </section>
      )}

      <div className="rea-aps__footer">
        <CalendarOutlined />
        <span>
          Project funding summary reflects the latest recorded agreement and
          allocation data.
        </span>
      </div>
    </div>
  );
};
