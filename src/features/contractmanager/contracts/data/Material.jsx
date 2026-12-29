/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useRef, useState } from "react";

import {
  Alert,
  App,
  Modal,
  Button,
  Empty,
  Input,
  Pagination,
  Skeleton,
  Table,
  Tag,
  Tooltip,
} from "antd";

import {
  AppstoreOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";

import {
  loadMaterials,
  approveMaterial,
  rejectMaterial,
} from "@/services/executionService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/contractmaterial.scss";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

const DEFAULT_PAGE_SIZE = 20;

const STATUS_COLORS = {
  draft: "default",
  submitted: "processing",
  approved: "success",
  returned: "warning",
  rejected: "error",
  cancelled: "default",
};

const ORDERING_FIELDS = {
  material_code: "material_code",
  material_name: "material_name",
  required_quantity: "required_quantity",
  delivered_quantity: "total_delivered",
  used_quantity: "used_quantity",
  remaining_quantity: "total_remaining",
  available_quantity: "total_available",
};

const formatText = (value) => {
  if (!value) return "—";

  return toSmartTitleCase(String(value));
};

const formatCode = (value) => {
  if (!value) return "—";

  return toUpperCase(String(value));
};

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const quantity = Number(value);

  if (!Number.isFinite(quantity)) return "—";

  return quantity.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
};

const getErrorMessage = (error) => {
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

  return (
    Object.entries(data || {})
      .map(
        ([key, value]) =>
          `${key}: ${Array.isArray(value) ? value.join(" ") : typeof value === "string" ? value : JSON.stringify(value)}`,
      )
      .join(" ") || "Unable to process contract materials. Please try again."
  );
};

export const ContractMaterialTab = ({
  contractId,
  materialId = null,
  canReview: allowReview = true,
  onSuccess,
}) => {
  const { modal } = App.useApp();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [material, setMaterial] = useState(null);
  const [items, setItems] = useState([]);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const reviewRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [total, setTotal] = useState(0);
  const [ordering, setOrdering] = useState("material_name");

  const [refreshKey, setRefreshKey] = useState(0);

  const hasMaterial = Boolean(material?.id);

  const canReview =
    allowReview &&
    hasMaterial &&
    material.status === "submitted" &&
    (!materialId || String(material.id) === String(materialId));

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearchQuery(search.trim());
      setCurrentPage(1);
    }, 350);

    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    setMaterial(null);
    setItems([]);
    setTotal(0);
    setCurrentPage(1);
    setLoading(true);
    setError(null);

    setRejectOpen(false);
    setReason("");
    setReasonError(false);
  }, [contractId]);

  useEffect(() => {
    if (!contractId) {
      setMaterial(null);
      setItems([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchMaterials = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await loadMaterials({
          contractId,
          limit: pageSize,
          offset: (currentPage - 1) * pageSize,
          ordering,
          search: searchQuery || undefined,
        });

        if (cancelled) return;

        const results = Array.isArray(response?.results)
          ? response.results
          : [];

        const count = Number(response?.count ?? results.length);

        const totalItems = Number.isFinite(count) ? count : results.length;

        setMaterial(response?.material ?? null);
        setTotal(totalItems);

        const lastPage = Math.max(1, Math.ceil(totalItems / pageSize));

        if (currentPage > lastPage) {
          setCurrentPage(lastPage);
          return;
        }

        setItems(results);
      } catch (error) {
        if (cancelled) return;

        setError(getErrorMessage(error));
        setItems([]);
        setTotal(0);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchMaterials();

    return () => {
      cancelled = true;
    };
  }, [contractId, currentPage, pageSize, ordering, searchQuery, refreshKey]);

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  const handleClearSearch = () => {
    setSearch("");
    setSearchQuery("");
    setCurrentPage(1);
  };

  const handlePaginationChange = (page, size) => {
    if (size !== pageSize) {
      setPageSize(size);
      setCurrentPage(1);
      return;
    }

    setCurrentPage(page);
  };

  const handleTableChange = (_pagination, _filters, sorter) => {
    const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter;

    const field = ORDERING_FIELDS[activeSorter?.field];

    if (!field || !activeSorter?.order) {
      setOrdering("material_name");
    } else {
      setOrdering(activeSorter.order === "descend" ? `-${field}` : field);
    }

    setCurrentPage(1);
  };

  const getSortOrder = (field) => {
    const orderingField = ORDERING_FIELDS[field];

    if (ordering === orderingField) {
      return "ascend";
    }

    if (ordering === `-${orderingField}`) {
      return "descend";
    }

    return null;
  };

  const reviewMaterial = async (action, rejectionReason) => {
    if (!canReview || loading || error || reviewRef.current) return;

    reviewRef.current = true;
    setReviewing(true);
    const approving = action === "approve";
    showLoading({
      title: approving ? "Approving Materials" : "Rejecting Materials",
      description: "Please wait while the material register is updated.",
    });

    try {
      const response = approving
        ? await approveMaterial(material.id)
        : await rejectMaterial(material.id, { reason: rejectionReason });

      setMaterial((previous) =>
        previous?.id === material.id
          ? { ...previous, status: approving ? "approved" : "returned" }
          : previous,
      );
      setRejectOpen(false);
      setReason("");
      setReasonError(false);
      showSuccess(
        approving ? "Materials Approved" : "Materials Rejected",
        response?.message ||
          (approving
            ? "Material register approved successfully."
            : "Material register returned to the contractor for correction."),
      );
      handleRefresh();
      onSuccess?.(response);
    } catch (err) {
      showError("Unable to Review Materials", getErrorMessage(err));
    } finally {
      reviewRef.current = false;
      setReviewing(false);
      hideLoading();
    }
  };

  const handleApprove = () => {
    if (!canReview || reviewing || loading || error) return;
    modal.confirm({
      title: "Approve Material Register?",
      content: `Approve material register ${formatCode(material.reference_number)}? The contractor will be able to record material deliveries after approval.`,
      okText: "Approve Materials",
      cancelText: "Cancel",
      onOk: () => reviewMaterial("approve"),
    });
  };

  const handleReject = () => {
    if (!canReview || reviewing || loading || error) return;
    setReason("");
    setReasonError(false);
    setRejectOpen(true);
  };

  const handleConfirmReject = () => {
    if (!reason.trim()) {
      setReasonError(true);
      return;
    }
    return reviewMaterial("reject", reason.trim());
  };

  const columns = [
    {
      title: "#",
      key: "index",
      width: 55,
      align: "center",
      render: (_, record, index) => (
        <span className="cm-table-index">
          {(currentPage - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      title: "Material Code",
      dataIndex: "material_code",
      key: "material_code",
      width: 145,
      sorter: true,
      sortOrder: getSortOrder("material_code"),
      render: (value) => (
        <span className="cm-material-code">{formatCode(value)}</span>
      ),
    },
    {
      title: "Material Name",
      dataIndex: "material_name",
      key: "material_name",
      width: 270,
      sorter: true,
      sortOrder: getSortOrder("material_name"),
      render: (value) => (
        <span className="cm-material-name">{formatText(value)}</span>
      ),
    },
    {
      title: "Unit",
      dataIndex: "unit",
      key: "unit",
      width: 85,
      render: (value) => (
        <span className="cm-material-unit">{value || "—"}</span>
      ),
    },
    {
      title: "Required",
      dataIndex: "required_quantity",
      key: "required_quantity",
      width: 115,
      align: "right",
      sorter: true,
      sortOrder: getSortOrder("required_quantity"),
      render: (value) => (
        <span className="cm-quantity cm-quantity-required">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Delivered",
      dataIndex: "delivered_quantity",
      key: "delivered_quantity",
      width: 115,
      align: "right",
      sorter: true,
      sortOrder: getSortOrder("delivered_quantity"),
      render: (value) => (
        <span className="cm-quantity cm-quantity-delivered">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Used",
      dataIndex: "used_quantity",
      key: "used_quantity",
      width: 105,
      align: "right",
      sorter: true,
      sortOrder: getSortOrder("used_quantity"),
      render: (value) => (
        <span className="cm-quantity cm-quantity-used">
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Remaining",
      dataIndex: "remaining_quantity",
      key: "remaining_quantity",
      width: 120,
      align: "right",
      sorter: true,
      sortOrder: getSortOrder("remaining_quantity"),
      render: (value) => (
        <span
          className={`cm-quantity ${
            Number(value) < 0 ? "cm-quantity-negative" : "cm-quantity-remaining"
          }`}
        >
          {formatQuantity(value)}
        </span>
      ),
    },
    {
      title: "Available",
      dataIndex: "available_quantity",
      key: "available_quantity",
      width: 115,
      align: "right",
      sorter: true,
      sortOrder: getSortOrder("available_quantity"),
      render: (value) => (
        <span
          className={`cm-quantity ${
            Number(value) < 0 ? "cm-quantity-negative" : "cm-quantity-available"
          }`}
        >
          {formatQuantity(value)}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="contract-material-tab">
        <div className="cm-header">
          <div className="cm-header-content">
            <div className="cm-header-icon">
              <AppstoreOutlined />
            </div>

            <div className="cm-header-text">
              <h3>Contract Materials</h3>

              <p>
                Review and monitor material requirements, deliveries and usage
                for this contract.
              </p>
            </div>
          </div>

          <div className="cm-header-actions">
            <Tooltip title="Refresh materials">
              <Button
                className="cm-refresh-button"
                icon={<ReloadOutlined />}
                onClick={handleRefresh}
                loading={loading}
                disabled={!contractId || reviewing}
                aria-label="Refresh materials"
              />
            </Tooltip>

            {!loading && !error && contractId && canReview && (
              <>
                <Button
                  danger
                  icon={<CloseCircleOutlined />}
                  disabled={reviewing}
                  onClick={handleReject}
                >
                  Reject Materials
                </Button>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  disabled={reviewing}
                  onClick={handleApprove}
                >
                  Approve Materials
                </Button>
              </>
            )}
          </div>
        </div>

        {hasMaterial && !error && (
          <div className="cm-register">
            <div className="cm-register-information">
              <div className="cm-register-icon">
                <AppstoreOutlined />
              </div>

              <div className="cm-register-reference">
                <span>Material Register</span>

                <strong>{formatCode(material.reference_number)}</strong>
              </div>
            </div>

            <div className="cm-register-status">
              <span>Register Status</span>

              <Tag color={STATUS_COLORS[material.status] || "default"}>
                {formatText(material.status)}
              </Tag>
            </div>
          </div>
        )}

        {hasMaterial && !error && material.status === "submitted" && (
          <Alert
            type="info"
            showIcon
            className="cm-status-alert"
            title="Pending Approval"
            description="Review the submitted material requirements before approving or returning the register to the contractor."
          />
        )}

        {hasMaterial &&
          !error &&
          ["returned", "rejected"].includes(material.status) && (
            <Alert
              type="warning"
              showIcon
              className="cm-status-alert"
              title="Correction Required"
              description="The material register has been returned to the contractor for correction."
            />
          )}

        {error ? (
          <Alert
            type="error"
            showIcon
            className="cm-error"
            title="Unable to Load Materials"
            description={error}
            action={
              <Button
                size="small"
                icon={<ReloadOutlined />}
                onClick={handleRefresh}
              >
                Retry
              </Button>
            }
          />
        ) : loading && !hasMaterial ? (
          <div className="cm-loading">
            <Skeleton active title={{ width: "30%" }} paragraph={{ rows: 8 }} />
          </div>
        ) : !hasMaterial ? (
          <div className="cm-empty">
            <div className="cm-empty-icon">
              <AppstoreOutlined />
            </div>

            <h4>No Material Register</h4>

            <p>
              {contractId
                ? "The contractor has not registered materials for this contract."
                : "Select a contract to view its materials."}
            </p>
          </div>
        ) : (
          <div className="cm-table-section">
            <div className="cm-table-toolbar">
              <div className="cm-table-heading">
                <h4>Material List</h4>

                <span>
                  {total.toLocaleString("en-US")}{" "}
                  {total === 1 ? "material" : "materials"}
                  {searchQuery ? " found" : " registered"}
                </span>
              </div>

              <div className="cm-search">
                <Input
                  allowClear
                  prefix={<SearchOutlined />}
                  placeholder="Search material code or name..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>

            <Table
              className="cm-table"
              rowKey="id"
              columns={columns}
              dataSource={items}
              loading={loading}
              pagination={false}
              size="small"
              scroll={{ x: 1125 }}
              showSorterTooltip={false}
              locale={{
                emptyText: (
                  <div className="cm-table-empty">
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        searchQuery
                          ? "No matching materials found."
                          : "No material items available."
                      }
                    />

                    {searchQuery && (
                      <Button size="small" onClick={handleClearSearch}>
                        Clear Search
                      </Button>
                    )}
                  </div>
                ),
              }}
              onChange={handleTableChange}
            />

            {total > 0 && (
              <div className="cm-pagination">
                <div className="cm-pagination-info">
                  Showing <strong>{(currentPage - 1) * pageSize + 1}</strong>
                  {" – "}
                  <strong>{Math.min(currentPage * pageSize, total)}</strong>
                  {" of "}
                  <strong>{total.toLocaleString("en-US")}</strong> materials
                </div>

                <Pagination
                  current={currentPage}
                  pageSize={pageSize}
                  total={total}
                  showSizeChanger
                  pageSizeOptions={[10, 20, 50, 100]}
                  onChange={handlePaginationChange}
                  disabled={loading}
                  showLessItems
                  size="small"
                />
              </div>
            )}
          </div>
        )}

        {hasMaterial && !error && material.remarks && (
          <div className="cm-remarks">
            <span>Register Remarks</span>

            <p>{material.remarks}</p>
          </div>
        )}
      </div>
      <Modal
        title="Reject Material Register"
        open={rejectOpen}
        onCancel={() => {
          if (!reviewing) setRejectOpen(false);
        }}
        onOk={handleConfirmReject}
        okText="Reject Materials"
        cancelText="Cancel"
        okButtonProps={{ danger: true, disabled: reviewing || !canReview }}
        cancelButtonProps={{ disabled: reviewing }}
        confirmLoading={reviewing}
        mask={{ closable: false }}
        closable={!reviewing}
        keyboard={!reviewing}
      >
        <p>
          Provide the reason for returning this material register to the
          contractor.
        </p>
        <label htmlFor="material-rejection-reason">Rejection Reason *</label>
        <Input.TextArea
          id="material-rejection-reason"
          rows={4}
          value={reason}
          disabled={reviewing}
          status={reasonError ? "error" : undefined}
          placeholder="Enter rejection reason..."
          onChange={(event) => {
            setReason(event.target.value);
            setReasonError(false);
          }}
        />
        {reasonError && (
          <Alert
            type="error"
            showIcon
            message="Rejection reason is required."
          />
        )}
      </Modal>
    </>
  );
};
