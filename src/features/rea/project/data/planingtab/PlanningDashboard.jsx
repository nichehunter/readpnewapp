"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";

import {
  Card,
  Col,
  Row,
  Select,
  Tag,
  Table,
  Progress,
  Button,
  Empty,
  Tooltip,
} from "antd";

import {
  ApartmentOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  DownloadOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  FundOutlined,
  GlobalOutlined,
  ThunderboltOutlined,
  TeamOutlined,
  DeploymentUnitOutlined,
  DashboardOutlined,
  AimOutlined,
  FolderOpenOutlined,
} from "@ant-design/icons";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";

import { planningDashboardData } from "./planningdashboarddata";
import "@/styles/digital/project/planningdashboard.scss";

const PlanningMap = dynamic(() => import("./PlanningMap"), {
  ssr: false,
  loading: () => (
    <div className="rea-planning-dashboard__map-loading">
      Loading GIS map...
    </div>
  ),
});

const formatNumber = (value) =>
  new Intl.NumberFormat("en-TZ").format(value ?? 0);

const formatMoney = (value) => `TZS ${formatNumber(value)}`;

const statusColor = (status) => {
  switch (status) {
    case "approved":
      return "success";
    case "submitted":
      return "processing";
    case "rejected":
      return "error";
    default:
      return "default";
  }
};

function MetricCard({
  title,
  value,
  description,
  icon,
  color = "green",
  progress,
}) {
  return (
    <div className={`rea-planning-dashboard__metric is-${color}`}>
      <div className="rea-planning-dashboard__metric-main">
        <div className="rea-planning-dashboard__metric-icon">{icon}</div>

        <div className="rea-planning-dashboard__metric-info">
          <span>{title}</span>
          <strong>{value}</strong>
        </div>
      </div>

      {progress !== undefined ? (
        <Progress
          percent={progress}
          showInfo={false}
          strokeColor="#399d35"
          railColor="#e5e9ed"
          size="small"
        />
      ) : (
        <p>{description}</p>
      )}
    </div>
  );
}

function PlanningProgress({ progress }) {
  return (
    <Card className="rea-planning-dashboard__panel" title="Planning Progress">
      <div className="rea-planning-dashboard__progress-layout">
        <div className="rea-planning-dashboard__progress-circle">
          <Progress
            type="circle"
            percent={progress.percent}
            size={150}
            strokeWidth={10}
            strokeColor="#399d35"
            railColor="#e5e9ed"
            format={(percent) => (
              <div className="rea-planning-dashboard__progress-label">
                <strong>{percent}%</strong>
                <span>Completed</span>
              </div>
            )}
          />
        </div>

        <div className="rea-planning-dashboard__progress-steps">
          {progress.activities.map((activity) => (
            <div
              key={activity.key}
              className="rea-planning-dashboard__progress-step"
            >
              <span>{activity.name}</span>

              {activity.completed ? (
                <CheckCircleFilled className="is-completed" />
              ) : (
                <ClockCircleOutlined className="is-pending" />
              )}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function ElectricityDemand({ data }) {
  return (
    <Card
      className="rea-planning-dashboard__panel"
      title="Electricity Demand (Projected)"
    >
      <div className="rea-planning-dashboard__chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{
              top: 25,
              right: 10,
              left: -18,
              bottom: 5,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#edf0f2"
            />

            <XAxis
              dataKey="name"
              tick={{ fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              interval={0}
              height={45}
            />

            <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />

            <ChartTooltip
              formatter={(value) => [
                `${formatNumber(value)} kWh/day`,
                "Demand",
              ]}
            />

            <Bar
              dataKey="demand"
              fill="#67b85b"
              radius={[5, 5, 0, 0]}
              maxBarSize={48}
            >
              <LabelList
                dataKey="demand"
                position="top"
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  fill: "#172033",
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

function ScenarioComparison({
  scenarios,
  selectedScenarioId,
  onSelectScenario,
}) {
  const columns = [
    {
      title: "Scenario",
      key: "scenario",
      render: (_, item) => (
        <strong>
          {item.code} – {item.name}
        </strong>
      ),
    },
    {
      title: "Capacity (kW)",
      dataIndex: "capacity_kw",
      align: "right",
      render: formatNumber,
    },
    {
      title: "Households",
      dataIndex: "target_households",
      align: "right",
      render: formatNumber,
    },
    {
      title: "Est. Cost (TZS)",
      dataIndex: "estimated_cost",
      align: "right",
      render: formatNumber,
    },
    {
      title: "LCOE (TZS/kWh)",
      dataIndex: "lcoe",
      align: "right",
      render: formatNumber,
    },
    {
      title: "Status",
      key: "status",
      render: (_, item) => (
        <Tag color={item.is_baseline ? "success" : statusColor(item.status)}>
          {item.is_baseline ? "Approved Baseline" : item.status}
        </Tag>
      ),
    },
  ];

  return (
    <Card
      className="rea-planning-dashboard__panel"
      title="Planning Scenario Comparison"
    >
      <Table
        columns={columns}
        dataSource={scenarios}
        rowKey="id"
        pagination={false}
        size="small"
        scroll={{ x: 740 }}
        rowClassName={(item) =>
          item.id === selectedScenarioId
            ? "rea-planning-dashboard__selected-row"
            : ""
        }
        onRow={(item) => ({
          onClick: () => onSelectScenario(item.id),
          style: { cursor: "pointer" },
        })}
      />
    </Card>
  );
}

function PlanningOutputs({ outputs, documents, scenario }) {
  const calculatedOutputs = [
    {
      key: "system",
      icon: <ThunderboltOutlined />,
      label: "System Design",
      value: `${scenario.capacity_kw} kW Solar PV + ${scenario.battery_capacity_kwh} kWh Battery`,
    },
    {
      key: "network",
      icon: <DeploymentUnitOutlined />,
      label: "Distribution Network",
      value: `${(scenario.mv_length_km + scenario.lv_length_km).toFixed(
        1,
      )} km (MV: ${scenario.mv_length_km} km, LV: ${scenario.lv_length_km} km)`,
    },
    {
      key: "area",
      icon: <TeamOutlined />,
      label: "Service Area",
      value: `${scenario.settlements} settlements`,
    },
  ];

  return (
    <Card
      className="rea-planning-dashboard__panel"
      title="Key Planning Outputs"
    >
      <div className="rea-planning-dashboard__outputs">
        {calculatedOutputs.map((item) => (
          <div key={item.key} className="rea-planning-dashboard__output-row">
            <span className="rea-planning-dashboard__output-icon">
              {item.icon}
            </span>

            <span className="rea-planning-dashboard__output-label">
              {item.label}
            </span>

            <strong>{item.value}</strong>
          </div>
        ))}

        <div className="rea-planning-dashboard__output-row">
          <span className="rea-planning-dashboard__output-icon">
            <FileTextOutlined />
          </span>

          <span className="rea-planning-dashboard__output-label">
            Study Documents
          </span>

          <div className="rea-planning-dashboard__documents">
            {documents.map((document) =>
              document.url ? (
                <a
                  key={document.id}
                  href={document.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {document.name}
                </a>
              ) : (
                <span key={document.id}>{document.name}</span>
              ),
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

export const PlanningDashboardTab = ({
  projectId,
  data = planningDashboardData,
  onTabChange,
}) => {
  const baselineScenario =
    data.scenarios.find((item) => item.is_baseline) || data.scenarios[0];

  const [selectedScenarioId, setSelectedScenarioId] = useState(
    baselineScenario?.id,
  );

  const selectedScenario = useMemo(
    () =>
      data.scenarios.find((item) => item.id === selectedScenarioId) ||
      baselineScenario,
    [data.scenarios, selectedScenarioId, baselineScenario],
  );

  if (!selectedScenario) {
    return <Empty description="No planning scenarios available" />;
  }

  const networkLength =
    selectedScenario.mv_length_km + selectedScenario.lv_length_km;

  const handleDownloadReport = () => {
    // Connect this to the backend report endpoint later.
    // Do not generate an empty or misleading report.
    console.info("Planning report requested:", projectId, selectedScenario.id);
  };

  return (
    <div className="rea-planning-dashboard">
      {/* Header and scenario controls */}
      <div className="rea-planning-dashboard__header">
        <div className="rea-planning-dashboard__heading">
          <div className="rea-planning-dashboard__heading-icon">
            <EnvironmentOutlined />
          </div>

          <div>
            <h3>Planning Dashboard</h3>
            <p>
              Project planning progress, selected areas, infrastructure
              estimates and GIS analysis.
            </p>
          </div>
        </div>

        <div className="rea-planning-dashboard__actions">
          <div className="rea-planning-dashboard__select-field">
            <span>Scenario</span>

            <Select
              value={selectedScenario.id}
              onChange={setSelectedScenarioId}
              style={{ width: 195 }}
              options={data.scenarios.map((scenario) => ({
                value: scenario.id,
                label: `${scenario.code} – ${scenario.name}`,
              }))}
            />
          </div>

          <div className="rea-planning-dashboard__select-field">
            <span>Plan Version</span>

            <Tag color={statusColor(selectedScenario.status)}>
              v{selectedScenario.version} ({selectedScenario.status})
            </Tag>
          </div>

          <Tooltip title="Connect to the planning report API">
            <Button
              icon={<DownloadOutlined />}
              disabled
              onClick={handleDownloadReport}
            >
              Download Report
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* KPI cards */}
      <Row gutter={[12, 12]}>
        <Col xs={24} sm={12} lg={8} xl={5}>
          <MetricCard
            title="Planned Capacity"
            value={`${formatNumber(selectedScenario.capacity_kw)} kW`}
            icon={<ThunderboltOutlined />}
            color="green"
            progress={100}
          />
        </Col>

        <Col xs={24} sm={12} lg={8} xl={5}>
          <MetricCard
            title="Target Households"
            value={formatNumber(selectedScenario.target_households)}
            icon={<TeamOutlined />}
            color="blue"
            description="Planned connections"
          />
        </Col>

        <Col xs={24} sm={12} lg={8} xl={5}>
          <MetricCard
            title="Network Length"
            value={`${networkLength.toFixed(1)} km`}
            icon={<DeploymentUnitOutlined />}
            color="orange"
            description={`LV: ${selectedScenario.lv_length_km} km | MV: ${selectedScenario.mv_length_km} km`}
          />
        </Col>

        <Col xs={24} sm={12} lg={8} xl={5}>
          <MetricCard
            title="Settlements"
            value={formatNumber(selectedScenario.settlements)}
            icon={<EnvironmentOutlined />}
            color="purple"
            description="Selected service areas"
          />
        </Col>

        <Col xs={24} sm={12} lg={8} xl={4}>
          <MetricCard
            title="Est. Generation"
            value={`${formatNumber(selectedScenario.generation_mwh_year)} MWh/year`}
            icon={<DashboardOutlined />}
            color="teal"
            description="Annual estimated generation"
          />
        </Col>
      </Row>

      {/* GIS, planning progress and demand */}
      <Row gutter={[12, 12]} className="rea-planning-dashboard__section">
        <Col xs={24} xl={10}>
          <Card
            title="Project Area (GIS)"
            className="rea-planning-dashboard__panel"
            extra={
              <Tooltip title="Manage planning scenarios">
                <Button
                  type="link"
                  size="small"
                  onClick={() => onTabChange?.("planning-scenarios")}
                >
                  View Scenarios
                </Button>
              </Tooltip>
            }
          >
            <PlanningMap gis={data.gis} />
          </Card>
        </Col>

        <Col xs={24} md={12} xl={7}>
          <PlanningProgress progress={data.planning_progress} />
        </Col>

        <Col xs={24} md={12} xl={7}>
          <ElectricityDemand data={data.electricity_demand} />
        </Col>
      </Row>

      {/* Scenario comparison and outputs */}
      <Row gutter={[12, 12]} className="rea-planning-dashboard__section">
        <Col xs={24} xl={14}>
          <ScenarioComparison
            scenarios={data.scenarios}
            selectedScenarioId={selectedScenario.id}
            onSelectScenario={setSelectedScenarioId}
          />
        </Col>

        <Col xs={24} xl={10}>
          <PlanningOutputs
            outputs={data.outputs}
            documents={data.documents}
            scenario={selectedScenario}
          />
        </Col>
      </Row>
    </div>
  );
};
