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
import "@/styles/contractor/dashboard.scss";

const contracts = [
  {
    id: "REA/2026/LOT-01",
    name: "Rural Electrification – Dodoma",
    region: "Dodoma",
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
    title: "Correct returned work progress report",
    type: "Work progress",
    date: "2027-01-05",
    status: "Returned",
  },
  {
    id: "INV-008",
    contract: 0,
    title: "Interim payment certificate review",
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
    title: "FAT request submitted",
    description: "Batch of distribution transformers",
    date: "26 Dec 2026",
    color: "blue",
  },
  {
    contract: 0,
    title: "Payment received",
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
    <div className={`cd-metric ${tone}`}>
      <div className="cd-metric-top">
        <span>{label}</span>
        <span className="cd-metric-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  );
}
export default function ContractorDashboard() {
  const [selection, setSelection] = useState("all");
  const [detail, setDetail] = useState(null);
  const indices = selection === "all" ? [0, 1, 2] : [Number(selection)];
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
    selected.reduce((a, c) => a + c.progress, 0) / selected.length,
  );
  const columns = [
    {
      title: "Contract",
      key: "contract",
      width: 270,
      render: (_, r) => (
        <div className="cd-contract-name">
          <b>{r.name}</b>
          <small>
            {r.id} · {r.locations} locations
          </small>
        </div>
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
    <div className="contractor-dashboard">
      <header className="cd-header">
        <div>
          <div className="cd-eyebrow">
            <DashboardOutlined /> CONTRACTOR WORKSPACE
          </div>
          <h1>Contractor Dashboard</h1>
          <p>
            Monitor your contracts, implementation progress and financial
            performance.
          </p>
        </div>
        <div className="cd-controls">
          <Tag>Demonstration data</Tag>
          <Select
            value={selection}
            onChange={setSelection}
            options={[
              { value: "all", label: "All contracts" },
              ...contracts.map((c, i) => ({
                value: String(i),
                label: c.region + " – " + c.id,
              })),
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={() => setSelection("all")}>
            Reset
          </Button>
        </div>
      </header>
      <div className="cd-banner">
        <div>
          <span>CONTRACTOR PORTFOLIO</span>
          <h2>Rural electrification implementation</h2>
          <p>
            {selected.length} contracts · {sum("locations")} project locations ·
            Reporting date: 28 December 2026
          </p>
        </div>
        <div className="cd-banner-stat">
          <strong>{physical}%</strong>
          <span>Average physical progress</span>
        </div>
      </div>
      <Row gutter={[14, 14]} className="cd-section">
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
      <Row gutter={[14, 14]} className="cd-section">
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
            label="Awaiting approval"
            value={pending}
            description="Across all workflow categories"
            icon={<ClockCircleOutlined />}
            tone="gold"
          />
        </Col>
        <Col xs={12} xl={6}>
          <Metric
            label="Returned items"
            value={returned}
            description="Require contractor attention"
            icon={<AuditOutlined />}
            tone="red"
          />
        </Col>
      </Row>
      <Row gutter={[16, 16]} className="cd-section">
        <Col xs={24} lg={12}>
          <Card title="Financial performance" className="cd-card">
            <div className="cd-finance-total">
              <small>Total contract value</small>
              <strong>{money(total)}</strong>
            </div>
            <div className="cd-stacked">
              <div
                style={{
                  width: `${(paid / total) * 100}%`,
                  background: "#7bb73d",
                }}
              />
              <div
                style={{
                  width: `${((invoiced - paid) / total) * 100}%`,
                  background: "#fcc626",
                }}
              />
              <div
                style={{
                  width: `${((total - invoiced) / total) * 100}%`,
                  background: "#e5eaf0",
                }}
              />
            </div>
            {[
              ["Paid", paid, "#7bb73d"],
              ["Invoiced but unpaid", invoiced - paid, "#fcc626"],
              ["Not yet invoiced", total - invoiced, "#e5eaf0"],
            ].map(([label, value, color]) => (
              <div className="cd-finance-row" key={label}>
                <span>
                  <i style={{ background: color }} />
                  {label}
                </span>
                <b>{money(value)}</b>
              </div>
            ))}
            <div className="cd-note">
              Outstanding invoices are not the same as the remaining contract
              value.
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Physical implementation" className="cd-card">
            {operations.map((o) => {
              const target = indices.reduce((a, i) => a + o.target[i], 0),
                done = indices.reduce((a, i) => a + o.done[i], 0);
              return (
                <div className="cd-operation" key={o.name}>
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
      <Card
        title="My contracts"
        extra={<span className="cd-muted">{selected.length} contracts</span>}
        className="cd-card cd-section"
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={selected}
          pagination={false}
          scroll={{ x: 950 }}
          size="middle"
        />
      </Card>
      <Card
        title="Approvals & workflow status"
        extra={<Tag color="orange">{pending} awaiting approval</Tag>}
        className="cd-card cd-section"
      >
        <div className="cd-workflow-grid">
          {workflows.map((w) => {
            const [approved, waiting, back] = aggregate(w.counts);
            return (
              <button
                className="cd-workflow"
                key={w.name}
                onClick={() =>
                  setDetail({
                    kind: "workflow",
                    record: { name: w.name, approved, waiting, back },
                  })
                }
              >
                <div className="cd-workflow-title">
                  <span>{w.icon}</span>
                  <b>{w.name}</b>
                  <ArrowRightOutlined />
                </div>
                <div className="cd-workflow-counts">
                  <div>
                    <strong className="cd-green">{approved}</strong>
                    <small>Approved</small>
                  </div>
                  <div>
                    <strong className="cd-gold">{waiting}</strong>
                    <small>Waiting</small>
                  </div>
                  <div>
                    <strong className="cd-red">{back}</strong>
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
        className="cd-card cd-section"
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
      <Row gutter={[16, 16]} className="cd-section">
        <Col xs={24} xl={15}>
          <Card title="Upcoming deadlines & actions" className="cd-card">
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
                    <div className="cd-contract-name">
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
          <Card title="Recent activities" className="cd-card">
            <div className="cd-activity-list">
              {activities
                .filter((a) => indices.includes(a.contract))
                .map((a) => (
                  <div className="cd-activity" key={a.title}>
                    <span className={`cd-dot ${a.color}`} />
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
          <div className="cd-modal-details">
            <h3>{detail.record.name}</h3>
            <p>{detail.record.id}</p>
            {[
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
            <div className="cd-modal-details">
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
              <p>Illustrative workflow totals for the selected contracts.</p>
            </div>
          )
        )}
      </Modal>
      <footer className="cd-footer">
        REA Digital Platform (READP) · Energising Rural Transformation
      </footer>
    </div>
  );
}
export { ContractorDashboard };
