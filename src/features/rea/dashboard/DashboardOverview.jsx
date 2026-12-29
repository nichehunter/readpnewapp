"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Select,
  Progress,
  Table,
  Tag,
  Button,
  Skeleton,
  Tooltip as AntTooltip,
} from "antd";
import {
  ThunderboltOutlined,
  ProjectOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  GlobalOutlined,
  AuditOutlined,
  WarningOutlined,
  ArrowUpOutlined,
  ArrowRightOutlined,
  RiseOutlined,
  EnvironmentOutlined,
  ReloadOutlined,
  FundOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  ShoppingCartOutlined,
  CalendarOutlined,
} from "@ant-design/icons";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

import {
  summary,
  electrificationTrend,
  projectStatus,
  fundingTrend,
  regionalCoverage,
  priorityProjects,
  recentActivities,
  criticalAlerts,
} from "./dashboardData";
import { useAuthStore } from "@/store/authStore";
import "@/styles/digital/dashboard.scss";

const ElectrificationHeatmap = dynamic(
  () => import("./ElectrificationHeatmap"),
  {
    ssr: false,
    loading: () => (
      <Skeleton.Node active style={{ width: "100%", height: 390 }} />
    ),
  },
);

const GREEN = "#176b3a";
const LIGHT_GREEN = "#78b83d";
const GOLD = "#f5c928";

const number = (value) => Number(value).toLocaleString("en-US");

const percent = (value, total) =>
  total > 0 ? Math.round((value / total) * 100) : 0;

function DashboardCard({ title, extra, children, className = "" }) {
  return (
    <section className={`rea-dash-card ${className}`}>
      <div className="rea-dash-card__header">
        <h3>{title}</h3>
        {extra && <div className="rea-dash-card__extra">{extra}</div>}
      </div>
      <div className="rea-dash-card__body">{children}</div>
    </section>
  );
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "green",
  progress,
  trend,
}) {
  return (
    <div className={`rea-metric rea-metric--${tone}`}>
      <div className="rea-metric__top">
        <span className="rea-metric__label">{title}</span>
        <div className="rea-metric__icon">
          <Icon />
        </div>
      </div>

      <div className="rea-metric__value">{value}</div>

      <div className="rea-metric__bottom">
        <span>{subtitle}</span>
        {trend && (
          <span className="rea-metric__trend">
            <ArrowUpOutlined /> {trend}
          </span>
        )}
      </div>

      {progress !== undefined && (
        <div className="rea-metric__progress">
          <Progress
            percent={progress}
            showInfo={false}
            strokeColor="currentColor"
            railColor="#e9efe9"
            size="small"
          />
        </div>
      )}
    </div>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="rea-dashboard__section-heading">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}

function StatusTag({ status }) {
  const colors = {
    Completed: "green",
    Ongoing: "processing",
    Delayed: "orange",
    "At Risk": "red",
  };

  return <Tag color={colors[status] || "default"}>{status}</Tag>;
}

const projectColumns = [
  {
    title: "Project",
    dataIndex: "name",
    key: "name",
    width: 260,
    render: (name, record) => (
      <div className="rea-project-name">
        <strong>{name}</strong>
        <span>{record.id}</span>
      </div>
    ),
  },
  {
    title: "Region",
    dataIndex: "region",
    key: "region",
  },
  {
    title: "Contractor",
    dataIndex: "contractor",
    key: "contractor",
  },
  {
    title: "Progress",
    dataIndex: "progress",
    key: "progress",
    width: 150,
    render: (value) => (
      <Progress
        percent={value}
        size="small"
        strokeColor={value < 50 ? "#f59e0b" : LIGHT_GREEN}
      />
    ),
  },
  {
    title: "Status",
    dataIndex: "status",
    key: "status",
    render: (status) => <StatusTag status={status} />,
  },
  {
    title: "Budget",
    dataIndex: "budget",
    key: "budget",
    align: "right",
    render: (value) => `${value.toFixed(1)} B`,
  },
];

export default function DashboardOverview() {
  const [period, setPeriod] = useState("2026");
  const [mapMetric, setMapMetric] = useState("gap");
  const user = useAuthStore((state) => state.user);
  const title = useAuthStore((state) => state.titles);

  const coverage = percent(summary.electrified, summary.totalHamlets);

  const budgetUtilization = percent(summary.utilized, summary.totalBudget);

  const inspectionPassRate = percent(
    summary.passedInspections,
    summary.totalInspections,
  );

  const regionalRanking = useMemo(
    () =>
      [...regionalCoverage].sort((a, b) => a.coverage - b.coverage).slice(0, 5),
    [],
  );

  return (
    <div className="rea-dashboard">
      {/* Welcome / actions */}
      <div className="rea-dashboard__welcome">
        <div>
          <div className="rea-dashboard__eyebrow">
            <span className="rea-dashboard__live-dot" />
            NATIONAL ENERGY PERFORMANCE OVERVIEW
          </div>
          <h2>Rural Electrification Dashboard</h2>
          <p>
            Monitor energy access, project implementation, investment
            performance and regional coverage across Tanzania.
          </p>
        </div>

        <div className="rea-dashboard__actions">
          <Select
            value={period}
            onChange={setPeriod}
            style={{ width: 135 }}
            options={[{ value: "2026", label: "FY 2026" }]}
          />
          <Link href="/reports">
            <Button icon={<FundOutlined />}>View Reports</Button>
          </Link>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="rea-dashboard__metrics">
        <MetricCard
          title="Total Hamlets"
          value={number(summary.totalHamlets)}
          subtitle="National electrification scope"
          icon={EnvironmentOutlined}
          tone="green"
        />
        <MetricCard
          title="Electrified Hamlets"
          value={number(summary.electrified)}
          subtitle={`${coverage}% national coverage`}
          icon={ThunderboltOutlined}
          tone="emerald"
          progress={coverage}
        />
        <MetricCard
          title="Not Yet Electrified"
          value={number(summary.notElectrified)}
          subtitle="Remaining energy access gap"
          icon={WarningOutlined}
          tone="orange"
        />
        <MetricCard
          title="Active Projects"
          value={number(summary.activeProjects)}
          subtitle={`${number(summary.totalProjects)} total projects`}
          icon={ProjectOutlined}
          tone="blue"
        />
        <MetricCard
          title="Completed Projects"
          value={number(summary.completedProjects)}
          subtitle="Successfully delivered"
          icon={CheckCircleOutlined}
          tone="green"
        />
        <MetricCard
          title="Delayed Projects"
          value={number(summary.delayedProjects)}
          subtitle="Require management attention"
          icon={ClockCircleOutlined}
          tone="red"
        />
        <MetricCard
          title="Total Programme Budget"
          value={`TZS ${number(summary.totalBudget)}B`}
          subtitle="Illustrative programme allocation"
          icon={DollarOutlined}
          tone="blue"
        />
        <MetricCard
          title="Budget Utilization"
          value={`${budgetUtilization}%`}
          subtitle={`TZS ${number(summary.utilized)}B utilized`}
          icon={RiseOutlined}
          tone="emerald"
          progress={budgetUtilization}
        />
      </div>

      {/* Electrification progress */}
      <SectionHeading
        eyebrow="ENERGY ACCESS"
        title="Electrification Performance"
        description="National energy access and rural electrification progress."
      />

      <div className="rea-dashboard__access-grid">
        <DashboardCard title="National Electrification Progress">
          <div className="rea-coverage">
            <div className="rea-coverage__circle">
              <Progress
                type="dashboard"
                percent={coverage}
                size={180}
                gapDegree={0}
                strokeWidth={11}
                strokeColor={{
                  "0%": GREEN,
                  "100%": LIGHT_GREEN,
                }}
                format={() => (
                  <div className="rea-coverage__value">
                    <strong>{coverage}%</strong>
                    <span>Electrified</span>
                  </div>
                )}
              />
            </div>

            <div className="rea-coverage__details">
              <div>
                <span className="dot dot--green" />
                Electrified
                <strong>{number(summary.electrified)}</strong>
              </div>
              <div>
                <span className="dot dot--orange" />
                Not Electrified
                <strong>{number(summary.notElectrified)}</strong>
              </div>
              <div>
                <span className="dot dot--blue" />
                In Progress
                <strong>{number(summary.inProgress)}</strong>
              </div>
              <div>
                <span className="dot dot--gray" />
                Planned
                <strong>{number(summary.planned)}</strong>
              </div>
            </div>
          </div>
          <div className="rea-coverage__note">
            In-progress and planned hamlets are subsets of the remaining
            unelectrified hamlets.
          </div>
        </DashboardCard>

        <DashboardCard title="Electrification Growth Trend">
          <div className="rea-dashboard__chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={electrificationTrend}
                margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="electrificationFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={LIGHT_GREEN}
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="100%"
                      stopColor={LIGHT_GREEN}
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#edf1ed" vertical={false} />
                <XAxis dataKey="year" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v / 1000}k`}
                />
                <Tooltip formatter={(value) => number(value)} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="electrified"
                  name="Electrified"
                  stroke={GREEN}
                  strokeWidth={3}
                  fill="url(#electrificationFill)"
                />
                <Line
                  type="monotone"
                  dataKey="target"
                  name="Target"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </DashboardCard>
      </div>

      {/* GIS */}
      <SectionHeading
        eyebrow="GEOSPATIAL INTELLIGENCE"
        title="National GIS & Electrification Heatmap"
        description="Visualize regional coverage disparities and identify priority investment areas."
      />

      <div className="rea-dashboard__gis-grid">
        <DashboardCard
          title="Tanzania Electrification Heatmap"
          className="rea-dash-card--map"
          extra={
            <Select
              size="small"
              value={mapMetric}
              onChange={setMapMetric}
              style={{ width: 165 }}
              options={[
                { value: "gap", label: "Coverage Gap" },
                { value: "coverage", label: "Coverage Intensity" },
              ]}
            />
          }
        >
          <ElectrificationHeatmap selectedMetric={mapMetric} />
        </DashboardCard>

        <DashboardCard title="Priority Regions">
          <p className="rea-dashboard__card-description">
            Sample regions with the lowest electrification coverage.
          </p>

          <div className="rea-regions">
            {regionalRanking.map((region, index) => (
              <div className="rea-regions__item" key={region.name}>
                <div className="rea-regions__heading">
                  <span className="rea-regions__rank">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <strong>{region.name}</strong>
                    <span>
                      {number(region.total - region.electrified)} hamlets
                      remaining
                    </span>
                  </div>
                  <b>{region.coverage}%</b>
                </div>
                <Progress
                  percent={region.coverage}
                  showInfo={false}
                  size="small"
                  strokeColor={region.coverage < 40 ? "#dc2626" : "#f59e0b"}
                />
              </div>
            ))}
          </div>

          <Link href="/gis" className="rea-dashboard__text-link">
            Open GIS Platform <ArrowRightOutlined />
          </Link>
        </DashboardCard>
      </div>

      {/* Delivery and finance */}
      <SectionHeading
        eyebrow="PROJECT & INVESTMENT PERFORMANCE"
        title="Implementation and Financial Overview"
        description="Monitor the project pipeline, expenditure and resource utilization."
      />

      <div className="rea-dashboard__three-grid">
        <DashboardCard title="Project Portfolio">
          <div className="rea-dashboard__chart rea-dashboard__chart--small">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={projectStatus}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={3}
                >
                  {projectStatus.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => number(value)} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="rea-dashboard__legend">
            {projectStatus.map((item) => (
              <div key={item.name}>
                <span>
                  <i style={{ background: item.color }} />
                  {item.name}
                </span>
                <strong>{number(item.value)}</strong>
              </div>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard title="Funding & Expenditure">
          <div className="rea-dashboard__chart rea-dashboard__chart--small">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={fundingTrend}
                margin={{ top: 10, right: 0, left: -20, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="#edf1ed" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} />
                <Tooltip formatter={(value) => `TZS ${value}B`} />
                <Legend />
                <Bar
                  dataKey="allocated"
                  name="Allocated"
                  fill="#c9e6b7"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="spent"
                  name="Spent"
                  fill={GREEN}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DashboardCard>

        <DashboardCard title="Funding Utilization">
          <div className="rea-funding">
            <div className="rea-funding__main">
              <span>Total Programme Budget</span>
              <strong>TZS {number(summary.totalBudget)}B</strong>
            </div>

            {[
              {
                label: "Disbursed",
                value: summary.disbursed,
                color: LIGHT_GREEN,
              },
              {
                label: "Utilized",
                value: summary.utilized,
                color: GREEN,
              },
              {
                label: "Remaining Allocation",
                value: summary.totalBudget - summary.disbursed,
                color: GOLD,
              },
            ].map((item) => (
              <div className="rea-funding__row" key={item.label}>
                <div>
                  <span>{item.label}</span>
                  <strong>TZS {number(item.value)}B</strong>
                </div>
                <Progress
                  percent={percent(item.value, summary.totalBudget)}
                  strokeColor={item.color}
                  showInfo={false}
                  size="small"
                />
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>

      {/* Operational KPIs */}
      <SectionHeading
        eyebrow="OPERATIONS & QUALITY"
        title="Operational Performance"
        description="Inspection outcomes, contractors, procurement and project readiness."
      />

      <div className="rea-dashboard__operations">
        {[
          {
            title: "Inspection Pass Rate",
            value: `${inspectionPassRate}%`,
            subtitle: `${number(summary.passedInspections)} passed inspections`,
            icon: SafetyCertificateOutlined,
            color: "green",
          },
          {
            title: "Pending Inspections",
            value: number(summary.pendingInspections),
            subtitle: "Awaiting inspection",
            icon: AuditOutlined,
            color: "blue",
          },
          {
            title: "Active Contractors",
            value: number(summary.activeContractors),
            subtitle: `Out of ${summary.totalContractors} contractors`,
            icon: TeamOutlined,
            color: "green",
          },
          {
            title: "Pending Procurement",
            value: number(summary.pendingProcurements),
            subtitle: "Procurement processes",
            icon: ShoppingCartOutlined,
            color: "orange",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div className="rea-operation" key={item.title}>
              <div className={`rea-operation__icon is-${item.color}`}>
                <Icon />
              </div>
              <div>
                <span>{item.title}</span>
                <strong>{item.value}</strong>
                <small>{item.subtitle}</small>
              </div>
            </div>
          );
        })}
      </div>

      {/* Priority projects */}
      <SectionHeading
        eyebrow="PROJECT MONITORING"
        title="Priority Project Tracking"
        description="Sample projects requiring regular implementation monitoring."
      />

      <DashboardCard
        title="Project Implementation Tracker"
        extra={
          <Link href="/projects" className="rea-dashboard__text-link">
            All Projects <ArrowRightOutlined />
          </Link>
        }
      >
        <Table
          rowKey="id"
          dataSource={priorityProjects}
          columns={projectColumns}
          pagination={false}
          size="middle"
          scroll={{ x: 950 }}
          className="rea-dashboard__table"
        />
      </DashboardCard>

      {/* Alerts and activity */}
      <div className="rea-dashboard__bottom-grid">
        <DashboardCard title="Critical Alerts & Attention">
          <div className="rea-alerts">
            {criticalAlerts.map((alert) => (
              <div
                key={alert.title}
                className={`rea-alerts__item is-${alert.severity}`}
              >
                <div className="rea-alerts__icon">
                  <WarningOutlined />
                </div>
                <div>
                  <strong>{alert.title}</strong>
                  <p>{alert.detail}</p>
                </div>
                <Tag color={alert.severity === "high" ? "red" : "orange"}>
                  {alert.severity}
                </Tag>
              </div>
            ))}
          </div>
        </DashboardCard>

        <DashboardCard title="Recent System Activity">
          <div className="rea-activities">
            {recentActivities.map((activity) => (
              <div className="rea-activities__item" key={activity.id}>
                <span className={`rea-activities__dot is-${activity.type}`} />
                <div>
                  <strong>{activity.title}</strong>
                  <p>{activity.detail}</p>
                  <small>{activity.time}</small>
                </div>
              </div>
            ))}
          </div>
        </DashboardCard>
      </div>

      <div className="rea-dashboard__footer">
        <span>READP — Rural Energy Agency Digital Platform</span>
        <span>Demonstration data · FY {period}</span>
      </div>
    </div>
  );
}
