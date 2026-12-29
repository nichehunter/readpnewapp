"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Progress,
  Row,
  Skeleton,
  Space,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  ApartmentOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  FundOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { loadProjectSummary } from "@/services/projectService";
import "@/styles/digital/project/projectsummarytab.scss";

const { Text } = Typography;
const COLORS = [
  "#176b3a",
  "#7bb73d",
  "#fcc626",
  "#94a3b8",
  "#3b82f6",
  "#f97316",
];
const number = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};
const money = (value, currency = "TZS", compact = false) => {
  const n = number(value);
  if (n === null) return "—";
  if (compact) {
    const abs = Math.abs(n);
    const [divisor, suffix] =
      abs >= 1e12
        ? [1e12, "T"]
        : abs >= 1e9
          ? [1e9, "B"]
          : abs >= 1e6
            ? [1e6, "M"]
            : abs >= 1e3
              ? [1e3, "K"]
              : [1, ""];
    return `${currency} ${(n / divisor).toLocaleString("en-TZ", { maximumFractionDigits: 2 })}${suffix}`;
  }
  return `${currency} ${n.toLocaleString("en-TZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const formatNumber = (value) => (number(value) ?? 0).toLocaleString("en-TZ");
const percent = (value) =>
  number(value) === null
    ? "—"
    : `${number(value).toLocaleString("en-TZ", { maximumFractionDigits: 2 })}%`;
const titleCase = (value) =>
  String(value ?? "").replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateText = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(date);
};
const statusColor = (status) =>
  ({
    approved: "green",
    active: "green",
    completed: "green",
    draft: "default",
    submitted: "blue",
    rejected: "red",
    on_hold: "orange",
    cancelled: "red",
    superseded: "default",
  })[status] || "default";
const chartMoney = (value) => {
  const n = number(value) ?? 0;
  return Math.abs(n) >= 1e9
    ? `${(n / 1e9).toFixed(1)}B`
    : Math.abs(n) >= 1e6
      ? `${(n / 1e6).toFixed(0)}M`
      : Math.abs(n) >= 1e3
        ? `${(n / 1e3).toFixed(0)}K`
        : `${n}`;
};

function StatCard({ icon, label, value, note, tone = "green" }) {
  return (
    <div className={`ps-stat ps-stat--${tone}`}>
      <span className="ps-stat__icon">{icon}</span>
      <div className="ps-stat__body">
        <span className="ps-stat__label">{label}</span>
        <strong title={value}>{value}</strong>
        {note && <small>{note}</small>}
      </div>
    </div>
  );
}

function Panel({ title, icon, extra, children, className = "" }) {
  return (
    <Card className={`ps-panel ${className}`} variant="borderless">
      <div className="ps-panel__header">
        <div className="ps-panel__heading">
          {icon && <span>{icon}</span>}
          <h3>{title}</h3>
        </div>
        {extra && <div className="ps-panel__extra">{extra}</div>}
      </div>
      {children}
    </Card>
  );
}

export const ProjectSummaryTab = ({
  projectId,
  id,
  onOpenScenarios,
  onOpenLots,
  onOpenBOQ,
}) => {
  const resolvedId = projectId || id;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchSummary = useCallback(
    async (isRefresh = false) => {
      if (!resolvedId) {
        setData(null);
        setError("Project ID is required.");
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const response = await loadProjectSummary(resolvedId);
        const payload = response?.data?.project ? response.data : response;
        if (!payload?.project)
          throw new Error("Project summary response is missing project data.");
        setData(payload);
      } catch (err) {
        setError(
          err?.response?.data?.detail ||
            err?.response?.data?.title ||
            err?.title ||
            "Unable to load project summary.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [resolvedId],
  );

  useEffect(() => {
    setData(null);
    fetchSummary();
  }, [fetchSummary]);

  const project = data?.project || {};
  const financial = data?.financial || {};
  const planning = data?.planning || {};
  const scope = data?.scope || {};
  const lots = data?.lots || {};
  const locations = data?.locations || {};
  const progress = data?.progress || {};
  const currency = financial.currency || project.currency || "TZS";

  const budgetData = useMemo(
    () =>
      (data?.charts?.budget_vs_estimated_by_lot || []).map((item) => ({
        name: titleCase(item.lot_name || item.lot_code),
        budget: number(item.budget_limit),
        estimated: number(item.estimated_cost) ?? 0,
      })),
    [data],
  );

  const locationData = useMemo(
    () =>
      (data?.charts?.location_status || locations.by_status || [])
        .filter((item) => (number(item.count) ?? 0) > 0)
        .map((item) => ({
          name: item.label || titleCase(item.status),
          value: number(item.count) ?? 0,
          percentage: number(item.percentage) ?? 0,
        })),
    [data, locations.by_status],
  );

  if (loading && !data) {
    return (
      <div className="project-summary">
        <Skeleton active paragraph={{ rows: 12 }} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="project-summary">
        <Alert
          type="error"
          showIcon
          closable
          title="Project summary unavailable"
          description={error || "No project data returned."}
          action={<Button onClick={() => fetchSummary()}>Retry</Button>}
        />
      </div>
    );
  }

  return (
    <div className="project-summary">
      <div className="ps-heading">
        <div className="ps-heading__main">
          <div className="ps-heading__eyebrow">PROJECT OVERVIEW</div>
          <div className="ps-heading__title">
            <h2>{titleCase(project.name)}</h2>
            <Tag color={statusColor(project.status)}>
              {project.status_label || titleCase(project.status)}
            </Tag>
          </div>
          <div className="ps-heading__meta">
            <span>{project.code}</span>
            <span className="ps-dot" />
            <span>{titleCase(project.category?.name || "Uncategorized")}</span>
            <span className="ps-dot" />
            <span>{project.currency || currency}</span>
          </div>
          {project.description && (
            <p className="ps-heading__description">{project.description}</p>
          )}
        </div>
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            loading={refreshing}
            onClick={() => fetchSummary(true)}
          >
            Refresh
          </Button>
        </Space>
      </div>

      {error && (
        <Alert
          className="ps-inline-alert"
          type="warning"
          showIcon
          title="Refresh failed; showing previously loaded data"
          description={error}
          closable
        />
      )}
      {!planning.has_baseline && (
        <Alert
          className="ps-inline-alert"
          type="info"
          showIcon
          closable
          title="No approved baseline scenario"
          description="Planning cost and scope indicators will appear once a scenario is approved as the baseline."
        />
      )}

      <div className="ps-kpis">
        <StatCard
          icon={<WalletOutlined />}
          label="Project Budget"
          value={money(
            financial.project_estimated_budget ?? project.estimated_budget,
            currency,
            true,
          )}
          note="Initial project estimate"
        />
        <StatCard
          icon={<DollarOutlined />}
          label="Baseline Estimated Cost"
          value={money(financial.estimated_cost, currency, true)}
          note={
            planning.has_baseline
              ? "Approved planning baseline"
              : "Awaiting baseline"
          }
        />
        <StatCard
          icon={<FundOutlined />}
          label="Remaining Budget"
          value={money(financial.remaining_budget, currency, true)}
          tone={financial.is_over_budget ? "red" : "green"}
          note="Baseline budget less estimated cost"
        />
        <StatCard
          icon={<RiseOutlined />}
          label="Budget Utilization"
          value={percent(financial.utilization_percentage)}
          tone={financial.is_over_budget ? "red" : "green"}
          note="Estimated / baseline budget"
        />
        <StatCard
          icon={<EnvironmentOutlined />}
          label="Lots / Locations"
          value={`${formatNumber(lots.total)} / ${formatNumber(locations.total)}`}
          note="Approved baseline scope"
        />
      </div>

      <div className="ps-main-grid">
        <div className="ps-main-grid__content">
          <div className="ps-charts">
            <Panel
              title="Budget vs Estimated Cost by Lot"
              icon={<FundOutlined />}
              extra={
                onOpenBOQ && (
                  <Button type="link" onClick={onOpenBOQ}>
                    View BOQ
                  </Button>
                )
              }
            >
              {budgetData.length ? (
                <div className="ps-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={budgetData}
                      margin={{ top: 12, right: 10, left: 2, bottom: 8 }}
                      barGap={3}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#edf0f3"
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        interval={0}
                        angle={budgetData.length > 6 ? -25 : 0}
                        textAnchor={budgetData.length > 6 ? "end" : "middle"}
                        height={budgetData.length > 6 ? 55 : 32}
                      />
                      <YAxis
                        tickFormatter={chartMoney}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        width={52}
                      />
                      <ChartTooltip
                        formatter={(value, name) => [
                          money(value, currency),
                          name,
                        ]}
                        contentStyle={{
                          borderRadius: 8,
                          borderColor: "#e8edf0",
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="budget"
                        name="Budget Limit"
                        fill="#176b3a"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={30}
                      />
                      <Bar
                        dataKey="estimated"
                        name="Estimated Cost"
                        fill="#7bb73d"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={30}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No baseline lot costs available"
                />
              )}
            </Panel>

            <Panel title="Location Status" icon={<EnvironmentOutlined />}>
              {locationData.length ? (
                <div className="ps-location-chart">
                  <div className="ps-donut">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={locationData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="63%"
                          outerRadius="85%"
                          paddingAngle={2}
                          stroke="none"
                        >
                          {locationData.map((entry, index) => (
                            <Cell
                              key={entry.name}
                              fill={
                                entry.name.toLowerCase() === "completed"
                                  ? "#176b3a"
                                  : entry.name.toLowerCase() === "active"
                                    ? "#7bb73d"
                                    : entry.name.toLowerCase() === "planned"
                                      ? "#fcc626"
                                      : COLORS[index % COLORS.length]
                              }
                            />
                          ))}
                        </Pie>
                        <ChartTooltip
                          formatter={(value, name) => [
                            `${formatNumber(value)} locations`,
                            name,
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="ps-donut__center">
                      <strong>{formatNumber(locations.total)}</strong>
                      <small>Locations</small>
                    </div>
                  </div>
                  <div className="ps-legend">
                    {locationData.map((entry, index) => (
                      <div className="ps-legend__item" key={entry.name}>
                        <span
                          className="ps-legend__swatch"
                          style={{
                            background:
                              entry.name.toLowerCase() === "completed"
                                ? "#176b3a"
                                : entry.name.toLowerCase() === "active"
                                  ? "#7bb73d"
                                  : entry.name.toLowerCase() === "planned"
                                    ? "#fcc626"
                                    : COLORS[index % COLORS.length],
                          }}
                        />
                        <span>{entry.name}</span>
                        <strong>
                          {entry.value}{" "}
                          <small>({percent(entry.percentage)})</small>
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No baseline locations available"
                />
              )}
            </Panel>
          </div>

          <div className="ps-info-row">
            <Panel title="Implementation Progress" icon={<RiseOutlined />}>
              {progress.available && number(progress.percentage) !== null ? (
                <div className="ps-progress">
                  <strong>{percent(progress.percentage)}</strong>
                  <Progress
                    percent={Math.max(
                      0,
                      Math.min(100, number(progress.percentage)),
                    )}
                    showInfo={false}
                    strokeColor="#7bb73d"
                  />
                  <small>
                    {progress.measurement?.replaceAll("_", " ") ||
                      "Physical completion"}
                  </small>
                </div>
              ) : (
                <div className="ps-unavailable">
                  <InfoCircleOutlined />
                  <strong>Not yet available</strong>
                  <span>
                    Physical progress will be shown when verified implementation
                    data is available.
                  </span>
                </div>
              )}
            </Panel>
            <Panel
              title="Planning Scenarios"
              icon={<ApartmentOutlined />}
              extra={
                onOpenScenarios && (
                  <Button type="link" onClick={onOpenScenarios}>
                    View scenarios
                  </Button>
                )
              }
            >
              <div className="ps-scenario-summary">
                <div>
                  <strong>{formatNumber(planning.statistics?.total)}</strong>
                  <span>Total scenarios</span>
                </div>
                <div>
                  <strong>{planning.has_baseline ? 1 : 0}</strong>
                  <span>Approved baseline</span>
                </div>
                <div>
                  <strong>
                    {formatNumber(planning.statistics?.alternatives)}
                  </strong>
                  <span>Alternatives</span>
                </div>
              </div>
              <div className="ps-baseline-line">
                {planning.has_baseline ? (
                  <>
                    <CheckCircleOutlined />
                    <span>
                      Baseline: <strong>{planning.baseline?.code}</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <ClockCircleOutlined />
                    <span>Awaiting approved baseline</span>
                  </>
                )}
              </div>
            </Panel>
          </div>

          <div className="ps-bottom-grid">
            <Panel
              title="Lots Overview"
              icon={<ApartmentOutlined />}
              extra={
                onOpenLots && (
                  <Button type="link" onClick={onOpenLots}>
                    View lots
                  </Button>
                )
              }
            >
              <div className="ps-lot-stats">
                <div>
                  <strong>{formatNumber(lots.total)}</strong>
                  <span>Total lots</span>
                </div>
                <div className="is-success">
                  <strong>{formatNumber(lots.within_budget)}</strong>
                  <span>Within budget</span>
                </div>
                <div className="is-danger">
                  <strong>{formatNumber(lots.over_budget)}</strong>
                  <span>Over budget</span>
                </div>
              </div>
              <div className="ps-lot-list">
                {(lots.items || []).slice(0, 5).map((lot) => (
                  <div className="ps-lot-list__row" key={lot.id}>
                    <div>
                      <strong>{titleCase(lot.name)}</strong>
                      <small>
                        {formatNumber(lot.total_locations)} locations
                      </small>
                    </div>
                    <span className={lot.is_over_budget ? "is-danger" : ""}>
                      {percent(lot.utilization_percentage)}
                    </span>
                  </div>
                ))}
                {!(lots.items || []).length && (
                  <Text type="secondary">No lots in approved baseline</Text>
                )}
              </div>
            </Panel>
            <Panel title="Key Cost Indicators" icon={<DollarOutlined />}>
              <div className="ps-cost-list">
                <div>
                  <span>Baseline budget</span>
                  <strong>{money(financial.budget_limit, currency)}</strong>
                </div>
                <div>
                  <span>Estimated cost</span>
                  <strong>{money(financial.estimated_cost, currency)}</strong>
                </div>
                <div>
                  <span>Planning current cost</span>
                  <strong>{money(financial.current_cost, currency)}</strong>
                </div>
                <div>
                  <span>Remaining budget</span>
                  <strong>{money(financial.remaining_budget, currency)}</strong>
                </div>
                <div>
                  <span>Actual expenditure</span>
                  <strong>
                    {financial.actual_expenditure_available
                      ? money(financial.actual_expenditure, currency)
                      : "Not available"}
                  </strong>
                </div>
              </div>
            </Panel>
            <Panel
              title="Recent Scenarios"
              icon={<ClockCircleOutlined />}
              extra={
                onOpenScenarios && (
                  <Button type="link" onClick={onOpenScenarios}>
                    View all
                  </Button>
                )
              }
            >
              <div className="ps-recent-list">
                {(planning.recent_scenarios || []).map((scenario) => (
                  <div className="ps-recent-list__row" key={scenario.id}>
                    <div>
                      <strong title={scenario.code}>{scenario.code}</strong>
                      <small>
                        {titleCase(scenario.name)} ·{" "}
                        {dateText(scenario.created_at)}
                      </small>
                    </div>
                    <div>
                      <Tag color={statusColor(scenario.status)}>
                        {scenario.status_label || titleCase(scenario.status)}
                      </Tag>
                      {scenario.is_baseline && (
                        <span className="ps-baseline-tag">Baseline</span>
                      )}
                    </div>
                  </div>
                ))}
                {!(planning.recent_scenarios || []).length && (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No scenarios yet"
                  />
                )}
              </div>
            </Panel>
          </div>
        </div>

        <aside className="ps-main-grid__aside">
          <Panel title="Project Details" icon={<FileTextOutlined />}>
            <div className="ps-detail-list">
              <div>
                <span>Project code</span>
                <strong>{project.code || "—"}</strong>
              </div>
              <div>
                <span>Category</span>
                <strong>{titleCase(project.category?.name || "—")}</strong>
              </div>
              <div>
                <span>Status</span>
                <Tag color={statusColor(project.status)}>
                  {project.status_label || titleCase(project.status)}
                </Tag>
              </div>
              <div>
                <span>Current stage</span>
                <strong>{project.current_stage?.name || "Not assigned"}</strong>
              </div>
              <div>
                <span>Currency</span>
                <strong>{project.currency || "—"}</strong>
              </div>
              <div>
                <span>Planned start</span>
                <strong>{dateText(project.dates?.planned_start_date)}</strong>
              </div>
              <div>
                <span>Planned end</span>
                <strong>{dateText(project.dates?.planned_end_date)}</strong>
              </div>
              <div>
                <span>Actual start</span>
                <strong>{dateText(project.dates?.actual_start_date)}</strong>
              </div>
              <div>
                <span>Actual end</span>
                <strong>{dateText(project.dates?.actual_end_date)}</strong>
              </div>
              <div>
                <span>Created</span>
                <strong>{dateText(project.created_at)}</strong>
              </div>
              <div>
                <span>Last updated</span>
                <strong>{dateText(project.updated_at)}</strong>
              </div>
            </div>
          </Panel>
          <Panel title="Planning Scope" icon={<EnvironmentOutlined />}>
            <div className="ps-scope-grid">
              <div>
                <strong>{formatNumber(scope.total_candidates)}</strong>
                <span>Candidates</span>
              </div>
              <div>
                <strong>{formatNumber(scope.selected_candidates)}</strong>
                <span>Selected</span>
              </div>
              <div>
                <strong>{formatNumber(scope.pending_candidates)}</strong>
                <span>Pending</span>
              </div>
              <div>
                <strong>{formatNumber(scope.excluded_candidates)}</strong>
                <span>Excluded</span>
              </div>
            </div>
            <div className="ps-scope-foot">
              <span>Target levels</span>
              <strong>
                {(locations.by_level || [])
                  .map((level) => `${titleCase(level.level)} (${level.count})`)
                  .join(", ") || "—"}
              </strong>
            </div>
          </Panel>
          <Panel title="Baseline Approval" icon={<SafetyCertificateOutlined />}>
            {planning.baseline ? (
              <div className="ps-approval">
                <Tag color="green">Approved baseline</Tag>
                <strong>{titleCase(planning.baseline.name)}</strong>
                <small>{planning.baseline.code}</small>
                <div>
                  <span>Approved on</span>
                  <strong>{dateText(planning.baseline.approved_at)}</strong>
                </div>
                <div>
                  <span>Approved by</span>
                  <strong>
                    {planning.baseline.approved_by?.name &&
                    planning.baseline.approved_by.name !== "None None"
                      ? planning.baseline.approved_by.name
                      : planning.baseline.approved_by?.email || "—"}
                  </strong>
                </div>
              </div>
            ) : (
              <Text type="secondary">No approved baseline yet.</Text>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
};
