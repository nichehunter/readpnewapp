"use client";

import { useState } from "react";
import {
  Button,
  Card,
  Col,
  Row,
  Select,
  Table,
  Tag,
  Progress,
  Modal,
  Space,
} from "antd";
import {
  DashboardOutlined,
  FileTextOutlined,
  WalletOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  AuditOutlined,
  TruckOutlined,
  ThunderboltOutlined,
  TeamOutlined,
  CalendarOutlined,
  ArrowRightOutlined,
  BankOutlined,
  SafetyCertificateOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import "@/styles/digital/cmdashboard.scss";

const contracts = [
  {
    id: "REA/2026/LOT-01",
    name: "Rural Electrification – Dodoma",
    region: "Dodoma",
    contractor: "Demo Contractor A",
    value: 4800000000,
    invoiced: 3200000000,
    paid: 2800000000,
    progress: 78,
    planned: 85,
    status: "Active",
    deadline: "2027-03-31",
    locations: 24,
  },
  {
    id: "REA/2026/LOT-04",
    name: "Grid Extension – Singida",
    region: "Singida",
    contractor: "Demo Contractor B",
    value: 3600000000,
    invoiced: 2100000000,
    paid: 1800000000,
    progress: 62,
    planned: 65,
    status: "Active",
    deadline: "2027-05-30",
    locations: 18,
  },
  {
    id: "REA/2025/LOT-09",
    name: "Last Mile Connections – Morogoro",
    region: "Morogoro",
    contractor: "Demo Contractor A",
    value: 2100000000,
    invoiced: 2100000000,
    paid: 2100000000,
    progress: 100,
    planned: 100,
    status: "Completed",
    deadline: "2026-12-15",
    locations: 12,
  },
];
const operations = [
  {
    name: "Customer connections",
    unit: "customers",
    target: [2400, 1800, 1200],
    done: [1872, 1116, 1200],
    icon: <TeamOutlined />,
  },
  {
    name: "Pole installations",
    unit: "poles",
    target: [1200, 900, 600],
    done: [960, 630, 600],
    icon: <ThunderboltOutlined />,
  },
  {
    name: "MV distribution lines",
    unit: "km",
    target: [80, 60, 40],
    done: [62, 36, 40],
    icon: <ThunderboltOutlined />,
  },
  {
    name: "Transformers installed",
    unit: "units",
    target: [30, 24, 16],
    done: [23, 15, 16],
    icon: <SafetyCertificateOutlined />,
  },
];
const workflows = [
  {
    name: "Work progress",
    icon: <ThunderboltOutlined />,
    counts: [
      [36, 8, 2],
      [24, 5, 1],
      [40, 0, 0],
    ],
  },
  {
    name: "Inspection requests",
    icon: <AuditOutlined />,
    counts: [
      [12, 4, 1],
      [8, 3, 1],
      [15, 0, 0],
    ],
  },
  {
    name: "Factory acceptance (FAT)",
    icon: <SafetyCertificateOutlined />,
    counts: [
      [8, 2, 0],
      [6, 1, 1],
      [5, 0, 0],
    ],
  },
  {
    name: "Site acceptance (SAT)",
    icon: <TruckOutlined />,
    counts: [
      [6, 3, 1],
      [4, 2, 0],
      [5, 0, 0],
    ],
  },
  {
    name: "Work surveys",
    icon: <FileTextOutlined />,
    counts: [
      [20, 2, 1],
      [14, 1, 0],
      [12, 0, 0],
    ],
  },
  {
    name: "Implementation schedules",
    icon: <CalendarOutlined />,
    counts: [
      [2, 1, 0],
      [1, 0, 0],
      [1, 0, 0],
    ],
  },
  {
    name: "Material schedules",
    icon: <TruckOutlined />,
    counts: [
      [2, 0, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  },
  {
    name: "Work done certification",
    icon: <CheckCircleOutlined />,
    counts: [
      [8, 3, 1],
      [5, 2, 1],
      [9, 0, 0],
    ],
  },
  {
    name: "Pole line GIS review",
    icon: <ThunderboltOutlined />,
    counts: [
      [12, 2, 0],
      [8, 1, 1],
      [10, 0, 0],
    ],
  },
  {
    name: "Invoices",
    icon: <WalletOutlined />,
    counts: [
      [4, 1, 0],
      [3, 1, 0],
      [3, 0, 0],
    ],
  },
];
const materials = [
  {
    name: "Concrete poles",
    unit: "pcs",
    values: [
      [1200, 1000, 950],
      [900, 700, 650],
      [600, 600, 600],
    ],
  },
  {
    name: "Distribution transformers",
    unit: "pcs",
    values: [
      [30, 25, 23],
      [24, 18, 15],
      [16, 16, 16],
    ],
  },
  {
    name: "Conductors",
    unit: "km",
    values: [
      [160, 140, 130],
      [120, 90, 80],
      [80, 80, 80],
    ],
  },
  {
    name: "Energy meters",
    unit: "pcs",
    values: [
      [2400, 2000, 1900],
      [1800, 1300, 1200],
      [1200, 1200, 1200],
    ],
  },
];
const tasks = [
  {
    id: "INS-026",
    contract: 0,
    title: "Inspection of installed MV line",
    type: "Inspection",
    date: "2026-12-29",
    status: "Scheduled",
  },
  {
    id: "FAT-014",
    contract: 1,
    title: "Transformer factory acceptance test",
    type: "FAT",
    date: "2026-12-30",
    status: "Awaiting approval",
  },
  {
    id: "SAT-019",
    contract: 0,
    title: "Site acceptance of concrete poles",
    type: "SAT",
    date: "2027-01-04",
    status: "Awaiting approval",
  },
  {
    id: "WP-082",
    contract: 1,
    title: "Follow up returned work progress report",
    type: "Work progress",
    date: "2027-01-05",
    status: "Returned",
  },
  {
    id: "INV-008",
    contract: 0,
    title: "Review interim invoice",
    type: "Invoice",
    date: "2027-01-06",
    status: "Awaiting approval",
  },
];
const activities = [
  {
    contract: 0,
    title: "Work progress approved",
    description: "Installation of 48 poles verified by contract manager",
    date: "27 Dec 2026",
    color: "green",
  },
  {
    contract: 1,
    title: "FAT request received",
    description: "Batch of distribution transformers",
    date: "26 Dec 2026",
    color: "blue",
  },
  {
    contract: 0,
    title: "Payment recorded",
    description: "TZS 400 million – interim invoice",
    date: "24 Dec 2026",
    color: "green",
  },
  {
    contract: 2,
    title: "Physical implementation completed",
    description: "All planned locations completed",
    date: "15 Dec 2026",
    color: "green",
  },
];
const money = (n) => `TZS ${new Intl.NumberFormat("en-TZ").format(n)}`;
const compact = (n) =>
  `TZS ${n >= 1e9 ? (n / 1e9).toFixed(2) + "B" : (n / 1e6).toFixed(1) + "M"}`;
const percent = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const fmt = (n) => new Intl.NumberFormat("en-TZ").format(n);
const statusColor = (s) =>
  ({
    Active: "processing",
    Completed: "success",
    Scheduled: "blue",
    "Awaiting approval": "orange",
    Returned: "red",
  })[s] || "default";
function Metric({ label, value, description, icon, tone = "green" }) {
  return (
    <div className={`cm-metric ${tone}`}>
      <div className="cm-metric-top">
        <span>{label}</span>
        <span className="cm-metric-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  );
}
export default function ContractManagerDashboard() {
  const [selection, setSelection] = useState("all");
  const [contractor, setContractor] = useState("all");
  const [detail, setDetail] = useState(null);
  const indices = contracts
    .map((_, i) => i)
    .filter(
      (i) =>
        (selection === "all" || String(i) === selection) &&
        (contractor === "all" || contracts[i].contractor === contractor),
    );
  const selected = indices.map((i) => contracts[i]);
  const sum = (key) => selected.reduce((a, c) => a + c[key], 0);
  const total = sum("value"),
    invoiced = sum("invoiced"),
    paid = sum("paid");
  const aggregate = (rows) =>
    indices.reduce((a, i) => a.map((v, j) => v + rows[i][j]), [0, 0, 0]);
  const pending = workflows.reduce((a, w) => a + aggregate(w.counts)[1], 0);
  const returned = workflows.reduce((a, w) => a + aggregate(w.counts)[2], 0);
  const physical = Math.round(
    selected.reduce((a, c) => a + c.progress, 0) / Math.max(selected.length, 1),
  );
  const columns = [
    {
      title: "Contract",
      key: "contract",
      width: 270,
      render: (_, r) => (
        <div className="cm-contract-name">
          <b>{r.name}</b>
          <small>
            {r.id} · {r.locations} locations
          </small>
        </div>
      ),
    },
    { title: "Contractor", dataIndex: "contractor", width: 160 },
    {
      title: "Schedule variance",
      key: "variance",
      width: 140,
      render: (_, r) => (
        <Tag color={r.progress < r.planned ? "orange" : "green"}>
          {r.progress - r.planned} pp
        </Tag>
      ),
    },
    { title: "Contract value", dataIndex: "value", render: compact },
    { title: "Paid", dataIndex: "paid", render: compact },
    {
      title: "Physical progress",
      key: "progress",
      width: 170,
      render: (_, r) => (
        <Progress percent={r.progress} size="small" strokeColor="#7bb73d" />
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (s) => <Tag color={statusColor(s)}>{s}</Tag>,
    },
    { title: "Deadline", dataIndex: "deadline" },
    {
      title: "",
      key: "action",
      render: (_, r) => (
        <Button
          type="text"
          icon={<ArrowRightOutlined />}
          onClick={() => setDetail({ kind: "contract", record: r })}
          aria-label="View contract details"
        />
      ),
    },
  ];
  return (
    <div className="contract-manager-dashboard">
      <header className="cm-header">
        <div>
          <div className="cm-eyebrow">
            <DashboardOutlined /> CONTRACT MANAGEMENT WORKSPACE
          </div>
          <h1>Contract Manager Dashboard</h1>
          <p>
            Supervise assigned contracts, review submissions and monitor
            delivery performance.
          </p>
        </div>
        <div className="cm-controls">
          <Tag>Demonstration data</Tag>
          <Select
            value={contractor}
            onChange={(v) => {
              setContractor(v);
              setSelection("all");
            }}
            options={[
              { value: "all", label: "All contractors" },
              ...Array.from(new Set(contracts.map((c) => c.contractor))).map(
                (c) => ({ value: c, label: c }),
              ),
            ]}
          />
          <Select
            value={selection}
            onChange={setSelection}
            options={[
              { value: "all", label: "All contracts" },
              ...contracts.map((c, i) => ({
                value: String(i),
                label: c.region + " – " + c.id,
                disabled: contractor !== "all" && c.contractor !== contractor,
              })),
            ]}
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              setSelection("all");
              setContractor("all");
            }}
          >
            Reset
          </Button>
        </div>
      </header>
      <div className="cm-banner">
        <div>
          <span>ASSIGNED CONTRACT PORTFOLIO</span>
          <h2>Rural electrification implementation</h2>
          <p>
            {selected.length} contracts · {sum("locations")} project locations ·
            Reporting date: 28 December 2026
          </p>
        </div>
        <div className="cm-banner-stat">
          <strong>{physical}%</strong>
          <span>Average physical progress</span>
        </div>
      </div>
      <Row gutter={[14, 14]} className="cm-section">
        <Col xs={12} xl={6}>
          <Metric
            label="Contract value"
            value={compact(total)}
            description={`${selected.length} awarded contracts`}
            icon={<FileTextOutlined />}
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Total invoiced"
            value={compact(invoiced)}
            description={`${percent(invoiced, total)}% of contract value`}
            icon={<BankOutlined />}
            tone="blue"
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Amount paid"
            value={compact(paid)}
            description={`${percent(paid, total)}% of contract value`}
            icon={<WalletOutlined />}
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Outstanding invoices"
            value={compact(invoiced - paid)}
            description="Invoiced amount not yet paid"
            icon={<ClockCircleOutlined />}
            tone="gold"
          />
        </Col>
      </Row>
      <Row gutter={[14, 14]} className="cm-section">
        <Col xs={12} xl={6}>
          <Metric
            label="Active contracts"
            value={selected.filter((c) => c.status === "Active").length}
            description="Under implementation"
            icon={<FileTextOutlined />}
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Completed contracts"
            value={selected.filter((c) => c.status === "Completed").length}
            description="Physical implementation completed"
            icon={<CheckCircleOutlined />}
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Pending CM review"
            value={pending}
            description="Across review categories"
            icon={<ClockCircleOutlined />}
            tone="gold"
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Returned items"
            value={returned}
            description="Awaiting contractor corrections"
            icon={<AuditOutlined />}
            tone="red"
          />
        </Col>
      </Row>
      <Row gutter={[16, 16]} className="cm-section">
        <Col xs={24} lg={12}>
          <Card title="Financial performance" className="cm-card">
            <div className="cm-finance-total">
              <small>Total contract value</small>
              <strong>{money(total)}</strong>
            </div>
            <div className="cm-stacked">
              <div
                style={{
                  width: `${(paid / Math.max(total, 1)) * 100}%`,
                  background: "#7bb73d",
                }}
              />
              <div
                style={{
                  width: `${((invoiced - paid) / Math.max(total, 1)) * 100}%`,
                  background: "#fcc626",
                }}
              />
              <div
                style={{
                  width: `${((total - invoiced) / Math.max(total, 1)) * 100}%`,
                  background: "#e5eaf0",
                }}
              />
            </div>
            {[
              ["Paid", paid, "#7bb73d"],
              ["Invoiced but unpaid", invoiced - paid, "#fcc626"],
              ["Not yet invoiced", total - invoiced, "#e5eaf0"],
            ].map(([label, value, color]) => (
              <div className="cm-finance-row" key={label}>
                <span>
                  <i style={{ background: color }} />
                  {label}
                </span>
                <b>{money(value)}</b>
              </div>
            ))}
            <div className="cm-note">
              Outstanding invoices are not the same as the remaining contract
              value.
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Physical implementation" className="cm-card">
            {operations.map((o) => {
              const target = indices.reduce((a, i) => a + o.target[i], 0),
                done = indices.reduce((a, i) => a + o.done[i], 0);
              return (
                <div className="cm-operation" key={o.name}>
                  <div>
                    <span>
                      {o.icon} {o.name}
                    </span>
                    <b>
                      {fmt(done)} / {fmt(target)} {o.unit}
                    </b>
                  </div>
                  <Progress
                    percent={percent(done, target)}
                    strokeColor="#7bb73d"
                    size="small"
                  />
                </div>
              );
            })}
          </Card>
        </Col>
      </Row>

      <Row gutter={[14, 14]} className="cm-section">
        <Col xs={12} xl={6}>
          <Metric
            label="Assigned contractors"
            value={new Set(selected.map((c) => c.contractor)).size}
            description="Contractors under supervision"
            icon={<TeamOutlined />}
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Behind schedule"
            value={selected.filter((c) => c.progress < c.planned).length}
            description="Actual progress below plan"
            icon={<CalendarOutlined />}
            tone="red"
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Pending inspections"
            value={aggregate(workflows[1].counts)[1]}
            description="Inspection requests awaiting action"
            icon={<AuditOutlined />}
            tone="gold"
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="FAT / SAT pending"
            value={
              aggregate(workflows[2].counts)[1] +
              aggregate(workflows[3].counts)[1]
            }
            description="Material acceptance reviews"
            icon={<SafetyCertificateOutlined />}
            tone="blue"
          />
        </Col>
      </Row>
      <Row gutter={[16, 16]} className="cm-section">
        <Col xs={24} xl={14}>
          <Card title="Planned vs actual implementation" className="cm-card">
            {selected.map((c) => (
              <div className="cm-comparison" key={c.id}>
                <div className="cm-comparison-head">
                  <b>
                    {c.region} · {c.contractor}
                  </b>
                  <Tag color={c.progress < c.planned ? "orange" : "green"}>
                    {c.progress < c.planned
                      ? `${c.planned - c.progress} pp behind`
                      : "On track"}
                  </Tag>
                </div>
                <div className="cm-comparison-line">
                  <span>Planned</span>
                  <Progress
                    percent={c.planned}
                    strokeColor="#9aa8b2"
                    size="small"
                  />
                </div>
                <div className="cm-comparison-line">
                  <span>Actual</span>
                  <Progress
                    percent={c.progress}
                    strokeColor="#7bb73d"
                    size="small"
                  />
                </div>
              </div>
            ))}
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card title="Management attention" className="cm-card">
            <div className="cm-attention">
              <strong>{pending}</strong>
              <div>
                <b>Pending reviews</b>
                <p>Prioritize technical and financial submissions.</p>
              </div>
            </div>
            <div className="cm-attention">
              <strong>{returned}</strong>
              <div>
                <b>Returned submissions</b>
                <p>Follow up contractor corrections.</p>
              </div>
            </div>
            <div className="cm-attention">
              <strong>{compact(invoiced - paid)}</strong>
              <div>
                <b>Unpaid invoices</b>
                <p>Coordinate with finance on outstanding obligations.</p>
              </div>
            </div>
            <div className="cm-note">
              Review counts are illustrative CM workload, not live approval
              tasks.
            </div>
          </Card>
        </Col>
      </Row>
      <Card
        title="Assigned contracts"
        extra={<span className="cm-muted">{selected.length} contracts</span>}
        className="cm-card cm-section"
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={selected}
          pagination={false}
          scroll={{ x: 1250 }}
          size="middle"
        />
      </Card>
      <Card
        title="Approval workload by category"
        extra={<Tag color="orange">{pending} awaiting approval</Tag>}
        className="cm-card cm-section"
      >
        <div className="cm-workflow-grid">
          {workflows.map((w) => {
            const [approved, waiting, back] = aggregate(w.counts);
            return (
              <button
                className="cm-workflow"
                key={w.name}
                onClick={() =>
                  setDetail({
                    kind: "workflow",
                    record: { name: w.name, approved, waiting, back },
                  })
                }
              >
                <div className="cm-workflow-title">
                  <span>{w.icon}</span>
                  <b>{w.name}</b>
                  <ArrowRightOutlined />
                </div>
                <div className="cm-workflow-counts">
                  <div>
                    <strong className="cm-green">{approved}</strong>
                    <small>Approved</small>
                  </div>
                  <div>
                    <strong className="cm-gold">{waiting}</strong>
                    <small>Waiting</small>
                  </div>
                  <div>
                    <strong className="cm-red">{back}</strong>
                    <small>Returned</small>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </Card>
      <Card
        title="Material delivery & site acceptance"
        className="cm-card cm-section"
      >
        <Table
          rowKey="name"
          pagination={false}
          size="middle"
          scroll={{ x: 700 }}
          dataSource={materials.map((m) => {
            const [ordered, delivered, accepted] = aggregate(m.values);
            return {
              ...m,
              ordered,
              delivered,
              accepted,
              outstanding: ordered - delivered,
            };
          })}
          columns={[
            { title: "Material", dataIndex: "name" },
            { title: "Unit", dataIndex: "unit" },
            { title: "Ordered", dataIndex: "ordered", render: fmt },
            { title: "Delivered", dataIndex: "delivered", render: fmt },
            { title: "SAT accepted", dataIndex: "accepted", render: fmt },
            {
              title: "Outstanding delivery",
              dataIndex: "outstanding",
              render: fmt,
            },
            {
              title: "Delivery progress",
              key: "progress",
              width: 180,
              render: (_, r) => (
                <Progress
                  size="small"
                  percent={percent(r.delivered, r.ordered)}
                  strokeColor="#7bb73d"
                />
              ),
            },
          ]}
        />
      </Card>
      <Row gutter={[16, 16]} className="cm-section">
        <Col xs={24} xl={15}>
          <Card
            title="Inspection schedule & upcoming actions"
            className="cm-card"
          >
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              scroll={{ x: 650 }}
              dataSource={tasks.filter((t) => indices.includes(t.contract))}
              columns={[
                {
                  title: "Action",
                  key: "title",
                  render: (_, r) => (
                    <div className="cm-contract-name">
                      <b>{r.title}</b>
                      <small>
                        {r.id} · {contracts[r.contract].region}
                      </small>
                    </div>
                  ),
                },
                { title: "Due date", dataIndex: "date" },
                {
                  title: "Status",
                  dataIndex: "status",
                  render: (s) => <Tag color={statusColor(s)}>{s}</Tag>,
                },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} xl={9}>
          <Card title="Recent activities" className="cm-card">
            <div className="cm-activity-list">
              {activities
                .filter((a) => indices.includes(a.contract))
                .map((a) => (
                  <div className="cm-activity" key={a.title}>
                    <span className={`cm-dot ${a.color}`} />
                    <div>
                      <b>{a.title}</b>
                      <p>{a.description}</p>
                      <small>
                        {a.date} · {contracts[a.contract].region}
                      </small>
                    </div>
                  </div>
                ))}
            </div>
          </Card>
        </Col>
      </Row>
      <Modal
        open={!!detail}
        onCancel={() => setDetail(null)}
        footer={<Button onClick={() => setDetail(null)}>Close</Button>}
        title={
          detail?.kind === "contract"
            ? "Contract overview"
            : detail?.record?.name
        }
      >
        {detail?.kind === "contract" ? (
          <div className="cm-modal-details">
            <h3>{detail.record.name}</h3>
            <p>{detail.record.id}</p>
            {[
              ["Contractor", detail.record.contractor],
              ["Contract value", money(detail.record.value)],
              ["Invoiced", money(detail.record.invoiced)],
              ["Paid", money(detail.record.paid)],
              [
                "Outstanding invoices",
                money(detail.record.invoiced - detail.record.paid),
              ],
              ["Planned progress", `${detail.record.planned}%`],
              ["Actual progress", `${detail.record.progress}%`],
              ["Deadline", detail.record.deadline],
            ].map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
        ) : (
          detail && (
            <div className="cm-modal-details">
              {[
                ["Approved", detail.record.approved],
                ["Awaiting approval", detail.record.waiting],
                ["Returned", detail.record.back],
              ].map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
              <p>
                Illustrative review totals for the selected contracts. No
                approval is submitted from this demonstration.
              </p>
            </div>
          )
        )}
      </Modal>
      <footer className="cm-footer">
        REA Digital Platform (READP) · Energising Rural Transformation
      </footer>
    </div>
  );
}
export { ContractManagerDashboard };
