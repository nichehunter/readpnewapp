"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Card,
  Col,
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
  ArrowLeftOutlined,
  BankOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarCircleOutlined,
  FileDoneOutlined,
  FileTextOutlined,
  FundOutlined,
  MailOutlined,
  PhoneOutlined,
  ReloadOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  WalletOutlined,
  EnvironmentOutlined,
  ProjectOutlined,
  InfoCircleOutlined,
  ArrowRightOutlined,
} from "@ant-design/icons";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
} from "recharts";
import { loadSponsorSummary } from "@/services/fundingService";
import "@/styles/digital/funnding/sponsorsummary.scss";

const { Title, Text, Paragraph } = Typography;
const COLORS = {
  allocated: "#7bb73d",
  received_unallocated: "#69b8f5",
  not_received: "#dce3e9",
};
const STATUS_COLORS = {
  draft: "default",
  submitted: "processing",
  approved: "cyan",
  active: "green",
  suspended: "orange",
  completed: "blue",
  cancelled: "red",
  rejected: "red",
};
const toNumber = (value) => Number(value ?? 0) || 0;
const formatNumber = (value, digits = 0) =>
  new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(toNumber(value));
const formatMoney = (value, currency = "TZS") =>
  `${currency} ${formatNumber(value, 2)}`;
const compactMoney = (value, currency = "TZS") => {
  const number = toNumber(value);
  const absolute = Math.abs(number);
  const divisor =
    absolute >= 1e12
      ? 1e12
      : absolute >= 1e9
        ? 1e9
        : absolute >= 1e6
          ? 1e6
          : absolute >= 1e3
            ? 1e3
            : 1;
  const suffix =
    divisor === 1e12
      ? "T"
      : divisor === 1e9
        ? "B"
        : divisor === 1e6
          ? "M"
          : divisor === 1e3
            ? "K"
            : "";
  return `${currency} ${formatNumber(number / divisor, divisor === 1 ? 0 : 2)}${suffix}`;
};
const labelize = (value) =>
  String(value || "—")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

function StatCard({ title, value, hint, icon, tone = "green", tooltip }) {
  return (
    <Card className={`sponsor-stat sponsor-stat--${tone}`} variant={false}>
      <div className="sponsor-stat__top">
        <span className="sponsor-stat__icon">{icon}</span>
        {tooltip && (
          <Tooltip title={tooltip}>
            <InfoCircleOutlined className="sponsor-stat__help" />
          </Tooltip>
        )}
      </div>
      <Text className="sponsor-stat__label">{title}</Text>
      <div className="sponsor-stat__value" title={value}>
        {value}
      </div>
      <Text className="sponsor-stat__hint">{hint}</Text>
    </Card>
  );
}

function DetailRow({ label, children }) {
  return (
    <div className="sponsor-detail-row">
      <span>{label}</span>
      <strong>{children || "—"}</strong>
    </div>
  );
}

export const SponsorSummaryTab = ({ sponsorId }) => {
  const router = useRouter();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSummary = useCallback(async () => {
    if (!sponsorId) return;
    setLoading(true);
    setError("");
    try {
      const response = await loadSponsorSummary(sponsorId);
      setData(response);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.message ||
          "Unable to load sponsor summary.",
      );
    } finally {
      setLoading(false);
    }
  }, [sponsorId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!sponsorId) return;
      setLoading(true);
      setError("");
      try {
        const response = await loadSponsorSummary(sponsorId);
        if (!cancelled) setData(response);
      } catch (err) {
        if (!cancelled)
          setError(
            err?.response?.data?.detail ||
              err?.message ||
              "Unable to load sponsor summary.",
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [sponsorId]);

  const sponsor = data?.sponsor || {};
  const stats = data?.statistics || {};
  const currency = data?.currency || "TZS";
  const agreements = Array.isArray(data?.agreements) ? data.agreements : [];
  const projects = Array.isArray(data?.projects) ? data.projects : [];
  const statusSummary = Array.isArray(data?.agreement_status_summary)
    ? data.agreement_status_summary
    : [];
  const utilization = data?.funding_utilization || {};
  const segments = useMemo(
    () =>
      (Array.isArray(utilization.segments) ? utilization.segments : [])
        .map((item) => ({
          ...item,
          value: toNumber(item.amount),
          color: COLORS[item.key] || "#94a3b8",
        }))
        .filter((item) => item.value > 0),
    [utilization.segments],
  );

  const agreementColumns = [
    {
      title: "Reference",
      dataIndex: "reference_number",
      key: "reference_number",
      width: 145,
      render: (value) => <Text strong>{value || "—"}</Text>,
    },
    {
      title: "Agreement",
      dataIndex: "title",
      key: "title",
      ellipsis: true,
      render: (value) => (
        <span className="sponsor-table__primary">{value || "—"}</span>
      ),
    },
    {
      title: "Type",
      dataIndex: "funding_type",
      key: "funding_type",
      width: 115,
      render: labelize,
    },
    {
      title: "Committed",
      dataIndex: "committed_amount",
      key: "committed_amount",
      width: 165,
      align: "right",
      render: (value, record) => (
        <Tooltip title={formatMoney(value, record.currency || currency)}>
          <Text strong>{compactMoney(value, record.currency || currency)}</Text>
        </Tooltip>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 115,
      render: (value) => (
        <Tag color={STATUS_COLORS[value] || "default"}>{labelize(value)}</Tag>
      ),
    },
    {
      title: "",
      key: "open",
      width: 40,
      render: () => <ArrowRightOutlined className="sponsor-table__arrow" />,
    },
  ];

  const projectColumns = [
    {
      title: "Project",
      key: "project",
      ellipsis: true,
      render: (_, record) => (
        <div className="sponsor-project-cell">
          <Text strong>{record.project_name || "—"}</Text>
          <Text type="secondary">{record.project_code || "—"}</Text>
        </div>
      ),
    },
    {
      title: "Committed",
      dataIndex: "committed_amount",
      key: "committed_amount",
      width: 150,
      align: "right",
      render: (v) => (
        <Tooltip title={formatMoney(v, currency)}>
          {compactMoney(v, currency)}
        </Tooltip>
      ),
    },
    {
      title: "Received",
      dataIndex: "received_amount",
      key: "received_amount",
      width: 150,
      align: "right",
      render: (v) => (
        <Tooltip title={formatMoney(v, currency)}>
          {compactMoney(v, currency)}
        </Tooltip>
      ),
    },
    {
      title: "Allocated",
      dataIndex: "allocated_amount",
      key: "allocated_amount",
      width: 150,
      align: "right",
      render: (v) => (
        <Tooltip title={formatMoney(v, currency)}>
          <Text strong>{compactMoney(v, currency)}</Text>
        </Tooltip>
      ),
    },
    {
      title: "",
      key: "open",
      width: 40,
      render: () => <ArrowRightOutlined className="sponsor-table__arrow" />,
    },
  ];

  if (loading && !data)
    return (
      <div className="sponsor-dashboard sponsor-dashboard--loading">
        <Skeleton active paragraph={{ rows: 2 }} />
        <Row gutter={[16, 16]}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Col xs={24} sm={12} lg={8} xl={4} key={i}>
              <Card>
                <Skeleton active paragraph={{ rows: 2 }} title={false} />
              </Card>
            </Col>
          ))}
        </Row>
        <Card>
          <Skeleton active paragraph={{ rows: 9 }} />
        </Card>
      </div>
    );

  if (error && !data)
    return (
      <div className="sponsor-dashboard">
        <Alert
          type="error"
          showIcon
          message="Failed to load sponsor dashboard"
          description={error}
          action={
            <Button onClick={fetchSummary} icon={<ReloadOutlined />}>
              Retry
            </Button>
          }
        />
      </div>
    );
  if (!data?.sponsor)
    return (
      <div className="sponsor-dashboard">
        <Empty description="Sponsor information is unavailable" />
        <Button onClick={() => router.push("/funding/sponsors")}>
          Back to sponsors
        </Button>
      </div>
    );

  return (
    <div className="sponsor-dashboard">
      <div className="sponsor-dashboard__header">
        <div className="sponsor-dashboard__identity">
          <span className="sponsor-dashboard__avatar">
            <BankOutlined />
          </span>
          <div className="sponsor-dashboard__heading">
            <div className="sponsor-dashboard__name">
              <Title level={3}>{sponsor.name || "Sponsor"}</Title>
              <Tag color={sponsor.is_active ? "green" : "default"}>
                {sponsor.is_active ? "Active" : "Inactive"}
              </Tag>
            </div>
            <Space size={8} wrap className="sponsor-dashboard__meta">
              <Text>Code: {sponsor.code || "—"}</Text>
              <span className="sponsor-dashboard__dot" />
              <Text>
                {sponsor.sponsor_type_display || labelize(sponsor.sponsor_type)}
              </Text>
            </Space>
          </div>
        </div>
        <Button
          icon={<ReloadOutlined />}
          onClick={fetchSummary}
          loading={loading}
        >
          Refresh
        </Button>
      </div>

      {error && (
        <Alert
          className="sponsor-dashboard__alert"
          type="warning"
          showIcon
          title={error}
          closable
          onClose={() => setError("")}
        />
      )}

      <Row gutter={[14, 14]} className="sponsor-dashboard__stats">
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="Funding Agreements"
            value={formatNumber(stats.total_agreements)}
            hint={`${formatNumber(stats.active_agreements)} active · ${formatNumber(stats.completed_agreements)} completed`}
            icon={<FileTextOutlined />}
            tone="green"
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="Total Committed"
            value={compactMoney(stats.total_committed_amount, currency)}
            hint="Across sponsor agreements"
            icon={<WalletOutlined />}
            tone="blue"
            tooltip="Sum of agreement committed amounts, based on the backend's inclusion rules."
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="Project Commitments"
            value={compactMoney(stats.total_project_commitments, currency)}
            hint={`${formatNumber(stats.total_funded_projects)} funded projects`}
            icon={<ProjectOutlined />}
            tone="purple"
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="Funds Received"
            value={compactMoney(stats.total_received_amount, currency)}
            hint={`${formatNumber(stats.received_percentage, 1)}% of committed`}
            icon={<DollarCircleOutlined />}
            tone="cyan"
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="Funds Allocated"
            value={compactMoney(stats.total_allocated_amount, currency)}
            hint={`${formatNumber(stats.allocation_percentage, 1)}% of committed`}
            icon={<FundOutlined />}
            tone="amber"
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={4}>
          <StatCard
            title="Available to Allocate"
            value={compactMoney(
              stats.total_available_received_amount,
              currency,
            )}
            hint="Received but not allocated"
            icon={<RiseOutlined />}
            tone="teal"
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="sponsor-dashboard__section">
        <Col xs={24} lg={8}>
          <Card
            className="sponsor-panel sponsor-panel--details"
            title={
              <>
                <TeamOutlined /> Sponsor Details
              </>
            }
          >
            <DetailRow label="Name">{sponsor.name}</DetailRow>
            <DetailRow label="Code">{sponsor.code}</DetailRow>
            <DetailRow label="Type">
              <Tag color="green">
                {sponsor.sponsor_type_display || labelize(sponsor.sponsor_type)}
              </Tag>
            </DetailRow>
            <DetailRow label="Contact Person">
              {sponsor.contact_person}
            </DetailRow>
            <DetailRow label="Email">
              {sponsor.email && (
                <a href={`mailto:${sponsor.email}`}>
                  <MailOutlined /> {sponsor.email}
                </a>
              )}
            </DetailRow>
            <DetailRow label="Phone">
              {sponsor.phone_number && (
                <a href={`tel:${sponsor.phone_number}`}>
                  <PhoneOutlined /> {sponsor.phone_number}
                </a>
              )}
            </DetailRow>
            <DetailRow label="Address">
              {sponsor.address && (
                <>
                  <EnvironmentOutlined /> {sponsor.address}
                </>
              )}
            </DetailRow>
            <div className="sponsor-detail-description">
              <Text type="secondary">Description</Text>
              <Paragraph>
                {sponsor.description || "No description provided."}
              </Paragraph>
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card
            className="sponsor-panel sponsor-panel--utilization"
            title={
              <>
                <FundOutlined /> Funding Utilization
              </>
            }
          >
            <div className="sponsor-utilization__total">
              <Text type="secondary">Total agreement commitment</Text>
              <Title level={4}>
                {compactMoney(
                  utilization.committed_amount ?? stats.total_committed_amount,
                  currency,
                )}
              </Title>
            </div>
            <div className="sponsor-utilization__chart">
              {segments.length ? (
                <ResponsiveContainer width="100%" height={188}>
                  <PieChart>
                    <Pie
                      data={segments}
                      dataKey="value"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {segments.map((item) => (
                        <Cell key={item.key} fill={item.color} />
                      ))}
                    </Pie>
                    <ChartTooltip
                      formatter={(value, name) => [
                        formatMoney(value, currency),
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No funding utilization data"
                />
              )}
              <div className="sponsor-utilization__center">
                <strong>{formatNumber(stats.allocation_percentage, 1)}%</strong>
                <span>Allocated</span>
              </div>
            </div>
            <div className="sponsor-utilization__legend">
              {segments.map((segment) => (
                <div
                  className="sponsor-utilization__legend-row"
                  key={segment.key}
                >
                  <span className="sponsor-utilization__legend-name">
                    <i style={{ background: segment.color }} />
                    {segment.label}
                  </span>
                  <span>
                    <strong>{compactMoney(segment.amount, currency)}</strong>
                    <small>{formatNumber(segment.percentage, 1)}%</small>
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card
            className="sponsor-panel sponsor-panel--breakdown"
            title={
              <>
                <FileDoneOutlined /> Agreement Status
              </>
            }
          >
            <div className="sponsor-breakdown__intro">
              <span>Agreement distribution</span>
              <strong>{formatNumber(stats.total_agreements)} total</strong>
            </div>
            <div className="sponsor-breakdown__rows">
              {statusSummary.map((item) => (
                <div className="sponsor-breakdown__row" key={item.status}>
                  <div className="sponsor-breakdown__labels">
                    <span>{labelize(item.status)}</span>
                    <strong>{formatNumber(item.count)}</strong>
                  </div>
                  <Progress
                    percent={
                      stats.total_agreements
                        ? (toNumber(item.count) /
                            toNumber(stats.total_agreements)) *
                          100
                        : 0
                    }
                    showInfo={false}
                    strokeColor={
                      item.status === "active"
                        ? "#7bb73d"
                        : item.status === "completed"
                          ? "#60a5fa"
                          : item.status === "draft"
                            ? "#94a3b8"
                            : "#e8ad45"
                    }
                    railColor="#edf1f3"
                    size="small"
                  />
                </div>
              ))}
            </div>
            <div className="sponsor-breakdown__footer">
              <span>
                <ClockCircleOutlined />{" "}
                {formatNumber(stats.total_disbursements)} disbursements
              </span>
              <span>
                <CheckCircleOutlined /> {formatNumber(stats.total_allocations)}{" "}
                allocations
              </span>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="sponsor-dashboard__section">
        <Col xs={24} xl={12}>
          <Card
            className="sponsor-panel sponsor-panel--table"
            title={
              <>
                <FileTextOutlined /> Funding Agreements{" "}
                <span className="sponsor-panel__count">
                  {agreements.length}
                </span>
              </>
            }
            extra={
              <Button
                type="link"
                onClick={() =>
                  router.push(
                    `/funding/agreements?sponsor=${encodeURIComponent(sponsorId)}`,
                  )
                }
              >
                View All <ArrowRightOutlined />
              </Button>
            }
          >
            <Table
              rowKey="id"
              columns={agreementColumns}
              dataSource={agreements}
              size="small"
              pagination={
                agreements.length > 5 ? { pageSize: 5, size: "small" } : false
              }
              scroll={{ x: 650 }}
              onRow={(record) => ({
                onClick: () => router.push(`/funding/agreements/${record.id}`),
                className: "sponsor-table__clickable",
              })}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No funding agreements"
                  />
                ),
              }}
            />
          </Card>
        </Col>
        <Col xs={24} xl={12}>
          <Card
            className="sponsor-panel sponsor-panel--table"
            title={
              <>
                <ProjectOutlined /> Funded Projects{" "}
                <span className="sponsor-panel__count">{projects.length}</span>
              </>
            }
          >
            <Table
              rowKey="project_id"
              columns={projectColumns}
              dataSource={projects}
              size="small"
              pagination={
                projects.length > 5 ? { pageSize: 5, size: "small" } : false
              }
              scroll={{ x: 650 }}
              onRow={(record) => ({
                onClick: () => router.push(`/projects/${record.project_id}`),
                className: "sponsor-table__clickable",
              })}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No funded projects"
                  />
                ),
              }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

const mockData = {
  sponsor: {
    id: "c2c2e861-1e82-493f-bc25-3acc12166b57",
    code: "WB",
    name: "World Bank",
    sponsor_type: "partner",
    sponsor_type_display: "Development Partner",
    contact_person: "John Mwangi",
    email: "john.mwangi@example.org",
    phone_number: "255712345678",
    address: "P.O. Box 2054, Dar es Salaam",
    description: "Development financing for infrastructure projects.",
    is_active: true,
  },
  currency: "TZS",
  statistics: {
    total_agreements: 5,
    active_agreements: 3,
    completed_agreements: 1,
    draft_agreements: 1,
    total_funded_projects: 5,
    total_disbursements: 12,
    total_allocations: 18,
    total_committed_amount: "50000000000.00",
    total_project_commitments: "45000000000.00",
    total_unassigned_commitment: "5000000000.00",
    total_received_amount: "32500000000.00",
    total_allocated_amount: "28200000000.00",
    total_available_received_amount: "4300000000.00",
    total_not_received_amount: "17500000000.00",
    received_percentage: 65.0,
    allocation_percentage: 56.4,
  },
  agreement_status_summary: [
    { status: "draft", count: 1 },
    { status: "submitted", count: 0 },
    { status: "approved", count: 0 },
    { status: "active", count: 3 },
    { status: "suspended", count: 0 },
    { status: "completed", count: 1 },
    { status: "cancelled", count: 0 },
  ],
  funding_utilization: {
    committed_amount: "50000000000.00",
    received_amount: "32500000000.00",
    allocated_amount: "28200000000.00",
    received_unallocated_amount: "4300000000.00",
    not_received_amount: "17500000000.00",
    segments: [
      {
        key: "allocated",
        label: "Allocated",
        amount: "28200000000.00",
        percentage: 56.4,
      },
      {
        key: "received_unallocated",
        label: "Received (Unallocated)",
        amount: "4300000000.00",
        percentage: 8.6,
      },
      {
        key: "not_received",
        label: "Not Yet Received",
        amount: "17500000000.00",
        percentage: 35.0,
      },
    ],
  },
  agreements: [
    {
      id: "agr-001",
      reference_number: "WB-AGR-001",
      title: "READP Phase I",
      funding_type: "grant",
      status: "active",
      committed_amount: "20000000000.00",
      currency: "TZS",
    },
    {
      id: "agr-002",
      reference_number: "WB-AGR-002",
      title: "Rural Roads Improvement",
      funding_type: "loan",
      status: "active",
      committed_amount: "10000000000.00",
      currency: "TZS",
    },
    {
      id: "agr-003",
      reference_number: "WB-AGR-003",
      title: "Water Supply Expansion",
      funding_type: "grant",
      status: "active",
      committed_amount: "8000000000.00",
      currency: "TZS",
    },
    {
      id: "agr-004",
      reference_number: "WB-AGR-004",
      title: "Capacity Building Support",
      funding_type: "grant",
      status: "completed",
      committed_amount: "7000000000.00",
      currency: "TZS",
    },
    {
      id: "agr-005",
      reference_number: "WB-AGR-005",
      title: "Project Preparation Facility",
      funding_type: "grant",
      status: "draft",
      committed_amount: "5000000000.00",
      currency: "TZS",
    },
  ],
  projects: [
    {
      project_id: "project-001",
      project_code: "REA-001",
      project_name: "Rural Energy Access Phase I",
      committed_amount: "15000000000.00",
      received_amount: "10000000000.00",
      allocated_amount: "9200000000.00",
    },
    {
      project_id: "project-002",
      project_code: "REA-002",
      project_name: "Rural Energy Access Phase II",
      committed_amount: "12000000000.00",
      received_amount: "8000000000.00",
      allocated_amount: "7000000000.00",
    },
    {
      project_id: "project-003",
      project_code: "ROAD-001",
      project_name: "Rural Access Project",
      committed_amount: "10000000000.00",
      received_amount: "6500000000.00",
      allocated_amount: "5500000000.00",
    },
    {
      project_id: "project-004",
      project_code: "WATER-001",
      project_name: "Water Supply Project",
      committed_amount: "5000000000.00",
      received_amount: "5000000000.00",
      allocated_amount: "4200000000.00",
    },
    {
      project_id: "project-005",
      project_code: "INST-001",
      project_name: "Institutional Support",
      committed_amount: "3000000000.00",
      received_amount: "3000000000.00",
      allocated_amount: "2300000000.00",
    },
  ],
};
