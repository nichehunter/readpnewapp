"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Progress,
  Skeleton,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  ApartmentOutlined,
  CheckCircleOutlined,
  ClusterOutlined,
  DollarOutlined,
  EnvironmentOutlined,
  FlagOutlined,
  OrderedListOutlined,
  ReloadOutlined,
  SettingOutlined,
} from "@ant-design/icons";

import { loadScenarioMilestonesActivities } from "@/services/planningService";

import "@/styles/digital/project/milestoneactivities.scss";
import { LocationCostingModal } from "./add";
import { toSmartTitleCase } from "@/utils/char";

const { Text, Title } = Typography;

const EMPTY_ARRAY = [];

const formatNumber = (value, decimals = 0) => {
  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(number);
};

const formatMoney = (value, currency = "TZS") => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return formatNumber(number, 2);
};

const formatError = (value) => {
  if (value == null) return "";

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(formatError).filter(Boolean).join(", ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => {
        const text = formatError(item);

        if (!text) return "";

        if (["detail", "error", "message", "non_field_errors"].includes(key)) {
          return text;
        }

        return `${key.replace(/_/g, " ")}: ${text}`;
      })
      .filter(Boolean)
      .join("; ");
  }

  return "";
};

const getError = (error) =>
  formatError(error?.response?.data) ||
  error?.message ||
  "Unable to load milestones and activities.";

function SummaryCard({ icon, title, value, subtitle, progress, variant }) {
  return (
    <div
      className={[
        "rea-scenario-ma__stat",
        variant && `rea-scenario-ma__stat--${variant}`,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="rea-scenario-ma__stat-icon">{icon}</div>

      <div className="rea-scenario-ma__stat-content">
        <Text className="rea-scenario-ma__stat-title">{title}</Text>

        <div className="rea-scenario-ma__stat-value">{value}</div>

        {progress !== undefined ? (
          <div className="rea-scenario-ma__stat-progress">
            <Progress
              percent={progress}
              size="small"
              strokeColor="#7bb73d"
              railColor="#e8edf0"
              format={(percent) => `${Math.round(percent || 0)}%`}
            />
          </div>
        ) : subtitle ? (
          <Text className="rea-scenario-ma__stat-subtitle">{subtitle}</Text>
        ) : null}
      </div>
    </div>
  );
}

export const PlanningScenarioMilestoneActivitiesTab = ({
  scenarioId,
  hasBaseline,
}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);

  const [activeTab, setActiveTab] = useState("milestones");
  const [costingOpen, setCostingOpen] = useState(false);

  const loadData = useCallback(
    async (signal) => {
      if (!scenarioId) {
        setData(null);
        setError("");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const response = await loadScenarioMilestonesActivities(
          scenarioId,
          signal ? { signal } : undefined,
        );

        if (signal?.aborted) return;

        const result = response?.data ?? response;

        if (
          !result ||
          !Array.isArray(result.milestones) ||
          !Array.isArray(result.activities) ||
          !result.summary
        ) {
          throw new Error("Invalid milestones and activities response.");
        }

        setData(result);
      } catch (err) {
        if (signal?.aborted) return;

        setError(getError(err));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [scenarioId],
  );

  useEffect(() => {
    const controller = new AbortController();

    setData(null);
    setActiveTab("milestones");

    loadData(controller.signal);

    return () => {
      controller.abort();
    };
  }, [loadData, index]);

  const summary = data?.summary ?? {};
  const currency = data?.scenario?.currency || "TZS";

  const milestones = data?.milestones ?? EMPTY_ARRAY;
  const activities = data?.activities ?? EMPTY_ARRAY;

  const totalLocations = Number(summary.total_locations ?? 0);

  const configuredLocations = Number(summary.configured_locations ?? 0);

  const configurationPercent =
    totalLocations > 0
      ? Math.min(100, Math.max(0, (configuredLocations / totalLocations) * 100))
      : 0;

  const milestoneColumns = useMemo(
    () => [
      {
        title: "#",
        dataIndex: "sequence",
        key: "sequence",
        width: 65,
        render: (value) => (
          <span className="rea-scenario-ma__sequence">{value}</span>
        ),
      },
      {
        title: "Milestone",
        dataIndex: "name",
        key: "name",
        minWidth: 230,
        render: (name) => (
          <Text className="rea-scenario-ma__table-name">
            {toSmartTitleCase(name)}
          </Text>
        ),
      },
      {
        title: "Costing Method",
        dataIndex: "costing_method",
        key: "costing_method",
        width: 160,
        render: (method) => (
          <Tag
            className="rea-scenario-ma__method-tag"
            color={method === "activity" ? "blue" : "green"}
          >
            {method === "activity"
              ? "Activity-based"
              : method === "milestone"
                ? "Milestone-based"
                : method || "—"}
          </Tag>
        ),
      },
      {
        title: "Unit",
        dataIndex: "unit",
        key: "unit",
        width: 105,
        render: (unit) => unit || "—",
      },
      {
        title: "Planned Qty.",
        dataIndex: "planned_quantity",
        key: "planned_quantity",
        width: 140,
        align: "right",
        render: (value, record) =>
          record.costing_method === "activity" ? "—" : formatNumber(value, 3),
      },
      {
        title: "Locations",
        dataIndex: "location_count",
        key: "location_count",
        width: 120,
        align: "center",
        render: (count, record) => (
          <span className="rea-scenario-ma__location-count">
            {count ?? 0} / {record.total_locations ?? totalLocations}
          </span>
        ),
      },
      {
        title: `Estimated Cost (${currency})`,
        dataIndex: "estimated_cost",
        key: "estimated_cost",
        width: 205,
        align: "right",
        render: (value) => (
          <Text className="rea-scenario-ma__amount">
            {formatMoney(value, currency)}
          </Text>
        ),
      },
    ],
    [currency, totalLocations],
  );

  const activityColumns = useMemo(
    () => [
      {
        title: "#",
        key: "index",
        width: 60,
        render: (_, record, index) => (
          <span className="rea-scenario-ma__sequence">{index + 1}</span>
        ),
      },
      {
        title: "Activity",
        dataIndex: "name",
        key: "name",
        minWidth: 210,
        render: (name) => (
          <Text className="rea-scenario-ma__table-name">{name}</Text>
        ),
      },
      {
        title: "Milestone",
        dataIndex: "milestone_name",
        key: "milestone_name",
        minWidth: 220,
        render: (name) => <Text type="secondary">{name || "—"}</Text>,
      },
      {
        title: "Unit",
        dataIndex: "unit",
        key: "unit",
        width: 95,
        render: (unit) => unit || "—",
      },
      {
        title: "Planned Qty.",
        dataIndex: "planned_quantity",
        key: "planned_quantity",
        width: 135,
        align: "right",
        render: (value) => formatNumber(value, 3),
      },
      {
        title: "Locations",
        dataIndex: "location_count",
        key: "location_count",
        width: 110,
        align: "center",
        render: (count) => (
          <span className="rea-scenario-ma__location-count">
            {count ?? 0} / {totalLocations}
          </span>
        ),
      },
      {
        title: `Estimated Cost (${currency})`,
        dataIndex: "estimated_cost",
        key: "estimated_cost",
        width: 205,
        align: "right",
        render: (value) => (
          <Text className="rea-scenario-ma__amount">
            {formatMoney(value, currency)}
          </Text>
        ),
      },
    ],
    [currency, totalLocations],
  );

  const tabs = [
    {
      key: "milestones",
      label: (
        <span className="rea-scenario-ma__tab-label">
          <FlagOutlined />
          Milestones
          <span className="rea-scenario-ma__tab-count">
            {summary.total_milestones ?? milestones.length}
          </span>
        </span>
      ),
      children: (
        <Table
          rowKey="id"
          size="middle"
          columns={milestoneColumns}
          dataSource={milestones}
          pagination={false}
          scroll={{ x: 1050, y: 450 }}
          className="rea-scenario-ma__table"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="No milestones have been configured."
              />
            ),
          }}
        />
      ),
    },
    {
      key: "activities",
      label: (
        <span className="rea-scenario-ma__tab-label">
          <OrderedListOutlined />
          Activities
          <span className="rea-scenario-ma__tab-count">
            {summary.total_activities ?? activities.length}
          </span>
        </span>
      ),
      children: (
        <Table
          rowKey="id"
          size="middle"
          columns={activityColumns}
          dataSource={activities}
          pagination={false}
          scroll={{ x: 1100, y: 450 }}
          className="rea-scenario-ma__table"
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="No activities have been configured."
              />
            ),
          }}
        />
      ),
    },
  ];

  return (
    <div className="rea-scenario-ma">
      {/* Section heading */}
      <div className="rea-scenario-ma__header">
        <div className="rea-scenario-ma__heading">
          <div className="rea-scenario-ma__heading-icon">
            <FlagOutlined />
          </div>

          <div className="rea-scenario-ma__heading-text">
            <Title level={4}>Milestones & Activities</Title>

            <Text type="secondary">
              Configure project milestones, activities, planned quantities and
              cost estimates for each location.
            </Text>
          </div>
        </div>

        <div className="rea-scenario-ma__header-actions">
          <Tooltip title="Refresh milestone and activity data">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={() => loadData()}
            />
          </Tooltip>

          {hasBaseline ? null : (
            <Button
              type="primary"
              icon={<SettingOutlined />}
              disabled={!scenarioId}
              onClick={() => setCostingOpen(true)}
              className="rea-scenario-ma__configure-btn"
            >
              Set Milestones & Costs
            </Button>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <Alert
          type="error"
          showIcon
          title="Unable to load milestones and activities"
          description={error}
          action={
            <Button size="small" onClick={() => loadData()}>
              Retry
            </Button>
          }
          className="rea-scenario-ma__error"
        />
      )}

      {/* Initial loading */}
      {loading && !data ? (
        <div className="rea-scenario-ma__loading">
          <div className="rea-scenario-ma__loading-stats">
            {[1, 2, 3].map((item) => (
              <Skeleton.Node
                key={item}
                active
                style={{
                  width: "100%",
                  height: 112,
                }}
              />
            ))}
          </div>

          <Skeleton active paragraph={{ rows: 7 }} />
        </div>
      ) : data ? (
        <>
          {/* Summary cards */}
          <div className="rea-scenario-ma__stats">
            <SummaryCard
              icon={<ClusterOutlined />}
              title="Total Lots"
              value={formatNumber(summary.total_lots ?? 0)}
              subtitle="Lots in this scenario"
            />

            <SummaryCard
              icon={<EnvironmentOutlined />}
              title="Total Locations"
              value={formatNumber(totalLocations)}
              subtitle="Assigned project locations"
            />

            <SummaryCard
              icon={<CheckCircleOutlined />}
              title="Configured Locations"
              value={
                <>
                  {configuredLocations}
                  <span className="rea-scenario-ma__stat-divider">/</span>
                  {totalLocations}
                </>
              }
              progress={configurationPercent}
              variant="progress"
            />
          </div>

          {/* Milestone and activity tables */}
          <div className="rea-scenario-ma__table-section">
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={tabs}
              className="rea-scenario-ma__tabs"
              destroyOnHidden={false}
            />

            {/* Estimated cost footer */}
            <div className="rea-scenario-ma__total">
              <div className="rea-scenario-ma__total-label">
                <DollarOutlined />

                <span>Total Estimated Scenario Cost</span>
              </div>

              <div className="rea-scenario-ma__total-value">
                <small>{currency}</small>

                <strong>
                  {formatMoney(summary.estimated_total_cost, currency)}
                </strong>
              </div>
            </div>
          </div>

          {/* Additional information */}
          <div className="rea-scenario-ma__bottom-note">
            <ApartmentOutlined />

            <span>
              Milestones and activities are configured per location and
              summarized across the planning scenario.
            </span>
          </div>
        </>
      ) : !error ? (
        <div className="rea-scenario-ma__empty">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No scenario milestone data available."
          />
        </div>
      ) : null}

      {/* Existing costing modal */}
      <LocationCostingModal
        open={costingOpen}
        scenarioId={scenarioId}
        onCancel={() => {
          setCostingOpen(false);
          setIndex((prev) => prev + 1);
        }}
      />
    </div>
  );
};
