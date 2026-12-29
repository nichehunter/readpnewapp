"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Modal,
  Progress,
  Row,
  Skeleton,
  Table,
  Tag,
  message,
} from "antd";
import {
  AppstoreOutlined,
  AuditOutlined,
  CalculatorOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  ExclamationCircleOutlined,
  FileDoneOutlined,
  FundOutlined,
  InfoCircleOutlined,
  PartitionOutlined,
  PieChartOutlined,
  ProjectOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
} from "recharts";
import {
  loadScenarioSummary,
  approveScenario,
} from "@/services/planningService";
import { useRouter } from "next/navigation";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/digital/project/scenariosummary.scss";

const COLORS = [
  "#176b3a",
  "#7bb73d",
  "#fcc626",
  "#4c9bc7",
  "#9272c5",
  "#e48b62",
  "#8c9bab",
];
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const count = (v) =>
  new Intl.NumberFormat("en-TZ", { maximumFractionDigits: 0 }).format(n(v));
const money = (v, currency = "TZS") =>
  `${currency} ${new Intl.NumberFormat("en-TZ", { maximumFractionDigits: 2 }).format(n(v))}`;
const compact = (v, currency = "TZS") => {
  const a = Math.abs(n(v));
  const d = a >= 1e9 ? 1e9 : a >= 1e6 ? 1e6 : a >= 1e3 ? 1e3 : 1;
  return `${currency} ${(n(v) / d).toLocaleString("en-TZ", { maximumFractionDigits: 2 })}${d === 1e9 ? "B" : d === 1e6 ? "M" : d === 1e3 ? "K" : ""}`;
};
const title = (s) =>
  s
    ? String(s)
        .replace(/_/g, " ")
        .replace(/\b\w/g, (x) => x.toUpperCase())
    : "—";
const date = (s) => {
  const d = new Date(s);
  return s && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
};

function Panel({ name, subtitle, icon, extra, children }) {
  return (
    <Card
      className="rea-ss-panel"
      title={
        <div className="rea-ss-panel__heading">
          <i>{icon}</i>
          <div>
            <strong>{name}</strong>
            <small>{subtitle}</small>
          </div>
        </div>
      }
      extra={extra}
    >
      {children}
    </Card>
  );
}
function Metric({ name, value, detail, icon, tone = "green" }) {
  return (
    <div className={`rea-ss-metric rea-ss-metric--${tone}`}>
      <i>{icon}</i>
      <span>{name}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
function Info({ name, value }) {
  return (
    <div className="rea-ss-info">
      <span>{name}</span>
      <strong>{value}</strong>
    </div>
  );
}
function CostDonut({ items, total, currency }) {
  const slices = items
    .filter((x) => n(x.estimated_cost) > 0)
    .map((x, i) => ({
      name: title(x.name),
      value: n(x.estimated_cost),
      color: COLORS[i % COLORS.length],
    }));
  if (!slices.length)
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="No estimates available"
      />
    );
  return (
    <div className="rea-ss-donut">
      <div className="rea-ss-donut__chart">
        <ResponsiveContainer width="100%" height={240}>
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="name"
              innerRadius={72}
              outerRadius={100}
              paddingAngle={2}
              stroke="none"
            >
              {slices.map((s, i) => (
                <Cell key={i} fill={s.color} />
              ))}
            </Pie>
            <ChartTooltip formatter={(v) => money(v, currency)} />
          </PieChart>
        </ResponsiveContainer>
        <div className="rea-ss-donut__center">
          <strong>{compact(total, currency)}</strong>
          <small>Total estimate</small>
        </div>
      </div>
      <div className="rea-ss-donut__legend">
        {slices.map((s, i) => (
          <div key={i}>
            <b style={{ background: s.color }} />
            <span>{s.name}</span>
            <strong>{compact(s.value, currency)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

// Pass onApproveBaseline(scenarioId, summary) from the parent to call your approval API.
export function PlanningScenarioSummaryTab({
  scenarioId,
  projectId,
  hasBaseline,
}) {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [approving, setApproving] = useState(false);
  const router = useRouter();
  const refresh = useCallback(async () => {
    if (!scenarioId) return;
    setLoading(true);
    setError("");
    try {
      const r = await loadScenarioSummary(scenarioId);
      setData(r?.data ?? r);
    } catch (e) {
      setError(
        e?.response?.data?.detail ||
          e?.message ||
          "Failed to load scenario summary",
      );
    } finally {
      setLoading(false);
    }
  }, [scenarioId]);
  useEffect(() => {
    let active = true;
    setData(null);
    if (!scenarioId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    loadScenarioSummary(scenarioId)
      .then((r) => {
        if (active) setData(r?.data ?? r);
      })
      .catch((e) => {
        if (active)
          setError(
            e?.response?.data?.detail || e?.message || "Failed to load summary",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scenarioId]);
  const scenario = data?.scenario ?? {},
    stats = data?.statistics ?? {},
    cost = data?.cost_summary ?? {},
    lots = data?.lots_summary?.items ?? [],
    milestone = data?.milestones_summary ?? {},
    readiness = data?.approval_readiness ?? {};
  const currency = cost.currency || scenario.currency || "TZS";
  const total = n(cost.total_estimated_cost),
    budget = cost.budget_limit == null ? null : n(cost.budget_limit),
    balance = cost.remaining_budget == null ? null : n(cost.remaining_budget);
  const configured = n(stats.configured_locations),
    locations = n(stats.total_locations),
    configuredPercent = locations ? (configured / locations) * 100 : 0;
  const overBudgetLots = lots.filter(
    (x) => x.budget_limit != null && n(x.remaining_budget) < 0,
  );
  const mismatch =
    n(stats.unconfigured_locations) > 0 && readiness.is_ready === true;
  const baseline = scenario.is_baseline === true;
  const eligible =
    !baseline &&
    ["draft", "submitted"].includes(scenario.status) &&
    readiness.is_ready === true &&
    !mismatch;
  const breakdown = useMemo(
    () => [...(cost.by_milestone ?? []), ...(cost.by_activity ?? [])],
    [cost.by_milestone, cost.by_activity],
  );
  const approve = async () => {
    if (!eligible || approving) return;
    setApproving(true);
    showLoading({
      title: "Approving Scenario",
      description: "Please wait while we approve your scenario.",
    });
    try {
      await approveScenario(scenarioId);
      setConfirmOpen(false);
      showSuccess("Success", "Scenario approved as baseline");
      router.push(`/projects/${encodeURIComponent(projectId)}?tab=summary`);
    } catch (e) {
      showError(
        "Error",
        e?.response?.data?.detail ||
          e?.response?.data?.message ||
          e?.message ||
          "Approval failed",
      );
    } finally {
      setApproving(false);
      hideLoading();
    }
  };
  const columns = [
    {
      title: "Lot",
      key: "lot",
      render: (_, x) => (
        <div className="rea-ss-lot">
          <strong>{title(x.name)}</strong>
          <small>{String(x.code ?? "").toUpperCase()}</small>
        </div>
      ),
    },
    {
      title: "Locations",
      key: "locations",
      align: "center",
      render: (_, x) =>
        `${count(x.configured_locations)} / ${count(x.locations)}`,
    },
    {
      title: "Budget Limit",
      dataIndex: "budget_limit",
      align: "right",
      render: (v) => (v == null ? "—" : compact(v, currency)),
    },
    {
      title: "Estimated Cost",
      dataIndex: "estimated_cost",
      align: "right",
      render: (v) => <strong>{compact(v, currency)}</strong>,
    },
    {
      title: "Balance",
      dataIndex: "remaining_budget",
      align: "right",
      render: (v) =>
        v == null ? (
          "—"
        ) : (
          <span className={n(v) < 0 ? "rea-ss-negative" : "rea-ss-positive"}>
            {compact(v, currency)}
          </span>
        ),
    },
    {
      title: "Status",
      key: "status",
      render: (_, x) =>
        x.budget_limit != null && n(x.remaining_budget) < 0 ? (
          <Tag color="error">Over budget</Tag>
        ) : n(x.configured_locations) === n(x.locations) &&
          n(x.locations) > 0 ? (
          <Tag color="success">Configured</Tag>
        ) : (
          <Tag color="warning">Pending</Tag>
        ),
    },
  ];
  if (loading && !data)
    return (
      <div className="rea-scenario-summary">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  if (error && !data)
    return (
      <Alert
        type="error"
        showIcon
        title={error}
        action={<Button onClick={refresh}>Retry</Button>}
      />
    );
  if (!data) return <Empty description="Select a scenario" />;
  return (
    <div className="rea-scenario-summary">
      <header className="rea-ss-header">
        <div>
          <span className="rea-ss-eyebrow">
            <PieChartOutlined /> PLANNING SCENARIO OVERVIEW
          </span>
          <h2>Scenario Summary</h2>
          <p>
            Review planning scope, financial estimates and approval readiness
            before establishing the baseline.
          </p>
        </div>
        <div className="rea-ss-header__actions">
          <Tag color={baseline ? "success" : "default"}>
            {title(scenario.status_label || scenario.status)}
          </Tag>
          <Button icon={<ReloadOutlined />} onClick={refresh} loading={loading}>
            Refresh
          </Button>
          {hasBaseline ? null : (
            <Button
              type="primary"
              icon={<SafetyCertificateOutlined />}
              disabled={!eligible}
              onClick={() => setConfirmOpen(true)}
            >
              {baseline ? "Approved Baseline" : "Approve as Baseline"}
            </Button>
          )}
        </div>
      </header>
      <section className="rea-ss-hero">
        <div>
          <span>SCENARIO INFORMATION</span>
          <h3>{title(scenario.name)}</h3>
          <p>{scenario.description || "No description provided"}</p>
          <div className="rea-ss-hero__tags">
            <span>{String(scenario.code ?? "").toUpperCase()}</span>
            <span>{title(scenario.project?.name)}</span>
            <span>{title(scenario.project?.category?.name)}</span>
          </div>
        </div>
        <aside>
          <small>BASELINE APPROVAL</small>
          <strong>
            {baseline
              ? "Approved"
              : readiness.is_ready
                ? "Ready for review"
                : "Configuration pending"}
          </strong>
          <span>
            {baseline
              ? `Approved ${date(scenario.approved_at)}`
              : `${count(readiness.completed_checks)} of ${count(readiness.total_checks)} checks passed`}
          </span>
        </aside>
      </section>
      <Row gutter={[12, 12]} className="rea-ss-row">
        {[
          [
            "Candidate Areas",
            stats.total_candidate_areas,
            `${count(stats.manual_candidate_areas)} manual · ${count(stats.automatic_candidate_areas)} automatic`,
            <EnvironmentOutlined />,
            "green",
          ],
          [
            "Planning Lots",
            stats.total_lots,
            "Defined lots",
            <PartitionOutlined />,
            "blue",
          ],
          [
            "Locations",
            stats.total_locations,
            `${count(configured)} configured · ${count(stats.unconfigured_locations)} pending`,
            <ProjectOutlined />,
            "amber",
          ],
          [
            "Milestones",
            stats.total_milestones,
            "Planned milestones",
            <FileDoneOutlined />,
            "purple",
          ],
          [
            "Activities",
            stats.total_activities,
            "Planned activities",
            <AppstoreOutlined />,
            "teal",
          ],
          [
            "Cost Estimates",
            stats.total_cost_estimates,
            "Saved estimates",
            <CalculatorOutlined />,
            "green",
          ],
        ].map(([name, value, detail, icon, tone]) => (
          <Col xs={12} md={8} xl={4} key={name}>
            <Metric
              name={name}
              value={count(value)}
              detail={detail}
              icon={icon}
              tone={tone}
            />
          </Col>
        ))}
      </Row>
      <Row gutter={[14, 14]} className="rea-ss-row">
        <Col xs={24} lg={8}>
          <Panel
            name="Financial Overview"
            subtitle="Budget and estimated costs"
            icon={<FundOutlined />}
          >
            <div className="rea-ss-finance">
              <Info
                name="Budget limit"
                value={budget == null ? "Not set" : money(budget, currency)}
              />
              <Info name="Estimated cost" value={money(total, currency)} />
              <div className="rea-ss-progress">
                <span>
                  Budget utilization{" "}
                  <strong>
                    {n(cost.budget_utilization_percentage).toFixed(2)}%
                  </strong>
                </span>
                <Progress
                  percent={Math.max(
                    0,
                    Math.min(100, n(cost.budget_utilization_percentage)),
                  )}
                  showInfo={false}
                  strokeColor={
                    balance != null && balance < 0 ? "#dc2626" : "#7bb73d"
                  }
                />
              </div>
              <div
                className={`rea-ss-finance__balance ${balance != null && balance < 0 ? "is-negative" : ""}`}
              >
                <span>
                  {balance != null && balance < 0
                    ? "Over budget"
                    : "Remaining budget"}
                </span>
                <strong>
                  {balance == null ? "—" : money(Math.abs(balance), currency)}
                </strong>
              </div>
            </div>
          </Panel>
        </Col>
        <Col xs={24} lg={8}>
          <Panel
            name="Location Configuration"
            subtitle="Assigned locations and readiness"
            icon={<EnvironmentOutlined />}
          >
            <div className="rea-ss-config">
              <strong>{configuredPercent.toFixed(1)}%</strong>
              <span>Locations configured</span>
              <Progress
                percent={configuredPercent}
                showInfo={false}
                strokeColor="#176b3a"
              />
              <div>
                <Info name="Configured" value={count(configured)} />
                <Info
                  name="Pending"
                  value={count(stats.unconfigured_locations)}
                />
              </div>
              <small>
                {count(stats.selected_candidate_areas)} selected candidate areas
              </small>
            </div>
          </Panel>
        </Col>
        <Col xs={24} lg={8}>
          <Panel
            name="Approval Readiness"
            subtitle="Scenario validation checks"
            icon={<AuditOutlined />}
            extra={
              <Tag color={readiness.is_ready ? "success" : "warning"}>
                {readiness.is_ready ? "API: Ready" : "Pending"}
              </Tag>
            }
          >
            <div className="rea-ss-checks">
              <strong>
                {count(readiness.completed_checks)} /{" "}
                {count(readiness.total_checks)} checks passed
              </strong>
              <Progress
                percent={n(readiness.completion_percentage)}
                showInfo={false}
                strokeColor="#176b3a"
              />
              {(readiness.checks ?? []).map((c) => (
                <div key={c.key}>
                  <span className={c.passed ? "ok" : "bad"}>
                    {c.passed ? (
                      <CheckCircleOutlined />
                    ) : (
                      <ExclamationCircleOutlined />
                    )}
                  </span>
                  {c.label}
                </div>
              ))}
            </div>
          </Panel>
        </Col>
      </Row>
      {(mismatch ||
        overBudgetLots.length > 0 ||
        (readiness.issues ?? []).length > 0) && (
        <div className="rea-ss-alerts">
          {mismatch && (
            <Alert
              type="warning"
              showIcon
              title="Approval readiness is inconsistent"
              description={`${count(stats.unconfigured_locations)} locations are unconfigured, but the API reports ready. Approval is disabled until this is corrected.`}
            />
          )}
          {overBudgetLots.length > 0 && (
            <Alert
              type="warning"
              showIcon
              title={`${overBudgetLots.length} lot(s) exceed their allocated budget`}
              description="Review individual lot budgets before approving."
            />
          )}
          {(readiness.issues ?? []).map((x, i) => (
            <Alert
              type="warning"
              showIcon
              key={i}
              title={
                typeof x === "string"
                  ? x
                  : x.message || x.label || "Approval issue"
              }
            />
          ))}
        </div>
      )}
      <Row gutter={[14, 14]} className="rea-ss-row">
        <Col xs={24} lg={12}>
          <Panel
            name="Cost Distribution"
            subtitle="Milestone and activity-based estimates"
            icon={<PieChartOutlined />}
            extra={<Tag color="green">{compact(total, currency)}</Tag>}
          >
            <CostDonut items={breakdown} total={total} currency={currency} />
          </Panel>
        </Col>
        <Col xs={24} lg={12}>
          <Panel
            name="Scenario Information"
            subtitle="Planning details and costing configuration"
            icon={<InfoCircleOutlined />}
          >
            <div className="rea-ss-information">
              <Info
                name="Scenario code"
                value={String(scenario.code ?? "").toUpperCase()}
              />
              <Info name="Project" value={title(scenario.project?.name)} />
              <Info
                name="Project category"
                value={title(scenario.project?.category?.name)}
              />
              <Info name="Status" value={title(scenario.status)} />
              <Info name="Baseline" value={baseline ? "Yes" : "No"} />
              <Info
                name="Milestone-based"
                value={count(milestone.by_costing_method?.milestone)}
              />
              <Info
                name="Activity-based"
                value={count(milestone.by_costing_method?.activity)}
              />
              <Info name="Created" value={date(scenario.created_at)} />
              <Info name="Last updated" value={date(scenario.updated_at)} />
              <Info name="Approved" value={date(scenario.approved_at)} />
            </div>
          </Panel>
        </Col>
      </Row>
      <div className="rea-ss-row">
        <Panel
          name="Lot Financial Breakdown"
          subtitle="Budget limits, costs and configuration across all lots"
          icon={<PartitionOutlined />}
          extra={<Tag>{count(lots.length)} Lots</Tag>}
        >
          <Table
            rowKey="id"
            columns={columns}
            dataSource={lots}
            size="small"
            scroll={{ x: 850 }}
            pagination={{ pageSize: 7, showSizeChanger: false }}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}>
                  <strong>Scenario Total</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="center">
                  {count(locations)}
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} align="right">
                  {budget == null ? "—" : compact(budget, currency)}
                </Table.Summary.Cell>
                <Table.Summary.Cell index={3} align="right">
                  <strong>{compact(total, currency)}</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={4} align="right">
                  {balance == null ? "—" : compact(balance, currency)}
                </Table.Summary.Cell>
                <Table.Summary.Cell index={5} />
              </Table.Summary.Row>
            )}
          />
        </Panel>
      </div>
      <footer className="rea-ss-footer">
        <span>
          <InfoCircleOutlined /> Figures reflect the latest saved planning
          estimates. Approval must be validated again by the backend.
        </span>
        <span>Created {date(scenario.created_at)}</span>
      </footer>
      <Modal
        title="Approve Scenario as Baseline"
        open={confirmOpen}
        onCancel={() => !approving && setConfirmOpen(false)}
        onOk={approve}
        okText="Approve as Baseline"
        okButtonProps={{ disabled: !eligible }}
        confirmLoading={approving}
      >
        <p>
          Approve <strong>{title(scenario.name)}</strong> as the baseline for{" "}
          <strong>{title(scenario.project?.name)}</strong>?
        </p>
        <p>
          Current estimated cost: <strong>{money(total, currency)}</strong>
        </p>
        <Alert
          showIcon
          type="warning"
          title="Baseline approval locks direct planning changes; future scope changes require variations."
        />
      </Modal>
    </div>
  );
}
