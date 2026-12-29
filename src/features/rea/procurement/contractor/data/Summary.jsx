/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarCircleOutlined,
  FileDoneOutlined,
  FileProtectOutlined,
  FileTextOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
} from "recharts";
import { loadContractorSummary } from "@/services/procurementService";
import "@/styles/digital/procurement/contractorsummary.scss";

const { Title, Text } = Typography;
const COLORS = {
  active: "#70b83b",
  completed: "#1e7e42",
  suspended: "#f0b429",
  approved: "#4b9a2f",
  draft: "#8b98a5",
  terminated: "#d9534f",
  closed: "#526c7b",
};
const STATUS_COLORS = {
  active: "success",
  completed: "green",
  suspended: "warning",
  approved: "processing",
  draft: "default",
  terminated: "error",
  closed: "default",
  inactive: "default",
};
const n = (value) => Number(value ?? 0) || 0;
const fmtNum = (value) => new Intl.NumberFormat("en-TZ").format(n(value));
const fmtMoney = (value, currency = "TZS") =>
  `${currency} ${new Intl.NumberFormat("en-TZ", { maximumFractionDigits: 0 }).format(n(value))}`;
const compactMoney = (value, currency = "TZS") => {
  const amount = n(value);
  const units = [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  const match = units.find(([unit]) => Math.abs(amount) >= unit);
  return `${currency} ${match ? `${(amount / match[0]).toFixed(2)}${match[1]}` : fmtNum(amount)}`;
};
const fmtDate = (value) => {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).format(date);
};
const titleCase = (value) =>
  String(value || "Unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
const statusTag = (status) => (
  <Tag color={STATUS_COLORS[status] || "default"}>{titleCase(status)}</Tag>
);

function MetricCard({ title, value, note, icon, tone = "green", progress }) {
  return (
    <Card
      className={`contractor-summary__metric contractor-summary__metric--${tone}`}
    >
      <div className="contractor-summary__metric-top">
        <Text className="contractor-summary__metric-label">{title}</Text>
        <span className="contractor-summary__metric-icon">{icon}</span>
      </div>
      <div className="contractor-summary__metric-value">{value}</div>
      {progress !== undefined && (
        <Progress
          percent={Math.min(100, Math.max(0, n(progress)))}
          showInfo={false}
          strokeColor="#70b83b"
          size="small"
        />
      )}
      <div className="contractor-summary__metric-note">{note || "\u00a0"}</div>
    </Card>
  );
}

function PanelTitle({ icon, children, extra }) {
  return (
    <div className="contractor-summary__panel-title">
      <span>
        {icon}
        {children}
      </span>
      {extra}
    </div>
  );
}

export const ContractorSummaryTab = ({ contractorId, onViewContracts }) => {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    let active = true;
    if (!contractorId) {
      setError("Contractor ID is missing.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    loadContractorSummary(contractorId)
      .then((result) => {
        if (active) setData(mockData);
      })
      .catch((err) => {
        if (active) {
          setError(
            err?.response?.data?.detail ||
              err?.message ||
              "Failed to load contractor summary.",
          );
          setData(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contractorId, refreshIndex]);

  const refresh = useCallback(() => setRefreshIndex((v) => v + 1), []);
  const openContract = useCallback(
    (contractId) => {
      if (contractId) router.push(`/procurement/contracts/${contractId}`);
    },
    [router],
  );
  const viewContracts = useCallback(() => {
    if (onViewContracts) onViewContracts();
    else if (contractorId)
      router.push(`/procurement/contractors/${contractorId}?tab=contracts`);
  }, [contractorId, onViewContracts, router]);

  const contractor = data?.contractor || {};
  const summary = data?.summary || {};
  const contractCounts = summary.contracts || {};
  const values = summary.contract_value || {};
  const work = summary.work_progress || {};
  const compliance = summary.compliance || {};
  const deadlines = summary.deadlines || {};
  const attention = summary.attention || {};
  const boq = data?.boq_summary || {};
  const securities = data?.securities_summary || {};
  const docs = data?.documents_summary || {};
  const distribution = useMemo(
    () =>
      (data?.contract_status_distribution || []).filter(
        (item) => n(item.count) > 0,
      ),
    [data],
  );
  const recent = data?.recent_contracts || [];
  const alerts = data?.attention_required || [];
  const expiring = securities.expiring_securities || [];
  const currency = values.currency || boq.currency || "TZS";

  const columns = [
    {
      title: "Contract No.",
      dataIndex: "contract_number",
      key: "contract_number",
      width: 155,
      render: (v, row) => (
        <a
          onClick={(event) => {
            event.stopPropagation();
            openContract(row.id);
          }}
        >
          {v || "—"}
        </a>
      ),
    },
    {
      title: "Project / Lot",
      key: "project",
      width: 240,
      render: (_, row) => (
        <div className="contractor-summary__two-line">
          <strong>{row.project?.name || row.title || "—"}</strong>
          <small>{row.lot?.name || "—"}</small>
        </div>
      ),
    },
    {
      title: "Contract Manager",
      key: "manager",
      width: 170,
      render: (_, row) => row.contract_manager?.full_name || "Not assigned",
    },
    {
      title: "Contract Value",
      key: "value",
      width: 155,
      render: (_, row) => (
        <strong>
          {compactMoney(row.current_amount, row.currency || currency)}
        </strong>
      ),
    },
    {
      title: "Progress",
      dataIndex: "work_progress_percentage",
      key: "progress",
      width: 140,
      render: (v) =>
        v == null ? (
          "—"
        ) : (
          <div className="contractor-summary__table-progress">
            <span>{n(v).toFixed(0)}%</span>
            <Progress
              percent={n(v)}
              size="small"
              showInfo={false}
              strokeColor="#70b83b"
            />
          </div>
        ),
    },
    {
      title: "Completion",
      dataIndex: "current_completion_date",
      key: "completion",
      width: 130,
      render: fmtDate,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 110,
      render: statusTag,
    },
  ];

  if (loading && !data)
    return (
      <div className="contractor-summary">
        <Card className="contractor-summary__main-card">
          <Skeleton active paragraph={{ rows: 13 }} />
        </Card>
      </div>
    );
  if (error && !data)
    return (
      <div className="contractor-summary">
        <Alert
          type="error"
          showIcon
          title="Unable to load contractor summary"
          description={error}
          action={<Button onClick={refresh}>Retry</Button>}
        />
      </div>
    );

  return (
    <div className="contractor-summary">
      <Card className="contractor-summary__main-card" variant={false}>
        <div className="contractor-summary__header">
          <div className="contractor-summary__identity">
            <div className="contractor-summary__avatar">
              <ApartmentOutlined />
            </div>
            <div className="contractor-summary__identity-content">
              <Space size={10} wrap>
                <Title level={4}>
                  {contractor.name || "Contractor Summary"}
                </Title>
                {statusTag(contractor.status)}
              </Space>
              <div className="contractor-summary__identity-meta">
                <span>TIN: {contractor.tin_number || "—"}</span>
                <span>Contact: {contractor.contact_person || "—"}</span>
                <span>{contractor.phone_number || "—"}</span>
                <span>{contractor.email || "—"}</span>
              </div>
            </div>
          </div>
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={refresh}
            >
              Refresh
            </Button>
            <Button icon={<FileTextOutlined />} onClick={viewContracts}>
              View Contracts
            </Button>
          </Space>
        </div>
        {error && (
          <Alert
            className="contractor-summary__error"
            type="warning"
            showIcon
            title={error}
            closable
          />
        )}

        <Row gutter={[12, 12]} className="contractor-summary__metrics">
          <Col xs={24} sm={12} md={8} xl={4}>
            <MetricCard
              title="Total Contracts"
              value={fmtNum(contractCounts.total)}
              note={`Active: ${fmtNum(contractCounts.active)}  |  Completed: ${fmtNum(contractCounts.completed)}  |  Suspended: ${fmtNum(contractCounts.suspended)}`}
              icon={<FileTextOutlined />}
            />
          </Col>
          <Col xs={24} sm={12} md={8} xl={4}>
            <MetricCard
              title="Total Contract Value"
              value={compactMoney(values.current, currency)}
              note={`Original: ${compactMoney(values.original, currency)}  |  ${n(values.variation_percentage) >= 0 ? "+" : ""}${n(values.variation_percentage).toFixed(2)}%`}
              icon={<DollarCircleOutlined />}
              tone="gold"
            />
          </Col>
          <Col xs={24} sm={12} md={8} xl={4}>
            <MetricCard
              title="Overall Work Progress"
              value={`${n(work.overall_percentage).toFixed(0)}%`}
              note={`${fmtNum(work.total_contracts_with_progress)} contracts reporting progress`}
              icon={<CheckCircleOutlined />}
              progress={work.overall_percentage}
            />
          </Col>
          <Col xs={24} sm={12} md={8} xl={4}>
            <MetricCard
              title="Compliance (Documents)"
              value={`${n(compliance.compliance_percentage).toFixed(0)}%`}
              note={`Verified: ${fmtNum(compliance.verified_documents)} / ${fmtNum(compliance.total_required_documents)}`}
              icon={<SafetyCertificateOutlined />}
              progress={compliance.compliance_percentage}
            />
          </Col>
          <Col xs={24} sm={12} md={8} xl={4}>
            <MetricCard
              title="Upcoming Deadlines"
              value={fmtNum(deadlines.upcoming_within_30_days)}
              note="Within next 30 days"
              icon={<CalendarOutlined />}
              tone="gold"
            />
          </Col>
          <Col xs={24} sm={12} md={8} xl={4}>
            <MetricCard
              title="Contracts Requiring Attention"
              value={fmtNum(attention.contracts_requiring_attention)}
              note={`${fmtNum(attention.total_alerts)} alert(s)`}
              icon={<WarningOutlined />}
              tone="gold"
            />
          </Col>
        </Row>

        <Row gutter={[14, 14]} className="contractor-summary__section-row">
          <Col xs={24} lg={12} xl={8}>
            <Card
              className="contractor-summary__panel"
              title={
                <PanelTitle icon={<ApartmentOutlined />}>
                  Contractor Profile
                </PanelTitle>
              }
            >
              <Descriptions
                column={1}
                size="small"
                colon={false}
                className="contractor-summary__descriptions"
                items={[
                  {
                    key: "name",
                    label: "Registered Name",
                    children: contractor.name || "—",
                  },
                  {
                    key: "tin",
                    label: "TIN Number",
                    children: contractor.tin_number || "—",
                  },
                  {
                    key: "contact",
                    label: "Contact Person",
                    children: contractor.contact_person || "—",
                  },
                  {
                    key: "phone",
                    label: "Phone Number",
                    children: contractor.phone_number || "—",
                  },
                  {
                    key: "email",
                    label: "Email",
                    children: contractor.email || "—",
                  },
                  {
                    key: "address",
                    label: "Address",
                    children: contractor.address || "—",
                  },
                  {
                    key: "status",
                    label: "Status",
                    children: statusTag(contractor.status),
                  },
                  {
                    key: "remarks",
                    label: "Remarks",
                    children: contractor.remarks || "—",
                  },
                ]}
              />
            </Card>
          </Col>
          <Col xs={24} lg={12} xl={8}>
            <Card
              className="contractor-summary__panel"
              title={
                <PanelTitle icon={<CheckCircleOutlined />}>
                  Contracts by Status
                </PanelTitle>
              }
            >
              {distribution.length ? (
                <div className="contractor-summary__status-layout">
                  <div className="contractor-summary__donut">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={distribution}
                          dataKey="count"
                          nameKey="label"
                          innerRadius="64%"
                          outerRadius="88%"
                          paddingAngle={2}
                          stroke="none"
                        >
                          {distribution.map((item) => (
                            <Cell
                              key={item.status}
                              fill={COLORS[item.status] || "#a0aab3"}
                            />
                          ))}
                        </Pie>
                        <ChartTooltip formatter={(v, name) => [v, name]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="contractor-summary__donut-center">
                      <strong>{fmtNum(contractCounts.total)}</strong>
                      <small>Contracts</small>
                    </div>
                  </div>
                  <div className="contractor-summary__legend">
                    {distribution.map((item) => (
                      <div
                        className="contractor-summary__legend-row"
                        key={item.status}
                      >
                        <span>
                          <i
                            style={{
                              background: COLORS[item.status] || "#a0aab3",
                            }}
                          />
                          {item.label || titleCase(item.status)}
                        </span>
                        <strong>
                          {fmtNum(item.count)}{" "}
                          <small>({n(item.percentage).toFixed(1)}%)</small>
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <Empty description="No contract status data" />
              )}
            </Card>
          </Col>
          <Col xs={24} xl={8}>
            <Card
              className="contractor-summary__panel"
              title={
                <PanelTitle icon={<FileDoneOutlined />}>
                  BOQ & Value Summary
                </PanelTitle>
              }
            >
              <div className="contractor-summary__kv-list">
                <div>
                  <span>Approved BOQs</span>
                  <strong>{fmtNum(boq.approved_boqs)}</strong>
                </div>
                <div>
                  <span>Total BOQ Value</span>
                  <strong>
                    {compactMoney(
                      boq.total_approved_boq_value,
                      boq.currency || currency,
                    )}
                  </strong>
                </div>
                <div>
                  <span>BOQ Items</span>
                  <strong>{fmtNum(boq.total_boq_items)}</strong>
                </div>
                <div>
                  <span>Draft BOQs</span>
                  <strong>{fmtNum(boq.draft_boqs)}</strong>
                </div>
                <div>
                  <span>Addendums</span>
                  <strong>{fmtNum(boq.addendums?.total)}</strong>
                </div>
                <div>
                  <span>Time Extensions</span>
                  <strong>{fmtNum(boq.time_extensions?.total)}</strong>
                </div>
                <div>
                  <span>Total Variation</span>
                  <strong className="contractor-summary__positive">
                    {compactMoney(boq.variations?.total_value_change, currency)}{" "}
                    ({n(boq.variations?.percentage).toFixed(2)}%)
                  </strong>
                </div>
              </div>
            </Card>
          </Col>
        </Row>

        <Row gutter={[14, 14]} className="contractor-summary__section-row">
          <Col xs={24} xl={14}>
            <Card
              className="contractor-summary__panel contractor-summary__table-panel"
              title={
                <PanelTitle
                  icon={<FileTextOutlined />}
                  extra={
                    <Button type="link" onClick={viewContracts}>
                      View All Contracts →
                    </Button>
                  }
                >
                  Recent Contracts
                </PanelTitle>
              }
            >
              <Table
                rowKey="id"
                columns={columns}
                dataSource={recent}
                size="small"
                pagination={false}
                scroll={{ x: 1050 }}
                locale={{ emptyText: "No contracts found" }}
                onRow={(row) => ({
                  onClick: () => openContract(row.id),
                  className: "contractor-summary__clickable-row",
                })}
              />
            </Card>
          </Col>
          <Col xs={24} md={12} xl={5}>
            <Card
              className="contractor-summary__panel"
              title={
                <PanelTitle icon={<FileProtectOutlined />}>
                  Securities / Guarantees
                </PanelTitle>
              }
            >
              <div className="contractor-summary__kv-list">
                <div>
                  <span>Total Securities</span>
                  <strong>{fmtNum(securities.total)}</strong>
                </div>
                <div>
                  <span>Verified</span>
                  <strong>{fmtNum(securities.verified)}</strong>
                </div>
                <div>
                  <span>Valid</span>
                  <strong>{fmtNum(securities.valid)}</strong>
                </div>
                <div>
                  <span>Expiring Soon</span>
                  <Tag color="warning">{fmtNum(securities.expiring_soon)}</Tag>
                </div>
                <div>
                  <span>Expired</span>
                  <Tag color={n(securities.expired) ? "error" : "default"}>
                    {fmtNum(securities.expired)}
                  </Tag>
                </div>
              </div>
              {expiring.length > 0 && (
                <div className="contractor-summary__security-list">
                  <Text strong>Upcoming Expiries</Text>
                  {expiring.map((item) => (
                    <div
                      key={item.id}
                      className="contractor-summary__security-item"
                    >
                      <span>
                        {item.contract_number}
                        <small>
                          {titleCase(item.security_type)} ·{" "}
                          {fmtDate(item.current_expiry_date)}
                        </small>
                      </span>
                      <Tag color="warning">{item.days_remaining}d</Tag>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </Col>
          <Col xs={24} md={12} xl={5}>
            <Card
              className="contractor-summary__panel"
              title={
                <PanelTitle icon={<WarningOutlined />}>
                  Key Alerts & Actions
                </PanelTitle>
              }
            >
              {alerts.length ? (
                <div className="contractor-summary__alerts">
                  {alerts.map((item, index) => (
                    <div
                      key={`${item.type}-${index}`}
                      className="contractor-summary__alert"
                      role={item.contract_id ? "button" : undefined}
                      tabIndex={item.contract_id ? 0 : undefined}
                      onClick={() => openContract(item.contract_id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && item.contract_id)
                          openContract(item.contract_id);
                      }}
                    >
                      <span
                        className={`contractor-summary__alert-icon contractor-summary__alert-icon--${item.severity || "info"}`}
                      >
                        {item.type === "contract_deadline" ? (
                          <CalendarOutlined />
                        ) : item.type === "progress_review" ? (
                          <ClockCircleOutlined />
                        ) : (
                          <WarningOutlined />
                        )}
                      </span>
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.description}</small>
                      </div>
                      {item.count != null && (
                        <Tag
                          color={item.severity === "warning" ? "gold" : "blue"}
                        >
                          {item.count}
                        </Tag>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <Empty description="No alerts" />
              )}
              {(n(docs.pending_verification) > 0 ||
                n(docs.expiring_soon) > 0) && (
                <div className="contractor-summary__documents-note">
                  <FileDoneOutlined /> {fmtNum(docs.pending_verification)}{" "}
                  documents pending verification · {fmtNum(docs.expiring_soon)}{" "}
                  expiring soon
                </div>
              )}
            </Card>
          </Col>
        </Row>
      </Card>
    </div>
  );
};

const mockData = {
  contractor: {
    id: "contractor-001",
    name: "Transpower Construction Ltd",
    tin_number: "123-456-789",
    email: "info@transpower.co.tz",
    phone_number: "+255754000111",
    address: "P.O. Box 5501, Dar es Salaam",
    contact_person: "Michael Joseph",
    status: "active",
    remarks: null,
  },
  summary: {
    contracts: {
      total: 8,
      draft: 0,
      approved: 0,
      active: 5,
      suspended: 1,
      completed: 2,
      terminated: 0,
      closed: 0,
    },
    contract_value: {
      original: "40100000000.00",
      current: "42800000000.00",
      variation: "2700000000.00",
      variation_percentage: 6.73,
      currency: "TZS",
    },
    work_progress: {
      overall_percentage: 64.0,
      total_contracts_with_progress: 5,
      pending_submissions: 3,
      approved_submissions: 24,
      returned_submissions: 2,
    },
    compliance: {
      total_required_documents: 16,
      verified_documents: 14,
      pending_documents: 2,
      rejected_documents: 0,
      missing_mandatory_documents: 0,
      compliance_percentage: 87.5,
    },
    deadlines: {
      upcoming_within_30_days: 2,
      overdue_active_contracts: 0,
    },
    attention: {
      contracts_requiring_attention: 1,
      total_alerts: 3,
    },
  },
  contract_status_distribution: [
    {
      status: "active",
      label: "Active",
      count: 5,
      percentage: 62.5,
    },
    {
      status: "completed",
      label: "Completed",
      count: 2,
      percentage: 25.0,
    },
    {
      status: "suspended",
      label: "Suspended",
      count: 1,
      percentage: 12.5,
    },
  ],
  boq_summary: {
    total_boqs: 10,
    approved_boqs: 8,
    draft_boqs: 2,
    total_approved_boq_value: "42800000000.00",
    currency: "TZS",
    total_boq_items: 245,
    addendums: {
      total: 2,
      draft: 0,
      submitted: 0,
      approved: 0,
      signed: 2,
      cancelled: 0,
    },
    time_extensions: {
      total: 1,
      total_extension_days: 45,
    },
    variations: {
      total_value_change: "2700000000.00",
      percentage: 6.73,
    },
  },
  recent_contracts: [
    {
      id: "contract-001",
      contract_number: "REA/CTR/2026/017",
      title: "Kibaha Rural Electrification",
      project: {
        id: "project-001",
        name: "Kibaha Rural Electrification",
      },
      lot: {
        id: "lot-002",
        code: "LOT-002",
        name: "MV & LV Network",
      },
      contract_manager: {
        id: "user-001",
        full_name: "Eng. John Mwakalinga",
      },
      original_amount: "18000000000.00",
      current_amount: "18500000000.00",
      currency: "TZS",
      work_progress_percentage: 72.0,
      signed_date: "2026-02-10",
      commencement_date: "2026-02-15",
      current_completion_date: "2026-12-12",
      status: "active",
    },
    {
      id: "contract-002",
      contract_number: "REA/CTR/2026/009",
      title: "Makonde Solar Mini-Grid",
      project: {
        id: "project-002",
        name: "Makonde Solar Mini-Grid",
      },
      lot: {
        id: "lot-003",
        code: "LOT-003",
        name: "Solar PV & Distribution",
      },
      contract_manager: {
        id: "user-002",
        full_name: "Eng. Asha Mtemi",
      },
      original_amount: "8700000000.00",
      current_amount: "9200000000.00",
      currency: "TZS",
      work_progress_percentage: 58.0,
      signed_date: "2026-01-20",
      commencement_date: "2026-02-01",
      current_completion_date: "2027-03-05",
      status: "active",
    },
    {
      id: "contract-003",
      contract_number: "REA/CTR/2026/021",
      title: "Mkuranga Rural Electrification",
      project: {
        id: "project-003",
        name: "Mkuranga Rural Electrification",
      },
      lot: {
        id: "lot-001",
        code: "LOT-001",
        name: "Network Extension",
      },
      contract_manager: {
        id: "user-003",
        full_name: "Eng. Paul Ng'oma",
      },
      original_amount: "5900000000.00",
      current_amount: "6100000000.00",
      currency: "TZS",
      work_progress_percentage: 63.0,
      signed_date: "2026-03-05",
      commencement_date: "2026-03-15",
      current_completion_date: "2027-01-20",
      status: "active",
    },
  ],
  securities_summary: {
    total: 8,
    verified: 8,
    valid: 6,
    expiring_soon: 2,
    expired: 0,
    released: 0,
    total_security_amount: "4280000000.00",
    currency: "TZS",
    expiring_securities: [
      {
        id: "security-001",
        contract_id: "contract-001",
        contract_number: "REA/CTR/2026/017",
        security_type: "performance",
        reference_number: "PG-2026-017",
        issuing_institution: "Example Bank",
        amount: "1850000000.00",
        currency: "TZS",
        current_expiry_date: "2026-12-01",
        days_remaining: 15,
        status: "verified",
      },
      {
        id: "security-002",
        contract_id: "contract-002",
        contract_number: "REA/CTR/2026/009",
        security_type: "advance_payment",
        reference_number: "APG-2026-009",
        issuing_institution: "Example Bank",
        amount: "920000000.00",
        currency: "TZS",
        current_expiry_date: "2026-12-10",
        days_remaining: 24,
        status: "verified",
      },
    ],
  },
  documents_summary: {
    total: 16,
    verified: 14,
    pending_verification: 2,
    rejected: 0,
    expired: 0,
    expiring_soon: 1,
    missing_mandatory: 0,
    compliance_percentage: 87.5,
  },
  upcoming_deadlines: [
    {
      contract_id: "contract-001",
      contract_number: "REA/CTR/2026/017",
      title: "Kibaha Rural Electrification",
      completion_date: "2026-12-12",
      days_remaining: 26,
      work_progress_percentage: 72.0,
      status: "active",
    },
    {
      contract_id: "contract-004",
      contract_number: "REA/CTR/2026/025",
      title: "Rural Distribution Network Upgrade",
      completion_date: "2026-12-15",
      days_remaining: 29,
      work_progress_percentage: 81.0,
      status: "active",
    },
  ],
  attention_required: [
    {
      type: "document_expiry",
      title: "Insurance expiring soon",
      description: "1 contract has an insurance document expiring in 15 days.",
      count: 1,
      severity: "warning",
      contract_id: "contract-001",
    },
    {
      type: "contract_deadline",
      title: "Upcoming contract completion",
      description: "2 active contracts are due within the next 30 days.",
      count: 2,
      severity: "warning",
      contract_id: null,
    },
    {
      type: "progress_review",
      title: "Progress submissions pending",
      description: "3 submissions are awaiting REA Contract Manager review.",
      count: 3,
      severity: "info",
      contract_id: null,
    },
  ],
};
