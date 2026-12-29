"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Row,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  AlertOutlined,
  ArrowRightOutlined,
  AuditOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  FileDoneOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { loadProcurementDashboard } from "@/services/procurementService"; // Adjust only this import to your existing service path.
import "@/styles/digital/procurement/procurementdashboard.scss";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const COLORS = {
  draft: "#94a3b8",
  approved: "#f5b301",
  active: "#75b83b",
  suspended: "#f59e0b",
  completed: "#168a54",
  terminated: "#ef4444",
  closed: "#2563eb",
};
const DEFAULT_FILTERS = {
  dateFrom: dayjs().startOf("year").format("YYYY-MM-DD"),
  dateTo: dayjs().endOf("year").format("YYYY-MM-DD"),
  projectId: undefined,
  contractorId: undefined,
  currency: "TZS",
};
const toNumber = (value) => Number(value ?? 0) || 0;
const compactMoney = (value, currency = "TZS") => {
  const n = toNumber(value);
  const abs = Math.abs(n);
  const divisor =
    abs >= 1e12
      ? 1e12
      : abs >= 1e9
        ? 1e9
        : abs >= 1e6
          ? 1e6
          : abs >= 1e3
            ? 1e3
            : 1;
  const suffix =
    divisor === 1e12
      ? "T"
      : divisor === 1e9
        ? "B"
        : divisor === 1e6
          ? "M"
          : divisor === 1e3
            ? "K"
            : "";
  return `${currency} ${(n / divisor).toLocaleString("en-US", { maximumFractionDigits: divisor === 1 ? 0 : 2 })}${suffix}`;
};
const formatDate = (value) =>
  value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY") : "—";
const formatStatus = (value) =>
  String(value ?? "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
const statusColor = (value) =>
  ({
    draft: "default",
    approved: "gold",
    active: "green",
    suspended: "orange",
    completed: "cyan",
    terminated: "red",
    closed: "blue",
    upcoming: "processing",
    overdue: "error",
    expired: "error",
  })[value] ?? "default";
const severityColor = (value) =>
  ({ high: "red", medium: "gold", low: "green" })[value] ?? "default";
const safeArray = (value) => (Array.isArray(value) ? value : []);
const labelOf = (value, fallback = "—") =>
  typeof value === "string" ? value : value?.name || fallback;

function MetricCard({ label, value, icon, tone = "green", note }) {
  return (
    <Card
      className={`proc-dashboard__metric proc-dashboard__metric--${tone}`}
      variant={false}
    >
      <div className="proc-dashboard__metric-top">
        <span className="proc-dashboard__metric-label">{label}</span>
        <span className="proc-dashboard__metric-icon">{icon}</span>
      </div>
      <div className="proc-dashboard__metric-value" title={String(value)}>
        {value}
      </div>
      {note && <div className="proc-dashboard__metric-note">{note}</div>}
    </Card>
  );
}

function SectionHeading({ icon, title, extra }) {
  return (
    <div className="proc-dashboard__section-heading">
      <div className="proc-dashboard__section-title">
        {icon}
        <span>{title}</span>
      </div>
      {extra}
    </div>
  );
}

function ChartEmpty() {
  return (
    <div className="proc-dashboard__chart-empty">
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No data for selected filters"
      />
    </div>
  );
}

export default function ProcurementDashboard({
  projectOptions = [],
  contractorOptions = [],
}) {
  const router = useRouter();
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const result = await loadProcurementDashboard(filters);
        if (alive) setDashboard(mockData);
      } catch (err) {
        if (alive) {
          setDashboard(null);
          setError(
            err?.response?.data?.detail ||
              err?.message ||
              "Unable to load procurement dashboard.",
          );
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [filters, reloadKey]);

  const applyFilters = useCallback(
    () => setFilters({ ...draftFilters }),
    [draftFilters],
  );
  const resetFilters = useCallback(() => {
    setDraftFilters({ ...DEFAULT_FILTERS });
    setFilters({ ...DEFAULT_FILTERS });
  }, []);
  const refresh = () => setReloadKey((n) => n + 1);

  const summary = dashboard?.summary ?? {};
  const currency = summary.currency || filters.currency || "TZS";
  const compliance = dashboard?.compliance ?? {};
  const statuses = useMemo(
    () =>
      safeArray(dashboard?.contract_status)
        .filter((s) => toNumber(s.count) > 0)
        .map((s) => ({
          ...s,
          name: s.label || formatStatus(s.status),
          value: toNumber(s.count),
          fill: COLORS[s.status] || "#94a3b8",
        })),
    [dashboard],
  );
  const trend = useMemo(
    () =>
      safeArray(dashboard?.contract_value_trend).map((item) => ({
        ...item,
        label: dayjs(`${item.month}-01`).isValid()
          ? dayjs(`${item.month}-01`).format("MMM")
          : item.month,
        monthly: toNumber(item.monthly_value),
        cumulative: toNumber(item.cumulative_value),
      })),
    [dashboard],
  );
  const statusTotal = statuses.reduce((total, item) => total + item.value, 0);
  const deadlineRows = safeArray(dashboard?.upcoming_deadlines);
  const attentionRows = safeArray(dashboard?.contracts_requiring_attention);
  const alerts = safeArray(compliance.alerts);

  const deadlineColumns = [
    {
      title: "Contract",
      dataIndex: "contract_number",
      key: "contract_number",
      render: (v) => <strong>{v || "—"}</strong>,
    },
    {
      title: "Project / Lot",
      key: "project",
      render: (_, row) => (
        <div className="proc-dashboard__two-line">
          <span>{row.project_name || "—"}</span>
          <small>{row.lot_name || "—"}</small>
        </div>
      ),
    },
    {
      title: "Deadline",
      dataIndex: "deadline_date",
      key: "deadline_date",
      render: formatDate,
    },
    {
      title: "Type",
      dataIndex: "deadline_type",
      key: "deadline_type",
      render: formatStatus,
    },
    {
      title: "Remaining",
      key: "remaining",
      render: (_, row) => {
        const days = row.days_remaining;
        const overdue = days != null && Number(days) < 0;
        return (
          <Tag
            color={
              overdue
                ? "red"
                : days != null && Number(days) <= 30
                  ? "orange"
                  : "green"
            }
          >
            {days == null
              ? formatStatus(row.status)
              : overdue
                ? `${Math.abs(days)} days overdue`
                : `${days} days`}
          </Tag>
        );
      },
    },
  ];
  const attentionColumns = [
    {
      title: "Contract No.",
      dataIndex: "contract_number",
      key: "contract_number",
      render: (v) => <strong>{v || "—"}</strong>,
    },
    {
      title: "Project / Lot",
      key: "project",
      render: (_, row) => (
        <div className="proc-dashboard__two-line">
          <span>{labelOf(row.project)}</span>
          <small>{labelOf(row.lot)}</small>
        </div>
      ),
    },
    {
      title: "Contractor",
      key: "contractor",
      render: (_, row) => labelOf(row.contractor),
    },
    {
      title: "Contract Value",
      key: "value",
      align: "right",
      render: (_, row) => (
        <span className="proc-dashboard__money">
          {compactMoney(row.current_amount, row.currency || currency)}
        </span>
      ),
    },
    {
      title: "Completion",
      dataIndex: "current_completion_date",
      key: "completion",
      render: formatDate,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (v) => <Tag color={statusColor(v)}>{formatStatus(v)}</Tag>,
    },
    {
      title: "Risk",
      dataIndex: "risk_level",
      key: "risk",
      render: (v, row) => (
        <Tooltip
          title={safeArray(row.risk_reasons).join("; ") || "No risk details"}
        >
          <Tag color={severityColor(v)}>{formatStatus(v)}</Tag>
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="proc-dashboard">
      <Card className="proc-dashboard__main-card" variant={false}>
        <div className="proc-dashboard__page-header">
          <div>
            <Title level={3}>Contract Management Overview</Title>
            <Text type="secondary">
              Monitor contract performance, compliance, and financial exposure.
            </Text>
          </div>
          <Button icon={<ReloadOutlined />} onClick={refresh} loading={loading}>
            Refresh
          </Button>
        </div>

        <div className="proc-dashboard__filters">
          <RangePicker
            allowClear={false}
            value={[dayjs(draftFilters.dateFrom), dayjs(draftFilters.dateTo)]}
            onChange={(dates) =>
              setDraftFilters((prev) => ({
                ...prev,
                dateFrom: dates?.[0]?.format("YYYY-MM-DD") || undefined,
                dateTo: dates?.[1]?.format("YYYY-MM-DD") || undefined,
              }))
            }
            format="DD MMM YYYY"
            className="proc-dashboard__date-filter"
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="All Projects"
            options={projectOptions}
            value={draftFilters.projectId}
            onChange={(value) =>
              setDraftFilters((p) => ({ ...p, projectId: value }))
            }
            className="proc-dashboard__select"
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="All Contractors"
            options={contractorOptions}
            value={draftFilters.contractorId}
            onChange={(value) =>
              setDraftFilters((p) => ({ ...p, contractorId: value }))
            }
            className="proc-dashboard__select"
          />
          <Select
            value={draftFilters.currency}
            options={[
              { value: "TZS", label: "TZS" },
              { value: "USD", label: "USD" },
            ]}
            onChange={(value) =>
              setDraftFilters((p) => ({ ...p, currency: value }))
            }
            className="proc-dashboard__currency"
          />
          <Button type="primary" onClick={applyFilters}>
            Apply
          </Button>
          <Button onClick={resetFilters}>Reset</Button>
        </div>

        {error && (
          <Alert
            className="proc-dashboard__error"
            type="error"
            showIcon
            title="Dashboard request failed"
            description={error}
            action={
              <Button size="small" onClick={refresh}>
                Retry
              </Button>
            }
          />
        )}

        {loading ? (
          <div className="proc-dashboard__loading">
            <Skeleton active paragraph={{ rows: 3 }} />
            <Skeleton active paragraph={{ rows: 8 }} />
            <Skeleton active paragraph={{ rows: 6 }} />
          </div>
        ) : !dashboard ? (
          !error && (
            <Card>
              <Empty description="No dashboard data available" />
            </Card>
          )
        ) : (
          <>
            <Row gutter={[14, 14]} className="proc-dashboard__metrics">
              <Col xs={24} sm={12} lg={8} xxl={4}>
                <MetricCard
                  label="Total Contracts"
                  value={toNumber(summary.total_contracts).toLocaleString()}
                  icon={<FileTextOutlined />}
                  note="All contract statuses"
                />
              </Col>
              <Col xs={24} sm={12} lg={8} xxl={4}>
                <MetricCard
                  label="Active Contracts"
                  value={toNumber(summary.active_contracts).toLocaleString()}
                  icon={<AuditOutlined />}
                  note="Currently under implementation"
                />
              </Col>
              <Col xs={24} sm={12} lg={8} xxl={4}>
                <MetricCard
                  label="Total Contract Value"
                  value={compactMoney(summary.total_contract_value, currency)}
                  icon={<DollarOutlined />}
                  tone="gold"
                  note="Current contract amounts"
                />
              </Col>
              <Col xs={24} sm={12} lg={8} xxl={4}>
                <MetricCard
                  label="Completed Contracts"
                  value={toNumber(summary.completed_contracts).toLocaleString()}
                  icon={<CheckCircleOutlined />}
                  note="Works completed"
                />
              </Col>
              <Col xs={24} sm={12} lg={8} xxl={4}>
                <MetricCard
                  label="Expiring Guarantees"
                  value={toNumber(summary.expiring_guarantees).toLocaleString()}
                  icon={<SafetyCertificateOutlined />}
                  tone="red"
                  note="Require renewal or action"
                />
              </Col>
              <Col xs={24} sm={12} lg={8} xxl={4}>
                <MetricCard
                  label="Pending Reviews"
                  value={toNumber(
                    summary.pending_document_reviews,
                  ).toLocaleString()}
                  icon={<FileSearchOutlined />}
                  tone="blue"
                  note="Documents awaiting verification"
                />
              </Col>
            </Row>

            <Row gutter={[14, 14]} className="proc-dashboard__charts">
              <Col xs={24} xl={15}>
                <Card
                  className="proc-dashboard__panel"
                  title={
                    <SectionHeading
                      icon={<DollarOutlined />}
                      title="Contract Value Trend"
                    />
                  }
                >
                  {trend.length ? (
                    <div className="proc-dashboard__chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart
                          data={trend}
                          margin={{ top: 10, right: 12, bottom: 4, left: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id="procTrendGradient"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#7bb73d"
                                stopOpacity={0.23}
                              />
                              <stop
                                offset="100%"
                                stopColor="#7bb73d"
                                stopOpacity={0.015}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            stroke="#e8edf1"
                            strokeDasharray="3 4"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            tickLine={false}
                            axisLine={false}
                            tick={{ fontSize: 11, fill: "#7a8696" }}
                          />
                          <YAxis
                            tickLine={false}
                            axisLine={false}
                            width={62}
                            tick={{ fontSize: 11, fill: "#7a8696" }}
                            tickFormatter={(v) => compactMoney(v, "").trim()}
                          />
                          <ChartTooltip
                            formatter={(v, name) => [
                              compactMoney(v, currency),
                              name,
                            ]}
                            labelFormatter={(label, payload) =>
                              payload?.[0]?.payload?.month || label
                            }
                          />
                          <Area
                            type="monotone"
                            dataKey="cumulative"
                            name="Cumulative Value"
                            stroke="#6aa32f"
                            strokeWidth={2.5}
                            fill="url(#procTrendGradient)"
                          />
                          <Line
                            type="monotone"
                            dataKey="monthly"
                            name="Monthly Value"
                            stroke="#e9ad00"
                            strokeWidth={2.5}
                            dot={{ r: 2 }}
                            activeDot={{ r: 5 }}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <ChartEmpty />
                  )}
                  <div className="proc-dashboard__legend">
                    <span>
                      <i className="proc-dashboard__dot proc-dashboard__dot--green" />
                      Cumulative Contract Value
                    </span>
                    <span>
                      <i className="proc-dashboard__dot proc-dashboard__dot--gold" />
                      Monthly Contract Value
                    </span>
                  </div>
                </Card>
              </Col>
              <Col xs={24} xl={9}>
                <Card
                  className="proc-dashboard__panel"
                  title={
                    <SectionHeading
                      icon={<AuditOutlined />}
                      title="Contracts by Status"
                    />
                  }
                >
                  {statuses.length ? (
                    <div className="proc-dashboard__status-layout">
                      <div className="proc-dashboard__donut">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={statuses}
                              dataKey="value"
                              nameKey="name"
                              innerRadius="66%"
                              outerRadius="88%"
                              stroke="#fff"
                              strokeWidth={2}
                              paddingAngle={1}
                            />
                            <ChartTooltip
                              formatter={(v, name) => [`${v} contracts`, name]}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="proc-dashboard__donut-center">
                          <strong>{statusTotal}</strong>
                          <span>Contracts</span>
                        </div>
                      </div>
                      <div className="proc-dashboard__status-list">
                        {statuses.map((item) => (
                          <div
                            className="proc-dashboard__status-row"
                            key={item.status}
                          >
                            <span>
                              <i
                                className="proc-dashboard__dot"
                                style={{ backgroundColor: item.fill }}
                              />
                              {item.name}
                            </span>
                            <strong>
                              {item.value}{" "}
                              <small>
                                (
                                {statusTotal
                                  ? ((item.value * 100) / statusTotal).toFixed(
                                      1,
                                    )
                                  : "0.0"}
                                %)
                              </small>
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <ChartEmpty />
                  )}
                </Card>
              </Col>
            </Row>

            <Row gutter={[14, 14]}>
              <Col xs={24} xl={14}>
                <Card
                  className="proc-dashboard__panel proc-dashboard__table-panel"
                  title={
                    <SectionHeading
                      icon={<CalendarOutlined />}
                      title="Upcoming Contract Deadlines"
                    />
                  }
                >
                  <Table
                    size="small"
                    rowKey={(row) =>
                      `${row.id || row.contract_id}-${row.deadline_type}-${row.deadline_date}`
                    }
                    dataSource={deadlineRows}
                    columns={deadlineColumns}
                    pagination={false}
                    scroll={{ x: 680 }}
                    locale={{ emptyText: "No upcoming deadlines" }}
                    onRow={(row) => ({
                      onClick: () =>
                        row.contract_id &&
                        router.push(
                          `/procurement/contracts/${row.contract_id}`,
                        ),
                      className: row.contract_id
                        ? "proc-dashboard__clickable-row"
                        : "",
                    })}
                  />
                </Card>
              </Col>
              <Col xs={24} xl={10}>
                <Card
                  className="proc-dashboard__panel proc-dashboard__alerts-panel"
                  title={
                    <SectionHeading
                      icon={<WarningOutlined />}
                      title="Compliance Alerts"
                    />
                  }
                >
                  {alerts.length ? (
                    alerts.map((item, index) => (
                      <div
                        className="proc-dashboard__alert-item"
                        key={`${item.type}-${index}`}
                      >
                        <div
                          className={`proc-dashboard__alert-icon proc-dashboard__alert-icon--${item.severity || "medium"}`}
                        >
                          {item.type === "security_expiry" ? (
                            <SafetyCertificateOutlined />
                          ) : item.type === "document_expiry" ? (
                            <ClockCircleOutlined />
                          ) : (
                            <AlertOutlined />
                          )}
                        </div>
                        <div className="proc-dashboard__alert-content">
                          <strong>{item.title}</strong>
                          <span>{item.message}</span>
                        </div>
                        <Tag color={severityColor(item.severity)}>
                          {toNumber(item.count)}
                        </Tag>
                      </div>
                    ))
                  ) : (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="No compliance alerts"
                    />
                  )}
                  <div className="proc-dashboard__compliance-footer">
                    <Tooltip title="Expired documents">
                      <span>
                        <FileDoneOutlined />{" "}
                        {toNumber(compliance.expired_documents)} expired
                        documents
                      </span>
                    </Tooltip>
                    <Tooltip title="Expired securities">
                      <span>
                        <SafetyCertificateOutlined />{" "}
                        {toNumber(compliance.expired_securities)} expired
                        securities
                      </span>
                    </Tooltip>
                  </div>
                </Card>
              </Col>
            </Row>

            <Card
              className="proc-dashboard__panel proc-dashboard__table-panel proc-dashboard__attention"
              title={
                <SectionHeading
                  icon={<WarningOutlined />}
                  title="Contracts Requiring Attention"
                  extra={
                    <Button
                      type="link"
                      onClick={() => router.push("/procurement/contracts")}
                    >
                      View Contracts <ArrowRightOutlined />
                    </Button>
                  }
                />
              }
            >
              <Table
                size="small"
                rowKey={(row) => row.id || row.contract_number}
                dataSource={attentionRows}
                columns={attentionColumns}
                pagination={{
                  pageSize: 5,
                  hideOnSinglePage: true,
                  showSizeChanger: false,
                }}
                scroll={{ x: 1040 }}
                locale={{ emptyText: "No contracts requiring attention" }}
                onRow={(row) => ({
                  onClick: () =>
                    row.id && router.push(`/procurement/contracts/${row.id}`),
                  className: row.id ? "proc-dashboard__clickable-row" : "",
                })}
              />
            </Card>
          </>
        )}
      </Card>
    </div>
  );
}

const mockData = {
  filters: {
    date_from: "2026-01-01",
    date_to: "2026-12-31",
    project_id: null,
    contractor_id: null,
    currency: "TZS",
  },
  summary: {
    total_contracts: 128,
    active_contracts: 74,
    completed_contracts: 32,
    total_contractors: 48,
    total_contract_value: "248600000000.00",
    original_contract_value: "232400000000.00",
    contract_value_variation: "16200000000.00",
    contract_value_variation_percentage: 6.97,
    currency: "TZS",
    expiring_guarantees: 12,
    pending_document_reviews: 19,
  },
  contract_status: [
    { status: "draft", label: "Draft", count: 5 },
    { status: "approved", label: "Approved", count: 16 },
    { status: "active", label: "Active", count: 74 },
    { status: "suspended", label: "Suspended", count: 1 },
    { status: "completed", label: "Completed", count: 32 },
    { status: "terminated", label: "Terminated", count: 0 },
    { status: "closed", label: "Closed", count: 0 },
  ],
  contract_value_trend: [
    {
      month: "2026-01",
      monthly_value: "8500000000.00",
      cumulative_value: "8500000000.00",
    },
    {
      month: "2026-02",
      monthly_value: "12000000000.00",
      cumulative_value: "20500000000.00",
    },
    {
      month: "2026-03",
      monthly_value: "18500000000.00",
      cumulative_value: "39000000000.00",
    },
    {
      month: "2026-04",
      monthly_value: "24000000000.00",
      cumulative_value: "63000000000.00",
    },
    {
      month: "2026-05",
      monthly_value: "21000000000.00",
      cumulative_value: "84000000000.00",
    },
    {
      month: "2026-06",
      monthly_value: "25500000000.00",
      cumulative_value: "109500000000.00",
    },
    {
      month: "2026-07",
      monthly_value: "18000000000.00",
      cumulative_value: "127500000000.00",
    },
    {
      month: "2026-08",
      monthly_value: "27000000000.00",
      cumulative_value: "154500000000.00",
    },
    {
      month: "2026-09",
      monthly_value: "22500000000.00",
      cumulative_value: "177000000000.00",
    },
    {
      month: "2026-10",
      monthly_value: "28000000000.00",
      cumulative_value: "205000000000.00",
    },
    {
      month: "2026-11",
      monthly_value: "23600000000.00",
      cumulative_value: "228600000000.00",
    },
    {
      month: "2026-12",
      monthly_value: "20000000000.00",
      cumulative_value: "248600000000.00",
    },
  ],
  compliance: {
    pending_document_reviews: 19,
    rejected_documents: 4,
    missing_mandatory_documents: 11,
    expired_documents: 3,
    expiring_documents: 8,
    expiring_securities: 12,
    expired_securities: 2,
    pending_security_extensions: 5,
    alerts: [
      {
        type: "security_expiry",
        title: "Performance Guarantees Expiring",
        count: 5,
        severity: "high",
        message:
          "5 performance guarantees expire within their configured alert period.",
      },
      {
        type: "document_expiry",
        title: "Insurance Policies Expiring",
        count: 3,
        severity: "medium",
        message:
          "3 insurance documents expire within their configured alert period.",
      },
      {
        type: "missing_documents",
        title: "Missing Mandatory Documents",
        count: 11,
        severity: "high",
        message: "11 contracts have missing mandatory documents.",
      },
    ],
  },
  upcoming_deadlines: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      contract_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      contract_number: "REA/CTR/2026/017",
      project_name: "Kibaha Rural Electrification",
      lot_name: "Lot 2",
      deadline_type: "contract_completion",
      deadline_date: "2026-12-12",
      days_remaining: 27,
      status: "upcoming",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      contract_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      contract_number: "REA/CTR/2026/009",
      project_name: "Makonde Solar Mini-Grid",
      lot_name: "Lot 1",
      deadline_type: "security_expiry",
      deadline_date: "2026-12-25",
      days_remaining: 40,
      status: "upcoming",
    },
  ],
  contracts_requiring_attention: [
    {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      contract_number: "REA/CTR/2026/017",
      project: {
        id: "33333333-3333-4333-8333-333333333333",
        name: "Kibaha Rural Electrification",
      },
      lot: {
        id: "44444444-4444-4444-8444-444444444444",
        name: "Lot 2",
      },
      contractor: {
        id: "55555555-5555-4555-8555-555555555555",
        name: "Transpower Construction Ltd",
      },
      current_amount: "18500000000.00",
      currency: "TZS",
      current_completion_date: "2026-12-12",
      status: "active",
      risk_level: "high",
      risk_reasons: [
        "Contract completion approaching",
        "Mandatory documents missing",
      ],
    },
    {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      contract_number: "REA/CTR/2026/009",
      project: {
        id: "66666666-6666-4666-8666-666666666666",
        name: "Makonde Solar Mini-Grid",
      },
      lot: {
        id: "77777777-7777-4777-8777-777777777777",
        name: "Lot 1",
      },
      contractor: {
        id: "88888888-8888-4888-8888-888888888888",
        name: "SunVolt Engineering Co. Ltd",
      },
      current_amount: "9200000000.00",
      currency: "TZS",
      current_completion_date: "2027-03-05",
      status: "approved",
      risk_level: "medium",
      risk_reasons: ["Performance guarantee expiring"],
    },
  ],
};
