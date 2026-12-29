/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Avatar,
  Button,
  Empty,
  Progress,
  Skeleton,
  Space,
  Tag,
  Tooltip,
} from "antd";
import {
  ArrowRightOutlined,
  BankOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  DollarCircleOutlined,
  FileAddOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  MailOutlined,
  PhoneOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UnorderedListOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { loadContractSummary } from "@/services/procurementService";
import "@/styles/digital/procurement/contractsummary.scss";

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatMoney = (value, currency = "TZS", compact = false) => {
  if (value === null || value === undefined || value === "") return "—";
  const amount = toNumber(value);
  if (compact && Math.abs(amount) >= 1e9)
    return `${currency} ${(amount / 1e9).toFixed(2)}B`;
  if (compact && Math.abs(amount) >= 1e6)
    return `${currency} ${(amount / 1e6).toFixed(2)}M`;
  return `${currency} ${new Intl.NumberFormat("en-TZ", { maximumFractionDigits: 2 }).format(amount)}`;
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const titleCase = (value) =>
  String(value || "—")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const statusColors = {
  active: "green",
  approved: "blue",
  signed: "green",
  completed: "green",
  verified: "green",
  draft: "default",
  submitted: "processing",
  suspended: "orange",
  cancelled: "default",
  terminated: "red",
  closed: "purple",
};

function StatusTag({ status }) {
  return (
    <Tag color={statusColors[status] || "default"}>{titleCase(status)}</Tag>
  );
}

function Section({ title, icon, extra, className = "", children }) {
  return (
    <section className={`readp-contract-summary__panel ${className}`}>
      <div className="readp-contract-summary__panel-heading">
        <div className="readp-contract-summary__panel-title">
          {icon}
          <h3>{title}</h3>
        </div>
        {extra}
      </div>
      {children}
    </section>
  );
}

function Metric({ icon, title, value, note, footer, tone = "green" }) {
  return (
    <div
      className={`readp-contract-summary__metric readp-contract-summary__metric--${tone}`}
    >
      <div className="readp-contract-summary__metric-head">
        <span className="readp-contract-summary__metric-icon">{icon}</span>
        <span className="readp-contract-summary__metric-title">{title}</span>
      </div>
      <div className="readp-contract-summary__metric-value">{value}</div>
      {note && (
        <div className="readp-contract-summary__metric-note">{note}</div>
      )}
      {footer && (
        <div className="readp-contract-summary__metric-footer">{footer}</div>
      )}
    </div>
  );
}

export const ContractSummaryTab = ({ contractId }) => {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSummary = useCallback(async () => {
    if (!contractId) {
      setData(null);
      setError("Contract ID is required.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await loadContractSummary(contractId);
      setData(mockData);
    } catch (err) {
      setData(null);
      setError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          "Unable to load contract summary.",
      );
    } finally {
      setLoading(false);
    }
  }, [contractId]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const contract = data?.contract || {};
  const manager = data?.contract_manager || null;
  const summary = data?.summary || {};
  const value = summary.contract_value || {};
  const duration = summary.duration || {};
  const boq = summary.boq || {};
  const securities = summary.securities || {};
  const breakdown = data?.contract_value_breakdown || {};
  const categories = Array.isArray(data?.boq_category_breakdown)
    ? data.boq_category_breakdown
    : [];
  const addendums = Array.isArray(data?.recent_addendums)
    ? data.recent_addendums
    : [];
  const alerts = Array.isArray(data?.alerts) ? data.alerts : [];
  const timeline = data?.contract_timeline || {};
  const currency = contract.currency || value.currency || "TZS";

  const chartMax = useMemo(
    () =>
      Math.max(toNumber(breakdown.original), toNumber(breakdown.current), 1),
    [breakdown.original, breakdown.current],
  );
  const categoryMax = useMemo(
    () => Math.max(...categories.map((item) => toNumber(item.amount)), 1),
    [categories],
  );
  const timelineItems = [
    { key: "signed", label: "Signed", ...timeline.signed },
    { key: "commenced", label: "Commenced", ...timeline.commenced },
    {
      key: "original_completion",
      label: "Original Completion",
      ...timeline.original_completion,
    },
    {
      key: "current_completion",
      label: "Current Completion",
      ...timeline.current_completion,
    },
  ];

  const navigateTab = (tab) => {
    if (!contractId || !tab) return;
    // Adapt this route to your contract detail page if your tab routing differs.
    router.push(
      `/procurement/contracts/${contractId}?tab=${encodeURIComponent(tab)}`,
    );
  };

  if (loading)
    return (
      <div className="readp-contract-summary readp-contract-summary--loading">
        <div className="readp-contract-summary__metrics">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="readp-contract-summary__panel" key={index}>
              <Skeleton active paragraph={{ rows: 2 }} />
            </div>
          ))}
        </div>
        <div className="readp-contract-summary__panel">
          <Skeleton active paragraph={{ rows: 9 }} />
        </div>
      </div>
    );

  if (error)
    return (
      <div className="readp-contract-summary">
        <Alert
          type="error"
          showIcon
          message={error}
          action={
            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={fetchSummary}
            >
              Retry
            </Button>
          }
        />
      </div>
    );
  if (!data) return <Empty description="No contract summary available" />;

  return (
    <div className="readp-contract-summary">
      <div className="readp-contract-summary__metrics">
        <Metric
          tone="green"
          icon={<DollarCircleOutlined />}
          title="Current Contract Value"
          value={formatMoney(value.current_amount, currency, true)}
          note={
            <>Original: {formatMoney(value.original_amount, currency, true)}</>
          }
          footer={
            <span className="readp-contract-summary__positive">
              Variation: {toNumber(value.variation_amount) >= 0 ? "+" : ""}
              {formatMoney(value.variation_amount, currency, true)} (
              {toNumber(value.variation_percentage) >= 0 ? "+" : ""}
              {toNumber(value.variation_percentage).toFixed(2)}%)
            </span>
          }
        />
        <Metric
          tone="amber"
          icon={<CalendarOutlined />}
          title="Contract Duration"
          value={
            duration.current_duration_days == null
              ? "—"
              : `${duration.current_duration_days} days`
          }
          note={
            <>
              {formatDate(duration.commencement_date)} –{" "}
              {formatDate(duration.current_completion_date)}
            </>
          }
          footer={
            <span className="readp-contract-summary__pill">
              {duration.is_overdue
                ? `${Math.abs(toNumber(duration.remaining_days))} days overdue`
                : duration.remaining_days == null
                  ? "Completion date unavailable"
                  : `${duration.remaining_days} days remaining`}
            </span>
          }
        />
        <Metric
          tone="green"
          icon={<UnorderedListOutlined />}
          title="BOQ Value"
          value={formatMoney(
            boq.total_current_value,
            boq.currency || currency,
            true,
          )}
          note={
            <>
              Approved BOQ: {boq.approved ?? 0}{" "}
              <span className="readp-contract-summary__sep">|</span> Items:{" "}
              {boq.total_items ?? 0}
            </>
          }
          footer={
            <span>
              Schedules: {boq.total_schedules ?? 0}{" "}
              <span className="readp-contract-summary__sep">|</span> Draft:{" "}
              {boq.draft ?? 0}
            </span>
          }
        />
        <Metric
          tone="amber"
          icon={<SafetyCertificateOutlined />}
          title="Securities"
          value={`${securities.verified ?? 0} / ${securities.total ?? 0}`}
          note={
            <>
              Verified: {securities.verified ?? 0}{" "}
              <span className="readp-contract-summary__sep">|</span> Pending:{" "}
              {securities.pending ?? 0}
            </>
          }
          footer={
            <span>
              {securities.expiring_soon ?? 0} expiring soon{" "}
              <span className="readp-contract-summary__sep">|</span>{" "}
              {formatMoney(
                securities.total_amount,
                securities.currency || currency,
                true,
              )}
            </span>
          }
        />
      </div>

      <div className="readp-contract-summary__grid readp-contract-summary__grid--top">
        <Section title="Contract Information" icon={<FileTextOutlined />}>
          <dl className="readp-contract-summary__details">
            {[
              ["Contractor", contract.contractor?.name],
              ["Project", contract.project?.name],
              ["Lot", contract.lot?.name],
              ["Contract Number", contract.contract_number],
              ["Signed Date", formatDate(duration.signed_date)],
              ["Commencement Date", formatDate(duration.commencement_date)],
              [
                "Original Completion",
                formatDate(duration.original_completion_date),
              ],
              [
                "Current Completion",
                formatDate(duration.current_completion_date),
              ],
            ].map(([label, text]) => (
              <div className="readp-contract-summary__detail" key={label}>
                <dt>{label}</dt>
                <dd>{text || "—"}</dd>
              </div>
            ))}
            <div className="readp-contract-summary__detail">
              <dt>Status</dt>
              <dd>
                <StatusTag status={contract.status} />
              </dd>
            </div>
          </dl>
        </Section>

        <Section title="Contract Manager" icon={<TeamOutlined />}>
          {manager ? (
            <div className="readp-contract-summary__manager">
              <Avatar
                size={70}
                src={manager.profile_image || undefined}
                icon={<TeamOutlined />}
                className="readp-contract-summary__avatar"
              />
              <strong className="readp-contract-summary__manager-name">
                {manager.full_name || "—"}
              </strong>
              <span className="readp-contract-summary__manager-type">
                {titleCase(manager.user_type)}{" "}
                {manager.department?.name ? "· Contract Manager" : ""}
              </span>
              <div className="readp-contract-summary__manager-line">
                <BankOutlined />
                <span>
                  {manager.department?.name ||
                    manager.organization?.name ||
                    "—"}
                </span>
              </div>
              <div className="readp-contract-summary__manager-line">
                <PhoneOutlined />
                <span>{manager.phone_number || "—"}</span>
              </div>
              <div className="readp-contract-summary__manager-line">
                <MailOutlined />
                <span className="readp-contract-summary__break">
                  {manager.email || "—"}
                </span>
              </div>
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No contract manager assigned"
            />
          )}
        </Section>

        <Section
          title="Contract Value Breakdown"
          icon={<DollarCircleOutlined />}
        >
          <div className="readp-contract-summary__value-chart">
            <div className="readp-contract-summary__value-bars">
              {[
                {
                  label: "Original Contract Value",
                  amount: breakdown.original,
                  cls: "original",
                },
                {
                  label: "Current Contract Value",
                  amount: breakdown.current,
                  cls: "current",
                },
              ].map((item) => (
                <div
                  className="readp-contract-summary__value-row"
                  key={item.cls}
                >
                  <span>{item.label}</span>
                  <div className="readp-contract-summary__value-track">
                    <div
                      className={`readp-contract-summary__value-fill readp-contract-summary__value-fill--${item.cls}`}
                      style={{
                        width: `${Math.max(0, (toNumber(item.amount) / chartMax) * 100)}%`,
                      }}
                    />
                  </div>
                  <strong>
                    {formatMoney(
                      item.amount,
                      breakdown.currency || currency,
                      true,
                    )}
                  </strong>
                </div>
              ))}
            </div>
            <div className="readp-contract-summary__variation">
              <span>Total Variation</span>
              <strong>
                {toNumber(breakdown.net_variation) > 0 ? "+" : ""}
                {formatMoney(
                  breakdown.net_variation,
                  breakdown.currency || currency,
                  true,
                )}
              </strong>
              <span>
                {toNumber(breakdown.variation_percentage) > 0 ? "+" : ""}
                {toNumber(breakdown.variation_percentage).toFixed(2)}%
              </span>
            </div>
          </div>
        </Section>
      </div>

      <div className="readp-contract-summary__grid readp-contract-summary__grid--middle">
        <Section
          title="BOQ Summary by Category"
          icon={<UnorderedListOutlined />}
        >
          {categories.length ? (
            <div className="readp-contract-summary__categories">
              {categories.map((item) => (
                <div
                  className="readp-contract-summary__category"
                  key={item.category}
                >
                  <Tooltip title={`${item.items ?? 0} BOQ items`}>
                    <span className="readp-contract-summary__category-name">
                      {item.label || titleCase(item.category)}
                    </span>
                  </Tooltip>
                  <div className="readp-contract-summary__category-track">
                    <div
                      style={{
                        width: `${Math.max(0, Math.min(100, (toNumber(item.amount) / categoryMax) * 100))}%`,
                      }}
                    />
                  </div>
                  <strong>
                    {formatMoney(item.amount, currency, true)}{" "}
                    <small>({toNumber(item.percentage).toFixed(1)}%)</small>
                  </strong>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No BOQ category data"
            />
          )}
        </Section>

        <Section title="Contract Timeline" icon={<CalendarOutlined />}>
          <div className="readp-contract-summary__timeline">
            {timelineItems.map((item) => (
              <div
                className={`readp-contract-summary__milestone readp-contract-summary__milestone--${item.status || "pending"}`}
                key={item.key}
              >
                <span className="readp-contract-summary__milestone-dot">
                  {item.status === "completed" ? (
                    <CheckCircleFilled />
                  ) : item.status === "superseded" ? (
                    <ClockCircleOutlined />
                  ) : (
                    <span />
                  )}
                </span>
                <strong>{item.label}</strong>
                <span className="readp-contract-summary__milestone-date">
                  {formatDate(item.date)}
                </span>
              </div>
            ))}
          </div>
          {duration.extension_days > 0 && (
            <div className="readp-contract-summary__timeline-foot">
              Approved time extension:{" "}
              <strong>{duration.extension_days} days</strong>
            </div>
          )}
        </Section>
      </div>

      <div className="readp-contract-summary__grid readp-contract-summary__grid--bottom">
        <Section
          title="Recent Addendums"
          icon={<FileAddOutlined />}
          extra={
            <Button
              type="link"
              size="small"
              onClick={() => navigateTab("addendums")}
            >
              View all <ArrowRightOutlined />
            </Button>
          }
        >
          {addendums.length ? (
            <div className="readp-contract-summary__table-scroll">
              <table className="readp-contract-summary__table">
                <thead>
                  <tr>
                    <th>Reference No.</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Value Change</th>
                    <th>Status</th>
                    <th>Signed</th>
                  </tr>
                </thead>
                <tbody>
                  {addendums.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.reference_number}</strong>
                      </td>
                      <td>
                        <Tag
                          color={
                            item.addendum_type === "time" ? "blue" : "gold"
                          }
                        >
                          {titleCase(item.addendum_type)}
                        </Tag>
                      </td>
                      <td>
                        <Tooltip title={item.reason || item.title}>
                          <span className="readp-contract-summary__truncate">
                            {item.reason || item.title || "—"}
                          </span>
                        </Tooltip>
                      </td>
                      <td>
                        {toNumber(item.value_change) === 0
                          ? "—"
                          : `${toNumber(item.value_change) > 0 ? "+" : ""}${formatMoney(item.value_change, currency, true)}`}
                      </td>
                      <td>
                        <StatusTag status={item.status} />
                      </td>
                      <td>{formatDate(item.signed_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No addendums yet"
            />
          )}
        </Section>

        <Section title="Alerts & Attention" icon={<WarningOutlined />}>
          {alerts.length ? (
            <div className="readp-contract-summary__alerts">
              {alerts.map((item, index) => (
                <button
                  type="button"
                  key={item.id || index}
                  className="readp-contract-summary__alert"
                  onClick={() => navigateTab(item.target_tab)}
                  disabled={!item.target_tab}
                >
                  <span
                    className={`readp-contract-summary__alert-icon readp-contract-summary__alert-icon--${item.severity}`}
                  >
                    {item.severity === "warning" ||
                    item.severity === "critical" ? (
                      <WarningOutlined />
                    ) : (
                      <InfoCircleOutlined />
                    )}
                  </span>
                  <span className="readp-contract-summary__alert-text">
                    <strong>{item.title}</strong>
                    <small>{item.description}</small>
                  </span>
                  <span className="readp-contract-summary__alert-right">
                    {item.days_remaining != null
                      ? `${item.days_remaining} days`
                      : item.count != null
                        ? `${item.count} item${item.count === 1 ? "" : "s"}`
                        : titleCase(item.severity)}
                  </span>
                  {item.target_tab && (
                    <ArrowRightOutlined className="readp-contract-summary__alert-arrow" />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No alerts"
            />
          )}
        </Section>
      </div>
    </div>
  );
};

const mockData = {
  contract: {
    id: "contract-001",
    contract_number: "REA/CTR/2026/017",
    title: "Kibaha Rural Electrification Works",
    description: "Construction of MV and LV electricity distribution networks.",
    status: "active",
    currency: "TZS",
    contractor: {
      id: "contractor-001",
      name: "Transpower Construction Ltd",
      tin_number: "123-456-789",
      email: "info@transpower.co.tz",
      phone_number: "+255754000111",
      address: "P.O. Box 5501, Dar es Salaam",
      contact_person: "Michael Joseph",
    },
    project: {
      id: "project-001",
      code: "REA/2026/001",
      name: "Kibaha Rural Electrification",
    },
    lot: {
      id: "lot-002",
      code: "LOT-002",
      name: "MV & LV Network",
    },
    approved_by: {
      id: "user-002",
      full_name: "Eng. Asha Mtemi",
    },
    approved_at: "2026-02-09T10:30:00+03:00",
    remarks: null,
  },
  contract_manager: {
    id: "user-001",
    full_name: "Eng. John Mwakalinga",
    email: "john.mwakalinga@rea.go.tz",
    phone_number: "+255765432100",
    user_type: "staff",
    department: {
      id: "department-001",
      name: "Project Implementation",
    },
    organization: null,
    profile_image: null,
  },
  summary: {
    contract_value: {
      original_amount: "18000000000.00",
      current_amount: "18500000000.00",
      variation_amount: "500000000.00",
      variation_percentage: 2.78,
      currency: "TZS",
    },
    duration: {
      signed_date: "2026-02-10",
      commencement_date: "2026-02-15",
      original_completion_date: "2026-10-28",
      current_completion_date: "2026-12-12",
      original_duration_days: 255,
      current_duration_days: 300,
      extension_days: 45,
      elapsed_days: 274,
      remaining_days: 26,
      elapsed_percentage: 91.33,
      is_overdue: false,
    },
    boq: {
      total: 2,
      approved: 1,
      draft: 1,
      approved_boq_id: "boq-001",
      approved_boq_reference: "BOQ/2026/017",
      approved_boq_version: 1,
      total_schedules: 4,
      total_items: 84,
      total_current_value: "18500000000.00",
      currency: "TZS",
    },
    securities: {
      total: 2,
      verified: 2,
      valid: 2,
      pending: 0,
      expiring_soon: 1,
      expired: 0,
      released: 0,
      claimed: 0,
      total_amount: "2775000000.00",
      currency: "TZS",
    },
    addendums: {
      total: 2,
      draft: 0,
      submitted: 0,
      approved: 0,
      signed: 2,
      cancelled: 0,
      value_change: "500000000.00",
      time_extension_days: 45,
    },
    alerts: {
      total: 3,
      critical: 0,
      warning: 2,
      info: 1,
    },
  },
  contract_value_breakdown: {
    currency: "TZS",
    original: "18000000000.00",
    current: "18500000000.00",
    increase: "500000000.00",
    decrease: "0.00",
    net_variation: "500000000.00",
    variation_percentage: 2.78,
  },
  boq_category_breakdown: [
    {
      category: "works",
      label: "Construction Works",
      items: 52,
      amount: "13200000000.00",
      percentage: 71.35,
    },
    {
      category: "goods",
      label: "Goods & Materials",
      items: 18,
      amount: "2200000000.00",
      percentage: 11.89,
    },
    {
      category: "services",
      label: "Services & Testing",
      items: 8,
      amount: "1500000000.00",
      percentage: 8.11,
    },
    {
      category: "preliminaries",
      label: "Preliminaries & Mobilization",
      items: 6,
      amount: "1600000000.00",
      percentage: 8.65,
    },
  ],
  contract_timeline: {
    signed: {
      date: "2026-02-10",
      status: "completed",
    },
    commenced: {
      date: "2026-02-15",
      status: "completed",
    },
    original_completion: {
      date: "2026-10-28",
      status: "superseded",
    },
    current_completion: {
      date: "2026-12-12",
      status: "upcoming",
    },
  },
  recent_addendums: [
    {
      id: "addendum-002",
      reference_number: "ADD/2026/002",
      title: "Extension of Contract Period",
      addendum_type: "time",
      status: "signed",
      reason: "Extension of completion period by 45 days.",
      previous_contract_amount: "18500000000.00",
      revised_contract_amount: "18500000000.00",
      value_change: "0.00",
      previous_completion_date: "2026-10-28",
      revised_completion_date: "2026-12-12",
      extension_days: 45,
      signed_date: "2026-10-18",
      effective_date: "2026-10-18",
    },
    {
      id: "addendum-001",
      reference_number: "ADD/2026/001",
      title: "Additional Construction Works",
      addendum_type: "value",
      status: "signed",
      reason: "Additional MV and LV network construction works.",
      previous_contract_amount: "18000000000.00",
      revised_contract_amount: "18500000000.00",
      value_change: "500000000.00",
      previous_completion_date: "2026-10-28",
      revised_completion_date: "2026-10-28",
      extension_days: 0,
      signed_date: "2026-08-12",
      effective_date: "2026-08-12",
    },
  ],
  alerts: [
    {
      id: "alert-001",
      type: "security_expiry",
      severity: "warning",
      title: "Security expiring soon",
      description: "Performance guarantee expires in 15 days.",
      reference_id: "security-001",
      reference_number: "PG-2026-017",
      due_date: "2026-12-01",
      days_remaining: 15,
      target_tab: "securities",
    },
    {
      id: "alert-002",
      type: "addendum_pending",
      severity: "info",
      title: "Addendum awaiting action",
      description: "A draft addendum requires review.",
      reference_id: "addendum-003",
      count: 1,
      target_tab: "addendums",
    },
    {
      id: "alert-003",
      type: "contract_completion",
      severity: "warning",
      title: "Approaching contract completion",
      description: "Contract completion is due in 26 days.",
      reference_id: "contract-001",
      due_date: "2026-12-12",
      days_remaining: 26,
      target_tab: "info",
    },
  ],
};
