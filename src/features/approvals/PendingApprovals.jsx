"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Input,
  Select,
  Table,
  Tag,
  Tooltip,
  Typography,
  Modal,
} from "antd";
import {
  AuditOutlined,
  SearchOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
  ArrowRightOutlined,
  FilterOutlined,
  ClearOutlined,
  FileSearchOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";

import { useUserId } from "@/hooks";
import { useAuthStore } from "@/store/authStore";
import { InvoiceDetailModal } from "@/features/contractor/contract/invoice/InvoiceDetail";
import { loadTask, loadApprovalTypes } from "@/services/approvalService";
import { WorkSurveyDetailModal } from "@/features/contractmanager/contracts/survey/SurveyVersion";
import "@/styles/approvals/pendingapprovals.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { ScheduleApprovalModal } from "@/features/contractmanager/contracts/schedule";
import { MaterialApprovalModal } from "@/features/contractmanager/contracts/material";
import { PoleLineReviewModal } from "@/features/contractmanager/contracts/pole";
import { MaterialOrderDetailModal } from "@/features/contractor/contract/material";

import { FATReviewModal } from "@/features/contractmanager/contracts/material/FATReviewModal";

import { SATReviewModal } from "@/features/contractmanager/contracts/material/SATReviewModal";

const { Text } = Typography;

const PRIORITY_OPTIONS = [
  { label: "All priorities", value: "all" },
  { label: "Low", value: "low" },
  { label: "Normal", value: "normal" },
  { label: "High", value: "high" },
  { label: "Urgent", value: "urgent" },
];

const PRIORITY_COLORS = {
  low: "default",
  normal: "blue",
  high: "orange",
  urgent: "red",
};

const STATUS_COLORS = {
  pending: "gold",
  approved: "green",
  rejected: "red",
  cancelled: "default",
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid() ? date.format("DD MMM YYYY") : "—";
};

const formatDateTime = (value) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid() ? date.format("DD MMM YYYY, HH:mm") : "—";
};

const getWaitingTime = (value) => {
  if (!value || !dayjs(value).isValid()) return "—";

  const minutes = Math.max(0, dayjs().diff(dayjs(value), "minute"));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours} hr`;

  const days = Math.floor(hours / 24);

  return `${days} ${days === 1 ? "day" : "days"}`;
};

const getErrorMessage = (error) => {
  const detail = error?.response?.data?.detail;

  if (typeof detail === "string") return detail;

  return "Unable to retrieve pending approval tasks. Please try again.";
};

export default function PendingApprovals() {
  const officerId = useUserId();
  const isContractManager = useAuthStore((state) => state.isContractManager());
  const isFinanceManager = useAuthStore((state) => state.isFinanceManager());
  const isFinanceDirector = useAuthStore((state) => state.isFinanceDirector());
  const isFinanceOfficer = useAuthStore((state) => state.isFinanceOfficer());

  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [approvalType, setApprovalType] = useState("all");
  const [priority, setPriority] = useState("all");
  const [ordering, setOrdering] = useState("-created_at");

  const [approvalTypes, setApprovalTypes] = useState([]);
  const [loadingApprovalTypes, setLoadingApprovalTypes] = useState(false);
  const [approvalTypesError, setApprovalTypesError] = useState(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedTask, setSelectedTask] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const canActOnInvoice = Boolean(
    officerId &&
    selectedTask?.status === "pending" &&
    String(selectedTask.assigned_to) === String(officerId),
  );

  const invoiceModes = canActOnInvoice
    ? [
        isContractManager && "cm",
        isFinanceManager && "fm",
        isFinanceDirector && "df",
        isFinanceOfficer && "fo",
      ].filter(Boolean)
    : [];

  const approvalTypeOptions = [
    {
      label: "All approval types",
      value: "all",
    },
    ...approvalTypes.map((item) => ({
      label: item.name,
      value: String(item.id),
    })),
  ];

  const hasFilters =
    Boolean(search.trim()) || approvalType !== "all" || priority !== "all";

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!officerId) return;

    let active = true;

    const fetchTasks = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await loadTask({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          officerId,
          status: "pending",
          approvalType: approvalType === "all" ? undefined : approvalType,
          priority: priority === "all" ? undefined : priority,
          ordering,
          search: debouncedSearch || undefined,
        });

        if (!active) return;

        const results = Array.isArray(response)
          ? response
          : response?.results || [];

        const pendingTasks = results.filter(
          (item) => item.status === "pending",
        );

        setTasks(pendingTasks);
        setTotal(
          Array.isArray(response)
            ? pendingTasks.length
            : (response?.count ?? pendingTasks.length),
        );
      } catch (err) {
        if (!active) return;

        setTasks([]);
        setTotal(0);
        setError(getErrorMessage(err));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchTasks();

    return () => {
      active = false;
    };
  }, [
    officerId,
    page,
    pageSize,
    approvalType,
    priority,
    ordering,
    debouncedSearch,
    refreshKey,
  ]);

  useEffect(() => {
    if (!officerId) return;

    let active = true;

    const fetchApprovalTypes = async () => {
      setLoadingApprovalTypes(true);
      setApprovalTypesError(null);

      try {
        const response = await loadApprovalTypes();

        if (!active) return;

        const records = Array.isArray(response)
          ? response
          : response?.results || [];

        setApprovalTypes(records);
      } catch (error) {
        if (!active) return;

        setApprovalTypesError("Unable to load approval types.");
      } finally {
        if (active) {
          setLoadingApprovalTypes(false);
        }
      }
    };

    fetchApprovalTypes();

    return () => {
      active = false;
    };
  }, [officerId]);

  const refreshTasks = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  const handleClearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setApprovalType("all");
    setPriority("all");
    setOrdering("-created_at");
    setPage(1);
  };

  const handleTaskClick = (record) => {
    setSelectedTask(record);
    setDetailOpen(true);
  };

  const handleCloseDetail = () => {
    setDetailOpen(false);
    setSelectedTask(null);
  };

  const handleApprovalSuccess = () => {
    handleCloseDetail();
    refreshTasks();
  };

  const handleTableChange = (pagination, tableFilters, sorter) => {
    const nextPageSize = pagination.pageSize || 10;

    if (nextPageSize !== pageSize) {
      setPageSize(nextPageSize);
      setPage(1);
    } else {
      setPage(pagination.current || 1);
    }

    const activeSorter = Array.isArray(sorter) ? sorter[0] : sorter;

    const field = activeSorter?.field;
    const direction = activeSorter?.order;

    const allowedFields = ["reference_number", "title", "created_at"];

    if (field && direction && allowedFields.includes(field)) {
      const nextOrdering = direction === "descend" ? `-${field}` : field;

      if (nextOrdering !== ordering) {
        setOrdering(nextOrdering);
        setPage(1);
      }
    } else if (ordering !== "-created_at") {
      setOrdering("-created_at");
      setPage(1);
    }
  };

  const columns = [
    {
      title: "#",
      key: "index",
      width: 55,
      align: "center",
      render: (_, record, index) => (
        <span className="pa-row-number">
          {(page - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      title: "Reference",
      dataIndex: "reference_number",
      key: "reference_number",
      width: 200,
      sorter: true,
      ellipsis: true,
      sortOrder:
        ordering === "reference_number"
          ? "ascend"
          : ordering === "-reference_number"
            ? "descend"
            : null,
      render: (value) => (
        <span className="pa-reference">{toUpperCase(value) || "—"}</span>
      ),
    },
    {
      title: "Approval Task",
      dataIndex: "title",
      key: "title",
      width: 270,
      sorter: true,
      sortOrder:
        ordering === "title"
          ? "ascend"
          : ordering === "-title"
            ? "descend"
            : null,
      render: (value, record) => (
        <div className="pa-task-cell">
          <span className="pa-task-title">{value || "Untitled task"}</span>

          <span className="pa-task-type">
            {record.approval_type_name || "—"}
          </span>
        </div>
      ),
    },
    {
      title: "Project / Contract",
      key: "project_contract",
      width: 240,
      render: (_, record) => (
        <div className="pa-project-cell">
          <Tooltip title={record.project_name}>
            <span className="pa-project-name">
              {toSmartTitleCase(record.project_name) || "—"}
            </span>
          </Tooltip>

          {record.contract_number && (
            <span className="pa-contract-number">
              {toUpperCase(record.contract_number)}
            </span>
          )}
        </div>
      ),
    },
    {
      title: "Submitted On",
      dataIndex: "submitted_at",
      key: "submitted_at",
      width: 155,
      render: (value) => (
        <div className="pa-date-cell">
          <span>{formatDate(value)}</span>

          <span className="pa-waiting-time">
            <ClockCircleOutlined />
            {getWaitingTime(value)}
          </span>
        </div>
      ),
    },
    {
      title: "Priority",
      dataIndex: "priority",
      key: "priority",
      width: 105,
      render: (value, record) => (
        <Tag
          color={PRIORITY_COLORS[value] || "default"}
          className="pa-priority-tag"
        >
          {record.priority_name || value || "—"}
        </Tag>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 105,
      render: (value, record) => (
        <Tag
          color={STATUS_COLORS[value] || "default"}
          className="pa-status-tag"
        >
          {record.status_name || value || "—"}
        </Tag>
      ),
    },
  ];

  return (
    <>
      <div className="pending-approvals">
        <div className="pa-content">
          <div className="pa-table-header">
            <div className="pa-table-heading">
              <h3>Approval Tasks</h3>

              <span className="pa-task-count">{total}</span>
            </div>

            <Button
              icon={<ReloadOutlined />}
              onClick={refreshTasks}
              loading={loading}
              className="pa-refresh-button"
            >
              Refresh
            </Button>
          </div>

          <div className="pa-toolbar">
            <div className="pa-toolbar-left">
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Search reference or task..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pa-search"
              />
            </div>

            <div className="pa-toolbar-right">
              <FilterOutlined className="pa-filter-icon" />

              <Tooltip title={approvalTypesError || "Filter by approval type"}>
                <Select
                  value={approvalType}
                  options={approvalTypeOptions}
                  loading={loadingApprovalTypes}
                  disabled={loadingApprovalTypes}
                  status={approvalTypesError ? "error" : undefined}
                  showSearch
                  optionFilterProp="label"
                  onChange={(value) => {
                    setApprovalType(value);
                    setPage(1);
                  }}
                  className="pa-type-filter"
                />
              </Tooltip>

              <Select
                value={priority}
                options={PRIORITY_OPTIONS}
                onChange={(value) => {
                  setPriority(value);
                  setPage(1);
                }}
                className="pa-priority-filter"
              />

              {hasFilters && (
                <Tooltip title="Clear filters">
                  <Button
                    icon={<ClearOutlined />}
                    onClick={handleClearFilters}
                    className="pa-clear-button"
                  />
                </Tooltip>
              )}
            </div>
          </div>

          {error && (
            <Alert
              type="error"
              showIcon
              title={error}
              className="pa-error"
              action={
                <Button size="small" onClick={refreshTasks}>
                  Retry
                </Button>
              }
            />
          )}

          <Table
            rowKey="id"
            columns={columns}
            dataSource={tasks}
            loading={loading}
            size="small"
            className="pa-table"
            scroll={{ x: 1440 }}
            onChange={handleTableChange}
            onRow={(record) => ({
              onClick: () => handleTaskClick(record),
              onKeyDown: (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleTaskClick(record);
                }
              },
              tabIndex: 0,
              className: "pa-clickable-row",
              "aria-label": `View ${record.title}`,
            })}
            pagination={{
              current: page,
              pageSize,
              total,
              showSizeChanger: true,
              showQuickJumper: false,
              pageSizeOptions: [10, 20, 50, 100],
              showTotal: (count, range) =>
                count ? `${range[0]}–${range[1]} of ${count} tasks` : "0 tasks",
            }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    <div className="pa-empty">
                      <strong>
                        {hasFilters
                          ? "No matching tasks"
                          : "No pending approvals"}
                      </strong>

                      <span>
                        {hasFilters
                          ? "Try adjusting your search or filters."
                          : "New approval tasks assigned to you will appear here."}
                      </span>

                      {hasFilters && (
                        <Button type="link" onClick={handleClearFilters}>
                          Clear filters
                        </Button>
                      )}
                    </div>
                  }
                />
              ),
            }}
          />
        </div>
      </div>
      {selectedTask?.approval_type_code === "work_survey" && (
        <WorkSurveyDetailModal
          key={selectedTask.id}
          open={detailOpen}
          survey={selectedTask.object_context?.survey}
          contractId={selectedTask.contract}
          currentUserId={officerId}
          initialVersionId={selectedTask.object_id}
          approvalVersionId={selectedTask.object_id}
          onClose={handleCloseDetail}
          onSuccess={handleApprovalSuccess}
        />
      )}
      {selectedTask?.approval_type_code === "implementation_schedule" && (
        <ScheduleApprovalModal
          key={selectedTask.id}
          open={Boolean(selectedTask)}
          contractId={selectedTask.contract}
          scheduleId={selectedTask.object_id}
          canReview={
            selectedTask.status === "pending" &&
            String(selectedTask.assigned_to) === String(officerId)
          }
          onClose={() => setSelectedTask(null)}
          onSuccess={() => {
            setSelectedTask(null);
            refreshTasks();
          }}
        />
      )}
      {selectedTask?.approval_type_code === "contract_material" && (
        <MaterialApprovalModal
          key={selectedTask.id}
          open={detailOpen}
          contractId={selectedTask.contract}
          materialId={selectedTask.object_id}
          canReview={
            selectedTask.status === "pending" &&
            String(selectedTask.assigned_to) === String(officerId)
          }
          onClose={handleCloseDetail}
          onSuccess={handleApprovalSuccess}
        />
      )}
      {selectedTask?.approval_type_code === "contract_material_delivery" && (
        <MaterialOrderDetailModal
          key={selectedTask.id}
          open={detailOpen}
          contractId={selectedTask.contract}
          batchId={selectedTask.object_id}
          canReview={
            selectedTask.status === "pending" &&
            String(selectedTask.assigned_to) === String(officerId)
          }
          onClose={handleCloseDetail}
          onSuccess={handleApprovalSuccess}
        />
      )}
      {selectedTask?.approval_type_code === "material_fat" && (
        <FATReviewModal
          key={selectedTask.id}
          open={detailOpen}
          contractId={selectedTask.contract}
          fatId={selectedTask.object_id}
          canReview={Boolean(
            isContractManager &&
            officerId &&
            selectedTask.status === "pending" &&
            String(selectedTask.assigned_to) === String(officerId),
          )}
          onClose={handleCloseDetail}
          onUpdated={refreshTasks}
          onSuccess={handleApprovalSuccess}
        />
      )}
      {selectedTask?.approval_type_code === "material_sat" && (
        <SATReviewModal
          key={selectedTask.id}
          open={detailOpen}
          contractId={selectedTask.contract}
          satId={selectedTask.object_id}
          canReview={Boolean(
            isContractManager &&
            officerId &&
            selectedTask.status === "pending" &&
            String(selectedTask.assigned_to) === String(officerId),
          )}
          onClose={handleCloseDetail}
          onUpdated={refreshTasks}
          onSuccess={handleApprovalSuccess}
        />
      )}
      {selectedTask?.approval_type_code === "invoice_approval" && (
        <InvoiceDetailModal
          key={selectedTask.id}
          open={detailOpen}
          invoiceId={selectedTask.object_id}
          allowedModes={invoiceModes}
          approvalTaskId={selectedTask.id}
          onClose={handleCloseDetail}
          onSuccess={handleApprovalSuccess}
        />
      )}
      {selectedTask?.approval_type_code === "pole_line" && (
        <PoleLineReviewModal
          key={selectedTask.id}
          open={detailOpen}
          contractId={selectedTask.contract}
          lineId={selectedTask.object_id}
          initialView="poles"
          canReview={
            selectedTask.status === "pending" &&
            String(selectedTask.assigned_to) === String(officerId)
          }
          onClose={handleCloseDetail}
          onSuccess={handleApprovalSuccess}
        />
      )}
    </>
  );
}
