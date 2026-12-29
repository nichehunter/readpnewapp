/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Empty,
  Input,
  Pagination,
  Select,
  Skeleton,
  Tag,
} from "antd";
import {
  AuditOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
  FileDoneOutlined,
  RollbackOutlined,
  SearchOutlined,
  ReloadOutlined,
  ArrowRightOutlined,
  ApartmentOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadCMInspectionRequests,
  loadCMInspectionSummary,
  loadInspectionWorkItems,
} from "@/services/executionService";
import {
  loadInspectionChecklist,
  saveInspectionChecklist,
  loadInspectionQualityTests,
  saveInspectionQualityTest,
  loadInspectionDefects,
  saveInspectionDefect,
  loadInspectionCorrectiveActions,
  closeInspectionDefect,
  reopenInspectionDefect,
  loadInspectionEvidence,
  saveInspectionEvidence,
  loadInspectionEvidenceDetail,
  saveInspectionWorkResult,
  saveInspectionWorkDecision,
  approveInspectionWork,
  returnInspectionWork,
  completeInspectionRequest,
} from "@/services/qualityService";
import { InspectionRequestDetailModal } from "@/features/contractor/contract/inspection";
import "@/styles/digital/execution/cminspection.scss";

const { RangePicker } = DatePicker;
const STATES = [
  {
    key: "all",
    label: "All inspections",
    count: "total",
    color: "#53665a",
    icon: AuditOutlined,
  },
  {
    key: "submitted",
    label: "Pending",
    count: "pending",
    color: "#b7791f",
    icon: ClockCircleOutlined,
  },
  {
    key: "accepted",
    label: "Scheduled",
    count: "scheduled",
    color: "#247ca8",
    icon: CalendarOutlined,
  },
  {
    key: "in_progress",
    label: "In progress",
    count: "in_progress",
    color: "#b86b24",
    icon: SyncOutlined,
  },
  {
    key: "completed",
    label: "Awaiting approval",
    count: "completed",
    color: "#8055ae",
    icon: FileDoneOutlined,
  },
  {
    key: "closed",
    label: "Closed",
    count: "closed",
    color: "#548b2b",
    icon: CheckCircleOutlined,
  },
  {
    key: "returned",
    label: "Returned",
    count: "returned",
    color: "#b85a36",
    icon: RollbackOutlined,
  },
  {
    key: "cancelled",
    label: "Cancelled",
    count: "cancelled",
    color: "#78828a",
    icon: CloseCircleOutlined,
  },
];
const LOADERS = {
  installations: loadInspectionWorkItems,
  checklist: loadInspectionChecklist,
  saveChecklist: saveInspectionChecklist,
  tests: loadInspectionQualityTests,
  saveTest: saveInspectionQualityTest,
  defects: loadInspectionDefects,
  saveDefect: saveInspectionDefect,
  corrections: loadInspectionCorrectiveActions,
  closeDefect: closeInspectionDefect,
  reopenDefect: reopenInspectionDefect,
  evidence: loadInspectionEvidence,
  saveEvidence: saveInspectionEvidence,
  evidenceDetail: loadInspectionEvidenceDetail,
  saveResult: saveInspectionWorkResult,
  saveDecision: saveInspectionWorkDecision,
  approveWork: approveInspectionWork,
  returnWork: returnInspectionWork,
  completeInspection: completeInspectionRequest,
};
const ORDERINGS = [
  { value: "-requested_at", label: "Newest requests" },
  { value: "requested_at", label: "Oldest requests" },
  { value: "scheduled_date", label: "Scheduled date" },
  { value: "preferred_date", label: "Preferred date" },
  { value: "-total_works", label: "Most works" },
];
const formatDate = (v) =>
  v && dayjs(v).isValid() ? dayjs(v).format("DD MMM YYYY") : "—";
const number = (v) => (v == null ? "—" : Number(v).toLocaleString("en-US"));
const errorText = (e) =>
  typeof e?.response?.data === "string"
    ? e.response.data
    : e?.response?.data?.detail ||
      e?.response?.data?.message ||
      e?.message ||
      "Unable to load inspections.";

function InspectionCard({ item, onOpen }) {
  const config = STATES.find((s) => s.key === item.status) || STATES[0];
  const total = Number(item.total_works || 0);
  const decided =
    Number(item.approved_works || 0) + Number(item.returned_works || 0);
  const percent =
    total > 0 ? Math.min(100, Math.round((decided / total) * 100)) : 0;
  return (
    <article className="cmi-card" style={{ "--card-accent": config.color }}>
      <div className="cmi-card-top">
        <span className="cmi-card-icon">
          <AuditOutlined />
        </span>
        <div className="cmi-card-ref">
          <small>Inspection request</small>
          <h3 title={item.reference_number}>{item.reference_number}</h3>
        </div>
        <Tag className="cmi-status">
          {config.key === "all"
            ? item.status_name || item.status
            : config.label}
        </Tag>
      </div>
      <div className="cmi-contract">
        <ApartmentOutlined />
        <div>
          <strong title={item.contract_number}>
            {item.contract_number || "—"}
          </strong>
          <p title={item.contract_title}>
            {item.contract_title || "Contract title unavailable"}
          </p>
        </div>
      </div>
      <div className="cmi-dates">
        <div>
          <small>Requested</small>
          <strong>{formatDate(item.requested_at)}</strong>
        </div>
        <div>
          <small>Preferred</small>
          <strong>{formatDate(item.preferred_date)}</strong>
        </div>
        <div>
          <small>Scheduled</small>
          <strong>{formatDate(item.scheduled_date)}</strong>
        </div>
      </div>
      <div className="cmi-progress-label">
        <span>Approval decisions</span>
        <strong>
          {number(decided)} / {number(item.total_works)}
        </strong>
      </div>
      <div
        className="cmi-progress"
        role="progressbar"
        aria-label="Approval decisions"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <div className="cmi-card-footer">
        <span title={item.requested_by_name}>
          {item.requested_by_name || "—"}
        </span>
        <button
          type="button"
          className="cmi-open"
          onClick={() => onOpen(item.id)}
          aria-label={`View inspection ${item.reference_number}`}
        >
          View details <ArrowRightOutlined />
        </button>
      </div>
    </article>
  );
}

export default function CMInspection({ contracts = [] }) {
  const [tab, setTab] = useState("submitted");
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [contractId, setContractId] = useState(undefined);
  const [dateType, setDateType] = useState("requested");
  const [range, setRange] = useState(null);
  const [ordering, setOrdering] = useState("-requested_at");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(12);
  const [refresh, setRefresh] = useState(0);
  const [detailId, setDetailId] = useState(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    let active = true;
    loadCMInspectionSummary()
      .then((data) => {
        if (active) {
          setSummary(data);
          setSummaryError("");
        }
      })
      .catch((e) => {
        if (active) setSummaryError(errorText(e));
      });
    return () => {
      active = false;
    };
  }, [refresh]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const from = range?.[0]?.format("YYYY-MM-DD");
    const to = range?.[1]?.format("YYYY-MM-DD");
    loadCMInspectionRequests({
      contractId,
      limit: size,
      offset: (page - 1) * size,
      ordering,
      search: query || undefined,
      status: tab === "all" ? undefined : tab,
      requestedFrom: dateType === "requested" ? from : undefined,
      requestedTo: dateType === "requested" ? to : undefined,
      scheduledFrom: dateType === "scheduled" ? from : undefined,
      scheduledTo: dateType === "scheduled" ? to : undefined,
    })
      .then((data) => {
        if (!active) return;
        const results = Array.isArray(data) ? data : data?.results || [];
        const count = Array.isArray(data)
          ? data.length
          : Number(data?.count ?? results.length);
        setTotal(count);
        if (page > Math.max(1, Math.ceil(count / size))) {
          setPage(Math.max(1, Math.ceil(count / size)));
          return;
        }
        setRows(
          Array.isArray(data)
            ? results.slice((page - 1) * size, page * size)
            : results,
        );
      })
      .catch((e) => {
        if (active) {
          setRows([]);
          setTotal(0);
          setError(errorText(e));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contractId, size, page, ordering, query, tab, range, dateType, refresh]);
  const changeTab = (key) => {
    setTab(key);
    setPage(1);
  };
  const reset = () => {
    setSearch("");
    setQuery("");
    setContractId(undefined);
    setRange(null);
    setDateType("requested");
    setOrdering("-requested_at");
    setPage(1);
  };
  return (
    <main className="cmi-page">
      <header className="cmi-header">
        <div className="cmi-title">
          <span>
            <AuditOutlined />
          </span>
          <div>
            <h1>Inspection Management</h1>
            <p>
              Review and monitor inspection requests across your assigned
              contracts.
            </p>
          </div>
        </div>
        <Button
          icon={<ReloadOutlined />}
          onClick={() => setRefresh((v) => v + 1)}
          loading={loading}
        >
          Refresh
        </Button>
      </header>
      {summaryError && (
        <Alert
          type="warning"
          showIcon
          title="Inspection summary unavailable"
          description={summaryError}
        />
      )}
      <section className="cmi-metrics" aria-label="Inspection summary">
        {STATES.map((s) => {
          const Icon = s.icon;
          return (
            <button
              type="button"
              key={s.key}
              className={`cmi-metric ${tab === s.key ? "is-active" : ""}`}
              style={{ "--metric-color": s.color }}
              onClick={() => changeTab(s.key)}
              aria-pressed={tab === s.key}
            >
              <span className="cmi-metric-icon">
                <Icon />
              </span>
              <small>{s.label}</small>
              <strong>{number(summary?.[s.count])}</strong>
            </button>
          );
        })}
      </section>
      <section className="cmi-list-panel">
        <nav className="cmi-tabs" aria-label="Inspection status">
          {STATES.map((s) => (
            <button
              type="button"
              key={s.key}
              className={tab === s.key ? "is-active" : ""}
              aria-pressed={tab === s.key}
              onClick={() => changeTab(s.key)}
            >
              {s.label}
              <span>{number(summary?.[s.count])}</span>
            </button>
          ))}
        </nav>
        <div className="cmi-filters">
          <Input
            prefix={<SearchOutlined />}
            placeholder="Search reference or contract..."
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {contracts.length > 0 && (
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="All contracts"
              value={contractId}
              options={contracts.map((c) => ({
                value: c.id,
                label: `${c.contract_number || ""} ${c.title || ""}`.trim(),
              }))}
              onChange={(v) => {
                setContractId(v);
                setPage(1);
              }}
            />
          )}
          <Select
            value={dateType}
            options={[
              { value: "requested", label: "Requested date" },
              { value: "scheduled", label: "Scheduled date" },
            ]}
            onChange={(v) => {
              setDateType(v);
              setPage(1);
            }}
          />
          <RangePicker
            value={range}
            onChange={(v) => {
              setRange(v);
              setPage(1);
            }}
            format="DD MMM YYYY"
          />
          <Select
            value={ordering}
            options={ORDERINGS}
            onChange={(v) => {
              setOrdering(v);
              setPage(1);
            }}
          />
          <Button type="text" onClick={reset}>
            Clear filters
          </Button>
        </div>
        <div className="cmi-list-heading">
          <div>
            <h2>{STATES.find((s) => s.key === tab)?.label}</h2>
            <p>
              {loading
                ? "Loading inspections…"
                : `${number(total)} inspection requests`}
            </p>
          </div>
          <span className="cmi-grid-label">
            <UnorderedListOutlined /> Card view
          </span>
        </div>
        {error ? (
          <Alert
            type="error"
            showIcon
            title="Unable to load inspections"
            description={error}
            action={
              <Button onClick={() => setRefresh((v) => v + 1)}>Retry</Button>
            }
          />
        ) : loading ? (
          <div className="cmi-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div className="cmi-card cmi-skeleton" key={i}>
                <Skeleton active paragraph={{ rows: 3 }} />
              </div>
            ))}
          </div>
        ) : rows.length ? (
          <div className="cmi-grid">
            {rows.map((item) => (
              <InspectionCard key={item.id} item={item} onOpen={setDetailId} />
            ))}
          </div>
        ) : (
          <div className="cmi-empty">
            <Empty description="No inspection requests match your filters." />
            <Button onClick={reset}>Clear filters</Button>
          </div>
        )}
        {!error && total > 0 && (
          <div className="cmi-pagination">
            <span>
              {number((page - 1) * size + 1)}–
              {number(Math.min(page * size, total))} of {number(total)}
            </span>
            <Pagination
              current={page}
              pageSize={size}
              total={total}
              showSizeChanger
              pageSizeOptions={[8, 12, 16, 24]}
              onChange={(p, s) => {
                setPage(s === size ? p : 1);
                setSize(s);
              }}
            />
          </div>
        )}
      </section>
      {detailId && (
        <InspectionRequestDetailModal
          key={detailId}
          open
          mode="cm"
          id={detailId}
          onClose={() => {
            setDetailId(null);
            setRefresh((v) => v + 1);
          }}
          loaders={LOADERS}
        />
      )}
    </main>
  );
}
