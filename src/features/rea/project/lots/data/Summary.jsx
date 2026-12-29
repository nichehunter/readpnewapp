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
  message,
} from "antd";

import {
  ApartmentOutlined,
  BarChartOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  DollarCircleOutlined,
  EnvironmentOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  FundOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as ChartTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";

import { loadLotSummary } from "@/services/planningService";
import "@/styles/digital/project/lotsummary.scss";

const STATUS_COLORS = {
  planned: "#eab308",
  active: "#16a34a",
  completed: "#2563eb",
};

const STATUS_TAG_COLORS = {
  planned: "gold",
  active: "green",
  completed: "blue",
  approved: "green",
  draft: "default",
  submitted: "processing",
  rejected: "red",
  superseded: "orange",
};

const EMPTY_ARRAY = [];

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatNumber(value, digits = 0) {
  return new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(toNumber(value));
}

function formatMoney(value, currency = "TZS", compact = false) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = toNumber(value);

  if (compact) {
    const absolute = Math.abs(number);

    if (absolute >= 1_000_000_000) {
      return `${currency} ${formatNumber(number / 1_000_000_000, 2)}B`;
    }

    if (absolute >= 1_000_000) {
      return `${currency} ${formatNumber(number / 1_000_000, 2)}M`;
    }

    if (absolute >= 1_000) {
      return `${currency} ${formatNumber(number / 1_000, 2)}K`;
    }
  }

  return `${currency} ${formatNumber(number, 2)}`;
}

function formatDate(value, withTime = false) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime
      ? {
          hour: "2-digit",
          minute: "2-digit",
        }
      : {}),
  }).format(date);
}

function titleCase(value) {
  if (!value) return "—";

  return String(value)
    .split(" ")
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

function normalizeName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/*
 * Milestone costing:
 *
 * 1. Use the milestone's direct cost when available.
 * 2. If direct cost is zero, use the sum of activity costs.
 * 3. Never add activity costs to an existing direct milestone cost.
 *
 * The current API returns activity counts, not individual
 * activity cost records. Therefore, activity aggregation is
 * applied only when cost-bearing activity records are available.
 */

function resolveMilestoneCosts(milestone, activityItems = []) {
  const directEstimated = toNumber(milestone?.estimated_cost);
  const directCurrent = toNumber(milestone?.current_cost);

  const activityEstimated = activityItems.reduce(
    (total, activity) => total + toNumber(activity?.estimated_cost),
    0,
  );

  const activityCurrent = activityItems.reduce(
    (total, activity) => total + toNumber(activity?.current_cost),
    0,
  );

  const estimatedFromActivities =
    directEstimated === 0 && activityEstimated !== 0;

  const currentFromActivities = directCurrent === 0 && activityCurrent !== 0;

  return {
    ...milestone,

    estimated_cost: estimatedFromActivities
      ? activityEstimated
      : directEstimated,

    current_cost: currentFromActivities ? activityCurrent : directCurrent,

    estimated_cost_source: estimatedFromActivities ? "activities" : "milestone",

    current_cost_source: currentFromActivities ? "activities" : "milestone",
  };
}

function buildMilestoneRows(milestones, activities) {
  const milestoneItems = milestones?.items || EMPTY_ARRAY;
  const activityItems = activities?.items || EMPTY_ARRAY;

  return milestoneItems.map((milestone) => {
    const matchingActivities = activityItems.filter((activity) => {
      const milestoneId =
        activity.milestone_template_id || activity.milestone?.template_id;

      if (milestoneId) {
        return milestoneId === milestone.template_id;
      }

      const milestoneName =
        activity.milestone_name ||
        activity.milestone?.name ||
        (typeof activity.milestone === "string" ? activity.milestone : "");

      return normalizeName(milestoneName) === normalizeName(milestone.name);
    });

    return resolveMilestoneCosts(milestone, matchingActivities);
  });
}

function StatusTag({ status, label }) {
  return (
    <Tag
      color={STATUS_TAG_COLORS[status] || "default"}
      className="pls-status-tag"
    >
      {titleCase(label || status)}
    </Tag>
  );
}

function MetricCard({
  label,
  value,
  subtitle,
  icon,
  tone = "green",
  loading = false,
}) {
  return (
    <div className={`pls-metric pls-metric--${tone}`}>
      <div className="pls-metric__top">
        <span className="pls-metric__icon">{icon}</span>
        <span className="pls-metric__label">{label}</span>
      </div>

      {loading ? (
        <Skeleton.Input active size="small" />
      ) : (
        <>
          <div className="pls-metric__value">{value}</div>

          {subtitle && <div className="pls-metric__subtitle">{subtitle}</div>}
        </>
      )}
    </div>
  );
}

function SectionCard({
  title,
  subtitle,
  icon,
  extra,
  children,
  className = "",
}) {
  return (
    <section className={`pls-card ${className}`}>
      <div className="pls-card__header">
        <div className="pls-card__heading">
          {icon && <span className="pls-card__icon">{icon}</span>}

          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>

        {extra && <div className="pls-card__extra">{extra}</div>}
      </div>

      <div className="pls-card__body">{children}</div>
    </section>
  );
}

function InfoRow({ label, value, icon }) {
  return (
    <div className="pls-info-row">
      <div className="pls-info-row__label">
        {icon}
        <span>{label}</span>
      </div>

      <div className="pls-info-row__value">{value ?? "—"}</div>
    </div>
  );
}

function LocationStatusChart({ data, total }) {
  const statusData = data || EMPTY_ARRAY;

  const chartData = statusData.filter((item) => toNumber(item.count) > 0);

  return (
    <div className="pls-location-chart">
      <div className="pls-location-chart__donut">
        {chartData.length ? (
          <>
            <ResponsiveContainer width="100%" height={210}>
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={88}
                  paddingAngle={chartData.length > 1 ? 3 : 0}
                  stroke="none"
                >
                  {chartData.map((item) => (
                    <Cell
                      key={item.status}
                      fill={STATUS_COLORS[item.status] || "#94a3b8"}
                    />
                  ))}
                </Pie>

                <ChartTooltip />
              </PieChart>
            </ResponsiveContainer>

            <div className="pls-location-chart__center">
              <strong>{formatNumber(total)}</strong>
              <span>Locations</span>
            </div>
          </>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No location data"
          />
        )}
      </div>

      <div className="pls-location-chart__legend">
        {statusData.map((item) => (
          <div key={item.status} className="pls-location-chart__legend-item">
            <span
              className="pls-location-chart__dot"
              style={{
                background: STATUS_COLORS[item.status] || "#94a3b8",
              }}
            />

            <span className="pls-location-chart__legend-label">
              {item.label || titleCase(item.status)}
            </span>

            <strong>{formatNumber(item.count)}</strong>

            <small>({formatNumber(item.percentage)}%)</small>
          </div>
        ))}
      </div>
    </div>
  );
}

function BudgetUtilization({ financial, currency }) {
  const budget = toNumber(financial?.budget_limit);
  const estimated = toNumber(financial?.estimated_cost);
  const current = toNumber(financial?.current_cost);
  const remaining = toNumber(financial?.remaining_budget);
  const utilization = toNumber(financial?.utilization_percentage);

  const overBudget = Boolean(financial?.is_over_budget);
  const hasBudget = budget > 0;

  return (
    <div className="pls-budget">
      <div className="pls-budget__headline">
        <div>
          <strong className={overBudget ? "is-danger" : ""}>
            {hasBudget ? `${formatNumber(utilization, 2)}%` : "—"}
          </strong>

          <span>of allocated budget</span>
        </div>

        <Tag color={!hasBudget ? "default" : overBudget ? "red" : "green"}>
          {!hasBudget
            ? "No Budget"
            : overBudget
              ? "Over Budget"
              : "Within Budget"}
        </Tag>
      </div>

      <Progress
        percent={hasBudget ? Math.min(Math.max(utilization, 0), 100) : 0}
        showInfo={false}
        strokeColor={overBudget ? "#dc2626" : "#16803c"}
        railColor="#e9eef0"
        size={11}
      />

      {overBudget && (
        <div className="pls-budget__warning">
          <ExclamationCircleOutlined />

          <span>
            Estimated cost exceeds the allocated budget by{" "}
            <strong>{formatMoney(Math.abs(remaining), currency)}</strong>.
          </span>
        </div>
      )}

      <div className="pls-budget__breakdown">
        <div>
          <span>Budget Limit</span>
          <strong>{formatMoney(financial?.budget_limit, currency)}</strong>
        </div>

        <div>
          <span>Estimated Cost</span>
          <strong>{formatMoney(financial?.estimated_cost, currency)}</strong>
        </div>

        <div>
          <span>Current Cost</span>
          <strong>{formatMoney(financial?.current_cost, currency)}</strong>
        </div>

        <div>
          <span>Remaining Budget</span>

          <strong className={remaining < 0 ? "is-danger" : "is-success"}>
            {formatMoney(financial?.remaining_budget, currency)}
          </strong>
        </div>
      </div>

      <div className="pls-budget__footnote">
        Budget utilization is based on estimated planning cost, not actual
        expenditure.
      </div>
    </div>
  );
}

function MilestoneCostChart({ data, currency }) {
  const chartData = (data || []).map((item) => ({
    ...item,
    name: titleCase(item.name),
    estimated_cost: toNumber(item.estimated_cost),
    current_cost: toNumber(item.current_cost),
  }));

  if (!chartData.length) {
    return <Empty description="No milestone costing data" />;
  }

  const chartHeight = Math.max(265, chartData.length * 55 + 65);

  return (
    <div className="pls-cost-chart">
      <ResponsiveContainer width="100%" height={chartHeight}>
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{
            top: 5,
            right: 15,
            left: 5,
            bottom: 5,
          }}
          barGap={3}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="#edf1f3"
          />

          <XAxis
            type="number"
            tickFormatter={(value) => {
              const absolute = Math.abs(value);

              if (absolute >= 1_000_000_000) {
                return `${formatNumber(value / 1_000_000_000, 1)}B`;
              }

              if (absolute >= 1_000_000) {
                return `${formatNumber(value / 1_000_000, 1)}M`;
              }

              if (absolute >= 1_000) {
                return `${formatNumber(value / 1_000, 1)}K`;
              }

              return formatNumber(value);
            }}
            tick={{
              fill: "#64748b",
              fontSize: 11,
            }}
            axisLine={false}
            tickLine={false}
          />

          <YAxis
            type="category"
            dataKey="name"
            width={145}
            tick={{
              fill: "#475569",
              fontSize: 11,
            }}
            axisLine={false}
            tickLine={false}
          />

          <ChartTooltip
            formatter={(value, name) => [formatMoney(value, currency), name]}
          />

          <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} />

          <Bar
            name="Estimated Cost"
            dataKey="estimated_cost"
            fill="#176b3a"
            radius={[0, 4, 4, 0]}
            barSize={10}
          />

          <Bar
            name="Current Cost"
            dataKey="current_cost"
            fill="#95cf4d"
            radius={[0, 4, 4, 0]}
            barSize={10}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function CostCell({ value, source, currency }) {
  const fromActivities = source === "activities";

  return (
    <Tooltip
      title={
        fromActivities
          ? "Aggregated from activity costs"
          : "Direct milestone cost"
      }
    >
      <div className="pls-cost-value">
        <strong>{formatMoney(value, currency)}</strong>

        {fromActivities && (
          <span className="pls-cost-value__source">From activities</span>
        )}
      </div>
    </Tooltip>
  );
}

export const ProjectLotSummaryTab = ({
  lotId,
  onTabChange,
  onOpenLocation,
}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [showDataWarning, setShowDataWarning] = useState(true);

  const fetchSummary = useCallback(
    async (isRefresh = false) => {
      if (!lotId) {
        setData(null);
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      try {
        const response = await loadLotSummary(lotId);
        const payload = response?.data ?? response;

        setData(payload);

        if (isRefresh) {
          message.success("Lot summary refreshed");
        }
      } catch (err) {
        console.error("Failed to load lot summary:", err);

        setError("Unable to load the lot summary. Please try again.");

        if (!isRefresh) {
          setData(null);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [lotId],
  );

  useEffect(() => {
    if (!lotId) {
      setData(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      setData(null);
      setShowDataWarning(true);

      try {
        const response = await loadLotSummary(lotId);

        if (!cancelled) {
          setData(response?.data ?? response);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load lot summary:", err);

          setError("Unable to load the lot summary.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [lotId]);

  const lot = data?.lot;
  const financial = data?.financial;
  const scope = data?.scope;
  const locations = data?.locations;
  const milestones = data?.milestones;
  const activities = data?.activities;
  const progress = data?.progress;

  const currency = financial?.currency || lot?.currency || "TZS";

  const locationRows = locations?.recent_locations || EMPTY_ARRAY;

  const milestoneRows = useMemo(
    () => buildMilestoneRows(milestones, activities),
    [milestones, activities],
  );

  const scopeWarnings = useMemo(() => {
    if (!data) return [];

    const warnings = [];

    const activeFromRows = locationRows.filter(
      (item) => item.scope_status === "active",
    ).length;

    if (scope?.active_locations === 0 && activeFromRows > 0) {
      warnings.push(
        "The scope reports zero active locations, but recent location records include active-scope locations.",
      );
    }

    return warnings;
  }, [data, scope, locationRows]);

  const milestoneColumns = [
    {
      title: "#",
      key: "index",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Milestone",
      dataIndex: "name",
      key: "name",
      render: (value) => (
        <span className="pls-table__primary">{titleCase(value)}</span>
      ),
    },
    {
      title: "Locations",
      dataIndex: "locations_count",
      key: "locations_count",
      width: 90,
      align: "center",
    },
    {
      title: "Activities",
      dataIndex: "activities_count",
      key: "activities_count",
      width: 90,
      align: "center",
    },
    {
      title: "Planned Qty",
      dataIndex: "planned_quantity",
      key: "planned_quantity",
      width: 115,
      align: "right",
      render: (value) => formatNumber(value, 3),
    },
    {
      title: "Unit",
      dataIndex: "unit_of_measure",
      key: "unit_of_measure",
      width: 105,
      render: (value) => titleCase(value),
    },
    {
      title: "Estimated Cost",
      dataIndex: "estimated_cost",
      key: "estimated_cost",
      width: 160,
      align: "right",
      render: (value, record) => (
        <CostCell
          value={value}
          source={record.estimated_cost_source}
          currency={currency}
        />
      ),
    },
    {
      title: "Current Cost",
      dataIndex: "current_cost",
      key: "current_cost",
      width: 160,
      align: "right",
      render: (value, record) => (
        <CostCell
          value={value}
          source={record.current_cost_source}
          currency={currency}
        />
      ),
    },
  ];

  const locationColumns = [
    {
      title: "#",
      key: "index",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Location",
      key: "location",
      render: (_, record) => (
        <div className="pls-location-cell">
          <strong>{titleCase(record.administrative_unit?.name)}</strong>

          <small>{record.administrative_unit?.location_display || "—"}</small>
        </div>
      ),
    },
    {
      title: "Level",
      key: "level",
      width: 100,
      render: (_, record) => titleCase(record.administrative_unit?.level),
    },
    {
      title: "Status",
      key: "status",
      width: 105,
      render: (_, record) => (
        <StatusTag status={record.status} label={record.status_label} />
      ),
    },
    {
      title: "Scope",
      dataIndex: "scope_status",
      key: "scope_status",
      width: 95,
      render: (value) => (
        <Tag color={value === "active" ? "green" : "default"}>
          {titleCase(value)}
        </Tag>
      ),
    },
    {
      title: "Milestones",
      dataIndex: "milestones_count",
      key: "milestones_count",
      width: 100,
      align: "center",
    },
    {
      title: "Activities",
      dataIndex: "activities_count",
      key: "activities_count",
      width: 95,
      align: "center",
    },
    {
      title: "Estimated Cost",
      dataIndex: "estimated_cost",
      key: "estimated_cost",
      width: 155,
      align: "right",
      render: (value) => formatMoney(value, currency),
    },
    {
      title: "Current Cost",
      dataIndex: "current_cost",
      key: "current_cost",
      width: 155,
      align: "right",
      render: (value) => formatMoney(value, currency),
    },
  ];

  if (loading) {
    return (
      <div className="project-lot-summary">
        <Skeleton active paragraph={{ rows: 2 }} />

        <div className="pls-metrics">
          {Array.from({ length: 6 }).map((_, index) => (
            <MetricCard key={index} loading />
          ))}
        </div>

        <div className="pls-skeleton-grid">
          <Skeleton active paragraph={{ rows: 8 }} />

          <Skeleton active paragraph={{ rows: 8 }} />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="project-lot-summary">
        <Alert
          type="error"
          showIcon
          title="Unable to load lot summary"
          description={error}
          action={<Button onClick={() => fetchSummary()}>Retry</Button>}
        />
      </div>
    );
  }

  if (!data) {
    return <Empty description="No lot summary available" />;
  }

  const overBudget = Boolean(financial?.is_over_budget);

  const scenario = lot?.scenario;

  return (
    <div className="project-lot-summary">
      {/* Header */}
      <div className="pls-header">
        <div className="pls-header__main">
          <div className="pls-header__icon">
            <ApartmentOutlined />
          </div>

          <div className="pls-header__text">
            <div className="pls-header__eyebrow">PROJECT LOT SUMMARY</div>

            <h2>{titleCase(lot?.name)}</h2>

            <div className="pls-header__meta">
              <span>{String(lot?.code || "").toUpperCase()}</span>

              <span className="pls-header__separator">•</span>

              <span>Lot {lot?.sequence}</span>

              <span className="pls-header__separator">•</span>

              <StatusTag
                status={scenario?.status}
                label={scenario?.status_label}
              />

              {scenario?.is_baseline && (
                <Tag color="green">Baseline Scenario</Tag>
              )}
            </div>
          </div>
        </div>

        <Button
          icon={<ReloadOutlined />}
          loading={refreshing}
          onClick={() => fetchSummary(true)}
        >
          Refresh
        </Button>
      </div>

      {/* Project context */}
      <div className="pls-context">
        <div className="pls-context__item">
          <span>Project</span>

          <strong>
            {lot?.project?.code} — {titleCase(lot?.project?.name)}
          </strong>
        </div>

        <div className="pls-context__item">
          <span>Planning Scenario</span>

          <strong>
            {titleCase(scenario?.name)}

            <small>{scenario?.code}</small>
          </strong>
        </div>

        <div className="pls-context__item">
          <span>Project Category</span>

          <strong>{titleCase(lot?.project?.category?.name)}</strong>
        </div>

        <div className="pls-context__item">
          <span>Currency</span>
          <strong>{currency}</strong>
        </div>
      </div>

      {/* Alerts */}
      {!scenario?.is_baseline && (
        <Alert
          className="pls-alert"
          type="info"
          showIcon
          closable
          title="Non-baseline planning scenario"
          description="This lot belongs to a planning scenario that is not the approved project baseline. The figures represent this scenario's planning estimates."
        />
      )}

      {overBudget && (
        <Alert
          className="pls-alert"
          type="warning"
          showIcon
          closable
          title="Lot budget exceeded"
          description={`The estimated cost is ${formatMoney(
            Math.abs(toNumber(financial?.remaining_budget)),
            currency,
          )} above the allocated lot budget.`}
        />
      )}

      {showDataWarning && scopeWarnings.length > 0 && (
        <Alert
          className="pls-alert"
          type="warning"
          showIcon
          closable
          onClose={() => setShowDataWarning(false)}
          title="Location statistics require reconciliation"
          description={
            <div>
              {scopeWarnings.map((warning, index) => (
                <div key={index}>{warning}</div>
              ))}
            </div>
          }
        />
      )}

      {/* KPI cards */}
      <div className="pls-metrics">
        <MetricCard
          label="Total Locations"
          value={formatNumber(scope?.total_locations)}
          subtitle={`${formatNumber(scope?.active_locations)} active scope`}
          icon={<EnvironmentOutlined />}
        />

        <MetricCard
          label="Milestones"
          value={formatNumber(scope?.active_milestones)}
          subtitle={`${formatNumber(scope?.total_milestones)} total`}
          icon={<ApartmentOutlined />}
          tone="blue"
        />

        <MetricCard
          label="Activities"
          value={formatNumber(scope?.active_activities)}
          subtitle={`${formatNumber(scope?.total_cost_items)} cost items`}
          icon={<UnorderedListOutlined />}
          tone="purple"
        />

        <MetricCard
          label="Budget Limit"
          value={formatMoney(financial?.budget_limit, currency, true)}
          subtitle="Allocated lot budget"
          icon={<FundOutlined />}
          tone="gold"
        />

        <MetricCard
          label="Estimated Cost"
          value={formatMoney(financial?.estimated_cost, currency, true)}
          subtitle="Planning estimate"
          icon={<DollarCircleOutlined />}
          tone={overBudget ? "red" : "green"}
        />

        <MetricCard
          label="Current Cost"
          value={formatMoney(financial?.current_cost, currency, true)}
          subtitle="Current planning cost"
          icon={<RiseOutlined />}
          tone="blue"
        />
      </div>

      {/* Charts */}
      <div className="pls-grid pls-grid--charts">
        <SectionCard
          title="Location Status"
          subtitle="Distribution of lot locations"
          icon={<EnvironmentOutlined />}
        >
          <LocationStatusChart
            data={locations?.by_status}
            total={locations?.statistics?.total}
          />
        </SectionCard>

        <SectionCard
          title="Budget Utilization"
          subtitle="Estimated cost against allocated budget"
          icon={<FundOutlined />}
        >
          <BudgetUtilization financial={financial} currency={currency} />
        </SectionCard>

        <SectionCard
          title="Cost by Milestone"
          subtitle="Estimated and current milestone costs"
          icon={<BarChartOutlined />}
        >
          <MilestoneCostChart data={milestoneRows} currency={currency} />
        </SectionCard>
      </div>

      {/* Milestones and lot details */}
      <div className="pls-grid pls-grid--details">
        <SectionCard
          title="Milestones & Activities"
          subtitle="Planned quantities and cost estimates"
          icon={<UnorderedListOutlined />}
          extra={
            <span className="pls-count">
              {formatNumber(milestones?.statistics?.total)} Milestones
            </span>
          }
        >
          <div className="pls-table-wrap">
            <Table
              className="pls-table"
              rowKey="template_id"
              columns={milestoneColumns}
              dataSource={milestoneRows}
              pagination={false}
              size="small"
              scroll={{ x: 900 }}
              locale={{
                emptyText: "No milestones available",
              }}
            />
          </div>

          <div className="pls-activity-summary">
            <div className="pls-activity-summary__title">
              Activity Distribution
            </div>

            {(activities?.by_milestone || []).length ? (
              <div className="pls-activity-summary__items">
                {activities.by_milestone.map((item) => (
                  <div
                    className="pls-activity-summary__item"
                    key={item.milestone}
                  >
                    <span>{titleCase(item.milestone)}</span>

                    <strong>{formatNumber(item.count)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="No activities available"
              />
            )}
          </div>
        </SectionCard>

        <div className="pls-side-stack">
          <SectionCard
            title="Lot Information"
            icon={<InfoCircleOutlined />}
            className="pls-card--information"
          >
            <div className="pls-information">
              <InfoRow
                label="Lot Code"
                value={String(lot?.code || "").toUpperCase()}
                icon={<FileTextOutlined />}
              />

              <InfoRow
                label="Lot Name"
                value={titleCase(lot?.name)}
                icon={<ApartmentOutlined />}
              />

              <InfoRow
                label="Description"
                value={lot?.description || "Not provided"}
                icon={<InfoCircleOutlined />}
              />

              <InfoRow
                label="Sequence"
                value={lot?.sequence}
                icon={<UnorderedListOutlined />}
              />

              <InfoRow
                label="Budget Limit"
                value={formatMoney(financial?.budget_limit, currency)}
                icon={<FundOutlined />}
              />

              <InfoRow
                label="Estimated Cost"
                value={formatMoney(financial?.estimated_cost, currency)}
                icon={<DollarCircleOutlined />}
              />

              <InfoRow
                label="Current Cost"
                value={formatMoney(financial?.current_cost, currency)}
                icon={<RiseOutlined />}
              />

              <InfoRow
                label="Created At"
                value={formatDate(lot?.created_at, true)}
                icon={<CalendarOutlined />}
              />

              <InfoRow
                label="Updated At"
                value={formatDate(lot?.updated_at, true)}
                icon={<ClockCircleOutlined />}
              />
            </div>
          </SectionCard>
        </div>
      </div>

      {/* Recent locations */}
      <SectionCard
        title="Recent Locations"
        subtitle="Recently added locations assigned to this lot"
        icon={<EnvironmentOutlined />}
        extra={
          onTabChange && (
            <Button type="link" onClick={() => onTabChange("locations")}>
              View All Locations
            </Button>
          )
        }
      >
        <div className="pls-table-wrap">
          <Table
            className="pls-table"
            rowKey="id"
            columns={locationColumns}
            dataSource={locationRows}
            pagination={false}
            size="small"
            scroll={{ x: 1100 }}
            locale={{
              emptyText: "No locations available",
            }}
            onRow={(record) => ({
              onClick: () => onOpenLocation?.(record),
              style: {
                cursor: onOpenLocation ? "pointer" : "default",
              },
            })}
          />
        </div>
      </SectionCard>

      {/* Physical progress */}
      <div className="pls-progress-footer">
        <div className="pls-progress-footer__icon">
          <SafetyCertificateOutlined />
        </div>

        <div className="pls-progress-footer__content">
          <strong>Physical Implementation Progress</strong>

          {progress?.available &&
          progress?.percentage !== null &&
          progress?.percentage !== undefined ? (
            <div className="pls-progress-footer__available">
              <Progress
                percent={Math.min(
                  Math.max(toNumber(progress.percentage), 0),
                  100,
                )}
                strokeColor="#176b3a"
              />
            </div>
          ) : (
            <p>
              {progress?.message ||
                "Physical implementation progress is not yet available."}
            </p>
          )}
        </div>

        {!progress?.available && <Tag color="default">Not Available</Tag>}
      </div>
    </div>
  );
};
