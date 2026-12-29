/* eslint-disable react-hooks/set-state-in-effect */
"use client";
import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Table,
  Tag,
  Tooltip,
} from "antd";
import {
  ShoppingCartOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  InboxOutlined,
  PlusOutlined,
  ReloadOutlined,
  ShopOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadMaterialPurchases,
  loadMaterialPurchaseDetail,
} from "@/services/executionService";
import {
  MaterialOrderAddModal,
  MaterialOrderDetailModal,
} from "@/features/contractor/contract/material";
import "@/styles/contractor/contractsurvey.scss";
import "@/styles/contractor/contractmaterialorder.scss";

const STATUS_COLORS = {
  draft: "default",
  submitted: "processing",
  under_review: "processing",
  approved: "success",
  returned: "warning",
  rejected: "error",
  cancelled: "default",
  superseded: "default",
};
const formatDate = (value) =>
  value && dayjs(value).isValid() ? dayjs(value).format("DD MMM YYYY") : "—";
const formatStatus = (value) =>
  String(value || "—")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
const errorText = (error) => {
  const data = error?.response?.data;
  return typeof data === "string"
    ? data
    : data?.detail ||
        data?.message ||
        error.message ||
        "Unable to load material orders.";
};
const OrderCard = ({ order, onView }) => (
  <article
    className="contract-survey__card contract-survey__card--clickable contract-material-order__card"
    role="button"
    tabIndex={0}
    onClick={() => onView(order.id)}
    onKeyDown={(e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onView(order.id);
      }
    }}
    aria-label={`View order ${order.purchase_order_number}`}
  >
    <div className="contract-survey__card-header">
      <div className="contract-survey__card-icon">
        <ShoppingCartOutlined />
      </div>
      <div className="contract-survey__card-identity">
        <span className="contract-survey__card-reference">
          {order.reference_number || "—"}
        </span>
        <h3 title={order.purchase_order_number}>
          {order.purchase_order_number || "Material Order"}
        </h3>
      </div>
      <div className="contract-survey__card-arrow">
        <ArrowRightOutlined />
      </div>
    </div>
    <div className="contract-survey__card-body">
      <div className="contract-material-order__metadata">
        <span title={order.supplier}>
          <ShopOutlined /> {order.supplier || "—"}
        </span>
        <Tag color={STATUS_COLORS[order.status]}>
          {formatStatus(order.status)}
        </Tag>
      </div>
      <div className="contract-material-order__dates">
        <div>
          <small>Purchase Date</small>
          <span>
            <CalendarOutlined /> {formatDate(order.purchase_date)}
          </span>
        </div>
        <div>
          <small>Expected Delivery</small>
          <span>
            <CalendarOutlined /> {formatDate(order.expected_delivery_date)}
          </span>
        </div>
      </div>
    </div>
    <div className="contract-survey__card-footer">
      <span className="contract-material-order__count">
        <InboxOutlined /> <strong>{order.items?.length ?? "—"}</strong> Items
      </span>
      <span className="contract-survey__view-button">
        View Order <ArrowRightOutlined />
      </span>
    </div>
  </article>
);
const detailColumns = [
  { title: "Material", dataIndex: "material_name" },
  { title: "Manufacturer", dataIndex: "manufacturer" },
  { title: "Factory", dataIndex: "factory_location" },
  { title: "Production Lot", dataIndex: "production_lot_number" },
  { title: "Unit", dataIndex: "unit" },
  { title: "Purchased", dataIndex: "purchased_quantity" },
  { title: "FAT Approved", dataIndex: "fat_approved_quantity" },
  { title: "Pending FAT", dataIndex: "pending_fat_quantity" },
  { title: "Available for Delivery", dataIndex: "available_delivery_quantity" },
];
export const ContractMaterialOrderTab = ({
  contractId,
  refreshKey: externalRefreshKey = 0,
  mode = "contractor",
}) => {
  const isContractor = mode === "contractor";
  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [refreshKey, setRefreshKey] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const refresh = () => setRefreshKey((previous) => previous + 1);
  useEffect(() => {
    if (!isContractor) setAddOpen(false);
  }, [isContractor]);
  useEffect(() => {
    setPage(1);
    setOrders([]);
    setTotal(0);
    setSelectedId(null);
    setAddOpen(false);
  }, [contractId]);
  useEffect(() => {
    if (!contractId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    const load = async () => {
      try {
        const response = await loadMaterialPurchases({
          contractId,
          limit: pageSize,
          offset: (page - 1) * pageSize,
          status,
        });
        if (cancelled) return;
        if (!Array.isArray(response?.results))
          throw new Error("Invalid purchase order response.");
        const count = Number(response.count ?? response.results.length);
        const lastPage = Math.max(1, Math.ceil(count / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setOrders(response.results);
        setTotal(count);
      } catch (err) {
        if (!cancelled) {
          setOrders([]);
          setTotal(0);
          setError(errorText(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [contractId, page, pageSize, status, refreshKey, externalRefreshKey]);
  useEffect(() => {
    if (!selectedId || !contractId) return;
    let cancelled = false;
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    const load = async () => {
      try {
        const response = await loadMaterialPurchaseDetail(
          contractId,
          selectedId,
        );
        if (!cancelled) setDetail(response);
      } catch (err) {
        if (!cancelled) setDetailError(errorText(err));
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [contractId, selectedId, refreshKey]);
  return (
    <>
      <div className="contract-survey contract-material-order">
        <div className="contract-survey__header">
          <div className="contract-survey__header-identity">
            <div className="contract-survey__header-icon">
              <ShoppingCartOutlined />
            </div>
            <div>
              <h2>Purchased Materials</h2>
              <p>
                Manage material purchase orders, production lots and acceptance
                testing.
              </p>
            </div>
          </div>
          <Tooltip title="Refresh material orders">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={refresh}
              disabled={!contractId}
            >
              Refresh
            </Button>
          </Tooltip>
        </div>
        <div className="contract-survey__toolbar">
          <Select
            className="contract-material-order__filter"
            allowClear
            placeholder="Filter by status"
            value={status}
            options={Object.keys(STATUS_COLORS).map((value) => ({
              value,
              label: formatStatus(value),
            }))}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          {isContractor && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={!contractId}
              onClick={() => setAddOpen(true)}
            >
              Add Material Order
            </Button>
          )}
        </div>
        <div className="contract-survey__records-info">
          <div className="contract-survey__records-heading">
            <h3>Material Orders</h3>
            {!loading && !error && (
              <span className="contract-survey__records-count">{total}</span>
            )}
          </div>
          <span className="contract-survey__records-caption">
            Purchase history per contract
          </span>
        </div>
        {!loading && error && (
          <Alert
            type="error"
            showIcon
            title="Unable to load material orders"
            description={error}
            action={
              <Button size="small" onClick={refresh}>
                Retry
              </Button>
            }
          />
        )}
        {loading && (
          <div className="contract-survey__grid">
            {Array.from({ length: Math.min(pageSize, 8) }, (_, index) => (
              <div
                className="contract-survey__card contract-material-order__skeleton"
                key={index}
              >
                <Skeleton active paragraph={{ rows: 4 }} />
              </div>
            ))}
          </div>
        )}
        {!loading && !error && !orders.length && (
          <div className="contract-survey__empty">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                status
                  ? "No matching material orders"
                  : "No material orders yet"
              }
            />
            {(status || isContractor) && (
              <Button
                type="primary"
                disabled={!contractId}
                onClick={() =>
                  status ? (setStatus(undefined), setPage(1)) : setAddOpen(true)
                }
              >
                {status ? "Clear Filter" : "Add Material Order"}
              </Button>
            )}
          </div>
        )}
        {!loading && !error && orders.length > 0 && (
          <>
            <div className="contract-survey__grid">
              {orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onView={setSelectedId}
                />
              ))}
            </div>
            <div className="contract-survey__pagination">
              <div className="contract-survey__pagination-info">
                Showing <strong>{(page - 1) * pageSize + 1}</strong> –{" "}
                <strong>{Math.min(page * pageSize, total)}</strong> of{" "}
                <strong>{total}</strong> orders
              </div>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                pageSizeOptions={[8, 12, 16, 24]}
                onChange={(next, size) => {
                  setPage(size !== pageSize ? 1 : next);
                  setPageSize(size);
                }}
              />
            </div>
          </>
        )}
      </div>
      {isContractor && (
        <MaterialOrderAddModal
          key={`${contractId}-order-add`}
          open={addOpen}
          contractId={contractId}
          onClose={() => setAddOpen(false)}
          onSuccess={() => {
            setAddOpen(false);
            setPage(1);
            refresh();
          }}
        />
      )}
      <MaterialOrderDetailModal
        mode={mode}
        open={Boolean(selectedId)}
        contractId={contractId}
        orderId={selectedId}
        onClose={() => setSelectedId(null)}
      />
    </>
  );
};
// Compatibility with the existing contract tab import.
export default ContractMaterialOrderTab;
