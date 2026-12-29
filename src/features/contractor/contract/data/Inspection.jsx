/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Alert,
  Button,
  DatePicker,
  Dropdown,
  Empty,
  Input,
  Pagination,
  Select,
  Skeleton,
  Tag,
  Tooltip,
} from "antd";

import {
  PlusOutlined,
  SearchOutlined,
  ReloadOutlined,
  AuditOutlined,
  CalendarOutlined,
  ClearOutlined,
  MoreOutlined,
  EyeOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";

import {
  loadInspectionRequests,
  loadInspectionWorkItems,
} from "@/services/executionService";
import {
  loadInspectionChecklist,
  loadInspectionQualityTests,
  loadInspectionDefects,
  loadInspectionCorrectiveActions,
  saveInspectionCorrectiveAction,
  loadInspectionEvidence,
  loadInspectionEvidenceDetail,
} from "@/services/qualityService";

import "@/styles/contractor/inspectionrequest.scss";
import {
  InspectionRequestAddModal,
  InspectionRequestDetailModal,
} from "@/features/contractor/contract/inspection";
const PAGE_SIZE = 8;
const STATUS_CONFIG = {
  draft: { label: "Draft", color: "#64748b", background: "#f1f5f9" },
  submitted: { label: "Submitted", color: "#2563eb", background: "#eff6ff" },
  accepted: { label: "Accepted", color: "#0891b2", background: "#ecfeff" },
  in_progress: {
    label: "In Progress",
    color: "#d97706",
    background: "#fff7e6",
  },
  completed: {
    label: "Inspection Completed",
    color: "#7c3aed",
    background: "#f5f0ff",
  },
  closed: { label: "Closed", color: "#6aa32f", background: "#edf5e5" },
  returned: { label: "Returned", color: "#dc2626", background: "#fef2f2" },
  cancelled: { label: "Cancelled", color: "#64748b", background: "#f1f5f9" },
};
const STATUS_OPTIONS = Object.entries(STATUS_CONFIG).map(([value, config]) => ({
  value,
  label: config.label,
}));
const ORDERING_OPTIONS = [
  { value: "-created_at", label: "Latest requests" },
  { value: "created_at", label: "Oldest requests" },
  { value: "-requested_at", label: "Latest submission" },
  { value: "scheduled_date", label: "Scheduled date" },
  { value: "-total_works", label: "Most works" },
];

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "—";
  }

  return number.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
};

const formatDate = (value) => {
  if (!value) {
    return "—";
  }

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const getErrorMessage = (error, fallback) => {
  const data = error?.response?.data;

  if (typeof data === "string") {
    return data;
  }

  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  if (data && typeof data === "object") {
    const messages = Object.entries(data).flatMap(([field, value]) => {
      if (Array.isArray(value)) {
        return value.map((message) =>
          field === "non_field_errors"
            ? String(message)
            : `${field.replaceAll("_", " ")}: ${message}`,
        );
      }

      if (typeof value === "string") {
        return [`${field.replaceAll("_", " ")}: ${value}`];
      }

      return [];
    });

    if (messages.length) {
      return messages.join("\n");
    }
  }

  return fallback;
};

function InspectionRequestCard({ item, onAction }) {
  const config = STATUS_CONFIG[item.status] || {
    label: item.status_name || item.status || "Unknown",
    color: "#64748b",
    background: "#f1f5f9",
  };
  const reference = item.reference_number || "Inspection Request";
  return (
    <article
      className="inspection-request__card inspection-request__card--clickable"
      style={{
        "--ir-card-color": config.color,
        "--ir-card-background": config.background,
      }}
    >
      <div className="inspection-request__card-header">
        <div className="inspection-request__card-icon">
          <AuditOutlined />
        </div>
        <div className="inspection-request__card-identity">
          <span className="inspection-request__card-reference">
            Inspection Request
          </span>
          <h3 title={reference}>{reference}</h3>
        </div>
        <Dropdown
          trigger={["click"]}
          placement="bottomRight"
          menu={{
            items: [
              { key: "detail", label: "View Details", icon: <EyeOutlined /> },
            ],
            onClick: ({ key }) => onAction(key, item),
          }}
        >
          <Button
            type="text"
            size="small"
            icon={<MoreOutlined />}
            className="inspection-request__card-menu"
            aria-label="Inspection actions"
          />
        </Dropdown>
      </div>
      <div className="inspection-request__card-body">
        <div className="inspection-request__card-date">
          <CalendarOutlined /> <span>{formatDate(item.requested_at)}</span>
          <Tag variant="filled" className="inspection-request__status">
            {config.label}
          </Tag>
        </div>
        <div className="inspection-request__dates">
          <div>
            <span>Preferred date</span>
            <strong>{formatDate(item.preferred_date)}</strong>
          </div>
          <div>
            <span>Scheduled date</span>
            <strong>
              {item.scheduled_date
                ? formatDate(item.scheduled_date)
                : "Not scheduled"}
            </strong>
          </div>
        </div>
        <div className="inspection-request__card-description">
          <p title={item.remarks || ""}>
            {item.remarks || "No remarks provided."}
          </p>
        </div>
      </div>
      <div className="inspection-request__card-footer">
        <div className="inspection-request__quantity">
          <span className="inspection-request__quantity-label">
            Total Works
          </span>
          <div className="inspection-request__quantity-value">
            <strong>{formatQuantity(item.total_works)}</strong>
          </div>
        </div>
        <div className="inspection-request__quantity-icon">
          <UnorderedListOutlined />
        </div>
      </div>
      <div className="inspection-request__counts">
        <span>
          Passed <b>{formatQuantity(item.passed_works)}</b>
        </span>
        <span>
          Failed <b>{formatQuantity(item.failed_works)}</b>
        </span>
        <span>
          Approved <b>{formatQuantity(item.approved_works)}</b>
        </span>
      </div>
      <div className="inspection-request__card-bottom">
        <span title={item.requested_by_name || ""}>
          {item.requested_by_name || "Requested"}
        </span>
        <button
          type="button"
          className="inspection-request__detail-link"
          onClick={() => onAction("detail", item)}
          aria-label={`View details for ${reference}`}
        >
          View details
        </button>
      </div>
    </article>
  );
}

function InspectionRequestSkeleton() {
  return (
    <div className="inspection-request__card inspection-request__card--skeleton">
      <div className="inspection-request__card-header">
        <Skeleton.Avatar active shape="square" size={42} />

        <div className="inspection-request__skeleton-identity">
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 110,
              height: 12,
            }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{
              width: 155,
              height: 16,
            }}
          />
        </div>
      </div>

      <div className="inspection-request__card-footer">
        <div className="inspection-request__skeleton-identity">
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 110,
              height: 12,
            }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{
              width: 85,
              height: 28,
            }}
          />
        </div>

        <Skeleton.Avatar active shape="square" size={38} />
      </div>

      <div className="inspection-request__card-bottom">
        <Skeleton.Input
          active
          size="small"
          style={{
            width: 150,
            height: 12,
          }}
        />
      </div>
    </div>
  );
}

export const ContractInspectionRequestTab = ({
  contractId,
  mode = "contractor",
}) => {
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const isContractor = mode === "contractor";
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [status, setStatus] = useState(undefined);
  const [preferredDate, setPreferredDate] = useState(null);
  const [scheduledDate, setScheduledDate] = useState(null);
  const [ordering, setOrdering] = useState("-created_at");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    setPage(1);
    setRecords([]);
    setTotal(0);
    setLoadError("");
  }, [contractId]);

  useEffect(() => {
    let active = true;

    if (!contractId) {
      setRecords([]);
      setTotal(0);
      setLoading(false);

      return;
    }

    const fetchInspectionRequests = async () => {
      setLoading(true);
      setLoadError("");

      try {
        const response = await loadInspectionRequests({
          contractId,
          limit: pageSize,
          offset: (page - 1) * pageSize,
          ordering,
          search: debouncedSearch || undefined,
          status,
          preferredDate: preferredDate?.format("YYYY-MM-DD"),
          scheduledDate: scheduledDate?.format("YYYY-MM-DD"),
        });

        if (!active) {
          return;
        }

        const data = Array.isArray(response)
          ? response
          : response?.results || [];

        const count = Array.isArray(response)
          ? data.length
          : Number(response?.count ?? data.length);

        const lastPage = Math.max(1, Math.ceil(count / pageSize));

        if (page > lastPage) {
          setRecords([]);
          setTotal(count);
          setPage(lastPage);
          return;
        }

        setRecords(
          Array.isArray(response)
            ? data.slice((page - 1) * pageSize, page * pageSize)
            : data,
        );

        setTotal(count);
      } catch (error) {
        if (!active) {
          return;
        }

        setRecords([]);
        setTotal(0);

        setLoadError(
          getErrorMessage(error, "Unable to load inspection requests."),
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchInspectionRequests();

    return () => {
      active = false;
    };
  }, [
    contractId,
    page,
    pageSize,
    debouncedSearch,
    status,
    preferredDate,
    scheduledDate,
    ordering,
    refreshKey,
  ]);

  const handleRefresh = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  const handleClearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatus(undefined);
    setPreferredDate(null);
    setScheduledDate(null);
    setOrdering("-created_at");
    setPage(1);
  };

  const handleAdd = () => {
    if (!contractId) {
      return;
    }

    setAddOpen(true);
  };

  const handleCardAction = (action, item) => {
    if (action === "detail") {
      setDetailId(item.id);
    }
  };

  const hasFilters = Boolean(
    search ||
    status ||
    preferredDate ||
    scheduledDate ||
    ordering !== "-created_at",
  );

  const firstItem = total > 0 ? (page - 1) * pageSize + 1 : 0;

  const lastItem = Math.min((page - 1) * pageSize + records.length, total);

  return (
    <>
      <div className="inspection-request">
        <div className="inspection-request__header">
          <div className="inspection-request__header-identity">
            <div className="inspection-request__header-icon">
              <AuditOutlined />
            </div>

            <div>
              <h2>Inspection Requests</h2>

              <p>
                Track inspection requests and work approval within the contract.
              </p>
            </div>
          </div>

          <Tooltip title="Refresh inspection requests">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={handleRefresh}
              disabled={!contractId}
              className="inspection-request__refresh-button"
            >
              Refresh
            </Button>
          </Tooltip>
        </div>

        <div className="inspection-request__toolbar">
          <div className="inspection-request__search-wrapper">
            <Input
              allowClear
              value={search}
              prefix={<SearchOutlined />}
              placeholder="Search inspection requests..."
              onChange={(event) => setSearch(event.target.value)}
              className="inspection-request__search"
              aria-label="Search inspection requests"
              disabled={!contractId}
            />
          </div>

          <Tooltip title={!contractId ? "Select a contract first" : undefined}>
            {isContractor && (
              <span className="inspection-request__add-wrapper">
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAdd}
                  disabled={!contractId}
                  className="inspection-request__add-button"
                >
                  Request Inspection
                </Button>
              </span>
            )}
          </Tooltip>
        </div>

        <div className="inspection-request__filters">
          <Select
            allowClear
            value={status}
            placeholder="All statuses"
            options={STATUS_OPTIONS}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            className="inspection-request__filter"
            aria-label="Filter by status"
          />

          <DatePicker
            allowClear
            value={preferredDate}
            format="DD MMM YYYY"
            placeholder="Preferred date"
            onChange={(value) => {
              setPreferredDate(value);
              setPage(1);
            }}
            className="inspection-request__filter"
            aria-label="Filter by preferred date"
          />
          <DatePicker
            allowClear
            value={scheduledDate}
            format="DD MMM YYYY"
            placeholder="Scheduled date"
            onChange={(value) => {
              setScheduledDate(value);
              setPage(1);
            }}
            className="inspection-request__filter"
            aria-label="Filter by scheduled date"
          />

          <Select
            value={ordering}
            options={ORDERING_OPTIONS}
            onChange={(value) => {
              setOrdering(value);
              setPage(1);
            }}
            className="inspection-request__filter inspection-request__filter--ordering"
            aria-label="Order inspection requests"
          />

          {hasFilters && (
            <Button
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              className="inspection-request__refresh-button"
            >
              Clear filters
            </Button>
          )}
        </div>

        <div className="inspection-request__records-info">
          <div className="inspection-request__records-heading">
            <h3>Inspection Records</h3>

            {!loading && !loadError && (
              <span className="inspection-request__records-count">
                {total.toLocaleString("en-US")}
              </span>
            )}
          </div>

          <span className="inspection-request__records-caption">
            Inspection requests per contract
          </span>
        </div>

        {!loading && loadError && (
          <Alert
            type="error"
            showIcon
            title="Unable to load inspection requests"
            description={loadError}
            className="inspection-request__alert"
            action={
              <Button size="small" onClick={handleRefresh}>
                Retry
              </Button>
            }
          />
        )}

        {loading && (
          <div className="inspection-request__grid" aria-busy="true">
            {Array.from({
              length: Math.min(pageSize, 8),
            }).map((_, index) => (
              <InspectionRequestSkeleton key={index} />
            ))}
          </div>
        )}

        {!loading && !loadError && records.length === 0 && (
          <div className="inspection-request__empty">
            <div className="inspection-request__empty-icon">
              {hasFilters ? <SearchOutlined /> : <AuditOutlined />}
            </div>

            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={false} />

            <h3>
              {!contractId
                ? "No contract selected"
                : hasFilters
                  ? "No matching inspection requests"
                  : "No inspection requests yet"}
            </h3>

            <p>
              {!contractId
                ? "Select a contract to view inspection requests."
                : hasFilters
                  ? "Try changing your search or filters."
                  : "Request inspection of recorded or returned works to get started."}
            </p>

            {contractId &&
              (hasFilters ? (
                <Button onClick={handleClearFilters}>Clear Filters</Button>
              ) : (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={handleAdd}
                  disabled={!contractId}
                  className="inspection-request__add-button"
                >
                  Request Inspection
                </Button>
              ))}
          </div>
        )}

        {!loading && !loadError && records.length > 0 && (
          <>
            <div className="inspection-request__grid">
              {records.map((item) => (
                <InspectionRequestCard
                  key={item.id}
                  item={item}
                  onAction={handleCardAction}
                />
              ))}
            </div>

            <div className="inspection-request__pagination">
              <div className="inspection-request__pagination-info">
                Showing <strong>{firstItem}</strong>
                {" – "}
                <strong>{lastItem}</strong>
                {" of "}
                <strong>{total.toLocaleString("en-US")}</strong>
                {" records"}
              </div>

              <Pagination
                current={page}
                pageSize={pageSize}
                total={total}
                onChange={(nextPage, nextSize) => {
                  if (nextSize !== pageSize) {
                    setPageSize(nextSize);
                    setPage(1);
                  } else {
                    setPage(nextPage);
                  }
                }}
                showSizeChanger
                showQuickJumper={false}
                pageSizeOptions={["8", "12", "16", "24"]}
                hideOnSinglePage={false}
              />
            </div>
          </>
        )}
      </div>
      {addOpen && (
        <InspectionRequestAddModal
          key={contractId}
          open={addOpen}
          contractId={contractId}
          onClose={() => setAddOpen(false)}
          onSuccess={() => {
            setAddOpen(false);
            handleRefresh();
          }}
        />
      )}
      {detailId && (
        <InspectionRequestDetailModal
          key={detailId}
          open={Boolean(detailId)}
          id={detailId}
          onClose={() => {
            setDetailId(null);
            setRefreshKey((prev) => prev + 1);
          }}
          loaders={{
            installations: loadInspectionWorkItems,
            checklist: loadInspectionChecklist,
            tests: loadInspectionQualityTests,
            defects: loadInspectionDefects,
            corrections: loadInspectionCorrectiveActions,
            saveCorrection: saveInspectionCorrectiveAction,
            evidence: loadInspectionEvidence,
            evidenceDetail: loadInspectionEvidenceDetail,
          }}
        />
      )}
    </>
  );
};

export default ContractInspectionRequestTab;
