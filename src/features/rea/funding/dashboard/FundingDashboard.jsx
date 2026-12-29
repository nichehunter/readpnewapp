"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Row,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  ArrowRightOutlined,
  BarChartOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarCircleOutlined,
  DownloadOutlined,
  FileDoneOutlined,
  FileTextOutlined,
  FundOutlined,
  HistoryOutlined,
  InfoCircleOutlined,
  ProjectOutlined,
  ReloadOutlined,
  RiseOutlined,
  TeamOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import useNotification from "@/hooks/useNotification";
import {
  loadFundingDashboard,
  loadSponsorAll,
} from "@/services/fundingService";
import "@/styles/digital/funnding/fundingdashboard.scss";
import { set } from "lodash";
import { loadProjectCategoryAll } from "@/services/catalogService";
import { toSmartTitleCase } from "@/utils/char";

const { Text, Title } = Typography;

const COLORS = {
  primary: "#176b3a",
  green: "#52b52e",
  blue: "#5aaef5",
  purple: "#8054d9",
  amber: "#e6a51b",
  gray: "#d9dee6",
  cyan: "#1686ae",
};

const UTILIZATION_COLORS = {
  allocated: COLORS.green,
  received_unallocated: COLORS.blue,
  not_received: COLORS.gray,
};

const STATUS_COLORS = {
  active: "#52b52e",
  completed: "#5aaef5",
  draft: "#e6a51b",
  submitted: "#8054d9",
  approved: "#239c65",
  suspended: "#ef8a3a",
  cancelled: "#ef6262",
  rejected: "#ef6262",
  received: "#52b52e",
  expected: "#e6a51b",
  reversed: "#ef6262",
};

const STATUS_LABELS = {
  active: "Active",
  completed: "Completed",
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  suspended: "Suspended",
  cancelled: "Cancelled",
  rejected: "Rejected",
  received: "Received",
  expected: "Expected",
  reversed: "Reversed",
};

const numberValue = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatNumber = (value, decimals = 0) =>
  new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(numberValue(value));

const formatCompact = (value, decimals = 2) => {
  const number = numberValue(value);
  const abs = Math.abs(number);

  if (abs >= 1e12) {
    return `${formatNumber(number / 1e12, decimals)}T`;
  }
  if (abs >= 1e9) {
    return `${formatNumber(number / 1e9, decimals)}B`;
  }
  if (abs >= 1e6) {
    return `${formatNumber(number / 1e6, decimals)}M`;
  }
  if (abs >= 1e3) {
    return `${formatNumber(number / 1e3, decimals)}K`;
  }

  return formatNumber(number, 2);
};

const formatMoney = (value, currency = "TZS") =>
  `${currency} ${formatCompact(value)}`;

const formatFullMoney = (value, currency = "TZS") =>
  `${currency} ${formatNumber(value, 2)}`;

const formatPercentage = (value, decimals = 1) =>
  `${formatNumber(value, decimals)}%`;

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Dar_es_Salaam",
  }).format(date);
};

const titleCase = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

function StatusTag({ status }) {
  const color = STATUS_COLORS[status] || "#94a3b8";

  return (
    <Tag
      className="funding-dashboard__status-tag"
      style={{
        color,
        backgroundColor: `${color}16`,
        borderColor: `${color}30`,
      }}
    >
      {STATUS_LABELS[status] || titleCase(status)}
    </Tag>
  );
}

function MoneyText({ value, currency = "TZS", strong = false }) {
  return (
    <Tooltip title={formatFullMoney(value, currency)}>
      <span
        className={
          strong
            ? "funding-dashboard__money funding-dashboard__money--strong"
            : "funding-dashboard__money"
        }
      >
        {formatMoney(value, currency)}
      </span>
    </Tooltip>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "green",
  tooltip,
  currency,
  monetary = false,
}) {
  return (
    <Card className={`funding-stat funding-stat--${tone}`}>
      <div className="funding-stat__top">
        <div className="funding-stat__icon">{icon}</div>
        {tooltip && (
          <Tooltip title={tooltip}>
            <InfoCircleOutlined className="funding-stat__help" />
          </Tooltip>
        )}
      </div>

      <span className="funding-stat__label">{label}</span>

      <Tooltip
        title={
          monetary ? formatFullMoney(value, currency) : formatNumber(value)
        }
      >
        <div className="funding-stat__value">
          {monetary ? formatMoney(value, currency) : formatNumber(value)}
        </div>
      </Tooltip>

      <div className="funding-stat__hint">{hint || "—"}</div>
    </Card>
  );
}

function DashboardPanel({ title, icon, extra, children, className = "" }) {
  return (
    <Card
      className={`funding-panel ${className}`}
      title={
        <Space size={9}>
          <span className="funding-panel__icon">{icon}</span>
          <span>{title}</span>
        </Space>
      }
      extra={extra}
    >
      {children}
    </Card>
  );
}

function FundingUtilization({ data, currency }) {
  const segments = useMemo(
    () =>
      (data?.segments || []).map((item) => ({
        ...item,
        value: numberValue(item.amount),
        color: UTILIZATION_COLORS[item.key] || COLORS.purple,
      })),
    [data],
  );

  const hasData = segments.some((item) => item.value > 0);

  return (
    <DashboardPanel title="Funding Utilization" icon={<FundOutlined />}>
      {!hasData ? (
        <Empty description="No funding utilization data" />
      ) : (
        <div className="funding-utilization">
          <div className="funding-utilization__chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={segments}
                  dataKey="value"
                  nameKey="label"
                  innerRadius={69}
                  outerRadius={99}
                  paddingAngle={1}
                  stroke="#fff"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {segments.map((item) => (
                    <Cell key={item.key} fill={item.color} />
                  ))}
                </Pie>

                <ChartTooltip
                  formatter={(value) => formatFullMoney(value, currency)}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="funding-utilization__center">
              <span>{currency}</span>
              <strong>{formatCompact(data?.committed_amount)}</strong>
              <small>Committed</small>
            </div>
          </div>

          <div className="funding-utilization__legend">
            {segments.map((item) => (
              <div key={item.key} className="funding-utilization__legend-row">
                <div className="funding-utilization__legend-label">
                  <i style={{ backgroundColor: item.color }} />
                  <span>{item.label}</span>
                </div>

                <div className="funding-utilization__legend-value">
                  <MoneyText value={item.amount} currency={currency} strong />
                  <small>({formatPercentage(item.percentage)})</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </DashboardPanel>
  );
}

function FundingTrend({ data, currency }) {
  const chartData = useMemo(
    () =>
      (data || []).map((item) => ({
        year: String(item.year),
        committed: numberValue(item.committed_amount),
        received: numberValue(item.received_amount),
      })),
    [data],
  );

  return (
    <DashboardPanel
      title="Funding Trend (Committed vs Received)"
      icon={<BarChartOutlined />}
    >
      {!chartData.length ? (
        <Empty description="No funding trend available" />
      ) : (
        <div className="funding-trend__chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
              barGap={5}
              barCategoryGap="28%"
            >
              <CartesianGrid
                stroke="#e9eef2"
                vertical={false}
                strokeDasharray="3 3"
              />

              <XAxis
                dataKey="year"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#64748b" }}
                dy={8}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                width={48}
                tick={{ fontSize: 11, fill: "#64748b" }}
                tickFormatter={(value) => formatCompact(value, 0)}
              />

              <ChartTooltip
                formatter={(value, name) => [
                  formatFullMoney(value, currency),
                  name,
                ]}
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid #e8edf0",
                  fontSize: 12,
                }}
              />

              <Legend
                verticalAlign="bottom"
                height={35}
                wrapperStyle={{ fontSize: 11 }}
              />

              <Bar
                name="Committed Amount"
                dataKey="committed"
                fill={COLORS.green}
                radius={[4, 4, 0, 0]}
                maxBarSize={34}
              />

              <Bar
                name="Received Amount"
                dataKey="received"
                fill={COLORS.blue}
                radius={[4, 4, 0, 0]}
                maxBarSize={34}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </DashboardPanel>
  );
}

function AgreementStatus({ data, total }) {
  const statuses = useMemo(
    () =>
      (data || [])
        .filter((item) => numberValue(item.count) > 0)
        .map((item) => ({
          ...item,
          value: numberValue(item.count),
          label: STATUS_LABELS[item.status] || titleCase(item.status),
          color: STATUS_COLORS[item.status] || "#94a3b8",
        })),
    [data],
  );

  const totalCount =
    numberValue(total) || statuses.reduce((sum, item) => sum + item.value, 0);

  return (
    <DashboardPanel title="Agreements by Status" icon={<FileDoneOutlined />}>
      {!totalCount ? (
        <Empty description="No funding agreements" />
      ) : (
        <div className="funding-status">
          <div className="funding-status__chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statuses}
                  dataKey="value"
                  innerRadius={65}
                  outerRadius={91}
                  stroke="#fff"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {statuses.map((item) => (
                    <Cell key={item.status} fill={item.color} />
                  ))}
                </Pie>

                <ChartTooltip
                  formatter={(value) => [formatNumber(value), "Agreements"]}
                />
              </PieChart>
            </ResponsiveContainer>

            <div className="funding-status__center">
              <strong>{formatNumber(totalCount)}</strong>
              <span>Agreements</span>
            </div>
          </div>

          <div className="funding-status__legend">
            {statuses.map((item) => (
              <div key={item.status} className="funding-status__legend-row">
                <div className="funding-status__legend-label">
                  <i style={{ backgroundColor: item.color }} />
                  <span>{item.label}</span>
                </div>

                <div className="funding-status__legend-value">
                  <strong>{item.value}</strong>
                  <small>
                    ({formatPercentage((item.value / totalCount) * 100)})
                  </small>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </DashboardPanel>
  );
}

function downloadCsv(filename, headers, rows) {
  const escapeCsv = (value) => {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  };

  const content = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF", content], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function FundingDashboardPage() {
  const router = useRouter();
  const { showSuccess, showError } = useNotification();

  const [sponsorList, setSponsorList] = useState([]);
  const [categoryList, setCategoryList] = useState([]);
  const [data, setData] = useState(null);
  const [loadingSponsors, setLoadingSponsors] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [year, setYear] = useState(null);
  const [sponsorId, setSponsorId] = useState(null);
  const [categoryId, setCategoryId] = useState(null);

  const fetchDashboard = useCallback(
    async ({ refresh = false, signal } = {}) => {
      if (refresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      try {
        const response = await loadFundingDashboard({
          year,
          sponsorId,
          categoryId,
        });

        if (signal?.aborted) return;

        const dashboardData = response?.data ?? response;

        setData(mockData);
      } catch (err) {
        if (signal?.aborted) return;

        console.error("Failed to load funding dashboard:", err);

        setError(
          err?.response?.data?.message ||
            "Unable to load funding dashboard. Please try again.",
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [year, sponsorId, categoryId],
  );

  useEffect(() => {
    const fetchCategories = async () => {
      setLoadingCategories(true);
      try {
        const data = await loadProjectCategoryAll();
        setCategoryList(data.results);
      } catch (error) {
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchCategories();
  }, []);

  useEffect(() => {
    const fetchSponsors = async () => {
      setLoadingSponsors(true);
      try {
        const data = await loadSponsorAll();
        setSponsorList(data.results);
      } catch (error) {
      } finally {
        setLoadingSponsors(false);
      }
    };

    fetchSponsors();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    fetchDashboard({ signal: controller.signal });

    return () => controller.abort();
  }, [fetchDashboard]);

  const statistics = data?.statistics || {};
  const currency = data?.currency || "TZS";

  const sponsors = data?.top_sponsors || [];
  const projects = data?.top_projects || [];
  const activities = data?.recent_activity || [];

  const categoryOptions = useMemo(
    () =>
      categoryList?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [categoryList],
  );

  const sponsorOptions = useMemo(
    () =>
      sponsorList?.map((item) => ({
        value: item.id,
        label: toSmartTitleCase(item.name),
      })),
    [sponsorList],
  );

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const trendYears = (data?.funding_trend || []).map((item) =>
      Number(item.year),
    );

    const years = new Set([
      ...trendYears,
      ...Array.from({ length: 7 }, (_, index) => currentYear - index),
    ]);

    return [...years]
      .filter(Number.isFinite)
      .sort((a, b) => b - a)
      .map((value) => ({
        value,
        label: String(value),
      }));
  }, [data?.funding_trend]);

  const sponsorColumns = [
    {
      title: "#",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Sponsor",
      dataIndex: "name",
      key: "name",
      width: 190,
      render: (value, record) => (
        <div className="funding-table__name">
          <strong>{value}</strong>
          <small>{record.code}</small>
        </div>
      ),
    },
    {
      title: "Type",
      dataIndex: "sponsor_type_display",
      width: 155,
      render: (value, record) => (
        <Tag
          color={
            record.sponsor_type === "government"
              ? "gold"
              : record.sponsor_type === "partner"
                ? "green"
                : "default"
          }
        >
          {value || titleCase(record.sponsor_type)}
        </Tag>
      ),
    },
    {
      title: "Agreements",
      dataIndex: "total_agreements",
      align: "center",
      width: 95,
    },
    {
      title: "Committed",
      dataIndex: "committed_amount",
      align: "right",
      width: 125,
      render: (value) => <MoneyText value={value} currency={currency} strong />,
    },
    {
      title: "Received",
      dataIndex: "received_amount",
      align: "right",
      width: 125,
      render: (value) => <MoneyText value={value} currency={currency} />,
    },
    {
      title: "Allocated",
      dataIndex: "allocated_amount",
      align: "right",
      width: 125,
      render: (value) => <MoneyText value={value} currency={currency} />,
    },
    {
      title: "% Received",
      dataIndex: "received_percentage",
      align: "center",
      width: 100,
      render: (value) => (
        <span className="funding-table__percentage">
          {formatPercentage(value)}
        </span>
      ),
    },
  ];

  const projectColumns = [
    {
      title: "#",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Project",
      dataIndex: "project_name",
      width: 220,
      render: (value, record) => (
        <div className="funding-table__name">
          <strong>{value}</strong>
          <small>{record.project_code}</small>
        </div>
      ),
    },
    {
      title: "Category",
      dataIndex: "category",
      width: 110,
      render: (value) => <Tag color="blue">{value || "—"}</Tag>,
    },
    {
      title: "Committed",
      dataIndex: "committed_amount",
      align: "right",
      width: 125,
      render: (value) => <MoneyText value={value} currency={currency} strong />,
    },
    {
      title: "Received",
      dataIndex: "received_amount",
      align: "right",
      width: 125,
      render: (value) => <MoneyText value={value} currency={currency} />,
    },
    {
      title: "Allocated",
      dataIndex: "allocated_amount",
      align: "right",
      width: 125,
      render: (value) => <MoneyText value={value} currency={currency} />,
    },
  ];

  const activityColumns = [
    {
      title: "#",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Type",
      dataIndex: "type",
      width: 120,
      render: (value) => {
        const colors = {
          disbursement: "green",
          allocation: "blue",
          agreement: "purple",
          revision: "gold",
        };

        return <Tag color={colors[value] || "default"}>{titleCase(value)}</Tag>;
      },
    },
    {
      title: "Reference No.",
      dataIndex: "reference_number",
      width: 145,
      render: (value) => (
        <strong className="funding-table__reference">{value}</strong>
      ),
    },
    {
      title: "Description",
      dataIndex: "description",
      width: 280,
      ellipsis: true,
    },
    {
      title: "Amount",
      dataIndex: "amount",
      width: 145,
      align: "right",
      render: (value, record) => (
        <MoneyText
          value={value}
          currency={record.currency || currency}
          strong
        />
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 105,
      render: (value) => <StatusTag status={value} />,
    },
    {
      title: "Date",
      dataIndex: "date",
      width: 160,
      render: formatDate,
    },
  ];

  const handleExport = () => {
    if (!data) return;

    const rows = [
      ["FUNDING DASHBOARD SUMMARY"],
      ["Currency", currency],
      ["Total Sponsors", statistics.total_sponsors],
      ["Total Agreements", statistics.total_agreements],
      ["Total Committed", statistics.total_committed_amount],
      ["Total Received", statistics.total_received_amount],
      ["Total Allocated", statistics.total_allocated_amount],
      ["Available Received", statistics.total_available_received_amount],
      [],
      ["TOP SPONSORS"],
      ["Sponsor", "Code", "Committed", "Received", "Allocated"],
      ...sponsors.map((item) => [
        item.name,
        item.code,
        item.committed_amount,
        item.received_amount,
        item.allocated_amount,
      ]),
      [],
      ["TOP PROJECTS"],
      ["Project", "Code", "Committed", "Received", "Allocated"],
      ...projects.map((item) => [
        item.project_name,
        item.project_code,
        item.committed_amount,
        item.received_amount,
        item.allocated_amount,
      ]),
    ];

    downloadCsv(`readp-funding-dashboard-${year || "all"}.csv`, [], rows);

    showSuccess("Success", "Dashboard CSV exported.");
  };

  if (loading && !data) {
    return (
      <div className="funding-dashboard">
        <Skeleton active paragraph={{ rows: 2 }} />
        <Row gutter={[14, 14]} className="funding-dashboard__stats">
          {Array.from({ length: 6 }).map((_, index) => (
            <Col key={index} xs={12} md={8} xl={4}>
              <Card>
                <Skeleton active paragraph={{ rows: 2 }} />
              </Card>
            </Col>
          ))}
        </Row>
        <Card style={{ marginTop: 16 }}>
          <Skeleton active paragraph={{ rows: 8 }} />
        </Card>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="funding-dashboard">
        <Alert
          type="error"
          showIcon
          message="Unable to load funding dashboard"
          description={error}
          action={<Button onClick={() => fetchDashboard()}>Retry</Button>}
        />
      </div>
    );
  }

  return (
    <div className="funding-dashboard">
      <div className="funding-dashboard__header">
        <div className="funding-dashboard__identity">
          <div className="funding-dashboard__avatar">
            <FundOutlined />
          </div>

          <div>
            <Title level={3}>Funding Dashboard</Title>
            <Text type="secondary">
              Overall funding performance, agreements, disbursements and
              allocations.
            </Text>
          </div>
        </div>

        <div className="funding-dashboard__actions">
          <Select
            allowClear
            value={sponsorId}
            placeholder="All Sponsors"
            className="funding-dashboard__year-select"
            options={sponsorOptions}
            loading={loadingSponsors}
            onChange={(value) => setSponsorId(value ?? null)}
          />

          <Select
            allowClear
            value={categoryId}
            placeholder="All Categories"
            className="funding-dashboard__category-select"
            options={categoryOptions}
            loading={loadingCategories}
            onChange={(value) => setCategoryId(value ?? null)}
          />

          <Select
            allowClear
            value={year}
            placeholder="All Periods"
            className="funding-dashboard__year-select"
            options={yearOptions}
            onChange={(value) => setYear(value ?? null)}
            suffixIcon={<CalendarOutlined />}
          />

          <Button icon={<DownloadOutlined />} onClick={handleExport}>
            Export
          </Button>

          <Button
            icon={<ReloadOutlined />}
            loading={refreshing}
            onClick={() => fetchDashboard({ refresh: true })}
          >
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Alert
          className="funding-dashboard__alert"
          type="warning"
          showIcon
          message={error}
          closable
        />
      )}

      <Row gutter={[14, 14]} className="funding-dashboard__stats">
        <Col xs={12} md={8} xl={4}>
          <StatCard
            label="Sponsors"
            value={statistics.total_sponsors}
            hint={`${formatNumber(statistics.active_sponsors)} Active • ${formatNumber(statistics.inactive_sponsors)} Inactive`}
            icon={<TeamOutlined />}
            tone="green"
          />
        </Col>

        <Col xs={12} md={8} xl={4}>
          <StatCard
            label="Funding Agreements"
            value={statistics.total_agreements}
            hint={`${formatNumber(statistics.active_agreements)} Active • ${formatNumber(statistics.completed_agreements)} Completed`}
            icon={<FileTextOutlined />}
            tone="blue"
          />
        </Col>

        <Col xs={12} md={8} xl={4}>
          <StatCard
            label="Total Committed"
            value={statistics.total_committed_amount}
            currency={currency}
            monetary
            hint="Across all agreements"
            icon={<FundOutlined />}
            tone="purple"
          />
        </Col>

        <Col xs={12} md={8} xl={4}>
          <StatCard
            label="Funds Received"
            value={statistics.total_received_amount}
            currency={currency}
            monetary
            hint={`${formatPercentage(statistics.received_percentage)} of committed`}
            icon={<WalletOutlined />}
            tone="teal"
          />
        </Col>

        <Col xs={12} md={8} xl={4}>
          <StatCard
            label="Funds Allocated"
            value={statistics.total_allocated_amount}
            currency={currency}
            monetary
            hint={`${formatPercentage(statistics.allocation_percentage)} of committed`}
            icon={<DollarCircleOutlined />}
            tone="amber"
          />
        </Col>

        <Col xs={12} md={8} xl={4}>
          <StatCard
            label="Available (Received)"
            value={statistics.total_available_received_amount}
            currency={currency}
            monetary
            hint={`${formatPercentage(
              numberValue(statistics.total_received_amount)
                ? (numberValue(statistics.total_available_received_amount) /
                    numberValue(statistics.total_received_amount)) *
                    100
                : 0,
            )} of received`}
            icon={<RiseOutlined />}
            tone="cyan"
          />
        </Col>
      </Row>

      <Row
        gutter={[14, 14]}
        className="funding-dashboard__section"
        align="stretch"
      >
        <Col xs={24} xl={8}>
          <FundingUtilization
            data={data?.funding_utilization}
            currency={currency}
          />
        </Col>

        <Col xs={24} xl={9}>
          <FundingTrend data={data?.funding_trend} currency={currency} />
        </Col>

        <Col xs={24} xl={7}>
          <AgreementStatus
            data={data?.agreement_status_summary}
            total={statistics.total_agreements}
          />
        </Col>
      </Row>

      <Row
        gutter={[14, 14]}
        className="funding-dashboard__section"
        align="stretch"
      >
        <Col xs={24} xl={12}>
          <DashboardPanel
            title="Top Sponsors by Committed Amount"
            icon={<TeamOutlined />}
            className="funding-panel--table"
            extra={
              <Button
                type="link"
                onClick={() => router.push("/funding/sponsors")}
              >
                View All <ArrowRightOutlined />
              </Button>
            }
          >
            <Table
              rowKey="id"
              columns={sponsorColumns}
              dataSource={sponsors}
              pagination={false}
              size="small"
              scroll={{ x: 960 }}
              locale={{ emptyText: "No sponsors available" }}
              onRow={(record) => ({
                className: "funding-table__clickable",
                onClick: () => router.push(`/funding/sponsors/${record.id}`),
              })}
            />
          </DashboardPanel>
        </Col>

        <Col xs={24} xl={12}>
          <DashboardPanel
            title="Top Funded Projects"
            icon={<ProjectOutlined />}
            className="funding-panel--table"
            extra={
              <Button type="link" onClick={() => router.push("/projects")}>
                View All <ArrowRightOutlined />
              </Button>
            }
          >
            <Table
              rowKey="project_id"
              columns={projectColumns}
              dataSource={projects}
              pagination={false}
              size="small"
              scroll={{ x: 800 }}
              locale={{ emptyText: "No funded projects available" }}
              onRow={(record) => ({
                className: "funding-table__clickable",
                onClick: () => router.push(`/projects/${record.project_id}`),
              })}
            />
          </DashboardPanel>
        </Col>
      </Row>

      <Row gutter={[14, 14]} className="funding-dashboard__section">
        <Col span={24}>
          <DashboardPanel
            title="Recent Funding Activity"
            icon={<HistoryOutlined />}
            className="funding-panel--table"
          >
            <Table
              rowKey="id"
              columns={activityColumns}
              dataSource={activities}
              pagination={false}
              size="small"
              scroll={{ x: 1050 }}
              locale={{ emptyText: "No recent funding activity" }}
            />
          </DashboardPanel>
        </Col>
      </Row>
    </div>
  );
}

const mockData = {
  currency: "TZS",
  filters: {
    year: null,
    sponsor: null,
    project_category: null,
  },
  statistics: {
    total_sponsors: 12,
    active_sponsors: 10,
    inactive_sponsors: 2,
    total_agreements: 28,
    active_agreements: 18,
    completed_agreements: 6,
    draft_agreements: 4,
    total_funded_projects: 35,
    total_disbursements: 84,
    total_allocations: 125,
    total_committed_amount: "250000000000.00",
    total_project_commitments: "230000000000.00",
    total_unassigned_commitment: "20000000000.00",
    total_received_amount: "162500000000.00",
    total_allocated_amount: "142000000000.00",
    total_available_received_amount: "20500000000.00",
    total_not_received_amount: "87500000000.00",
    received_percentage: 65.0,
    allocation_percentage: 56.8,
    received_utilization_percentage: 87.38,
  },
  funding_utilization: {
    committed_amount: "250000000000.00",
    received_amount: "162500000000.00",
    allocated_amount: "142000000000.00",
    received_unallocated_amount: "20500000000.00",
    not_received_amount: "87500000000.00",
    segments: [
      {
        key: "allocated",
        label: "Allocated",
        amount: "142000000000.00",
        percentage: 56.8,
      },
      {
        key: "received_unallocated",
        label: "Received (Unallocated)",
        amount: "20500000000.00",
        percentage: 8.2,
      },
      {
        key: "not_received",
        label: "Not Yet Received",
        amount: "87500000000.00",
        percentage: 35.0,
      },
    ],
  },
  agreement_status_summary: [
    { status: "draft", count: 4 },
    { status: "submitted", count: 0 },
    { status: "approved", count: 0 },
    { status: "active", count: 18 },
    { status: "suspended", count: 0 },
    { status: "completed", count: 6 },
    { status: "cancelled", count: 0 },
  ],
  funding_trend: [
    {
      year: 2021,
      committed_amount: "18000000000.00",
      received_amount: "14000000000.00",
    },
    {
      year: 2022,
      committed_amount: "35000000000.00",
      received_amount: "25000000000.00",
    },
    {
      year: 2023,
      committed_amount: "57000000000.00",
      received_amount: "39000000000.00",
    },
    {
      year: 2024,
      committed_amount: "45000000000.00",
      received_amount: "30000000000.00",
    },
    {
      year: 2025,
      committed_amount: "40000000000.00",
      received_amount: "28000000000.00",
    },
    {
      year: 2026,
      committed_amount: "55000000000.00",
      received_amount: "26500000000.00",
    },
  ],
  top_sponsors: [
    {
      id: "sponsor-001",
      code: "WB",
      name: "World Bank",
      sponsor_type: "partner",
      sponsor_type_display: "Development Partner",
      total_agreements: 5,
      committed_amount: "50000000000.00",
      received_amount: "32500000000.00",
      allocated_amount: "28200000000.00",
      received_percentage: 65.0,
    },
    {
      id: "sponsor-002",
      code: "AFDB",
      name: "African Development Bank",
      sponsor_type: "partner",
      sponsor_type_display: "Development Partner",
      total_agreements: 4,
      committed_amount: "42000000000.00",
      received_amount: "27000000000.00",
      allocated_amount: "24500000000.00",
      received_percentage: 64.29,
    },
    {
      id: "sponsor-003",
      code: "GOT",
      name: "Government of Tanzania",
      sponsor_type: "government",
      sponsor_type_display: "Government",
      total_agreements: 6,
      committed_amount: "40000000000.00",
      received_amount: "30000000000.00",
      allocated_amount: "26000000000.00",
      received_percentage: 75.0,
    },
    {
      id: "sponsor-004",
      code: "EU",
      name: "European Union",
      sponsor_type: "partner",
      sponsor_type_display: "Development Partner",
      total_agreements: 3,
      committed_amount: "30000000000.00",
      received_amount: "18000000000.00",
      allocated_amount: "15000000000.00",
      received_percentage: 60.0,
    },
  ],
  top_projects: [
    {
      project_id: "project-001",
      project_code: "REA-001",
      project_name: "Rural Energy Access Phase I",
      category: "Electricity",
      committed_amount: "15000000000.00",
      received_amount: "10000000000.00",
      allocated_amount: "9200000000.00",
      funding_percentage: 66.67,
    },
    {
      project_id: "project-002",
      project_code: "REA-002",
      project_name: "Rural Energy Access Phase II",
      category: "Electricity",
      committed_amount: "12000000000.00",
      received_amount: "8000000000.00",
      allocated_amount: "7000000000.00",
      funding_percentage: 66.67,
    },
    {
      project_id: "project-003",
      project_code: "ROAD-001",
      project_name: "Rural Access Project",
      category: "Roads",
      committed_amount: "10000000000.00",
      received_amount: "6500000000.00",
      allocated_amount: "5500000000.00",
      funding_percentage: 65.0,
    },
    {
      project_id: "project-004",
      project_code: "WATER-001",
      project_name: "Water Supply Project",
      category: "Water",
      committed_amount: "5000000000.00",
      received_amount: "5000000000.00",
      allocated_amount: "4200000000.00",
      funding_percentage: 100.0,
    },
  ],
  recent_activity: [
    {
      id: "activity-001",
      type: "disbursement",
      reference_number: "DIS-2026-0045",
      description: "Funding received from World Bank",
      amount: "2500000000.00",
      currency: "TZS",
      status: "received",
      date: "2026-11-05T09:30:00Z",
      sponsor_id: "sponsor-001",
      agreement_id: "agreement-001",
      project_id: null,
    },
    {
      id: "activity-002",
      type: "allocation",
      reference_number: "ALLOC-2026-0032",
      description: "Allocation approved for Rural Energy Access Phase II",
      amount: "1500000000.00",
      currency: "TZS",
      status: "approved",
      date: "2026-11-04T11:15:00Z",
      sponsor_id: "sponsor-001",
      agreement_id: "agreement-001",
      project_id: "project-002",
    },
    {
      id: "activity-003",
      type: "agreement",
      reference_number: "AGR-2026-0018",
      description: "Funding agreement approved",
      amount: "8000000000.00",
      currency: "TZS",
      status: "approved",
      date: "2026-11-03T14:00:00Z",
      sponsor_id: "sponsor-002",
      agreement_id: "agreement-018",
      project_id: null,
    },
  ],
};
