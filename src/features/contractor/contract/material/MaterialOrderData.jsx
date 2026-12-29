/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useRef, useState } from "react";

import {
  Alert,
  Button,
  Collapse,
  Empty,
  Form,
  Input,
  InputNumber,
  DatePicker,
  Select,
  Popconfirm,
  Modal,
  Skeleton,
  Steps,
  Space,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from "antd";

import {
  ShoppingCartOutlined,
  InboxOutlined,
  ExperimentOutlined,
  TruckOutlined,
  SafetyCertificateOutlined,
  CalendarOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  BankOutlined,
  FileTextOutlined,
  EditOutlined,
  PlusOutlined,
  DeleteOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";

import {
  loadMaterialPurchaseDetail,
  updateMaterialPurchase,
  createMaterialFAT,
  createMaterialDelivery,
  requestMaterialSAT,
  loadMaterialFATs,
  loadMaterialDeliveries,
  loadMaterialSATs,
} from "@/services/executionService";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import { FATReviewModal } from "@/features/contractmanager/contracts/material/FATReviewModal";
import { SATReviewModal } from "@/features/contractmanager/contracts/material/SATReviewModal";

import "@/styles/contractor/materialorderdetail.scss";

const REVIEWABLE_TEST_STATUSES = new Set([
  "requested",
  "scheduled",
  "in_progress",
  "completed",
  "returned",
]);
const isReviewableTest = (record) =>
  REVIEWABLE_TEST_STATUSES.has(record.status);

const STATUS_COLORS = {
  draft: "default",
  requested: "processing",
  submitted: "processing",
  scheduled: "cyan",
  in_progress: "blue",
  under_review: "processing",
  completed: "purple",
  approved: "success",
  returned: "warning",
  rejected: "error",
  cancelled: "default",
  superseded: "default",
};

const RESULT_COLORS = {
  pending: "default",
  passed: "success",
  failed: "error",
};

const formatText = (value) => {
  if (!value) return "—";

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid() ? date.format("DD MMM YYYY") : "—";
};

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const text = String(value);

  if (!/^-?\d+(\.\d+)?$/.test(text)) {
    return "—";
  }

  const [whole, fraction = ""] = text.split(".");

  const formattedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  const formattedFraction = fraction.replace(/0+$/, "");

  return formattedFraction
    ? `${formattedWhole}.${formattedFraction}`
    : formattedWhole;
};

const getId = (value) => {
  if (value && typeof value === "object") {
    return String(value.id ?? "");
  }

  return String(value ?? "");
};

const errorText = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  return (
    data?.detail ||
    data?.message ||
    (data ? JSON.stringify(data) : error?.message) ||
    "Unable to load material order details."
  );
};

const StatusTag = ({ status }) => (
  <Tag color={STATUS_COLORS[status] || "default"}>{formatText(status)}</Tag>
);

const ResultTag = ({ result }) => (
  <Tag color={RESULT_COLORS[result] || "default"}>
    {formatText(result || "pending")}
  </Tag>
);

const loadAllRecords = async (service, contractId, isCancelled) => {
  const records = [];
  const seen = new Set();

  let offset = 0;

  while (!isCancelled()) {
    const response = await service({
      contractId,
      limit: 100,
      offset,
    });

    if (isCancelled()) return [];

    if (Array.isArray(response)) {
      return response;
    }

    if (!Array.isArray(response?.results)) {
      throw new Error("Invalid material lifecycle response.");
    }

    const page = response.results;

    for (const record of page) {
      const id = getId(record.id);

      if (!id || seen.has(id)) {
        throw new Error(
          "Duplicate or invalid record returned during pagination.",
        );
      }

      seen.add(id);
      records.push(record);
    }

    offset += page.length;

    if (!response.next && offset >= Number(response.count ?? offset)) {
      return records;
    }

    if (!page.length) {
      throw new Error("Unable to load all material lifecycle records.");
    }
  }

  return [];
};

// ==========================================================================================
// Order Information
// ===========================================================================================

const OrderInformation = ({ order }) => {
  const fields = [
    {
      label: "Purchase Order Number",
      value: order.purchase_order_number,
      icon: <FileTextOutlined />,
    },
    {
      label: "Supplier",
      value: order.supplier,
      icon: <BankOutlined />,
    },
    {
      label: "Purchase Date",
      value: formatDate(order.purchase_date),
      icon: <CalendarOutlined />,
    },
    {
      label: "Expected Delivery Date",
      value: formatDate(order.expected_delivery_date),
      icon: <CalendarOutlined />,
    },
  ];

  return (
    <div className="mod-overview">
      <div className="mod-information">
        {fields.map((field) => (
          <div className="mod-information__item" key={field.label}>
            <span className="mod-information__label">{field.label}</span>

            <div className="mod-information__value">
              {field.icon}

              <strong>{field.value || "—"}</strong>
            </div>
          </div>
        ))}
      </div>

      {order.remarks && (
        <div className="mod-remarks">
          <span>Remarks</span>
          <p>{order.remarks}</p>
        </div>
      )}
    </div>
  );
};

// ==========================================================================================
// Order Statistics
// ===========================================================================================

const OrderStatistics = ({ items, fats, deliveries, sats }) => {
  const statistics = [
    {
      label: "Purchased Items",
      value: items.length,
      icon: <InboxOutlined />,
      color: "primary",
    },
    {
      label: "FAT Requests",
      value: fats.length,
      icon: <ExperimentOutlined />,
      color: "blue",
    },
    {
      label: "Approved FAT",
      value: fats.filter(
        (item) => item.status === "approved" && item.result === "passed",
      ).length,
      icon: <CheckCircleOutlined />,
      color: "green",
    },
    {
      label: "Delivery Batches",
      value: deliveries.length,
      icon: <TruckOutlined />,
      color: "orange",
    },
    {
      label: "Approved SAT",
      value: sats.filter(
        (item) => item.status === "approved" && item.result === "passed",
      ).length,
      icon: <SafetyCertificateOutlined />,
      color: "green",
    },
  ];

  return (
    <div className="mod-statistics">
      {statistics.map((item) => (
        <div
          key={item.label}
          className={`mod-statistic mod-statistic--${item.color}`}
        >
          <div className="mod-statistic__icon">{item.icon}</div>

          <div className="mod-statistic__content">
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        </div>
      ))}
    </div>
  );
};

// ==========================================================================================
// Purchased Material Items
// ===========================================================================================

const PurchasedMaterials = ({ items, canEdit, onEdit }) => {
  const columns = [
    {
      title: "#",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Material",
      width: 240,
      render: (_, row) => (
        <div className="mod-material">
          {row.material_code && <span>{row.material_code}</span>}

          <strong>{row.material_name || "—"}</strong>
        </div>
      ),
    },
    {
      title: "Unit",
      dataIndex: "unit",
      width: 75,
      render: (value) => value || "—",
    },
    {
      title: "Manufacturer",
      dataIndex: "manufacturer",
      width: 180,
      render: (value) => value || "—",
    },
    {
      title: "Factory Location",
      dataIndex: "factory_location",
      width: 170,
      render: (value) => value || "—",
    },
    {
      title: "Production Lot",
      dataIndex: "production_lot_number",
      width: 150,
      render: (value) => <span className="mod-reference">{value || "—"}</span>,
    },
    {
      title: "Purchased",
      dataIndex: "purchased_quantity",
      width: 115,
      align: "right",
      render: (value) => <strong>{formatQuantity(value)}</strong>,
    },
    {
      title: "FAT Approved",
      dataIndex: "fat_approved_quantity",
      width: 125,
      align: "right",
      render: (value) => (
        <span className="mod-quantity mod-quantity--success">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Pending FAT",
      dataIndex: "pending_fat_quantity",
      width: 115,
      align: "right",
      render: (value) => (
        <span className="mod-quantity mod-quantity--warning">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Available for Delivery",
      dataIndex: "available_delivery_quantity",
      width: 155,
      align: "right",
      render: (value) => (
        <span className="mod-quantity mod-quantity--primary">
          {formatQuantity(value)}
        </span>
      ),
    },
  ];

  return (
    <div className="mod-section">
      <div className="mod-section__header">
        <div>
          <h3>Purchased Materials</h3>

          <p>
            Material quantities, production lots and factory acceptance
            balances.
          </p>
        </div>

        <Space wrap>
          <Tag>{items.length} Items</Tag>
          {canEdit && (
            <Button type="primary" icon={<EditOutlined />} onClick={onEdit}>
              Edit Purchase Order
            </Button>
          )}
        </Space>
      </div>

      <Table
        size="small"
        rowKey="id"
        columns={columns}
        dataSource={items}
        pagination={false}
        scroll={{ x: 1360 }}
        locale={{
          emptyText: "No purchased material items found.",
        }}
      />
    </div>
  );
};

// ==========================================================================================
// FAT Records
// ===========================================================================================

const FactoryAcceptanceTests = ({
  fats,
  materialMap,
  canRequest,
  onRequest,
  onReview,
}) => {
  const columns = [
    {
      title: "#",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "FAT Reference",
      dataIndex: "reference_number",
      width: 230,
      render: (value) => <span className="mod-reference">{value || "—"}</span>,
    },
    {
      title: "Material",
      width: 220,
      render: (_, row) => {
        const item = materialMap.get(getId(row.purchase_item));

        return (
          <div className="mod-material">
            <strong>{item?.material_name || "—"}</strong>

            <span>{item?.production_lot_number || "—"}</span>
          </div>
        );
      },
    },
    {
      title: "Requested",
      dataIndex: "requested_quantity",
      width: 105,
      align: "right",
      render: formatQuantity,
    },
    {
      title: "Sample %",
      dataIndex: "sample_percentage",
      width: 90,
      align: "right",
      render: (value) =>
        value === null || value === undefined
          ? "—"
          : `${formatQuantity(value)}%`,
    },
    {
      title: "Tested Sample",
      dataIndex: "sample_quantity",
      width: 115,
      align: "right",
      render: formatQuantity,
    },
    {
      title: "Approved Qty",
      dataIndex: "approved_quantity",
      width: 120,
      align: "right",
      render: (value) => (
        <span className="mod-quantity mod-quantity--success">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Recorded Delivery",
      width: 135,
      align: "right",
      render: (_, row) => formatQuantity(recordedDelivery(row)),
    },
    {
      title: "Delivery Balance",
      dataIndex: "available_quantity",
      width: 135,
      align: "right",
      render: formatQuantity,
    },
    {
      title: "Scheduled Date",
      dataIndex: "scheduled_date",
      width: 125,
      render: formatDate,
    },
    {
      title: "Result",
      dataIndex: "result",
      width: 95,
      render: (value) => <ResultTag result={value} />,
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 120,
      render: (value) => <StatusTag status={value} />,
    },
  ];

  return (
    <div className="mod-section">
      <div className="mod-section__header">
        <div>
          <h3>Factory Acceptance Tests</h3>

          <p>
            Factory testing and approval of purchased material production lots.
          </p>
        </div>

        <Space wrap>
          <Tag>{fats.length} Requests</Tag>
          {canRequest && (
            <Button type="primary" icon={<PlusOutlined />} onClick={onRequest}>
              Request FAT
            </Button>
          )}
        </Space>
      </div>

      <Table
        size="small"
        rowKey="id"
        columns={columns}
        dataSource={fats}
        onRow={(record) =>
          onReview && isReviewableTest(record)
            ? {
                style: { cursor: "pointer" },
                tabIndex: 0,
                onClick: () => onReview(record),
                onKeyDown: (event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onReview(record);
                  }
                },
              }
            : {}
        }
        pagination={false}
        scroll={{ x: 1570 }}
        expandable={{
          expandedRowRender: (record) => (
            <div className="mod-test-details">
              <div>
                <span>Certificate Number</span>
                <strong>{record.certificate_number || "—"}</strong>
              </div>

              <div>
                <span>Preferred Date</span>
                <strong>{formatDate(record.preferred_date)}</strong>
              </div>

              <div>
                <span>Tested Date</span>
                <strong>{formatDate(record.tested_at)}</strong>
              </div>

              <div>
                <span>Approved Date</span>
                <strong>{formatDate(record.approved_at)}</strong>
              </div>

              <div className="mod-test-details__full">
                <span>Test Findings</span>
                <p>{record.test_findings || "—"}</p>
              </div>

              <div className="mod-test-details__full">
                <span>Approval Remarks</span>
                <p>{record.approval_remarks || "—"}</p>
              </div>
            </div>
          ),
        }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No FAT requests for this order."
            />
          ),
        }}
      />
    </div>
  );
};

// ==========================================================================================
// SAT Records
// ===========================================================================================

const SiteAcceptanceTests = ({ sats, deliveryItemMap, onReview }) => {
  const satItemColumns = [
    {
      title: "Material",
      width: 220,
      render: (_, row) => {
        const delivery = deliveryItemMap.get(getId(row.delivery));

        return delivery?.material_name || "—";
      },
    },
    {
      title: "Unit",
      width: 75,
      render: (_, row) => deliveryItemMap.get(getId(row.delivery))?.unit || "—",
    },
    {
      title: "Delivered",
      dataIndex: "delivered_quantity",
      width: 110,
      align: "right",
      render: formatQuantity,
    },
    {
      title: "Sample",
      dataIndex: "sample_quantity",
      width: 100,
      align: "right",
      render: formatQuantity,
    },
    {
      title: "Accepted",
      dataIndex: "accepted_quantity",
      width: 100,
      align: "right",
      render: (value) => (
        <span className="mod-quantity mod-quantity--success">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Rejected",
      dataIndex: "rejected_quantity",
      width: 100,
      align: "right",
      render: (value) => (
        <span className="mod-quantity mod-quantity--danger">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Result",
      dataIndex: "result",
      width: 100,
      render: (value) => <ResultTag result={value} />,
    },
    {
      title: "Findings",
      dataIndex: "findings",
      width: 200,
      render: (value) => value || "—",
    },
  ];

  if (!sats.length) {
    return (
      <div className="mod-sat-empty">
        <SafetyCertificateOutlined />

        <span>No SAT request recorded for this batch.</span>
      </div>
    );
  }

  return (
    <Collapse
      size="small"
      className="mod-sat-collapse"
      items={sats.map((sat) => ({
        key: sat.id,
        ...(onReview && isReviewableTest(sat) ? { collapsible: "icon" } : {}),

        label: (
          <div
            className="mod-sat-heading"
            role={onReview && isReviewableTest(sat) ? "button" : undefined}
            tabIndex={onReview && isReviewableTest(sat) ? 0 : undefined}
            style={
              onReview && isReviewableTest(sat)
                ? { cursor: "pointer" }
                : undefined
            }
            onClick={
              onReview && isReviewableTest(sat)
                ? (event) => {
                    event.stopPropagation();
                    onReview(sat);
                  }
                : undefined
            }
            onKeyDown={
              onReview && isReviewableTest(sat)
                ? (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      event.stopPropagation();
                      onReview(sat);
                    }
                  }
                : undefined
            }
          >
            <div className="mod-sat-heading__identity">
              <SafetyCertificateOutlined />

              <div>
                <strong>{sat.reference_number || "SAT Request"}</strong>

                <span>Scheduled: {formatDate(sat.scheduled_date)}</span>
              </div>
            </div>

            <Space size={4} wrap>
              <ResultTag result={sat.result} />
              <StatusTag status={sat.status} />
            </Space>
          </div>
        ),

        children: (
          <div className="mod-sat-content">
            <div className="mod-test-details">
              <div>
                <span>Requested Date</span>
                <strong>{formatDate(sat.requested_at)}</strong>
              </div>

              <div>
                <span>Scheduled Date</span>
                <strong>{formatDate(sat.scheduled_date)}</strong>
              </div>

              <div>
                <span>Tested Date</span>
                <strong>{formatDate(sat.tested_at)}</strong>
              </div>

              <div>
                <span>Approved Date</span>
                <strong>{formatDate(sat.approved_at)}</strong>
              </div>
            </div>

            <Table
              size="small"
              rowKey="id"
              columns={satItemColumns}
              dataSource={sat.items || []}
              pagination={false}
              scroll={{ x: 1005 }}
            />

            {sat.test_findings && (
              <div className="mod-remarks">
                <span>Test Findings</span>
                <p>{sat.test_findings}</p>
              </div>
            )}

            {sat.approval_remarks && (
              <div className="mod-remarks">
                <span>Approval Remarks</span>
                <p>{sat.approval_remarks}</p>
              </div>
            )}
          </div>
        ),
      }))}
    />
  );
};

// ==========================================================================================
// Delivery Batches
// ===========================================================================================

const canRequestBatchSAT = (batch, sats) =>
  ["draft", "returned", "submitted", "under_review"].includes(batch.status) &&
  Boolean(batch.items?.length) &&
  !sats.some((sat) => !["cancelled", "rejected"].includes(sat.status));

const DeliveryBatches = ({
  deliveries,
  sats,
  fatMap,
  canReceive,
  onReceive,
  canRequestSAT,
  onRequestSAT,
  onReviewSAT,
}) => {
  const columns = [
    {
      title: "#",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Material",
      dataIndex: "material_name",
      width: 230,
      render: (value) => <strong>{value || "—"}</strong>,
    },
    {
      title: "Unit",
      dataIndex: "unit",
      width: 75,
      render: (value) => value || "—",
    },
    {
      title: "FAT Reference",
      width: 240,
      render: (_, row) => fatMap.get(getId(row.fat))?.reference_number || "—",
    },
    {
      title: "Delivered Quantity",
      dataIndex: "delivered_quantity",
      width: 145,
      align: "right",
      render: (value) => <strong>{formatQuantity(value)}</strong>,
    },
    {
      title: "Next Delivery Qty",
      dataIndex: "next_delivery_quantity",
      width: 145,
      align: "right",
      render: formatQuantity,
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      width: 180,
      render: (value) => value || "—",
    },
  ];

  return (
    <div className="mod-section">
      <div className="mod-section__header">
        <div>
          <h3>Delivery Batches</h3>

          <p>
            Delivered materials and site acceptance tests associated with this
            purchase order.
          </p>
        </div>

        <Space wrap>
          <Tag>{deliveries.length} Batches</Tag>
          {canReceive && (
            <Button type="primary" icon={<TruckOutlined />} onClick={onReceive}>
              Receive Delivery Batch
            </Button>
          )}
        </Space>
      </div>

      {!deliveries.length ? (
        <div className="mod-empty">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No delivery batches for this order."
          />
        </div>
      ) : (
        <Collapse
          className="mod-delivery-collapse"
          items={deliveries.map((batch) => {
            const batchSATs = sats.filter(
              (sat) => getId(sat.batch) === getId(batch.id),
            );

            const batchItems = batch.items || [];

            const deliveryItemMap = new Map(
              batchItems.map((item) => [getId(item.id), item]),
            );

            const batchNumber = String(batch.batch_number ?? "").padStart(
              3,
              "0",
            );

            return {
              key: batch.id,

              label: (
                <div className="mod-batch-heading">
                  <div className="mod-batch-heading__icon">
                    <TruckOutlined />
                  </div>

                  <div className="mod-batch-heading__identity">
                    <span>{batch.reference_number || "—"}</span>

                    <strong>Delivery Batch {batchNumber}</strong>
                  </div>

                  <div className="mod-batch-heading__date">
                    <span>Delivery Date</span>
                    <strong>{formatDate(batch.delivery_date)}</strong>
                  </div>

                  <div className="mod-batch-heading__count">
                    <span>Materials</span>
                    <strong>{batchItems.length}</strong>
                  </div>

                  <Space size={4} wrap>
                    {batch.is_available_for_use && (
                      <Tag color="success">Available for Use</Tag>
                    )}

                    <StatusTag status={batch.status} />
                  </Space>
                </div>
              ),

              children: (
                <div className="mod-batch-content">
                  <div className="mod-test-details">
                    <div>
                      <span>Delivery Note Number</span>
                      <strong>{batch.delivery_note_number || "—"}</strong>
                    </div>

                    <div>
                      <span>Delivery Location</span>
                      <strong>{batch.delivery_location || "—"}</strong>
                    </div>

                    <div>
                      <span>Next Delivery Date</span>
                      <strong>{formatDate(batch.next_delivery_date)}</strong>
                    </div>

                    <div>
                      <span>Approved Date</span>
                      <strong>{formatDate(batch.approved_at)}</strong>
                    </div>
                  </div>

                  <div className="mod-subsection">
                    <h4>
                      <InboxOutlined />
                      Delivered Materials
                    </h4>

                    <p className="mod-batch-note">
                      All items in this delivery batch are shown, including
                      items from other purchase orders where applicable.
                    </p>

                    <Table
                      size="small"
                      rowKey="id"
                      columns={columns}
                      dataSource={batchItems}
                      pagination={false}
                      scroll={{ x: 1060 }}
                    />
                  </div>

                  <div className="mod-subsection">
                    <div className="mod-subsection__header">
                      <h4>
                        <SafetyCertificateOutlined />
                        Site Acceptance Tests
                      </h4>

                      <Space wrap>
                        <Tag>{batchSATs.length}</Tag>
                        {canRequestSAT &&
                          canRequestBatchSAT(batch, batchSATs) && (
                            <Button
                              type="primary"
                              icon={<SafetyCertificateOutlined />}
                              onClick={() => onRequestSAT(batch)}
                            >
                              Request SAT
                            </Button>
                          )}
                      </Space>
                    </div>

                    <SiteAcceptanceTests
                      sats={batchSATs}
                      deliveryItemMap={deliveryItemMap}
                      onReview={onReviewSAT}
                    />
                  </div>
                </div>
              ),
            };
          })}
        />
      )}
    </div>
  );
};

// ==========================================================================================
// Material Order Detail Modal
// ===========================================================================================

const PurchaseOrderEditor = ({
  order,
  contractId,
  onCancel,
  onSaved,
  onSaving,
  materialOptions = [],
  feedback,
}) => {
  const [form] = Form.useForm();
  const { showLoading, hideLoading, showSuccess, showError } = feedback;
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const options = Array.from(
    new Map(
      [
        ...materialOptions.map((item) => ({
          value: getId(item.id),
          label: `${item.material_name || item.name || item.id}${item.unit ? ` (${item.unit})` : ""}`,
        })),
        ...order.items.map((item) => ({
          value: getId(item.material_item),
          label: `${item.material_name || getId(item.material_item)}${item.unit ? ` (${item.unit})` : ""}`,
        })),
      ].map((item) => [item.value, item]),
    ).values(),
  );

  const initialValues = {
    purchase_order_number: order.purchase_order_number,
    supplier: order.supplier,
    purchase_date: order.purchase_date ? dayjs(order.purchase_date) : null,
    expected_delivery_date: order.expected_delivery_date
      ? dayjs(order.expected_delivery_date)
      : null,
    remarks: order.remarks || "",
    items: order.items.map((item) => ({
      material_item: getId(item.material_item),
      manufacturer: item.manufacturer,
      factory_location: item.factory_location,
      production_lot_number: item.production_lot_number,
      purchased_quantity: String(item.purchased_quantity),
      remarks: item.remarks || "",
    })),
  };

  const submit = async (values) => {
    if (savingRef.current || saving) return;
    savingRef.current = true;
    setSaving(true);
    onSaving(true);
    setError(null);
    let failure = null;
    try {
      showLoading({
        title: "Updating Purchase Order",
        description: "Saving purchase order and material items. Please wait...",
      });
      const payload = {
        ...values,
        purchase_date: values.purchase_date.format("YYYY-MM-DD"),
        expected_delivery_date:
          values.expected_delivery_date?.format("YYYY-MM-DD") || null,
        remarks: values.remarks || "",
        items: values.items.map((item) => ({
          material_item: item.material_item,
          manufacturer: item.manufacturer,
          factory_location: item.factory_location,
          production_lot_number: item.production_lot_number,
          purchased_quantity: String(item.purchased_quantity),
          remarks: item.remarks || "",
        })),
      };
      await updateMaterialPurchase(contractId, order.id, payload);
    } catch (err) {
      const message = errorText(err);
      setError(message);
      failure = message;
    } finally {
      savingRef.current = false;
      setSaving(false);
      onSaving(false);
      hideLoading();
    }
    if (failure !== null) {
      showError("Unable to Update Purchase Order", failure);
      return;
    }
    showSuccess(
      "Purchase Order Updated",
      "Purchase order and material items saved successfully.",
    );
    onSaved();
  };

  const required = [{ required: true, message: "This field is required." }];
  const uuidRules = [
    ...required,
    {
      pattern:
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      message: "Enter a valid contract material UUID.",
    },
  ];

  return (
    <Modal
      open
      title="Edit Purchase Order"
      width="min(1100px, calc(100vw - 32px))"
      centered
      mask={{ closable: false }}
      closable={!saving}
      keyboard={!saving}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText="Save Changes"
      confirmLoading={saving}
      cancelButtonProps={{ disabled: saving }}
    >
      <Alert
        type="warning"
        showIcon
        title="All purchase items will be replaced. Removed items will be permanently deleted."
        style={{ marginBottom: 16 }}
      />
      {error && (
        <Alert
          type="error"
          showIcon
          title="Unable to update purchase order"
          description={error}
          style={{ marginBottom: 16 }}
        />
      )}
      <Form
        form={form}
        layout="vertical"
        initialValues={initialValues}
        onFinish={submit}
        disabled={saving}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
            gap: 12,
          }}
        >
          <Form.Item
            name="purchase_order_number"
            label="Purchase Order Number"
            rules={required}
          >
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item name="supplier" label="Supplier" rules={required}>
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item
            name="purchase_date"
            label="Purchase Date"
            rules={required}
          >
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            name="expected_delivery_date"
            label="Expected Delivery Date"
          >
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>
        </div>
        <Form.Item name="remarks" label="Remarks">
          <Input.TextArea rows={2} />
        </Form.Item>
        <Form.List
          name="items"
          rules={[
            {
              validator: async (_, rows) => {
                if (!rows?.length)
                  throw new Error("At least one material is required.");
              },
            },
          ]}
        >
          {(fields, { add, remove }, { errors }) => (
            <>
              {fields.map(({ key, name, ...rest }, index) => (
                <div
                  key={key}
                  style={{
                    border: "1px solid var(--ant-color-border, #d9d9d9)",
                    borderRadius: 8,
                    padding: 12,
                    marginBottom: 12,
                  }}
                >
                  <Space
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 12,
                    }}
                  >
                    <strong>Material {index + 1}</strong>
                    <Popconfirm
                      title="Remove this material?"
                      onConfirm={() => remove(name)}
                      disabled={saving || fields.length === 1}
                    >
                      <Button
                        danger
                        type="text"
                        icon={<DeleteOutlined />}
                        disabled={saving || fields.length === 1}
                      >
                        Remove
                      </Button>
                    </Popconfirm>
                  </Space>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(230px, 1fr))",
                      gap: 12,
                    }}
                  >
                    <Form.Item
                      {...rest}
                      name={[name, "material_item"]}
                      label="Material"
                      rules={uuidRules}
                    >
                      <Select
                        showSearch
                        options={options}
                        optionFilterProp="label"
                        placeholder="Select material"
                      />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, "manufacturer"]}
                      label="Manufacturer"
                      rules={required}
                    >
                      <Input maxLength={255} />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, "factory_location"]}
                      label="Factory Location"
                      rules={required}
                    >
                      <Input maxLength={255} />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, "production_lot_number"]}
                      label="Production Lot Number"
                      rules={required}
                    >
                      <Input maxLength={100} />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, "purchased_quantity"]}
                      label="Purchased Quantity"
                      rules={[
                        ...required,
                        {
                          validator: async (_, value) => {
                            if (
                              value != null &&
                              !/^(?:[0-9]{1,15})(?:\.[0-9]{1,3})?$/.test(
                                String(value),
                              )
                            )
                              throw new Error(
                                "Use up to 15 whole digits and 3 decimal places.",
                              );
                            if (value != null && Number(value) <= 0)
                              throw new Error("Quantity must be positive.");
                          },
                        },
                      ]}
                    >
                      <InputNumber
                        stringMode
                        min="0.001"
                        precision={3}
                        style={{ width: "100%" }}
                      />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, "remarks"]}
                      label="Remarks"
                    >
                      <Input />
                    </Form.Item>
                  </div>
                </div>
              ))}
              <Button
                block
                type="dashed"
                icon={<PlusOutlined />}
                onClick={() => add({ remarks: "" })}
              >
                Add Material
              </Button>
              <Form.ErrorList errors={errors} />
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
};

const PENDING_FAT_STATUSES = new Set([
  "draft",
  "requested",
  "scheduled",
  "in_progress",
  "completed",
  "returned",
]);

const FATRequestModal = ({
  items,
  contractId,
  onCancel,
  onSaved,
  onSaving,
  feedback,
}) => {
  const [form] = Form.useForm();
  const { showLoading, hideLoading, showSuccess, showError } = feedback;
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState([]);
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries(
      items.map((item) => [getId(item.id), String(item.pending_fat_quantity)]),
    ),
  );
  const validQuantity = (item) => {
    const value = quantities[getId(item.id)];
    if (!/^[0-9]{1,15}(?:\.[0-9]{1,3})?$/.test(String(value))) return false;
    const scaled = (v) => {
      const [a, b = ""] = String(v).split(".");
      return BigInt(a) * 1000n + BigInt(b.padEnd(3, "0"));
    };
    return (
      scaled(value) > 0n && scaled(value) <= scaled(item.pending_fat_quantity)
    );
  };
  const chosen = items.filter((item) => selected.includes(getId(item.id)));
  const valid = chosen.length > 0 && chosen.every(validQuantity);
  const submit = async (values) => {
    if (savingRef.current || saving || !valid) return;
    savingRef.current = true;
    setSaving(true);
    onSaving(true);
    setError(null);
    let response;
    let failure = null;
    try {
      showLoading({
        title: "Requesting Factory Acceptance Tests",
        description: `Submitting ${chosen.length} FAT request(s) to the Contract Manager. Please wait...`,
      });
      response = await createMaterialFAT(contractId, {
        preferred_date: values.preferred_date.format("YYYY-MM-DD"),
        remarks: values.remarks || "",
        items: chosen.map((item) => ({
          purchase_item: getId(item.id),
          requested_quantity: quantities[getId(item.id)],
        })),
      });
    } catch (err) {
      const message = errorText(err);
      setError(message);
      failure = message;
    } finally {
      savingRef.current = false;
      setSaving(false);
      onSaving(false);
      hideLoading();
    }

    if (failure !== null) {
      showError("Unable to Request FAT", failure);
      return;
    }
    showSuccess(
      "FAT Requests Submitted",
      response?.message ||
        `${chosen.length} FAT request(s) submitted successfully.`,
    );
    onSaved();
  };
  const columns = [
    {
      title: "Material",
      render: (_, item) => (
        <div className="mod-material">
          <strong>{item.material_name}</strong>
          <span>{item.production_lot_number}</span>
        </div>
      ),
    },
    { title: "Manufacturer", dataIndex: "manufacturer" },
    { title: "Factory Location", dataIndex: "factory_location" },
    {
      title: "Pending FAT",
      render: (_, item) =>
        `${formatQuantity(item.pending_fat_quantity)} ${item.unit || ""}`,
    },
    {
      title: "Request Quantity",
      width: 160,
      render: (_, item) => {
        const id = getId(item.id);
        return (
          <InputNumber
            stringMode
            min="0.001"
            max={String(item.pending_fat_quantity)}
            precision={3}
            value={quantities[id]}
            disabled={saving || !selected.includes(id)}
            status={
              selected.includes(id) && !validQuantity(item)
                ? "error"
                : undefined
            }
            onChange={(value) =>
              setQuantities((previous) => ({ ...previous, [id]: value }))
            }
            style={{ width: "100%" }}
          />
        );
      },
    },
  ];
  return (
    <Modal
      open
      centered
      title="Request Factory Acceptance Tests"
      width="min(1100px, calc(100vw - 32px))"
      mask={{ closable: false }}
      closable={!saving}
      keyboard={!saving}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText={`Submit ${chosen.length} FAT Request${chosen.length === 1 ? "" : "s"}`}
      confirmLoading={saving}
      okButtonProps={{ disabled: !valid || saving }}
      cancelButtonProps={{ disabled: saving }}
    >
      <Alert
        type="info"
        showIcon
        title="Select materials and quantities. Purchase order editing will be locked after requesting FAT."
        style={{ marginBottom: 16 }}
      />
      {error && (
        <Alert
          type="error"
          showIcon
          title="Unable to request FAT"
          description={error}
          style={{ marginBottom: 16 }}
        />
      )}
      <Table
        size="small"
        rowKey={(item) => getId(item.id)}
        dataSource={items}
        columns={columns}
        pagination={false}
        scroll={{ x: 800 }}
        rowSelection={{
          selectedRowKeys: selected,
          onChange: setSelected,
          getCheckboxProps: () => ({ disabled: saving }),
        }}
      />
      <Form
        form={form}
        layout="vertical"
        initialValues={{ preferred_date: dayjs().startOf("day") }}
        onFinish={submit}
        disabled={saving}
        style={{ marginTop: 16 }}
      >
        <Form.Item
          name="preferred_date"
          label="Preferred Date"
          rules={[
            { required: true, message: "Select a preferred FAT date." },
            {
              validator: async (_, value) => {
                if (value?.isBefore(dayjs(), "day"))
                  throw new Error("Preferred date cannot be in the past.");
              },
            },
          ]}
        >
          <DatePicker
            style={{ width: "100%" }}
            format="DD MMM YYYY"
            allowClear={false}
            disabledDate={(date) => date && date.isBefore(dayjs(), "day")}
          />
        </Form.Item>
        <Form.Item name="remarks" label="Remarks">
          <Input.TextArea rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

// Exact decimal arithmetic for quantities (three decimal places).
const deliveryUnits = (value) => {
  if (!/^[0-9]{1,15}(?:\.[0-9]{1,3})?$/.test(String(value))) return null;
  const [whole, fraction = ""] = String(value).split(".");
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
};
const deliveryDecimal = (value) =>
  `${value / 1000n}.${String(value % 1000n).padStart(3, "0")}`;
const recordedDelivery = (fat) => {
  const approved = deliveryUnits(fat.approved_quantity);
  const available = deliveryUnits(fat.available_quantity);
  return approved !== null && available !== null && approved >= available
    ? deliveryDecimal(approved - available)
    : null;
};

const DeliveryReceiptModal = ({
  fats,
  materialMap,
  contractId,
  feedback,
  onSaving,
  onCancel,
  onSaved,
}) => {
  const [form] = Form.useForm();
  const [step, setStep] = useState(0);
  const [nextDate, setNextDate] = useState(null);
  const [nextQuantities, setNextQuantities] = useState({});
  const [selected, setSelected] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const busy = useRef(false);
  const chosen = fats.filter((fat) => selected.includes(getId(fat.id)));
  const validQuantity = (fat) => {
    const quantity = deliveryUnits(quantities[getId(fat.id)]);
    const balance = deliveryUnits(fat.available_quantity);
    return (
      quantity !== null &&
      balance !== null &&
      quantity > 0n &&
      quantity <= balance
    );
  };
  const remaining = (fat) =>
    validQuantity(fat)
      ? deliveryUnits(fat.available_quantity) -
        deliveryUnits(quantities[getId(fat.id)])
      : null;
  const validNext = (fat) => {
    const balance = remaining(fat);
    const next = deliveryUnits(nextQuantities[getId(fat.id)]);
    return (
      balance !== null &&
      (balance === 0n || (next !== null && next > 0n && next <= balance))
    );
  };
  const needsNext = chosen.some((fat) => remaining(fat) > 0n);
  const valid =
    chosen.length > 0 &&
    chosen.every(validQuantity) &&
    chosen.every(validNext) &&
    (!needsNext ||
      Boolean(nextDate?.isValid() && nextDate.isAfter(dayjs(), "day")));
  const submit = async (values) => {
    if (busy.current || step !== 1) return;
    if (needsNext && !nextDate?.isAfter(dayjs(), "day")) {
      setError("Expected next delivery date must be after today.");
      return;
    }
    if (!valid) return;
    if (needsNext && !nextDate.isAfter(values.delivery_date, "day")) {
      setError(
        "Next delivery date must be later than the current delivery date.",
      );
      return;
    }
    if (
      chosen.some(
        (fat) =>
          fat.approved_at &&
          values.delivery_date.isBefore(dayjs(fat.approved_at), "day"),
      )
    ) {
      setError("Delivery date cannot precede FAT approval.");
      return;
    }
    busy.current = true;
    setSaving(true);
    onSaving(true);
    setError(null);
    let failure = null;
    try {
      feedback.showLoading({
        title: "Recording Delivery Batch",
        description: "Saving received materials. Please wait...",
      });
      await createMaterialDelivery(contractId, {
        delivery_note_number: values.delivery_note_number || "",
        delivery_date: values.delivery_date.format("YYYY-MM-DD"),
        delivery_location: values.delivery_location.trim(),
        next_delivery_date: needsNext ? nextDate.format("YYYY-MM-DD") : null,
        remarks: values.remarks || "",
        items: chosen.map((fat) => ({
          fat: getId(fat.id),
          delivered_quantity: String(quantities[getId(fat.id)]),
          next_delivery_quantity:
            remaining(fat) === 0n
              ? "0.000"
              : String(nextQuantities[getId(fat.id)]),
          remarks: "",
        })),
      });
    } catch (err) {
      failure = errorText(err);
      setError(failure);
    } finally {
      busy.current = false;
      setSaving(false);
      onSaving(false);
      feedback.hideLoading();
    }
    if (failure !== null) {
      feedback.showError("Unable to Record Delivery", failure);
      return;
    }
    feedback.showSuccess(
      "Delivery Batch Recorded",
      "Delivery batch saved as draft successfully.",
    );
    onSaved();
  };
  const columns = [
    {
      title: "Material / Production Lot",
      width: "22%",
      render: (_, fat) => {
        const item = materialMap.get(getId(fat.purchase_item));
        return (
          <div className="mod-material">
            <strong>{item?.material_name || "—"}</strong>
            <span>
              {item?.production_lot_number || "—"} · {item?.unit || "—"}
            </span>
          </div>
        );
      },
    },
    {
      title: "FAT Reference",
      dataIndex: "reference_number",
      width: "15%",
      ellipsis: { showTitle: false },
      render: (value) => (
        <Tooltip title={value || "—"}>
          <span
            style={{
              display: "block",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {value || "—"}
          </span>
        </Tooltip>
      ),
    },
    {
      title: "Approved",
      width: "9%",
      dataIndex: "approved_quantity",
      render: formatQuantity,
      align: "right",
    },
    {
      title: "Recorded",
      width: "9%",
      render: (_, fat) => formatQuantity(recordedDelivery(fat)),
      align: "right",
    },
    {
      title: "Available",
      width: "9%",
      dataIndex: "available_quantity",
      render: formatQuantity,
      align: "right",
    },
    {
      title: "Received Qty",
      width: "13%",
      render: (_, fat) => {
        const id = getId(fat.id);
        return (
          <InputNumber
            size="small"
            controls={false}
            stringMode
            min="0.001"
            max={String(fat.available_quantity)}
            precision={3}
            value={quantities[id] ?? null}
            disabled={saving || !selected.includes(id)}
            status={
              selected.includes(id) && !validQuantity(fat) ? "error" : undefined
            }
            onChange={(value) =>
              setQuantities((previous) => ({ ...previous, [id]: value }))
            }
            style={{ width: "100%" }}
          />
        );
      },
    },
    {
      title: "Balance",
      width: "9%",
      align: "right",
      render: (_, fat) =>
        formatQuantity(
          selected.includes(getId(fat.id)) && validQuantity(fat)
            ? deliveryDecimal(
                deliveryUnits(fat.available_quantity) -
                  deliveryUnits(quantities[getId(fat.id)]),
              )
            : fat.available_quantity,
        ),
    },
    {
      title: "Next Qty",
      width: "14%",
      render: (_, fat) => {
        const id = getId(fat.id);
        const balance = remaining(fat);
        return balance === 0n ? (
          "0"
        ) : (
          <InputNumber
            size="small"
            controls={false}
            stringMode
            precision={3}
            min="0.001"
            max={
              balance !== null && balance > 0n
                ? deliveryDecimal(balance)
                : undefined
            }
            value={nextQuantities[id] ?? null}
            disabled={saving || !selected.includes(id) || !validQuantity(fat)}
            status={
              selected.includes(id) && !validNext(fat) ? "error" : undefined
            }
            onChange={(value) =>
              setNextQuantities((old) => ({ ...old, [id]: value }))
            }
            style={{ width: "100%" }}
          />
        );
      },
    },
  ];
  return (
    <Modal
      open
      centered
      title="Receive Delivery Batch"
      width="min(1100px, calc(100vw - 32px))"
      mask={{ closable: false }}
      closable={!saving}
      keyboard={!saving}
      onCancel={onCancel}
      footer={
        <Space>
          <Button onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
          {step === 1 && (
            <Button
              disabled={saving}
              onClick={() => {
                setError(null);
                setStep(0);
              }}
            >
              Previous
            </Button>
          )}
          <Button
            type="primary"
            loading={saving}
            disabled={!valid || saving}
            onClick={() => {
              if (step === 0) {
                setError(null);
                setStep(1);
              } else form.submit();
            }}
          >
            {step === 0 ? "Next" : "Save Delivery Batch"}
          </Button>
        </Space>
      }
    >
      <Steps
        current={step}
        size="small"
        items={[
          { title: "Materials & Quantities" },
          { title: "Delivery Information" },
        ]}
        style={{ marginBottom: 20 }}
      />
      <Alert
        type="info"
        showIcon
        title="Select approved FAT records and enter the actual quantities received. Partial deliveries are allowed. Materials require SAT approval before use."
        style={{ marginBottom: 16 }}
      />
      {error && (
        <Alert
          type="error"
          showIcon
          title="Unable to record delivery"
          description={error}
          style={{ marginBottom: 16 }}
        />
      )}
      <div style={{ display: step === 0 ? "block" : "none" }}>
        <Table
          size="small"
          rowKey={(fat) => getId(fat.id)}
          dataSource={fats}
          columns={columns}
          pagination={false}
          tableLayout="fixed"
          rowSelection={{
            columnWidth: 32,
            selectedRowKeys: selected,
            onChange: setSelected,
            getCheckboxProps: () => ({ disabled: saving }),
          }}
        />
        {needsNext && (
          <div style={{ marginTop: 16 }}>
            <strong>Expected Next Delivery Date *</strong>
            <DatePicker
              value={nextDate}
              onChange={setNextDate}
              format="DD MMM YYYY"
              disabled={saving}
              disabledDate={(date) => date && !date.isAfter(dayjs(), "day")}
              style={{ display: "block", width: "100%", marginTop: 8 }}
            />
            <p>
              One expected date for all selected materials with remaining
              quantities. Select tomorrow or a later date.
            </p>
          </div>
        )}
      </div>
      <div style={{ display: step === 1 ? "block" : "none" }}>
        <Form
          form={form}
          layout="vertical"
          initialValues={{ delivery_date: dayjs().startOf("day") }}
          onFinish={submit}
          disabled={saving}
          style={{ marginTop: 16 }}
        >
          <Form.Item
            name="delivery_date"
            label="Delivery Date"
            rules={[
              { required: true },
              {
                validator: async (_, value) => {
                  if (value?.isAfter(dayjs(), "day"))
                    throw new Error("Delivery date cannot be in the future.");
                },
              },
            ]}
          >
            <DatePicker
              allowClear={false}
              format="DD MMM YYYY"
              disabledDate={(date) => date && date.isAfter(dayjs(), "day")}
              style={{ width: "100%" }}
            />
          </Form.Item>
          <Form.Item name="delivery_note_number" label="Delivery Note Number">
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item
            name="delivery_location"
            label="Delivery Location"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Enter delivery location.",
              },
            ]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="remarks" label="Remarks">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
};

const SATRequestModal = ({
  batch,
  contractId,
  feedback,
  onSaving,
  onCancel,
  onSaved,
}) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const busy = useRef(false);
  const { showLoading, hideLoading, showSuccess, showError } = feedback;
  const submit = async (values) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    onSaving(true);
    setError(null);
    let failure = null;
    try {
      showLoading({
        title: "Requesting SAT",
        description: "Submitting delivery for site acceptance testing...",
      });
      await requestMaterialSAT(contractId, batch.id, {
        preferred_date: values.preferred_date.format("YYYY-MM-DD"),
        remarks: values.remarks || "",
      });
    } catch (err) {
      failure = errorText(err);
      setError(failure);
    } finally {
      busy.current = false;
      setSaving(false);
      onSaving(false);
      hideLoading();
    }
    if (failure !== null) {
      showError("SAT Request Failed", failure);
      return;
    }
    showSuccess(
      "SAT Requested",
      "The request has been assigned to the Contract Manager.",
    );
    onSaved();
  };
  return (
    <Modal
      open
      centered
      width={650}
      title="Request Site Acceptance Test"
      okText="Request SAT"
      confirmLoading={saving}
      onOk={() => form.submit()}
      onCancel={() => {
        if (!busy.current) onCancel();
      }}
      closable={!saving}
      keyboard={!saving}
      mask={{ closable: false }}
      cancelButtonProps={{ disabled: saving }}
    >
      <Alert
        type="info"
        showIcon
        title={`Delivery Batch ${batch.batch_number}`}
        description="All delivered materials in this batch will be submitted to the Contract Manager for SAT."
      />
      {error && <Alert type="error" showIcon title={error} />}
      <Table
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={batch.items || []}
        columns={[
          { title: "Material", dataIndex: "material_name" },
          { title: "Unit", dataIndex: "unit" },
          {
            title: "Delivered",
            dataIndex: "delivered_quantity",
            align: "right",
            render: formatQuantity,
          },
        ]}
      />
      <Form
        form={form}
        layout="vertical"
        disabled={saving}
        onFinish={submit}
        initialValues={{ preferred_date: dayjs().startOf("day"), remarks: "" }}
      >
        <Form.Item
          name="preferred_date"
          label="Preferred SAT Date"
          rules={[
            { required: true, message: "Select preferred SAT date." },
            {
              validator: (_, value) =>
                !value || !value.isBefore(dayjs(), "day")
                  ? Promise.resolve()
                  : Promise.reject(
                      new Error("Preferred date cannot be in the past."),
                    ),
            },
          ]}
        >
          <DatePicker
            allowClear={false}
            format="DD MMM YYYY"
            style={{ width: "100%" }}
            disabledDate={(date) => date && date.isBefore(dayjs(), "day")}
          />
        </Form.Item>
        <Form.Item name="remarks" label="Remarks">
          <Input.TextArea rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export const MaterialOrderDetailModal = ({
  open = false,
  contractId,
  orderId,
  onClose,
  onUpdated,
  materialOptions = [],
  mode = "contractor",
}) => {
  const isContractor = mode === "contractor";
  const isCM = mode === "cm";
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();
  const feedback = { showLoading, hideLoading, showSuccess, showError };
  const [order, setOrder] = useState(null);

  const [fats, setFats] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [sats, setSats] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("materials");
  const [refreshKey, setRefreshKey] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [fatOpen, setFatOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [satBatch, setSatBatch] = useState(null);
  const [review, setReview] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setActiveTab("materials");
    setEditOpen(false);
    setFatOpen(false);
    setDeliveryOpen(false);
    setSatBatch(null);
    setReview(null);
  }, [open, contractId, orderId, mode]);

  useEffect(() => {
    if (!open || !contractId || !orderId) return;

    let cancelled = false;

    const isCancelled = () => cancelled;

    setLoading(true);
    setError(null);
    setOrder(null);
    setFats([]);
    setDeliveries([]);
    setSats([]);

    const load = async () => {
      try {
        const response = await loadMaterialPurchaseDetail(contractId, orderId);

        if (cancelled) return;

        if (
          getId(response?.id) !== getId(orderId) ||
          getId(response?.contract) !== getId(contractId) ||
          !Array.isArray(response?.items)
        ) {
          throw new Error("Invalid material purchase order response.");
        }

        const purchaseItemIds = new Set(
          response.items.map((item) => getId(item.id)),
        );

        const [allFats, allDeliveries, allSats] = await Promise.all([
          loadAllRecords(loadMaterialFATs, contractId, isCancelled),

          loadAllRecords(loadMaterialDeliveries, contractId, isCancelled),

          loadAllRecords(loadMaterialSATs, contractId, isCancelled),
        ]);

        if (cancelled) return;

        const orderFats = allFats.filter((fat) =>
          purchaseItemIds.has(getId(fat.purchase_item)),
        );

        const fatIds = new Set(orderFats.map((fat) => getId(fat.id)));

        const orderDeliveries = allDeliveries.filter((batch) =>
          (batch.items || []).some((item) => fatIds.has(getId(item.fat))),
        );

        const batchIds = new Set(
          orderDeliveries.map((batch) => getId(batch.id)),
        );

        const orderSats = allSats.filter((sat) =>
          batchIds.has(getId(sat.batch)),
        );

        setOrder(response);
        setFats(orderFats);
        setDeliveries(orderDeliveries);
        setSats(orderSats);
      } catch (err) {
        if (!cancelled) {
          setError(errorText(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [open, contractId, orderId, refreshKey]);

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  const canEdit =
    isContractor &&
    open &&
    !loading &&
    !error &&
    order?.is_editable === true &&
    fats.length === 0 &&
    getId(order.id) === getId(orderId) &&
    getId(order.contract) === getId(contractId);

  const items = order?.items || [];
  const eligibleFATItems = items.filter(
    (item) =>
      Number(item.pending_fat_quantity) > 0 &&
      !fats.some(
        (fat) =>
          getId(fat.purchase_item) === getId(item.id) &&
          PENDING_FAT_STATUSES.has(fat.status),
      ),
  );
  const canRequestFAT =
    isContractor &&
    open &&
    !loading &&
    !error &&
    order?.status === "approved" &&
    getId(order.id) === getId(orderId) &&
    getId(order.contract) === getId(contractId) &&
    eligibleFATItems.length > 0;

  const eligibleDeliveryFATs = fats.filter(
    (fat) =>
      fat.status === "approved" &&
      fat.result === "passed" &&
      deliveryUnits(fat.available_quantity) > 0n &&
      recordedDelivery(fat) !== null,
  );
  const canReceiveDelivery =
    isContractor &&
    open &&
    !loading &&
    !error &&
    order?.status === "approved" &&
    getId(order.id) === getId(orderId) &&
    getId(order.contract) === getId(contractId) &&
    eligibleDeliveryFATs.length > 0;

  const materialMap = new Map(items.map((item) => [getId(item.id), item]));

  const fatMap = new Map(fats.map((fat) => [getId(fat.id), fat]));

  const tabItems = [
    {
      key: "materials",

      label: (
        <span className="mod-tab-label">
          <InboxOutlined />
          Purchased Materials
          <span className="mod-tab-count">{items.length}</span>
        </span>
      ),

      children: (
        <PurchasedMaterials
          items={items}
          canEdit={
            canEdit &&
            !saving &&
            !editOpen &&
            !fatOpen &&
            !deliveryOpen &&
            !satBatch
          }
          onEdit={() => setEditOpen(true)}
        />
      ),
    },
    {
      key: "fat",

      label: (
        <span className="mod-tab-label">
          <ExperimentOutlined />
          Factory Acceptance Tests
          <span className="mod-tab-count">{fats.length}</span>
        </span>
      ),

      children: (
        <FactoryAcceptanceTests
          fats={fats}
          materialMap={materialMap}
          canRequest={
            canRequestFAT &&
            !saving &&
            !editOpen &&
            !fatOpen &&
            !deliveryOpen &&
            !satBatch
          }
          onRequest={() => setFatOpen(true)}
          onReview={
            isCM && !review
              ? (record) => setReview({ type: "fat", id: record.id })
              : undefined
          }
        />
      ),
    },
    {
      key: "deliveries",

      label: (
        <span className="mod-tab-label">
          <TruckOutlined />
          Delivery Batches
          <span className="mod-tab-count">{deliveries.length}</span>
        </span>
      ),

      children: (
        <DeliveryBatches
          deliveries={deliveries}
          sats={sats}
          fatMap={fatMap}
          canReceive={
            canReceiveDelivery &&
            !saving &&
            !editOpen &&
            !fatOpen &&
            !deliveryOpen &&
            !satBatch
          }
          onReceive={() => setDeliveryOpen(true)}
          canRequestSAT={
            isContractor &&
            open &&
            !loading &&
            !error &&
            !saving &&
            !editOpen &&
            !fatOpen &&
            !deliveryOpen &&
            !satBatch
          }
          onRequestSAT={setSatBatch}
          onReviewSAT={
            isCM && !review
              ? (record) => setReview({ type: "sat", id: record.id })
              : undefined
          }
        />
      ),
    },
  ];

  return (
    <>
      <Modal
        open={open}
        width="min(1600px, calc(100vw - 32px))"
        className="mod-modal"
        centered
        mask={{ closable: false }}
        destroyOnHidden
        onCancel={() => {
          if (
            !review &&
            !saving &&
            !editOpen &&
            !fatOpen &&
            !deliveryOpen &&
            !satBatch
          )
            onClose?.();
        }}
        closable={
          !review &&
          !saving &&
          !editOpen &&
          !fatOpen &&
          !deliveryOpen &&
          !satBatch
        }
        keyboard={
          !review &&
          !saving &&
          !editOpen &&
          !fatOpen &&
          !deliveryOpen &&
          !satBatch
        }
        title={
          <div className="mod-title">
            <div className="mod-title__icon">
              <ShoppingCartOutlined />
            </div>

            <div className="mod-title__identity">
              <h3>Material Order Details</h3>

              <span>
                {order?.reference_number || "Purchase order lifecycle"}
              </span>
            </div>

            {order && <StatusTag status={order.status} />}
          </div>
        }
        footer={
          <div className="mod-footer">
            <span>Material purchase and acceptance lifecycle</span>

            <Space size={8}>
              <Tooltip title="Refresh material order">
                <Button
                  icon={<ReloadOutlined />}
                  loading={loading}
                  disabled={
                    review ||
                    !contractId ||
                    !orderId ||
                    editOpen ||
                    fatOpen ||
                    deliveryOpen ||
                    satBatch ||
                    saving
                  }
                  onClick={handleRefresh}
                >
                  Refresh
                </Button>
              </Tooltip>

              <Button
                type="primary"
                onClick={onClose}
                disabled={
                  review ||
                  editOpen ||
                  fatOpen ||
                  deliveryOpen ||
                  satBatch ||
                  saving
                }
              >
                Close
              </Button>
            </Space>
          </div>
        }
      >
        <div className="material-order-detail">
          {loading && (
            <div className="mod-loading">
              <Skeleton active paragraph={{ rows: 3 }} />

              <div className="mod-loading__statistics">
                {Array.from({ length: 5 }).map((_, index) => (
                  <Skeleton.Button
                    key={index}
                    active
                    block
                    style={{ height: 75 }}
                  />
                ))}
              </div>

              <Skeleton active paragraph={{ rows: 7 }} />
            </div>
          )}

          {!loading && error && (
            <Alert
              type="error"
              showIcon
              title="Unable to load material order"
              description={error}
              action={
                <Button size="small" onClick={handleRefresh}>
                  Retry
                </Button>
              }
            />
          )}

          {!loading && !error && !order && (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No material order selected."
            />
          )}

          {!loading && !error && order && (
            <>
              <OrderInformation order={order} />

              <OrderStatistics
                items={items}
                fats={fats}
                deliveries={deliveries}
                sats={sats}
              />

              <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={tabItems}
                className="mod-tabs"
                size="small"
              />
            </>
          )}
        </div>
      </Modal>
      {open && isCM && review?.type === "fat" && (
        <FATReviewModal
          key={`fat-${review.id}`}
          open
          contractId={contractId}
          fatId={review.id}
          canReview={isCM}
          onClose={() => setReview(null)}
          onUpdated={() => {
            handleRefresh();
            onUpdated?.();
          }}
          onSuccess={() => {
            setReview(null);
            handleRefresh();
            onUpdated?.();
          }}
        />
      )}
      {open && isCM && review?.type === "sat" && (
        <SATReviewModal
          key={`sat-${review.id}`}
          open
          contractId={contractId}
          satId={review.id}
          canReview={isCM}
          onClose={() => setReview(null)}
          onUpdated={() => {
            handleRefresh();
            onUpdated?.();
          }}
          onSuccess={() => {
            setReview(null);
            handleRefresh();
            onUpdated?.();
          }}
        />
      )}
      {isContractor && satBatch && open && (
        <SATRequestModal
          key={satBatch.id}
          batch={satBatch}
          contractId={contractId}
          feedback={feedback}
          onSaving={setSaving}
          onCancel={() => setSatBatch(null)}
          onSaved={() => {
            setSatBatch(null);
            handleRefresh();
            onUpdated?.();
          }}
        />
      )}
      {deliveryOpen && canReceiveDelivery && (
        <DeliveryReceiptModal
          key={order.id}
          fats={eligibleDeliveryFATs}
          materialMap={materialMap}
          contractId={contractId}
          feedback={feedback}
          onSaving={setSaving}
          onCancel={() => setDeliveryOpen(false)}
          onSaved={() => {
            setDeliveryOpen(false);
            handleRefresh();
            onUpdated?.();
          }}
        />
      )}
      {fatOpen && canRequestFAT && (
        <FATRequestModal
          key={order.id}
          items={eligibleFATItems}
          contractId={contractId}
          feedback={feedback}
          onSaving={setSaving}
          onCancel={() => setFatOpen(false)}
          onSaved={() => {
            setFatOpen(false);
            handleRefresh();
            onUpdated?.();
          }}
        />
      )}
      {editOpen && canEdit && (
        <PurchaseOrderEditor
          key={order.id}
          order={order}
          contractId={contractId}
          materialOptions={materialOptions}
          feedback={feedback}
          onSaving={setSaving}
          onCancel={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            handleRefresh();
            onUpdated?.();
          }}
        />
      )}
    </>
  );
};
