"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Card,
  Col,
  Row,
  Select,
  Button,
  Table,
  Progress,
  Tag,
  Tooltip,
} from "antd";

import {
  ProjectOutlined,
  PlayCircleOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  DashboardOutlined,
  DownloadOutlined,
  ArrowUpOutlined,
  ArrowRightOutlined,
  EnvironmentOutlined,
  FundOutlined,
  AlertOutlined,
  InfoCircleOutlined,
  FileTextOutlined,
} from "@ant-design/icons";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as ChartTooltip,
  AreaChart,
  Area,
  XAxis,
  CartesianGrid,
} from "recharts";

import { projectDashboardData } from "./projectData";

const formatMoney = (value) => {
  const amount = Number(value || 0);

  if (amount >= 1e12) {
    return `${(amount / 1e12).toFixed(2)} T`;
  }

  if (amount >= 1e9) {
    return `${(amount / 1e9).toFixed(2)} B`;
  }

  if (amount >= 1e6) {
    return `${(amount / 1e6).toFixed(2)} M`;
  }

  return amount.toLocaleString();
};

const statusColors = {
  "In Progress": "processing",
  Completed: "success",
  "At Risk": "warning",
  Delayed: "error",
  "On Hold": "default",
};

function SummaryCard({ title, value, icon, color }) {
  return (
    <Card className="readp-project-summary-card">
      <div className="readp-project-summary-content">
        <div
          className="readp-project-summary-icon"
          style={{
            background: `${color}12`,
            color,
          }}
        >
          {icon}
        </div>

        <div className="readp-project-summary-info">
          <div className="readp-project-summary-value">
            {Number(value || 0).toLocaleString()}
          </div>

          <div className="readp-project-summary-title">{title}</div>
        </div>
      </div>
    </Card>
  );
}

function SectionHeader({ title, action, onAction }) {
  return (
    <div className="readp-project-section-header">
      <h3>{title}</h3>

      {action && (
        <Button
          type="link"
          size="small"
          onClick={onAction}
          icon={<ArrowRightOutlined />}
          iconPlacement="end"
        >
          {action}
        </Button>
      )}
    </div>
  );
}

function LifecycleChart({ data }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="readp-project-lifecycle">
      <div className="readp-project-donut">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={65}
              outerRadius={90}
              paddingAngle={2}
              stroke="none"
            >
              {data.map((item) => (
                <Cell key={item.name} fill={item.color} />
              ))}
            </Pie>

            <ChartTooltip />
          </PieChart>
        </ResponsiveContainer>

        <div className="readp-project-donut-center">
          <strong>{total}</strong>
          <span>Projects</span>
        </div>
      </div>

      <div className="readp-project-lifecycle-legend">
        {data.map((item, index) => (
          <div className="readp-project-legend-item" key={item.name}>
            <span
              className="readp-project-legend-dot"
              style={{ background: item.color }}
            />

            <span className="readp-project-legend-name">
              {String(index + 1).padStart(2, "0")}. {item.name}
            </span>

            <strong>{item.value}</strong>

            <span className="readp-project-legend-percent">
              ({total ? Math.round((item.value / total) * 100) : 0}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BudgetOverview({ budget }) {
  const utilization = budget.approved
    ? Math.round((budget.committed / budget.approved) * 100)
    : 0;

  return (
    <>
      <div className="readp-project-budget-top">
        <div>
          <span className="readp-project-muted">Total Approved Budget</span>

          <div className="readp-project-budget-amount">
            TZS {formatMoney(budget.approved)}
          </div>

          <Tag color="success" icon={<ArrowUpOutlined />}>
            +{budget.change_percentage}%
          </Tag>
        </div>

        <div className="readp-project-budget-chart">
          <ResponsiveContainer width="100%" height={120}>
            <AreaChart data={budget.trend}>
              <defs>
                <linearGradient
                  id="readpBudgetGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#7bb73d" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#7bb73d" stopOpacity={0.02} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#eef2f0"
              />

              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 10 }}
              />

              <ChartTooltip
                formatter={(value) => [`TZS ${value} B`, "Budget"]}
              />

              <Area
                type="monotone"
                dataKey="amount"
                stroke="#65a832"
                strokeWidth={2}
                fill="url(#readpBudgetGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="readp-project-budget-progress">
        <div className="readp-project-flex-between">
          <span>Budget Committed</span>
          <strong>{utilization}%</strong>
        </div>

        <Progress
          percent={Math.min(100, utilization)}
          showInfo={false}
          strokeColor="#7bb73d"
          size="small"
        />
      </div>

      <div className="readp-project-budget-breakdown">
        {[
          {
            label: "Committed Budget",
            value: budget.committed,
            color: "#16a34a",
          },
          {
            label: "Disbursed",
            value: budget.disbursed,
            color: "#3b82f6",
          },
          {
            label: "Uncommitted Balance",
            value: budget.remaining,
            color: "#f59e0b",
          },
        ].map((item) => (
          <div
            className="readp-project-budget-metric"
            key={item.label}
            style={{ "--metric-color": item.color }}
          >
            <strong>TZS {formatMoney(item.value)}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function ProjectProgress({ progress }) {
  return (
    <div className="readp-project-progress-content">
      <div className="readp-project-progress-gauge">
        <Progress
          type="dashboard"
          percent={progress.overall}
          strokeColor={{
            "0%": "#7bb73d",
            "100%": "#176b3a",
          }}
          railColor="#edf1f4"
          size={175}
          format={(percent) => (
            <div className="readp-project-gauge-number">{percent}%</div>
          )}
        />

        <span>Overall Physical Progress</span>
      </div>

      <div className="readp-project-progress-details">
        {[
          {
            label: "Planned",
            value: progress.planned,
            color: "#16a34a",
          },
          {
            label: "In Progress",
            value: progress.in_progress,
            color: "#3b82f6",
          },
          {
            label: "Completed",
            value: progress.completed,
            color: "#176b3a",
          },
        ].map((item) => (
          <div className="readp-project-progress-row" key={item.label}>
            <span
              className="readp-project-progress-indicator"
              style={{ background: item.color }}
            />

            <span>{item.label}</span>

            <strong>{item.value}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProjectStatus({ statuses }) {
  return (
    <div className="readp-project-status-list">
      {statuses.map((item) => (
        <div className="readp-project-status-row" key={item.name}>
          <span
            className="readp-project-status-dot"
            style={{
              background: `${item.color}18`,
              color: item.color,
            }}
          >
            <CheckCircleOutlined />
          </span>

          <span>{item.name}</span>

          <strong>{item.count}</strong>
        </div>
      ))}
    </div>
  );
}

function ProjectAlerts({ alerts }) {
  const icons = {
    error: <WarningOutlined />,
    warning: <ClockCircleOutlined />,
    info: <InfoCircleOutlined />,
    default: <FileTextOutlined />,
  };

  return (
    <div className="readp-project-alert-list">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          className={`readp-project-alert readp-project-alert-${alert.type}`}
        >
          <div className="readp-project-alert-icon">
            {icons[alert.type] || icons.default}
          </div>

          <span>{alert.message}</span>
        </div>
      ))}
    </div>
  );
}

export default function ProjectDashboard() {
  const router = useRouter();

  const [region, setRegion] = useState("all");
  const [status, setStatus] = useState("all");

  const data = projectDashboardData;

  const regionOptions = useMemo(
    () => [
      { value: "all", label: "All Regions" },
      ...data.regions
        .filter((item) => item.name !== "Other Regions")
        .map((item) => ({
          value: item.name,
          label: item.name,
        })),
    ],
    [data.regions],
  );

  const filteredProjects = useMemo(() => {
    return data.recent_projects.filter((project) => {
      const regionMatch = region === "all" || project.region === region;

      const statusMatch = status === "all" || project.status === status;

      return regionMatch && statusMatch;
    });
  }, [data.recent_projects, region, status]);

  const columns = [
    {
      title: "Project Code",
      dataIndex: "code",
      key: "code",
      width: 150,
      render: (value) => <span className="readp-project-code">{value}</span>,
    },
    {
      title: "Project Name",
      dataIndex: "name",
      key: "name",
      ellipsis: true,
      render: (value) => (
        <strong className="readp-project-table-name">{value}</strong>
      ),
    },
    {
      title: "Region",
      dataIndex: "region",
      key: "region",
    },
    {
      title: "Budget (TZS)",
      dataIndex: "budget",
      key: "budget",
      align: "right",
      render: (value) => formatMoney(value),
    },
    {
      title: "Progress",
      dataIndex: "progress",
      key: "progress",
      width: 160,
      render: (value) => (
        <div className="readp-project-table-progress">
          <Progress
            percent={value}
            size="small"
            showInfo={false}
            strokeColor="#329b48"
          />

          <span>{value}%</span>
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (value) => (
        <Tag color={statusColors[value] || "default"}>{value}</Tag>
      ),
    },
  ];

  return (
    <div className="readp-project-dashboard">
      <div className="readp-project-dashboard-heading">
        <div className="readp-project-dashboard-heading-left">
          <div className="readp-project-dashboard-heading-icon">
            <ProjectOutlined />
          </div>

          <div>
            <h1>Project Dashboard</h1>
            <p>
              Overview of REA projects, implementation progress, budget and
              project status.
            </p>
          </div>
        </div>

        <div className="readp-project-dashboard-actions">
          <Select
            value={status}
            onChange={setStatus}
            style={{ width: 160 }}
            options={[
              { value: "all", label: "All Projects" },
              { value: "In Progress", label: "In Progress" },
              { value: "Completed", label: "Completed" },
              { value: "At Risk", label: "At Risk" },
            ]}
          />

          <Select
            value={region}
            onChange={setRegion}
            style={{ width: 160 }}
            options={regionOptions}
          />

          <Tooltip title="Export will be enabled when reporting is connected">
            <Button icon={<DownloadOutlined />} disabled>
              Export Report
            </Button>
          </Tooltip>
        </div>
      </div>

      <Row gutter={[14, 14]} className="readp-project-kpi-row">
        {[
          {
            title: "Total Projects",
            value: data.summary.total_projects,
            icon: <ProjectOutlined />,
            color: "#16a34a",
          },
          {
            title: "Active Projects",
            value: data.summary.active_projects,
            icon: <PlayCircleOutlined />,
            color: "#16a34a",
          },
          {
            title: "Under Implementation",
            value: data.summary.under_implementation,
            icon: <ClockCircleOutlined />,
            color: "#f59e0b",
          },
          {
            title: "Completed",
            value: data.summary.completed_projects,
            icon: <CheckCircleOutlined />,
            color: "#3b82f6",
          },
          {
            title: "Delayed",
            value: data.summary.delayed_projects,
            icon: <WarningOutlined />,
            color: "#ef4444",
          },
        ].map((item) => (
          <Col
            key={item.title}
            xs={24}
            sm={12}
            md={8}
            lg={8}
            xl={4}
            className="readp-project-kpi-col"
          >
            <SummaryCard {...item} />
          </Col>
        ))}
      </Row>

      <Row gutter={[14, 14]}>
        <Col xs={24} lg={12}>
          <Card className="readp-project-dashboard-card">
            <SectionHeader title="Projects by Lifecycle Stage" />

            <LifecycleChart data={data.lifecycle_stages} />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card className="readp-project-dashboard-card">
            <SectionHeader title="Budget Overview (TZS)" />

            <BudgetOverview budget={data.budget} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[14, 14]}>
        <Col xs={24} lg={9}>
          <Card className="readp-project-dashboard-card">
            <SectionHeader title="Projects by Region" />

            <div className="readp-project-region-list">
              {data.regions.map((item) => (
                <div className="readp-project-region-row" key={item.name}>
                  <span>
                    <EnvironmentOutlined />
                    {item.name}
                  </span>

                  <strong>{item.projects}</strong>
                </div>
              ))}
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card className="readp-project-dashboard-card">
            <SectionHeader title="Project Progress" />

            <ProjectProgress progress={data.progress} />
          </Card>
        </Col>

        <Col xs={24} lg={6}>
          <Card className="readp-project-dashboard-card">
            <SectionHeader title="Project Status" />

            <ProjectStatus statuses={data.project_status} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[14, 14]}>
        <Col xs={24} lg={17}>
          <Card className="readp-project-dashboard-card">
            <SectionHeader
              title="Recent Projects"
              action="View All Projects"
              onAction={() => router.push("/projects")}
            />

            <Table
              columns={columns}
              dataSource={filteredProjects}
              rowKey="id"
              size="small"
              pagination={false}
              scroll={{ x: 800 }}
              onRow={(record) => ({
                onClick: () => router.push(`/projects/${record.id}`),
                style: { cursor: "pointer" },
              })}
            />
          </Card>
        </Col>

        <Col xs={24} lg={7}>
          <Card className="readp-project-dashboard-card">
            <SectionHeader title="Key Alerts" />

            <ProjectAlerts alerts={data.alerts} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
