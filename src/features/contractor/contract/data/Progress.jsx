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
  FundProjectionScreenOutlined,
  ThunderboltOutlined,
  NodeIndexOutlined,
  ApartmentOutlined,
  ToolOutlined,
  TeamOutlined,
  BarChartOutlined,
  CalendarOutlined,
  EnvironmentOutlined,
  ClearOutlined,
  MoreOutlined,
  EyeOutlined,
  AimOutlined,
  UnorderedListOutlined,
  FileTextOutlined,
} from "@ant-design/icons";

import { loadWorkProgress } from "@/services/executionService";

import "@/styles/contractor/workprogress.scss";
import {
  WorkProgressAddModal,
  workProgressLookups,
  WorkProgressDetailModal,
} from "@/features/contractor/contract/progress";

const PAGE_SIZE = 8;

const PROGRESS_CONFIG = {
  quantity: {
    label: "Quantity Only",
    icon: BarChartOutlined,
    color: "#64748b",
    background: "#f1f5f9",
    unit: "",
  },
  pole: {
    label: "Pole Erection",
    icon: NodeIndexOutlined,
    color: "#6aa32f",
    background: "#edf5e5",
    unit: "Poles",
  },
  transformer: {
    label: "Transformer Installation",
    icon: ThunderboltOutlined,
    color: "#d97706",
    background: "#fff7e6",
    unit: "Transformers",
  },
  line: {
    label: "Line Installation",
    icon: ApartmentOutlined,
    color: "#0891b2",
    background: "#ecfeff",
    unit: "",
  },
  equipment: {
    label: "Equipment Installation",
    icon: ToolOutlined,
    color: "#7c3aed",
    background: "#f5f0ff",
    unit: "Items",
  },
  beneficiary: {
    label: "Customer Connection",
    icon: TeamOutlined,
    color: "#2563eb",
    background: "#eff6ff",
    unit: "Connections",
  },
};

const STATUS_CONFIG = {
  recorded: { label: "Recorded", color: "#64748b", background: "#f1f5f9" },
  inspection_requested: {
    label: "Inspection Requested",
    color: "#2563eb",
    background: "#eff6ff",
  },
  under_inspection: {
    label: "Under Inspection",
    color: "#d97706",
    background: "#fff7e6",
  },
  inspected: { label: "Inspected", color: "#0891b2", background: "#ecfeff" },
  returned: { label: "Returned", color: "#dc2626", background: "#fef2f2" },
  approved: { label: "Approved", color: "#6aa32f", background: "#edf5e5" },
};

const PROGRESS_OPTIONS = Object.entries(PROGRESS_CONFIG).map(
  ([value, config]) => ({
    value,
    label: config.label,
  }),
);

const STATUS_OPTIONS = Object.entries(STATUS_CONFIG).map(([value, config]) => ({
  value,
  label: config.label,
}));

const ORDERING_OPTIONS = [
  {
    value: "-work_date",
    label: "Latest work date",
  },
  {
    value: "work_date",
    label: "Oldest work date",
  },
  {
    value: "-created_at",
    label: "Recently recorded",
  },
  {
    value: "-completed_quantity",
    label: "Highest quantity",
  },
  {
    value: "completed_quantity",
    label: "Lowest quantity",
  },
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

const getRelatedLabel = (value, name, fallback) => {
  if (typeof name === "string" && name.trim()) {
    return name;
  }

  if (value === null || value === undefined || value === "") {
    return "—";
  }

  if (typeof value === "object") {
    return (
      value.name ||
      value.title ||
      value.label ||
      value.description ||
      (value.id != null ? `${fallback} #${value.id}` : "—")
    );
  }

  return `${fallback} #${value}`;
};

function WorkProgressCard({ item, onAction }) {
  const config =
    PROGRESS_CONFIG[item.progress_type] || PROGRESS_CONFIG.quantity;

  const ProgressIcon = config.icon;

  const statusConfig = STATUS_CONFIG[item.status] || {
    label: item.status_name || item.status || "Unknown",
    color: "#64748b",
    background: "#f1f5f9",
  };

  const progressName =
    PROGRESS_CONFIG[item.progress_type]?.label ||
    item.progress_type_name ||
    "Work Progress";

  const quantityUnit =
    item.unit_name ||
    (typeof item.unit === "string" ? item.unit : "") ||
    config.unit;

  const menuItems = [
    {
      key: "detail",
      label: "View Details",
      icon: <EyeOutlined />,
    },
  ];

  return (
    <article
      className="work-progress__card work-progress__card--clickable"
      onClick={() => onAction?.("detail", item)}
      style={{
        "--wp-card-color": config.color,
        "--wp-card-background": config.background,
      }}
    >
      <div className="work-progress__card-header">
        <div className="work-progress__card-icon">
          <ProgressIcon />
        </div>

        <div className="work-progress__card-identity">
          <span className="work-progress__card-reference">
            Work Progress #{item.id}
          </span>

          <h3 title={progressName}>{progressName}</h3>
        </div>

        {onAction && (
          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            menu={{
              items: menuItems,
              onClick: ({ key, domEvent }) => {
                domEvent.stopPropagation();
                onAction(key, item);
              },
            }}
          >
            <Button
              type="text"
              size="small"
              icon={<MoreOutlined />}
              className="work-progress__card-menu"
              aria-label="Work progress actions"
              onClick={(event) => event.stopPropagation()}
            />
          </Dropdown>
        )}
      </div>

      <div className="work-progress__card-body">
        <div className="work-progress__card-date">
          <CalendarOutlined />

          <span>{formatDate(item.work_date)}</span>

          <Tag
            variant="filled"
            style={{
              color: statusConfig.color,
              background: statusConfig.background,
              border: "none",
              borderRadius: 4,
              fontSize: 11,
              fontWeight: 500,
              marginInlineEnd: 0,
              marginInlineStart: "auto",
              whiteSpace: "nowrap",
            }}
          >
            {statusConfig.label}
          </Tag>
        </div>

        <div className="work-progress__card-description">
          <p title={item.description || ""}>
            {item.description || "No description provided."}
          </p>
        </div>
      </div>

      <div className="work-progress__card-footer">
        <div className="work-progress__quantity">
          <span className="work-progress__quantity-label">
            Completed Quantity
          </span>

          <div className="work-progress__quantity-value">
            <strong>{formatQuantity(item.completed_quantity)}</strong>

            {quantityUnit && <small>{quantityUnit}</small>}
          </div>
        </div>

        <div className="work-progress__quantity-icon">
          <ProgressIcon />
        </div>
      </div>

      <div className="work-progress__card-bottom">
        <span>Recorded {formatDateTime(item.created_at)}</span>

        {onAction && (
          <button
            type="button"
            className="work-progress__detail-link"
            onClick={(event) => {
              event.stopPropagation();
              onAction("detail", item);
            }}
          >
            View details
          </button>
        )}
      </div>
    </article>
  );
}

function WorkProgressSkeleton() {
  return (
    <div className="work-progress__card work-progress__card--skeleton">
      <div className="work-progress__card-header">
        <Skeleton.Avatar active shape="square" size={42} />

        <div className="work-progress__skeleton-identity">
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

      <div className="work-progress__card-footer">
        <div className="work-progress__skeleton-identity">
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

      <div className="work-progress__card-bottom">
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

export const ContractWorkProgressTab = ({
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

  const [progressType, setProgressType] = useState(undefined);
  const [status, setStatus] = useState(undefined);
  const [workDate, setWorkDate] = useState(null);
  const [ordering, setOrdering] = useState("-work_date");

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
    setDetailId(null);
  }, [contractId]);

  useEffect(() => {
    let active = true;

    if (!contractId) {
      setRecords([]);
      setTotal(0);
      setLoading(false);

      return;
    }

    const fetchWorkProgress = async () => {
      setLoading(true);
      setLoadError("");

      try {
        const response = await loadWorkProgress({
          contractId,
          limit: pageSize,
          offset: (page - 1) * pageSize,
          ordering,
          search: debouncedSearch || undefined,
          progressType,
          status,
          workDate: workDate ? workDate.format("YYYY-MM-DD") : undefined,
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

        setLoadError(getErrorMessage(error, "Unable to load work progress."));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchWorkProgress();

    return () => {
      active = false;
    };
  }, [
    contractId,
    page,
    pageSize,
    debouncedSearch,
    progressType,
    status,
    workDate,
    ordering,
    refreshKey,
  ]);

  const handleRefresh = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  const handleClearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setProgressType(undefined);
    setStatus(undefined);
    setWorkDate(null);
    setOrdering("-work_date");
    setPage(1);
  };

  const handleCardAction = (action, item) => {
    if (action === "detail") {
      setDetailId(item.id);
    }
  };

  const hasFilters = Boolean(
    search || progressType || status || workDate || ordering !== "-work_date",
  );

  const firstItem = total > 0 ? (page - 1) * pageSize + 1 : 0;

  const lastItem = Math.min((page - 1) * pageSize + records.length, total);

  return (
    <>
      <div className="work-progress">
        <div className="work-progress__header">
          <div className="work-progress__header-identity">
            <div className="work-progress__header-icon">
              <FundProjectionScreenOutlined />
            </div>

            <div>
              <h2>Work Progress</h2>

              <p>
                Monitor completed works and installations within the contract.
              </p>
            </div>
          </div>

          <Tooltip title="Refresh work progress">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={handleRefresh}
              disabled={!contractId}
              className="work-progress__refresh-button"
            >
              Refresh
            </Button>
          </Tooltip>
        </div>

        <div className="work-progress__toolbar">
          <div className="work-progress__search-wrapper">
            <Input
              allowClear
              value={search}
              prefix={<SearchOutlined />}
              placeholder="Search work progress..."
              onChange={(event) => setSearch(event.target.value)}
              className="work-progress__search"
              aria-label="Search work progress"
              disabled={!contractId}
            />
          </div>

          <Tooltip
            title={
              !contractId
                ? "Add work progress form will be available soon"
                : undefined
            }
          >
            {isContractor && (
              <span className="work-progress__add-wrapper">
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setAddOpen(true)}
                  disabled={!contractId}
                  className="work-progress__add-button"
                >
                  Add Work Progress
                </Button>
              </span>
            )}
          </Tooltip>
        </div>

        <div className="work-progress__filters">
          <Select
            allowClear
            value={progressType}
            placeholder="All progress types"
            options={PROGRESS_OPTIONS}
            onChange={(value) => {
              setProgressType(value);
              setPage(1);
            }}
            className="work-progress__filter"
            aria-label="Filter by progress type"
          />

          <Select
            allowClear
            value={status}
            placeholder="All statuses"
            options={STATUS_OPTIONS}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            className="work-progress__filter"
            aria-label="Filter by status"
          />

          <DatePicker
            allowClear
            value={workDate}
            format="DD MMM YYYY"
            placeholder="Select work date"
            onChange={(value) => {
              setWorkDate(value);
              setPage(1);
            }}
            disabledDate={(current) =>
              Boolean(
                current &&
                current.endOf("day").valueOf() >
                  new Date().setHours(23, 59, 59, 999),
              )
            }
            className="work-progress__filter"
            aria-label="Filter by work date"
          />

          <Select
            value={ordering}
            options={ORDERING_OPTIONS}
            onChange={(value) => {
              setOrdering(value);
              setPage(1);
            }}
            className="work-progress__filter work-progress__filter--ordering"
            aria-label="Order work progress"
          />

          {hasFilters && (
            <Button
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              className="work-progress__refresh-button"
            >
              Clear filters
            </Button>
          )}
        </div>

        <div className="work-progress__records-info">
          <div className="work-progress__records-heading">
            <h3>Progress Records</h3>

            {!loading && !loadError && (
              <span className="work-progress__records-count">
                {total.toLocaleString("en-US")}
              </span>
            )}
          </div>

          <span className="work-progress__records-caption">
            Recorded work progress per contract
          </span>
        </div>

        {!loading && loadError && (
          <Alert
            type="error"
            showIcon
            title="Unable to load work progress"
            description={loadError}
            className="work-progress__alert"
            action={
              <Button size="small" onClick={handleRefresh}>
                Retry
              </Button>
            }
          />
        )}

        {loading && (
          <div className="work-progress__grid" aria-busy="true">
            {Array.from({
              length: Math.min(pageSize, 8),
            }).map((_, index) => (
              <WorkProgressSkeleton key={index} />
            ))}
          </div>
        )}

        {!loading && !loadError && records.length === 0 && (
          <div className="work-progress__empty">
            <div className="work-progress__empty-icon">
              {hasFilters ? (
                <SearchOutlined />
              ) : (
                <FundProjectionScreenOutlined />
              )}
            </div>

            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={false} />

            <h3>
              {!contractId
                ? "No contract selected"
                : hasFilters
                  ? "No matching work progress"
                  : "No work progress yet"}
            </h3>

            <p>
              {!contractId
                ? "Select a contract to view work progress."
                : hasFilters
                  ? "Try changing your search or filters."
                  : "Record completed works and installations to get started."}
            </p>

            {contractId &&
              (hasFilters ? (
                <Button onClick={handleClearFilters}>Clear Filters</Button>
              ) : (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setAddOpen(true)}
                  disabled={!contractId}
                  className="work-progress__add-button"
                >
                  Add Work Progress
                </Button>
              ))}
          </div>
        )}

        {!loading && !loadError && records.length > 0 && (
          <>
            <div className="work-progress__grid">
              {records.map((item) => (
                <WorkProgressCard
                  key={item.id}
                  item={item}
                  onAction={handleCardAction}
                />
              ))}
            </div>

            <div className="work-progress__pagination">
              <div className="work-progress__pagination-info">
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
      {detailId != null && (
        <WorkProgressDetailModal
          key={detailId}
          open
          id={detailId}
          onClose={() => setDetailId(null)}
        />
      )}
      {addOpen && (
        <WorkProgressAddModal
          key={contractId}
          open={addOpen}
          contractId={contractId}
          lookups={workProgressLookups}
          onClose={() => setAddOpen(false)}
          onSuccess={() => {
            setAddOpen(false);
            handleRefresh();
          }}
        />
      )}
    </>
  );
};

export default ContractWorkProgressTab;
