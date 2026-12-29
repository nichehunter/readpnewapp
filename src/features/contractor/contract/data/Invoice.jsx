/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Alert,
  Button,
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
  FileTextOutlined,
  CalendarOutlined,
  ClearOutlined,
  WalletOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";

import { loadInvoices } from "@/services/financeService";

import "@/styles/contractor/invoice.scss";
import { InvoiceAddModal } from "@/features/contractor/contract/invoice";
import { InvoiceDetailModal } from "@/features/contractor/contract/invoice/InvoiceDetail";

const PAGE_SIZE = 8;

const STATUS_CONFIG = {
  draft: {
    label: "Draft",
    color: "#64748b",
    background: "#f1f5f9",
  },
  submitted: {
    label: "Submitted",
    color: "#2563eb",
    background: "#eff6ff",
  },
  cm_approved: {
    label: "CM Approved",
    color: "#0891b2",
    background: "#ecfeff",
  },
  fm_approved: {
    label: "FM Approved",
    color: "#7c3aed",
    background: "#f5f3ff",
  },
  approved: {
    label: "Approved",
    color: "#6aa32f",
    background: "#edf5e5",
  },
  payment_processing: {
    label: "Payment Processing",
    color: "#d97706",
    background: "#fff7e6",
  },
  partially_paid: {
    label: "Partially Paid",
    color: "#0891b2",
    background: "#ecfeff",
  },
  paid: {
    label: "Paid",
    color: "#15803d",
    background: "#dcfce7",
  },
  returned: {
    label: "Returned",
    color: "#d97706",
    background: "#fff7e6",
  },
  rejected: {
    label: "Rejected",
    color: "#dc2626",
    background: "#fef2f2",
  },
  cancelled: {
    label: "Cancelled",
    color: "#64748b",
    background: "#f1f5f9",
  },
};

const STATUS_OPTIONS = Object.entries(STATUS_CONFIG).map(([value, config]) => ({
  value,
  label: config.label,
}));

const SOURCE_OPTIONS = [
  { value: "work", label: "Approved Works" },
  { value: "boq", label: "Direct BOQ" },
];

const SCHEDULE_CATEGORY_OPTIONS = [
  { value: "preliminaries", label: "Preliminaries" },
  { value: "goods", label: "Goods and Materials" },
  { value: "works", label: "Construction Works" },
  { value: "services", label: "Services" },
  { value: "provisional", label: "Provisional Sums" },
  { value: "other", label: "Other" },
];

const ORDERING_OPTIONS = [
  {
    value: "-invoice_date",
    label: "Latest invoice date",
  },
  {
    value: "invoice_date",
    label: "Oldest invoice date",
  },
  {
    value: "-created_at",
    label: "Recently requested",
  },
  {
    value: "-net_amount",
    label: "Highest amount",
  },
  {
    value: "net_amount",
    label: "Lowest amount",
  },
];

const formatAmount = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "—";
  }

  return number.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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

// ==========================================================================================
// Invoice Card
// ==========================================================================================

function InvoiceCard({ item, onView }) {
  const statusConfig = STATUS_CONFIG[item.status] || {
    label: item.status_name || item.status || "Unknown",
    color: "#64748b",
    background: "#f1f5f9",
  };

  const currency = item.currency || "";

  const workCount = Number(item.work_count ?? item.total_works ?? 0);
  const boqCount = Number(item.boq_count ?? 0);
  const itemCount = Number(
    item.item_count ?? item.total_items ?? workCount + boqCount,
  );

  const hasOutstanding =
    item.outstanding_amount != null && Number(item.outstanding_amount) > 0;

  return (
    <article
      className="contract-invoice__card contract-invoice__card--clickable"
      role="button"
      tabIndex={0}
      aria-label={`View invoice ${item.invoice_number || item.reference_number || "details"}`}
      aria-haspopup="dialog"
      onClick={onView}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onView();
        }
      }}
    >
      <div className="contract-invoice__card-header">
        <div className="contract-invoice__card-icon">
          <FileTextOutlined />
        </div>

        <div className="contract-invoice__card-identity">
          <span
            className="contract-invoice__card-reference"
            title={item.reference_number}
          >
            {item.reference_number || "Invoice"}
          </span>

          <h3 title={item.invoice_number}>{item.invoice_number || "—"}</h3>
        </div>
      </div>

      <div className="contract-invoice__card-meta">
        <div className="contract-invoice__card-date">
          <CalendarOutlined />

          <span>{formatDate(item.invoice_date)}</span>
        </div>

        <Tag
          variant="filled"
          className="contract-invoice__status"
          style={{
            color: statusConfig.color,
            background: statusConfig.background,
          }}
        >
          {statusConfig.label}
        </Tag>
      </div>

      <div className="contract-invoice__amount-section">
        <div className="contract-invoice__amount-content">
          <span className="contract-invoice__amount-label">
            Net Invoice Amount
          </span>

          <div className="contract-invoice__amount-value">
            {currency && <small>{currency}</small>}

            <strong>{formatAmount(item.net_amount)}</strong>
          </div>
        </div>

        <div className="contract-invoice__amount-icon">
          <WalletOutlined />
        </div>
      </div>

      <div className="contract-invoice__payment-summary">
        <div className="contract-invoice__payment-item">
          <span className="contract-invoice__payment-label">Paid Amount</span>

          <strong className="contract-invoice__paid-value">
            {formatAmount(item.paid_amount)}
          </strong>
        </div>

        <div className="contract-invoice__payment-divider" />

        <div className="contract-invoice__payment-item">
          <span className="contract-invoice__payment-label">Outstanding</span>

          <strong
            className={
              hasOutstanding
                ? "contract-invoice__outstanding-value"
                : "contract-invoice__payment-value"
            }
          >
            {formatAmount(item.outstanding_amount)}
          </strong>
        </div>
      </div>

      <div className="contract-invoice__card-bottom">
        <Tooltip
          title={`${workCount} Approved Works · ${boqCount} Direct BOQ Items`}
        >
          <div className="contract-invoice__work-count">
            <UnorderedListOutlined />
            <span>
              {itemCount} {itemCount === 1 ? "Item" : "Items"}
            </span>
          </div>
        </Tooltip>

        {item.revision != null && (
          <span className="contract-invoice__revision">
            Revision {item.revision}
          </span>
        )}
      </div>
    </article>
  );
}

// ==========================================================================================
// Invoice Skeleton
// ==========================================================================================

function InvoiceSkeleton() {
  return (
    <div className="contract-invoice__card contract-invoice__card--skeleton">
      <div className="contract-invoice__card-header">
        <Skeleton.Avatar active shape="square" size={42} />

        <div className="contract-invoice__skeleton-identity">
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 125,
              height: 12,
            }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{
              width: 150,
              height: 16,
            }}
          />
        </div>
      </div>

      <div className="contract-invoice__card-meta">
        <Skeleton.Input
          active
          size="small"
          style={{
            width: 100,
            height: 14,
          }}
        />

        <Skeleton.Input
          active
          size="small"
          style={{
            width: 75,
            height: 20,
          }}
        />
      </div>

      <div className="contract-invoice__amount-section">
        <div className="contract-invoice__skeleton-identity">
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 115,
              height: 12,
            }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{
              width: 160,
              height: 24,
            }}
          />
        </div>

        <Skeleton.Avatar active shape="square" size={38} />
      </div>

      <div className="contract-invoice__payment-summary">
        {Array.from({ length: 2 }).map((_, index) => (
          <div className="contract-invoice__skeleton-identity" key={index}>
            <Skeleton.Input
              active
              size="small"
              style={{
                width: 85,
                height: 12,
              }}
            />

            <Skeleton.Input
              active
              size="small"
              style={{
                width: 100,
                height: 16,
              }}
            />
          </div>
        ))}
      </div>

      <div className="contract-invoice__card-bottom">
        <Skeleton.Input
          active
          size="small"
          style={{
            width: 80,
            height: 12,
          }}
        />

        <Skeleton.Input
          active
          size="small"
          style={{
            width: 65,
            height: 12,
          }}
        />
      </div>
    </div>
  );
}

// ==========================================================================================
// Contract Invoice Tab
// ==========================================================================================

export const ContractInvoiceTab = ({ contractId, mode = "contractor" }) => {
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [status, setStatus] = useState(undefined);
  const [sourceType, setSourceType] = useState(undefined);
  const [scheduleCategory, setScheduleCategory] = useState(undefined);
  const [ordering, setOrdering] = useState("-invoice_date");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);

  const [refreshKey, setRefreshKey] = useState(0);

  const isContractor = mode === "contractor";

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
      setLoadError("");

      return;
    }

    const fetchInvoices = async () => {
      setLoading(true);
      setLoadError("");

      try {
        const response = await loadInvoices({
          contractId,
          limit: pageSize,
          offset: (page - 1) * pageSize,
          search: debouncedSearch || undefined,
          status,
          sourceType,
          scheduleCategory,
          ordering,
        });

        if (!active) {
          return;
        }

        const payload = response?.data ?? response;

        const data = Array.isArray(payload) ? payload : payload?.results || [];

        const count = Array.isArray(payload)
          ? data.length
          : Number(payload?.count ?? data.length);

        const lastPage = Math.max(1, Math.ceil(count / pageSize));

        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setRecords(
          Array.isArray(payload)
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

        setLoadError(getErrorMessage(error, "Unable to load invoices."));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchInvoices();

    return () => {
      active = false;
    };
  }, [
    contractId,
    page,
    pageSize,
    debouncedSearch,
    status,
    sourceType,
    scheduleCategory,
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
    setSourceType(undefined);
    setScheduleCategory(undefined);
    setOrdering("-invoice_date");
    setPage(1);
  };

  const hasFilters = Boolean(
    search ||
    status ||
    sourceType ||
    scheduleCategory ||
    ordering !== "-invoice_date",
  );

  const firstItem = total > 0 ? (page - 1) * pageSize + 1 : 0;

  const lastItem = Math.min((page - 1) * pageSize + records.length, total);

  return (
    <>
      <div className="contract-invoice">
        <div className="contract-invoice__header">
          <div className="contract-invoice__header-identity">
            <div className="contract-invoice__header-icon">
              <FileTextOutlined />
            </div>

            <div>
              <h2>Invoices</h2>

              <p>Manage and track contract invoices and payments.</p>
            </div>
          </div>

          <Tooltip title="Refresh invoices">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={handleRefresh}
              disabled={!contractId}
              className="contract-invoice__refresh-button"
            >
              Refresh
            </Button>
          </Tooltip>
        </div>

        <div className="contract-invoice__toolbar">
          <div className="contract-invoice__search-wrapper">
            <Input
              allowClear
              value={search}
              prefix={<SearchOutlined />}
              placeholder="Search invoices..."
              onChange={(event) => setSearch(event.target.value)}
              className="contract-invoice__search"
              aria-label="Search invoices"
              disabled={!contractId}
            />
          </div>

          {isContractor && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setAddOpen(true)}
              disabled={!contractId}
              className="contract-invoice__add-button"
            >
              Request Invoice
            </Button>
          )}
        </div>

        <div className="contract-invoice__filters">
          <Select
            allowClear
            value={status}
            placeholder="All statuses"
            options={STATUS_OPTIONS}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            disabled={!contractId}
            className="contract-invoice__filter"
            aria-label="Filter invoices by status"
          />

          <Select
            allowClear
            value={sourceType}
            placeholder="All payment sources"
            options={SOURCE_OPTIONS}
            onChange={(value) => {
              setSourceType(value);
              setPage(1);
            }}
            disabled={!contractId}
            className="contract-invoice__filter"
            aria-label="Filter invoices by payment source"
          />

          <Select
            allowClear
            value={scheduleCategory}
            placeholder="All schedules"
            options={SCHEDULE_CATEGORY_OPTIONS}
            onChange={(value) => {
              setScheduleCategory(value);
              setPage(1);
            }}
            disabled={!contractId}
            className="contract-invoice__filter"
            aria-label="Filter invoices by schedule category"
          />

          <Select
            value={ordering}
            options={ORDERING_OPTIONS}
            onChange={(value) => {
              setOrdering(value);
              setPage(1);
            }}
            disabled={!contractId}
            className="contract-invoice__filter contract-invoice__filter--ordering"
            aria-label="Order invoices"
          />

          {hasFilters && (
            <Button
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              className="contract-invoice__refresh-button"
            >
              Clear filters
            </Button>
          )}
        </div>

        <div className="contract-invoice__records-info">
          <div className="contract-invoice__records-heading">
            <h3>Invoice Records</h3>

            {!loading && !loadError && (
              <span className="contract-invoice__records-count">
                {total.toLocaleString("en-US")}
              </span>
            )}
          </div>

          <span className="contract-invoice__records-caption">
            Requested invoices per contract
          </span>
        </div>

        {!loading && loadError && (
          <Alert
            type="error"
            showIcon
            title="Unable to load invoices"
            description={loadError}
            className="contract-invoice__alert"
            action={
              <Button size="small" onClick={handleRefresh}>
                Retry
              </Button>
            }
          />
        )}

        {loading && (
          <div className="contract-invoice__grid" aria-busy="true">
            {Array.from({
              length: Math.min(pageSize, 8),
            }).map((_, index) => (
              <InvoiceSkeleton key={index} />
            ))}
          </div>
        )}

        {!loading && !loadError && records.length === 0 && (
          <div className="contract-invoice__empty">
            <div className="contract-invoice__empty-icon">
              {hasFilters ? <SearchOutlined /> : <FileTextOutlined />}
            </div>

            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={false} />

            <h3>
              {!contractId
                ? "No contract selected"
                : hasFilters
                  ? "No matching invoices"
                  : "No invoices yet"}
            </h3>

            <p>
              {!contractId
                ? "Select a contract to view invoices."
                : hasFilters
                  ? "Try changing your search or filters."
                  : "Invoices requested for this contract will appear here."}
            </p>

            {contractId && hasFilters && (
              <Button onClick={handleClearFilters}>Clear Filters</Button>
            )}

            {contractId && !hasFilters && isContractor && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setAddOpen(true)}
                className="contract-invoice__add-button"
              >
                Request Invoice
              </Button>
            )}
          </div>
        )}

        {!loading && !loadError && records.length > 0 && (
          <>
            <div className="contract-invoice__grid">
              {records.map((item) => (
                <InvoiceCard
                  key={item.id}
                  item={item}
                  onView={() => setDetailId(item.id)}
                />
              ))}
            </div>

            <div className="contract-invoice__pagination">
              <div className="contract-invoice__pagination-info">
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
      {detailId && (
        <InvoiceDetailModal
          key={detailId}
          open
          invoiceId={detailId}
          mode={mode}
          onClose={() => setDetailId(null)}
          onSuccess={() => {
            setDetailId(null);
            handleRefresh();
          }}
        />
      )}
      {addOpen && (
        <InvoiceAddModal
          key={contractId}
          open={addOpen}
          contractId={contractId}
          onClose={() => {
            setAddOpen(false);
          }}
          onSuccess={() => {
            setAddOpen(false);
            handleRefresh();
          }}
        />
      )}
    </>
  );
};

export default ContractInvoiceTab;
