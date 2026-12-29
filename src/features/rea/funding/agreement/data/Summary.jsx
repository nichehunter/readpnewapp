"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  BankOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  FilePdfOutlined,
  FundOutlined,
  HistoryOutlined,
  PartitionOutlined,
  ProjectOutlined,
  ReloadOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  SwapOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as ChartTooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { loadAgreementSummary } from "@/services/fundingService";
import "@/styles/digital/funnding/agreementsummary.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

const COLORS = {
  allocated: "#176b3a",
  received_unallocated: "#7bb73d",
  not_received: "#fcc626",
  committed: "#176b3a",
  received: "#7bb73d",
};

const amount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const money = (value, currency = "TZS", compact = false) => {
  const number = amount(value);
  const suffix = compact
    ? Math.abs(number) >= 1e12
      ? "T"
      : Math.abs(number) >= 1e9
        ? "B"
        : Math.abs(number) >= 1e6
          ? "M"
          : Math.abs(number) >= 1e3
            ? "K"
            : ""
    : "";
  const divisor =
    suffix === "T"
      ? 1e12
      : suffix === "B"
        ? 1e9
        : suffix === "M"
          ? 1e6
          : suffix === "K"
            ? 1e3
            : 1;
  return `${currency} ${new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: compact && suffix ? 0 : 2,
    maximumFractionDigits: compact && suffix ? 2 : 2,
  }).format(number / divisor)}${suffix}`;
};

const dateLabel = (value, withTime = false) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
};

const pct = (value) => `${amount(value).toFixed(1).replace(/\.0$/, "")}%`;
const safePercent = (value) => Math.max(0, Math.min(100, amount(value)));
const titleCase = (value) =>
  String(value || "—")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

function Metric({ icon, label, value, subtitle, tone = "green" }) {
  return (
    <article
      className={`rea-agreement-summary__metric rea-agreement-summary__metric--${tone}`}
    >
      <div className="rea-agreement-summary__metric-top">
        <span className="rea-agreement-summary__metric-label">{label}</span>
        <span className="rea-agreement-summary__metric-icon">{icon}</span>
      </div>
      <strong className="rea-agreement-summary__metric-value" title={value}>
        {value}
      </strong>
      <span className="rea-agreement-summary__metric-subtitle">{subtitle}</span>
    </article>
  );
}

function Panel({ title, description, icon, extra, children, className = "" }) {
  return (
    <section className={`rea-agreement-summary__panel ${className}`}>
      <header className="rea-agreement-summary__panel-header">
        <div className="rea-agreement-summary__panel-heading">
          <span className="rea-agreement-summary__panel-icon">{icon}</span>
          <div>
            <h3>{title}</h3>
            {description && <p>{description}</p>}
          </div>
        </div>
        {extra}
      </header>
      <div className="rea-agreement-summary__panel-body">{children}</div>
    </section>
  );
}

function Info({ label, value }) {
  return (
    <div className="rea-agreement-summary__info">
      <span>{label}</span>
      <strong>{value || "—"}</strong>
    </div>
  );
}

function Status({ value }) {
  const status = String(value || "").toLowerCase();
  const color = ["active", "received", "approved", "completed"].includes(status)
    ? "success"
    : ["pending", "submitted", "expected"].includes(status)
      ? "processing"
      : ["suspended", "draft"].includes(status)
        ? "warning"
        : "default";
  return (
    <Tag color={color} className="rea-agreement-summary__status">
      {titleCase(value)}
    </Tag>
  );
}

export const AgreementSummaryTab = ({ agreementId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let active = true;
    if (!agreementId) {
      setTimeout(() => {
        setData(null);
        setLoading(false);
        setError("Agreement ID is missing.");
      }, 0);
      return undefined;
    }

    setTimeout(() => {
      setLoading(true);
      setError("");
    }, 0);
    loadAgreementSummary(agreementId)
      .then((response) => {
        if (active) setData(response);
      })
      .catch((err) => {
        if (active) {
          setData(null);
          setError(
            err?.response?.data?.detail || "Unable to load agreement summary.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [agreementId, reloadKey]);

  const agreement = data?.agreement || {};
  const stats = data?.statistics || {};
  const utilization = data?.funding_utilization || {};
  const currency = data?.currency || agreement.currency || "TZS";

  const segments = useMemo(
    () =>
      (utilization.segments || []).map((segment) => ({
        ...segment,
        value: amount(segment.amount),
        color: COLORS[segment.key] || "#a8b5a9",
      })),
    [utilization.segments],
  );

  const trend = useMemo(
    () =>
      (data?.funding_trend || []).map((item) => ({
        year: String(item.year),
        committed: amount(item.committed_amount),
        received: amount(item.received_amount),
      })),
    [data?.funding_trend],
  );

  const columns = useMemo(
    () => [
      {
        title: "Project",
        key: "project",
        ellipsis: true,
        render: (_, row) => (
          <div className="rea-agreement-summary__project-name">
            <strong>{row.project_name || "—"}</strong>
            <span>{row.project_code || "—"}</span>
          </div>
        ),
      },
      {
        title: "Status",
        dataIndex: "status",
        key: "status",
        width: 115,
        render: (value) => <Status value={value} />,
      },
      {
        title: "Committed",
        dataIndex: "committed_amount",
        key: "committed",
        align: "right",
        render: (value) => money(value, currency, true),
      },
      {
        title: "Received",
        dataIndex: "received_amount",
        key: "received",
        align: "right",
        render: (value) => money(value, currency, true),
      },
      {
        title: "Allocated",
        dataIndex: "allocated_amount",
        key: "allocated",
        align: "right",
        render: (value) => money(value, currency, true),
      },
      {
        title: "Received %",
        dataIndex: "received_percentage",
        key: "percentage",
        width: 170,
        render: (value) => (
          <div className="rea-agreement-summary__project-progress">
            <Progress
              percent={safePercent(value)}
              showInfo={false}
              strokeColor="#7bb73d"
              railColor="#edf2ed"
              size="small"
            />
            <span>{pct(value)}</span>
          </div>
        ),
      },
    ],
    [currency],
  );

  if (loading) {
    return (
      <div className="rea-agreement-summary">
        <Skeleton active paragraph={{ rows: 2 }} />
        <div className="rea-agreement-summary__metrics">
          {[0, 1, 2, 3].map((n) => (
            <div className="rea-agreement-summary__metric" key={n}>
              <Skeleton active paragraph={{ rows: 2 }} title={false} />
            </div>
          ))}
        </div>
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="rea-agreement-summary">
        <Alert
          type="error"
          showIcon
          title="Agreement summary unavailable"
          description={error}
          action={
            <Button icon={<ReloadOutlined />} onClick={refresh}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }
  if (!data) return <Empty description="No agreement summary available" />;

  return (
    <div className="rea-agreement-summary">
      <div className="rea-agreement-summary__intro">
        <div>
          <div className="rea-agreement-summary__eyebrow">
            <SafetyCertificateOutlined /> FUNDING AGREEMENT SUMMARY
          </div>
          <div className="rea-agreement-summary__intro-title">
            <h2>{toSmartTitleCase(agreement.title) || "Agreement Summary"}</h2>
            <Status value={agreement.status_display || agreement.status} />
          </div>
          <p>
            {toUpperCase(agreement.reference_number) || "—"}{" "}
            <span className="rea-agreement-summary__dot">•</span>{" "}
            {toSmartTitleCase(agreement.sponsor?.name) || "No sponsor"}
          </p>
        </div>
        <Button icon={<ReloadOutlined />} onClick={refresh}>
          Refresh
        </Button>
      </div>

      <div className="rea-agreement-summary__metrics">
        <Metric
          icon={<WalletOutlined />}
          label="Committed Funding"
          value={money(stats.committed_amount, currency, true)}
          subtitle="Total agreement commitment"
        />
        <Metric
          icon={<SwapOutlined />}
          label="Funds Received"
          value={money(stats.received_amount, currency, true)}
          subtitle={`${pct(stats.received_percentage)} of committed funding`}
          tone="lime"
        />
        <Metric
          icon={<PartitionOutlined />}
          label="Funds Allocated"
          value={money(stats.allocated_amount, currency, true)}
          subtitle={`${pct(stats.allocation_percentage)} of committed funding`}
          tone="gold"
        />
        <Metric
          icon={<DollarOutlined />}
          label="Received & Available"
          value={money(stats.available_received_amount, currency, true)}
          subtitle="Received funds not yet allocated"
          tone="blue"
        />
      </div>

      <div className="rea-agreement-summary__mini-stats">
        <div>
          <ProjectOutlined />
          <span>Funded Projects</span>
          <strong>{stats.total_funded_projects ?? 0}</strong>
        </div>
        <div>
          <SwapOutlined />
          <span>Disbursements</span>
          <strong>
            {stats.received_disbursements ?? 0} /{" "}
            {stats.total_disbursements ?? 0} received
          </strong>
        </div>
        <div>
          <PartitionOutlined />
          <span>Approved Allocations</span>
          <strong>
            {stats.approved_allocations ?? 0} / {stats.total_allocations ?? 0}
          </strong>
        </div>
        <div>
          <HistoryOutlined />
          <span>Approved Revisions</span>
          <strong>
            {stats.approved_revisions ?? 0} / {stats.total_revisions ?? 0}
          </strong>
        </div>
      </div>

      <div className="rea-agreement-summary__charts">
        <Panel
          title="Funding Utilization"
          description="Distribution of the total agreement commitment"
          icon={<FundOutlined />}
        >
          <div className="rea-agreement-summary__utilization">
            <div className="rea-agreement-summary__donut">
              {segments.some((item) => item.value > 0) ? (
                <>
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={segments}
                        dataKey="value"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={73}
                        outerRadius={100}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {segments.map((segment) => (
                          <Cell key={segment.key} fill={segment.color} />
                        ))}
                      </Pie>
                      <ChartTooltip
                        formatter={(value) => money(value, currency)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="rea-agreement-summary__donut-center">
                    <span>Total Commitment</span>
                    <strong>
                      {money(utilization.committed_amount, currency, true)}
                    </strong>
                  </div>
                </>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No utilization data"
                />
              )}
            </div>
            <div className="rea-agreement-summary__legend">
              {segments.map((segment) => (
                <div
                  className="rea-agreement-summary__legend-item"
                  key={segment.key}
                >
                  <div className="rea-agreement-summary__legend-name">
                    <i style={{ backgroundColor: segment.color }} />{" "}
                    <span>{segment.label}</span>
                    <b>{pct(segment.percentage)}</b>
                  </div>
                  <strong>{money(segment.amount, currency, true)}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="rea-agreement-summary__utilization-footer">
            <span>Received funds utilized</span>
            <strong>{pct(stats.received_utilization_percentage)}</strong>
            <Progress
              percent={safePercent(stats.received_utilization_percentage)}
              showInfo={false}
              strokeColor="#176b3a"
              railColor="#e8efe9"
            />
          </div>
        </Panel>

        <Panel
          title="Funding Trend"
          description="Cumulative commitments and receipts by year"
          icon={<RiseOutlined />}
        >
          <div className="rea-agreement-summary__trend">
            {trend.length ? (
              <ResponsiveContainer width="100%" height={290}>
                <AreaChart
                  data={trend}
                  margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="reaCommitmentGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="#176b3a" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#176b3a" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient
                      id="reaReceivedGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#7bb73d"
                        stopOpacity={0.18}
                      />
                      <stop offset="100%" stopColor="#7bb73d" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    stroke="#edf1ed"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="year"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#7b8b80" }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#7b8b80" }}
                    tickFormatter={(value) => money(value, "", true).trim()}
                    width={57}
                  />
                  <ChartTooltip
                    formatter={(value, name) => [money(value, currency), name]}
                  />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    wrapperStyle={{ fontSize: 12, paddingTop: 14 }}
                  />
                  <Area
                    name="Committed"
                    dataKey="committed"
                    type="monotone"
                    stroke="#176b3a"
                    strokeWidth={2.5}
                    fill="url(#reaCommitmentGradient)"
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                  <Area
                    name="Received"
                    dataKey="received"
                    type="monotone"
                    stroke="#7bb73d"
                    strokeWidth={2.5}
                    fill="url(#reaReceivedGradient)"
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="No funding trend available"
              />
            )}
          </div>
        </Panel>
      </div>

      <Panel
        title="Funded Projects"
        description="Projects supported under this agreement"
        icon={<ProjectOutlined />}
        extra={
          <span className="rea-agreement-summary__count">
            {data.projects?.length ?? 0} projects
          </span>
        }
      >
        <Table
          rowKey={(row) => row.id || row.project_id}
          dataSource={data.projects || []}
          columns={columns}
          pagination={false}
          size="middle"
          scroll={{ x: 860 }}
          locale={{ emptyText: "No funded projects found" }}
          className="rea-agreement-summary__table"
        />
      </Panel>

      <div className="rea-agreement-summary__bottom">
        <Panel
          title="Recent Activity"
          description="Latest funding-related updates"
          icon={<HistoryOutlined />}
        >
          {data.recent_activity?.length ? (
            <div className="rea-agreement-summary__activity-list">
              {data.recent_activity.map((item) => (
                <div className="rea-agreement-summary__activity" key={item.id}>
                  <span className="rea-agreement-summary__activity-icon">
                    {item.type === "disbursement" ? (
                      <SwapOutlined />
                    ) : item.type === "allocation" ? (
                      <PartitionOutlined />
                    ) : (
                      <ProjectOutlined />
                    )}
                  </span>
                  <div className="rea-agreement-summary__activity-main">
                    <div className="rea-agreement-summary__activity-title">
                      <strong>
                        {item.description || titleCase(item.type)}
                      </strong>
                      <Status value={item.status} />
                    </div>
                    <p>
                      {item.reference_number || "—"} <span>•</span>{" "}
                      {dateLabel(item.date, true)}
                    </p>
                  </div>
                  <strong className="rea-agreement-summary__activity-amount">
                    {money(item.amount, currency, true)}
                  </strong>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No recent activity"
            />
          )}
        </Panel>

        <Panel
          title="Agreement Information"
          description="Funding terms and sponsor details"
          icon={<BankOutlined />}
        >
          <div className="rea-agreement-summary__info-grid">
            <Info label="Reference" value={agreement.reference_number} />
            <Info
              label="Funding Type"
              value={
                agreement.funding_type_display ||
                titleCase(agreement.funding_type)
              }
            />
            <Info label="Sponsor" value={agreement.sponsor?.name} />
            <Info
              label="Sponsor Type"
              value={
                agreement.sponsor?.sponsor_type_display ||
                titleCase(agreement.sponsor?.sponsor_type)
              }
            />
            <Info
              label="Agreement Date"
              value={dateLabel(agreement.agreement_date)}
            />
            <Info label="Signed Date" value={dateLabel(agreement.signed_at)} />
            <Info label="Start Date" value={dateLabel(agreement.start_date)} />
            <Info label="End Date" value={dateLabel(agreement.end_date)} />
          </div>
          {agreement.description && (
            <p className="rea-agreement-summary__description">
              {agreement.description}
            </p>
          )}
          {agreement.document && (
            <div className="rea-agreement-summary__document">
              <FilePdfOutlined />
              <span>Agreement document available</span>
              <Tooltip title="The API returns a relative media path. Open it using your configured media base URL.">
                <span className="rea-agreement-summary__document-hint">
                  Stored document
                </span>
              </Tooltip>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};
