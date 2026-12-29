"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Progress,
  Select,
  Skeleton,
  Tag,
  Tooltip,
} from "antd";
import {
  ApartmentOutlined,
  ArrowRightOutlined,
  BankOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ClusterOutlined,
  DollarOutlined,
  EnvironmentOutlined,
  FundProjectionScreenOutlined,
  InfoCircleOutlined,
  ProjectOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
} from "recharts";
import dynamic from "next/dynamic";
import { loadBoundarySummary } from "@/services/boundaryService"; // adjust to your service path
import "@/styles/digital/boundary/boundarysummary.scss";

const BoundaryMap = dynamic(() => import("./Map"), {
  ssr: false,
  loading: () => (
    <Skeleton.Node active style={{ width: "100%", height: 260 }} />
  ),
});
const COLORS = {
  green: "#7bb73d",
  dark: "#176b3a",
  gold: "#fcc626",
  red: "#e45d58",
  gray: "#dce5dc",
  text: "#172033",
};
const number = (v, digits = 0) =>
  Number(v || 0).toLocaleString("en-TZ", { maximumFractionDigits: digits });
const money = (v) => {
  const n = Number(v || 0);
  if (Math.abs(n) >= 1e12) return `${number(n / 1e12, 2)} T`;
  if (Math.abs(n) >= 1e9) return `${number(n / 1e9, 2)} B`;
  if (Math.abs(n) >= 1e6) return `${number(n / 1e6, 2)} M`;
  return number(n, 2);
};
const titleCase = (v) =>
  String(v || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
const percent = (v) => Math.max(0, Math.min(100, Number(v) || 0));
const fmtDate = (v) =>
  v
    ? new Date(`${v}T00:00:00`).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

function Panel({ title, icon, extra, children, className = "" }) {
  return (
    <section className={`bs-panel ${className}`}>
      <header className="bs-panel__header">
        <h3>
          {icon}
          <span>{title}</span>
        </h3>
        {extra}
      </header>
      <div className="bs-panel__body">{children}</div>
    </section>
  );
}
function StatCard({ label, value, hint, icon, tone = "green" }) {
  return (
    <div className={`bs-stat bs-stat--${tone}`}>
      <span className="bs-stat__icon">{icon}</span>
      <strong>{value}</strong>
      <span className="bs-stat__label">{label}</span>
      {hint && <small>{hint}</small>}
    </div>
  );
}
function Meter({ value, color = COLORS.green }) {
  return (
    <div className="bs-meter">
      <Progress
        percent={percent(value)}
        showInfo={false}
        strokeColor={color}
        railColor="#edf1ed"
        size="small"
      />
      <span>{number(value, 1)}%</span>
    </div>
  );
}
function CoverageChart({ coverage }) {
  const data = [
    {
      name: "Served",
      value: Number(coverage?.served || 0),
      color: COLORS.green,
    },
    {
      name: "Partially served",
      value: Number(coverage?.partial || 0),
      color: COLORS.gold,
    },
    {
      name: "Not served",
      value:
        Number(coverage?.not_served || 0) +
        Number(coverage?.assumed_not_served || 0),
      color: COLORS.red,
    },
  ];
  const total = Number(coverage?.total_locations || 0);
  return (
    <div className="bs-coverage">
      <div className="bs-donut">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={
                total
                  ? data
                  : [{ name: "No data", value: 1, color: COLORS.gray }]
              }
              dataKey="value"
              innerRadius={66}
              outerRadius={93}
              paddingAngle={2}
              stroke="none"
            >
              {(total ? data : [{ color: COLORS.gray }]).map((item, i) => (
                <Cell key={i} fill={item.color} />
              ))}
            </Pie>
            <ChartTooltip formatter={(v) => number(v)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="bs-donut__center">
          <strong>{number(total)}</strong>
          <small>Locations</small>
        </div>
      </div>
      <div className="bs-coverage__legend">
        {data.map((item) => (
          <div key={item.name}>
            <span
              className="bs-legend-dot"
              style={{ background: item.color }}
            />
            <span>{item.name}</span>
            <strong>
              {number(item.value)}{" "}
              <small>
                ({total ? number((item.value / total) * 100, 1) : 0}%)
              </small>
            </strong>
          </div>
        ))}
      </div>
      <div className="bs-coverage__footer">
        <span>
          Assessment: <b>{titleCase(coverage?.assessment_level || "—")}</b>
        </span>
        <span>
          Planned project locations:{" "}
          <b>{number(coverage?.planned_project_locations)}</b>
        </span>
      </div>
    </div>
  );
}
function ProjectStatusChart({ items = [] }) {
  const colors = {
    draft: "#a7b3a5",
    active: COLORS.green,
    on_hold: COLORS.gold,
    completed: COLORS.dark,
    cancelled: COLORS.red,
  };
  return (
    <div className="bs-chart">
      <ResponsiveContainer width="100%" height={245}>
        <BarChart
          data={items}
          margin={{ top: 12, right: 8, left: -20, bottom: 5 }}
        >
          <CartesianGrid vertical={false} stroke="#edf1ed" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <ChartTooltip
            formatter={(v) => number(v)}
            cursor={{ fill: "#f5f9f2" }}
          />
          <Bar
            dataKey="count"
            maxBarSize={48}
            radius={[5, 5, 0, 0]}
            label={{ position: "top", fill: COLORS.text, fontWeight: 600 }}
          >
            {items.map((item, i) => (
              <Cell key={i} fill={colors[item.status] || COLORS.green} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function BoundarySummaryTab({ boundaryId }) {
  const [categoryId, setCategoryId] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Reset the filter when switching to another administrative unit.
  useEffect(() => {
    setCategoryId(null);
    setSummary(null);
  }, [boundaryId]);

  useEffect(() => {
    if (boundaryId === undefined || boundaryId === null || boundaryId === "") {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    loadBoundarySummary({ boundaryId, categoryId })
      .then((payload) => {
        if (!cancelled) setSummary(mockData);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err?.response?.data?.detail ||
              err?.message ||
              "Unable to load summary",
          );
          setSummary(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [boundaryId, categoryId, reloadKey]);

  const filters = summary?.filters || {};
  const stats = summary?.statistics || {};
  const administration = stats.administration || {};
  const projects = stats.projects || {};
  const planning = stats.planning || {};
  const investment = stats.investment || {};
  const construction = stats.construction || {};
  const coverage = summary?.coverage || {};
  const milestones = summary?.milestones || {};
  const unit = summary?.unit || {};
  const children = summary?.children_preview || {};
  const categories = useMemo(
    () => [
      { value: "all", label: "All Categories" },
      ...(filters.available_categories || []).map((item) => ({
        value: String(item.id),
        label: item.label || titleCase(item.name),
      })),
    ],
    [filters.available_categories],
  );
  const selectedCategoryLabel =
    coverage?.selected_category?.label ||
    coverage?.selected_category?.name ||
    "All Categories";

  if (!boundaryId) return <Empty description="Select an administrative unit" />;
  if (loading && !summary)
    return (
      <div className="bs-loading">
        <Skeleton active paragraph={{ rows: 3 }} />
        <div className="bs-loading__grid">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton.Node
              key={i}
              active
              style={{ width: "100%", height: 112 }}
            />
          ))}
        </div>
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  if (error && !summary)
    return (
      <Alert
        type="error"
        showIcon
        message="Unable to load boundary summary"
        description={error}
        action={
          <Button onClick={() => setReloadKey((k) => k + 1)}>Retry</Button>
        }
      />
    );

  return (
    <div className="boundary-summary">
      <div className="bs-heading">
        <div className="bs-heading__identity">
          <div className="bs-heading__symbol">
            <EnvironmentOutlined />
          </div>
          <div>
            <div className="bs-heading__title">
              <h2>
                {unit.display_name ||
                  titleCase(unit.name) ||
                  "Administrative Unit"}
              </h2>
              <Tag color={unit.is_active ? "success" : "default"}>
                {unit.is_active ? "Active" : "Inactive"}
              </Tag>
            </div>
            <p>Administrative Unit · {titleCase(unit.level?.name)}</p>
            <div className="bs-heading__facts">
              <span>
                ID <b>{unit.id ?? "—"}</b>
              </span>
              <span>
                Area{" "}
                <b>
                  {unit.area_sq_km == null
                    ? "—"
                    : `${number(unit.area_sq_km, 2)} km²`}
                </b>
              </span>
              <span>
                Active units <b>{number(administration.active_descendants)}</b>
              </span>
              <span>
                Inactive units{" "}
                <b>{number(administration.inactive_descendants)}</b>
              </span>
            </div>
          </div>
        </div>
        <Button
          icon={<ReloadOutlined />}
          loading={loading}
          onClick={() => setReloadKey((k) => k + 1)}
        >
          Refresh
        </Button>
      </div>

      <div className="bs-filterbar">
        <div className="bs-filterbar__label">
          <ClusterOutlined />
          <strong>Project Category</strong>
          <Tooltip title="Filter projects, coverage, planning and construction statistics by category">
            <InfoCircleOutlined />
          </Tooltip>
        </div>
        <Select
          className="bs-filterbar__select"
          value={categoryId == null ? "all" : String(categoryId)}
          options={categories}
          onChange={(value) => setCategoryId(value === "all" ? null : value)}
          disabled={loading}
        />
        <div className="bs-filterbar__chips">
          {(filters.available_categories || []).map((item) => (
            <button
              type="button"
              key={item.id}
              className={
                String(categoryId ?? filters.project_category ?? "") ===
                String(item.id)
                  ? "is-active"
                  : ""
              }
              onClick={() => setCategoryId(String(item.id))}
              disabled={loading}
            >
              {item.label || titleCase(item.name)}
            </button>
          ))}
        </div>
        {loading && <span className="bs-filterbar__updating">Updating…</span>}
      </div>
      {error && (
        <Alert
          type="warning"
          showIcon
          message={error}
          closable
          className="bs-alert"
        />
      )}

      <div className="bs-stats-grid">
        <StatCard
          icon={<ApartmentOutlined />}
          label="Administrative Units"
          value={number(administration.total_descendants)}
          hint="All descendant levels"
        />
        <StatCard
          icon={<EnvironmentOutlined />}
          label={administration.immediate_children?.label || "Child Units"}
          value={number(administration.immediate_children?.count)}
          hint="Immediate children"
        />
        <StatCard
          icon={<ProjectOutlined />}
          label="Projects"
          value={number(projects.total)}
          hint={`${number(projects.active)} active`}
          tone="gold"
        />
        <StatCard
          icon={<FundProjectionScreenOutlined />}
          label="Planning Scenarios"
          value={number(planning.total_scenarios)}
          hint={`${number(planning.approved)} approved`}
        />
        <StatCard
          icon={<CheckCircleOutlined />}
          label="Assessed Locations"
          value={number(coverage.total_locations)}
          hint={titleCase(coverage.assessment_level)}
          tone="gold"
        />
        <StatCard
          icon={<DollarOutlined />}
          label="Project Budgets"
          value={`${investment.currency || "TZS"} ${money(investment.total_project_budget)}`}
          hint="Associated project budgets"
        />
      </div>

      <div className="bs-grid bs-grid--three">
        <Panel
          title={`Service Coverage · ${titleCase(selectedCategoryLabel)}`}
          icon={<ThunderboltOutlined />}
        >
          <CoverageChart coverage={coverage} />
        </Panel>
        <Panel title="Projects by Status" icon={<ProjectOutlined />}>
          <ProjectStatusChart items={summary?.project_status_chart || []} />
        </Panel>
        <Panel title="Administrative Map" icon={<EnvironmentOutlined />}>
          <BoundaryMap map={summary?.map} />
        </Panel>
      </div>

      <div className="bs-grid bs-grid--three bs-grid--details">
        <Panel
          title="Planning Overview"
          icon={<FundProjectionScreenOutlined />}
        >
          <div className="bs-mini-stats">
            <div>
              <strong>{number(planning.total_scenarios)}</strong>
              <span>Scenarios</span>
            </div>
            <div>
              <strong>{number(planning.approved)}</strong>
              <span>Approved</span>
            </div>
            <div>
              <strong>{number(planning.submitted)}</strong>
              <span>Submitted</span>
            </div>
            <div>
              <strong>{number(planning.baseline)}</strong>
              <span>Baselines</span>
            </div>
          </div>
          <div className="bs-substats">
            <span>
              Candidate Areas <b>{number(planning.total_candidate_areas)}</b>
            </span>
            <span>
              Selected Areas <b>{number(planning.selected_candidate_areas)}</b>
            </span>
            <span>
              Lots <b>{number(planning.total_lots)}</b>
            </span>
            <span>
              Lot Locations <b>{number(planning.total_lot_locations)}</b>
            </span>
          </div>
        </Panel>
        <Panel title="Investment Summary" icon={<BankOutlined />}>
          <div className="bs-investment">
            <div>
              <span>Total Project Budget</span>
              <strong>
                {investment.currency || "TZS"}{" "}
                {money(investment.total_project_budget)}
              </strong>
            </div>
            <div>
              <span>Estimated Cost</span>
              <strong>
                {investment.currency || "TZS"}{" "}
                {money(investment.total_estimated_cost)}
              </strong>
            </div>
            <div>
              <span>Current Cost</span>
              <strong>
                {investment.currency || "TZS"}{" "}
                {money(investment.total_current_cost)}
              </strong>
            </div>
          </div>
        </Panel>
        <Panel title="Construction Overview" icon={<ToolOutlined />}>
          <div className="bs-mini-stats">
            <div>
              <strong>
                {number(construction.total_projects_under_construction)}
              </strong>
              <span>Projects</span>
            </div>
            <div>
              <strong>{number(construction.total_active_lots)}</strong>
              <span>Active Lots</span>
            </div>
            <div>
              <strong>{number(construction.total_completed_locations)}</strong>
              <span>Completed</span>
            </div>
            <div>
              <strong>
                {number(construction.total_locations_in_progress)}
              </strong>
              <span>In Progress</span>
            </div>
          </div>
          <div className="bs-substats">
            <span>
              Planned Locations{" "}
              <b>{number(construction.total_planned_locations)}</b>
            </span>
            <span>
              Not Started{" "}
              <b>{number(construction.total_locations_not_started)}</b>
            </span>
            <span>
              Completed Milestones{" "}
              <b>{number(construction.completed_milestone_instances)}</b>
            </span>
            <span>
              Milestone Instances{" "}
              <b>{number(construction.total_milestone_instances)}</b>
            </span>
          </div>
        </Panel>
      </div>

      <Panel
        title={`Milestones Built · ${titleCase(milestones.project_category?.label || milestones.project_category?.name || selectedCategoryLabel)}`}
        icon={<ToolOutlined />}
        extra={
          <span className="bs-progress-pill">
            Overall progress:{" "}
            {number(milestones.overall_progress_percentage, 1)}%
          </span>
        }
        className="bs-milestones"
      >
        {(milestones.items || []).length ? (
          <div className="bs-table-wrap">
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Milestone</th>
                  <th>Unit</th>
                  <th className="bs-num">Planned</th>
                  <th className="bs-num">Completed</th>
                  <th className="bs-num">Remaining</th>
                  <th>Progress</th>
                  <th className="bs-num">Instances</th>
                </tr>
              </thead>
              <tbody>
                {milestones.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td>{item.unit_of_measure || "—"}</td>
                    <td className="bs-num">
                      {number(item.planned_quantity, 3)}
                    </td>
                    <td className="bs-num bs-success">
                      {number(item.completed_quantity, 3)}
                    </td>
                    <td className="bs-num">
                      {number(item.remaining_quantity, 3)}
                    </td>
                    <td className="bs-progress-cell">
                      <Meter value={item.completion_percentage} />
                    </td>
                    <td className="bs-num">
                      {number(item.completed_instances)} /{" "}
                      {number(item.milestone_instances)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty description="No milestones for this category" />
        )}
      </Panel>

      <div className="bs-grid bs-grid--bottom">
        <Panel
          title="Recent Projects"
          icon={<ProjectOutlined />}
          extra={
            <span className="bs-muted">
              {number(summary?.recent_projects?.length)} shown
            </span>
          }
        >
          <div className="bs-table-wrap">
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Project</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th className="bs-num">Budget</th>
                  <th>Planned Start</th>
                </tr>
              </thead>
              <tbody>
                {(summary?.recent_projects || []).map((p) => (
                  <tr key={p.id}>
                    <td className="bs-code">{p.code}</td>
                    <td>
                      <strong>{titleCase(p.name)}</strong>
                    </td>
                    <td>{titleCase(p.category?.name)}</td>
                    <td>
                      <Tag
                        color={
                          p.status === "completed"
                            ? "success"
                            : p.status === "active"
                              ? "green"
                              : p.status === "on_hold"
                                ? "gold"
                                : "default"
                        }
                      >
                        {titleCase(p.status)}
                      </Tag>
                    </td>
                    <td className="bs-num">
                      {p.currency || "TZS"} {money(p.estimated_budget)}
                    </td>
                    <td>{fmtDate(p.planned_start_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!summary?.recent_projects?.length && (
              <Empty description="No recent projects" />
            )}
          </div>
        </Panel>
        <Panel
          title={`${children.level?.label || "Child Units"} (${number(children.total)})`}
          icon={<EnvironmentOutlined />}
        >
          <div className="bs-table-wrap">
            <table className="bs-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th className="bs-num">Units</th>
                  <th className="bs-num">Locations</th>
                  <th className="bs-num">Projects</th>
                  <th>Served</th>
                </tr>
              </thead>
              <tbody>
                {(children.results || []).map((c) => (
                  <tr key={c.id}>
                    <td>
                      <strong className="bs-success">
                        {c.display_name || titleCase(c.name)}
                      </strong>
                    </td>
                    <td className="bs-num">{number(c.total_descendants)}</td>
                    <td className="bs-num">{number(c.assessment_locations)}</td>
                    <td className="bs-num">{number(c.projects_count)}</td>
                    <td>
                      <Meter value={c.served_percentage} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!children.results?.length && (
              <Empty description="No child units at this level" />
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Administrative Hierarchy" icon={<ApartmentOutlined />}>
        <div className="bs-levels">
          {(administration.by_level || []).map((item) => (
            <div key={item.level}>
              <span>{item.label || titleCase(item.level)}</span>
              <strong>{number(item.count)}</strong>
            </div>
          ))}
        </div>
      </Panel>
      <footer className="bs-footer">
        <InfoCircleOutlined /> Statistics are scoped to this administrative unit
        and its descendants. Financial totals represent associated project
        budgets, not necessarily geographically allocated expenditure.
      </footer>
    </div>
  );
}

const mockData = {
  unit: {
    id: 1001,
    name: "mwanza",
    display_name: "Mwanza Region",
    level: {
      id: 1,
      name: "region",
      rank: 1,
    },
    parent: null,
    ancestor_ids: [],
    is_active: true,
    has_geometry: true,
    area_sq_km: 16642.6,
  },
  filters: {
    project_category: 10,
    available_categories: [
      {
        id: 10,
        name: "electricity",
        label: "Electricity",
      },
      {
        id: 11,
        name: "water",
        label: "Water",
      },
      {
        id: 12,
        name: "roads",
        label: "Roads",
      },
      {
        id: 13,
        name: "telecommunications",
        label: "Telecommunications",
      },
    ],
  },
  statistics: {
    administration: {
      immediate_children: {
        level: "district",
        label: "Districts",
        count: 7,
      },
      total_descendants: 8642,
      active_descendants: 8590,
      inactive_descendants: 52,
      by_level: [
        {
          level: "district",
          label: "Districts",
          count: 7,
        },
        {
          level: "council",
          label: "Councils",
          count: 8,
        },
        {
          level: "constituency",
          label: "Constituencies",
          count: 10,
        },
        {
          level: "division",
          label: "Divisions",
          count: 35,
        },
        {
          level: "ward",
          label: "Wards",
          count: 180,
        },
        {
          level: "village",
          label: "Villages",
          count: 620,
        },
        {
          level: "street",
          label: "Streets",
          count: 210,
        },
        {
          level: "hamlet",
          label: "Hamlets",
          count: 7572,
        },
      ],
    },
    projects: {
      total: 8,
      draft: 1,
      active: 4,
      on_hold: 1,
      completed: 2,
      cancelled: 0,
    },
    planning: {
      total_scenarios: 16,
      draft: 4,
      submitted: 3,
      approved: 7,
      rejected: 0,
      superseded: 2,
      baseline: 2,
      total_candidate_areas: 520,
      selected_candidate_areas: 410,
      total_lots: 38,
      total_lot_locations: 410,
    },
    investment: {
      currency: "TZS",
      total_project_budget: "98500000000.00",
      total_estimated_cost: "82400000000.00",
      total_current_cost: "85200000000.00",
    },
    construction: {
      total_projects_under_construction: 4,
      total_active_lots: 25,
      total_planned_locations: 1260,
      total_locations_in_progress: 780,
      total_completed_locations: 320,
      total_locations_not_started: 160,
      total_milestone_types: 4,
      total_milestone_instances: 2840,
      completed_milestone_instances: 1740,
      in_progress_milestone_instances: 720,
      not_started_milestone_instances: 380,
    },
  },
  coverage: {
    selected_category: {
      id: 10,
      name: "electricity",
      label: "Electricity",
    },
    assessment_level: "hamlet",
    total_locations: 7572,
    served: 3650,
    partial: 850,
    not_served: 2072,
    assumed_not_served: 1000,
    served_percentage: 48.2,
    partial_percentage: 11.23,
    not_served_percentage: 40.57,
    planned_project_locations: 1260,
    by_category: [
      {
        category_id: 10,
        category_name: "electricity",
        total_locations: 7572,
        served: 3650,
        served_percentage: 48.2,
      },
      {
        category_id: 11,
        category_name: "water",
        total_locations: 7572,
        served: 3036,
        served_percentage: 40.1,
      },
      {
        category_id: 12,
        category_name: "roads",
        total_locations: 7572,
        served: 2787,
        served_percentage: 36.8,
      },
      {
        category_id: 13,
        category_name: "telecommunications",
        total_locations: 7572,
        served: 2166,
        served_percentage: 28.6,
      },
    ],
  },
  project_status_chart: [
    {
      status: "draft",
      label: "Draft",
      count: 1,
    },
    {
      status: "active",
      label: "Active",
      count: 4,
    },
    {
      status: "on_hold",
      label: "On Hold",
      count: 1,
    },
    {
      status: "completed",
      label: "Completed",
      count: 2,
    },
    {
      status: "cancelled",
      label: "Cancelled",
      count: 0,
    },
  ],
  milestones: {
    project_category: {
      id: 10,
      name: "electricity",
      label: "Electricity",
    },
    total_milestone_types: 4,
    progress_method: "weighted",
    overall_progress_percentage: 63.5,
    items: [
      {
        id: 1,
        name: "MV Line",
        unit_of_measure: "km",
        planned_quantity: "420.000",
        completed_quantity: "268.000",
        remaining_quantity: "152.000",
        completion_percentage: 63.81,
        milestone_instances: 620,
        completed_instances: 390,
      },
      {
        id: 2,
        name: "LV Line",
        unit_of_measure: "km",
        planned_quantity: "680.000",
        completed_quantity: "410.000",
        remaining_quantity: "270.000",
        completion_percentage: 60.29,
        milestone_instances: 840,
        completed_instances: 510,
      },
      {
        id: 3,
        name: "Transformer Installation",
        unit_of_measure: "units",
        planned_quantity: "120.000",
        completed_quantity: "82.000",
        remaining_quantity: "38.000",
        completion_percentage: 68.33,
        milestone_instances: 180,
        completed_instances: 120,
      },
      {
        id: 4,
        name: "Customer Connections",
        unit_of_measure: "connections",
        planned_quantity: "2000.000",
        completed_quantity: "1264.000",
        remaining_quantity: "736.000",
        completion_percentage: 63.2,
        milestone_instances: 1200,
        completed_instances: 720,
      },
    ],
  },
  children_preview: {
    level: {
      id: 2,
      name: "district",
      label: "Districts",
    },
    total: 7,
    results: [
      {
        id: 2001,
        name: "ilemela",
        display_name: "Ilemela District",
        total_descendants: 1412,
        assessment_locations: 1060,
        projects_count: 2,
        served_percentage: 52.4,
        is_active: true,
      },
      {
        id: 2002,
        name: "nyamagana",
        display_name: "Nyamagana District",
        total_descendants: 1206,
        assessment_locations: 980,
        projects_count: 2,
        served_percentage: 61.3,
        is_active: true,
      },
      {
        id: 2003,
        name: "sengerema",
        display_name: "Sengerema District",
        total_descendants: 1185,
        assessment_locations: 811,
        projects_count: 2,
        served_percentage: 43.8,
        is_active: true,
      },
      {
        id: 2004,
        name: "geita",
        display_name: "Geita District",
        total_descendants: 1427,
        assessment_locations: 1276,
        projects_count: 1,
        served_percentage: 47.5,
        is_active: true,
      },
      {
        id: 2005,
        name: "kwimba",
        display_name: "Kwimba District",
        total_descendants: 1054,
        assessment_locations: 893,
        projects_count: 1,
        served_percentage: 38.2,
        is_active: true,
      },
      {
        id: 2006,
        name: "magu",
        display_name: "Magu District",
        total_descendants: 1287,
        assessment_locations: 1040,
        projects_count: 1,
        served_percentage: 45.6,
        is_active: true,
      },
      {
        id: 2007,
        name: "misungwi",
        display_name: "Misungwi District",
        total_descendants: 1071,
        assessment_locations: 1512,
        projects_count: 1,
        served_percentage: 49.8,
        is_active: true,
      },
    ],
  },
  recent_projects: [
    {
      id: "project-uuid-001",
      code: "PRJ-1001",
      name: "mwanza rural electrification phase ii",
      category: {
        id: 10,
        name: "electricity",
      },
      status: "active",
      estimated_budget: "42000000000.00",
      currency: "TZS",
      planned_start_date: "2026-01-01",
      planned_end_date: "2027-12-31",
    },
    {
      id: "project-uuid-002",
      code: "PRJ-1002",
      name: "sengerema electricity expansion",
      category: {
        id: 10,
        name: "electricity",
      },
      status: "active",
      estimated_budget: "28500000000.00",
      currency: "TZS",
      planned_start_date: "2026-04-01",
      planned_end_date: "2027-06-30",
    },
    {
      id: "project-uuid-003",
      code: "PRJ-1003",
      name: "lake zone power distribution",
      category: {
        id: 10,
        name: "electricity",
      },
      status: "completed",
      estimated_budget: "20000000000.00",
      currency: "TZS",
      planned_start_date: "2025-01-01",
      planned_end_date: "2026-06-30",
    },
  ],
  map: {
    srid: 4326,
    has_geometry: true,
    center: {
      latitude: -2.5164,
      longitude: 32.9175,
    },
    bounds: [
      [31.5, -3.6],
      [34.0, -1.7],
    ],
    geometry_url: "/api/administration/units/1001/geometry/",
    children_geojson_url: "/api/administration/units/1001/children/geojson/",
  },
  meta: {
    currency: "TZS",
    scope: "selected_unit_and_descendants",
    project_scope: "selected_category",
    planning_scope: "selected_category",
    construction_scope: "selected_category",
    coverage_scope: "selected_category",
    data_type: "illustrative",
    generated_at: "2026-11-07T07:00:00+03:00",
  },
};
