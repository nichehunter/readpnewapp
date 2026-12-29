/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

import {
  Alert,
  Button,
  Empty,
  Input,
  Pagination,
  Skeleton,
  Tag,
  Tooltip,
} from "antd";

import {
  ScheduleOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  BranchesOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";

import { loadSchedules } from "@/services/executionService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import {
  ScheduleCreateModal,
  ScheduleDatalModal,
} from "@/features/contractor/contract/schedule";
import "@/styles/contractor/contractsurvey.scss";
import "@/styles/contractor/contractschedule.scss";

const DEFAULT_PAGE_SIZE = 8;

const STATUS_COLORS = {
  draft: "default",
  submitted: "processing",
  approved: "success",
  returned: "warning",
  rejected: "error",
  cancelled: "default",
  superseded: "default",
};

const formatText = (value) => {
  if (!value) return "—";

  return toSmartTitleCase(String(value));
};

const formatReference = (value) => {
  if (!value) return "—";

  return toUpperCase(String(value));
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid() ? date.format("DD MMM YYYY") : "—";
};

const getDuration = (startDate, endDate) => {
  if (!startDate || !endDate) return "—";

  const start = dayjs(startDate);
  const end = dayjs(endDate);

  if (!start.isValid() || !end.isValid()) return "—";

  const days = end.diff(start, "day") + 1;

  if (days < 1) return "—";

  return `${days} ${days === 1 ? "day" : "days"}`;
};

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") {
    return data;
  }

  if (data?.detail) {
    return String(data.detail);
  }

  if (data?.message) {
    return String(data.message);
  }

  return "Unable to load implementation schedules. Please try again.";
};

const ScheduleCard = ({ schedule, onView }) => {
  const handleView = () => {
    onView?.(schedule);
  };

  const handleKeyDown = (event) => {
    if (!onView) return;

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleView();
    }
  };

  const duration = getDuration(schedule.start_date, schedule.end_date);

  return (
    <article
      className={`contract-survey__card contract-schedule__card ${
        onView ? "contract-survey__card--clickable" : ""
      }`}
      onClick={onView ? handleView : undefined}
      onKeyDown={handleKeyDown}
      role={onView ? "button" : undefined}
      tabIndex={onView ? 0 : undefined}
      aria-label={`View schedule ${schedule.reference_number}`}
    >
      <div className="contract-survey__card-header">
        <div className="contract-survey__card-icon">
          <ScheduleOutlined />
        </div>

        <div className="contract-survey__card-identity">
          <span
            className="contract-survey__card-reference"
            title={formatReference(schedule.reference_number)}
          >
            {formatReference(schedule.reference_number)}
          </span>

          <h3
            title={
              schedule.title
                ? formatText(schedule.title)
                : "Implementation Schedule"
            }
          >
            {schedule.title
              ? formatText(schedule.title)
              : "Implementation Schedule"}
          </h3>
        </div>

        {onView && (
          <div className="contract-survey__card-arrow" aria-hidden="true">
            <ArrowRightOutlined />
          </div>
        )}
      </div>

      <div className="contract-survey__card-body">
        <div className="contract-schedule__metadata">
          <span className="contract-schedule__version">
            <BranchesOutlined />
            Version {schedule.version}
          </span>

          <Tag
            color={STATUS_COLORS[schedule.status] || "default"}
            className="contract-schedule__status"
          >
            {formatText(schedule.status)}
          </Tag>
        </div>

        <div className="contract-schedule__dates">
          <div className="contract-schedule__date-item">
            <span className="contract-schedule__date-label">Start Date</span>

            <div className="contract-schedule__date-value">
              <CalendarOutlined />

              <span>{formatDate(schedule.start_date)}</span>
            </div>
          </div>

          <div className="contract-schedule__date-divider" />

          <div className="contract-schedule__date-item">
            <span className="contract-schedule__date-label">End Date</span>

            <div className="contract-schedule__date-value">
              <CalendarOutlined />

              <span>{formatDate(schedule.end_date)}</span>
            </div>
          </div>
        </div>

        <div className="contract-schedule__remarks">
          <div className="contract-schedule__remarks-label">
            <FileTextOutlined />
            <span>Remarks</span>
          </div>

          <div
            className="contract-survey__card-description"
            title={schedule.remarks || undefined}
          >
            {schedule.remarks || (
              <span className="contract-survey__no-description">
                No remarks provided.
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="contract-survey__card-footer">
        <Tooltip title="Planned implementation duration">
          <div className="contract-survey__survey-date">
            <ClockCircleOutlined />

            <span>{duration}</span>
          </div>
        </Tooltip>

        {onView && (
          <span className="contract-survey__view-button">
            View Schedule
            <ArrowRightOutlined />
          </span>
        )}
      </div>
    </article>
  );
};

const ScheduleCardSkeleton = () => {
  return (
    <div className="contract-survey__card contract-survey__card--skeleton">
      <div className="contract-survey__skeleton-header">
        <Skeleton.Avatar active shape="square" size={36} />

        <div>
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 100,
              height: 12,
            }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{
              width: 140,
              height: 16,
            }}
          />
        </div>
      </div>

      <div className="contract-survey__skeleton-body">
        <Skeleton
          active
          title={false}
          paragraph={{
            rows: 4,
            width: ["50%", "100%", "80%", "70%"],
          }}
        />
      </div>

      <div className="contract-survey__skeleton-footer">
        <Skeleton.Input
          active
          size="small"
          style={{
            width: 90,
            height: 14,
          }}
        />

        <Skeleton.Input
          active
          size="small"
          style={{
            width: 85,
            height: 14,
          }}
        />
      </div>
    </div>
  );
};

export const ContractScheduleTab = ({ contractId, currentUserId }) => {
  const [schedules, setSchedules] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [createScheduleOpen, setCreateScheduleOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [scheduleDetailOpen, setScheduleDetailOpen] = useState(false);
  const [selectedSchedule, setSelectedSchedule] = useState(null);

  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setCurrentPage(1);
      setSearchQuery(search.trim());
    }, 400);

    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [contractId]);

  useEffect(() => {
    if (!contractId) {
      setSchedules([]);
      setTotal(0);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchSchedules = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await loadSchedules({
          limit: pageSize,
          offset: (currentPage - 1) * pageSize,
          contractId,
          ordering: "-version",
          search: searchQuery || undefined,
        });

        if (cancelled) return;

        const isArray = Array.isArray(response);

        const records = isArray ? response : response?.results || [];

        const count = isArray
          ? records.length
          : Number(response?.count ?? records.length);

        const lastPage = Math.max(1, Math.ceil(count / pageSize));

        if (currentPage > lastPage) {
          setCurrentPage(lastPage);
          return;
        }

        const pageRecords = isArray
          ? records.slice((currentPage - 1) * pageSize, currentPage * pageSize)
          : records;

        setSchedules(pageRecords);
        setTotal(count);
      } catch (error) {
        if (cancelled) return;

        setSchedules([]);
        setTotal(0);
        setError(getErrorMessage(error));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSchedules();

    return () => {
      cancelled = true;
    };
  }, [contractId, currentPage, pageSize, searchQuery, refreshKey]);

  const handleSearch = (event) => {
    setSearch(event.target.value);
  };

  const handleClearSearch = () => {
    setSearch("");
    setSearchQuery("");
    setCurrentPage(1);
  };

  const handlePageChange = (page, size) => {
    if (size !== pageSize) {
      setPageSize(size);
      setCurrentPage(1);
      return;
    }

    setCurrentPage(page);
  };

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

  const handleAddSchedule = () => {
    setEditingSchedule(null);
    setCreateScheduleOpen(true);
  };

  const handleEditSchedule = (schedule) => {
    if (!["draft", "rejected", "returned"].includes(schedule.status)) {
      return;
    }

    setEditingSchedule(schedule);
    setCreateScheduleOpen(true);
  };

  const handleCloseCreateSchedule = () => {
    setCreateScheduleOpen(false);
    setEditingSchedule(null);
  };

  const handleViewSchedule = (schedule) => {
    setSelectedSchedule(schedule);
    setScheduleDetailOpen(true);
  };

  const handleCloseScheduleDetail = () => {
    setScheduleDetailOpen(false);
  };

  const handleScheduleSaved = () => {
    setCreateScheduleOpen(false);
    setEditingSchedule(null);

    setRefreshKey((previous) => previous + 1);
  };

  const handleScheduleSubmitted = (response) => {
    setSelectedSchedule((previous) => ({
      ...previous,
      ...response,
      status: "submitted",
    }));

    setRefreshKey((previous) => previous + 1);
  };

  const firstRecord = total > 0 ? (currentPage - 1) * pageSize + 1 : 0;

  const lastRecord = Math.min(currentPage * pageSize, total);

  return (
    <>
      <div className="contract-survey contract-schedule">
        <div className="contract-survey__header">
          <div className="contract-survey__header-identity">
            <div className="contract-survey__header-icon">
              <ScheduleOutlined />
            </div>

            <div>
              <h2>Implementation Schedule</h2>

              <p>
                Manage planned work activities, quantities and implementation
                timelines across the contract.
              </p>
            </div>
          </div>

          <Tooltip title="Refresh schedules">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={handleRefresh}
              disabled={!contractId}
              className="contract-survey__refresh-button"
            >
              Refresh
            </Button>
          </Tooltip>
        </div>

        <div className="contract-survey__toolbar">
          <div className="contract-survey__search-wrapper">
            <Input
              allowClear
              value={search}
              onChange={handleSearch}
              prefix={<SearchOutlined />}
              placeholder="Search by reference number or title..."
              className="contract-survey__search"
              aria-label="Search implementation schedules"
            />
          </div>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAddSchedule}
            disabled={!contractId}
            className="contract-survey__add-button"
          >
            Add Schedule
          </Button>
        </div>

        <div className="contract-survey__records-info">
          <div className="contract-survey__records-heading">
            <h3>Schedule Records</h3>

            {!loading && !error && (
              <span className="contract-survey__records-count">{total}</span>
            )}
          </div>

          <span className="contract-survey__records-caption">
            Independent implementation schedules per contract
          </span>
        </div>

        {!loading && error && (
          <Alert
            type="error"
            showIcon
            title="Unable to load implementation schedules"
            description={error}
            action={
              <Button size="small" onClick={handleRefresh}>
                Retry
              </Button>
            }
          />
        )}

        {loading && (
          <div className="contract-survey__grid">
            {Array.from({
              length: Math.min(pageSize, 8),
            }).map((_, index) => (
              <ScheduleCardSkeleton key={index} />
            ))}
          </div>
        )}

        {!loading && !error && schedules.length === 0 && (
          <div className="contract-survey__empty">
            <div className="contract-survey__empty-icon">
              {searchQuery ? <SearchOutlined /> : <ScheduleOutlined />}
            </div>

            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={false} />

            <h3>
              {searchQuery
                ? "No matching schedules"
                : "No implementation schedules yet"}
            </h3>

            <p>
              {searchQuery
                ? "Try searching using another reference number or schedule title."
                : "Create an implementation schedule to plan work activities, quantities and execution dates."}
            </p>

            {searchQuery ? (
              <Button onClick={handleClearSearch}>Clear Search</Button>
            ) : (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleAddSchedule}
                disabled={!contractId}
                className="contract-survey__add-button"
              >
                Add Schedule
              </Button>
            )}
          </div>
        )}

        {!loading && !error && schedules.length > 0 && (
          <>
            <div className="contract-survey__grid">
              {schedules.map((schedule) => (
                <ScheduleCard
                  key={schedule.id}
                  schedule={schedule}
                  onView={handleViewSchedule}
                />
              ))}
            </div>

            <div className="contract-survey__pagination">
              <div className="contract-survey__pagination-info">
                Showing <strong>{firstRecord}</strong>
                {" – "}
                <strong>{lastRecord}</strong>
                {" of "}
                <strong>{total}</strong>
                {" schedules"}
              </div>

              <Pagination
                current={currentPage}
                pageSize={pageSize}
                total={total}
                onChange={handlePageChange}
                showSizeChanger
                showQuickJumper={false}
                pageSizeOptions={["8", "12", "16", "24"]}
                hideOnSinglePage={false}
              />
            </div>
          </>
        )}
      </div>
      <ScheduleCreateModal
        key={`${contractId}-${editingSchedule?.id || "new"}`}
        open={createScheduleOpen}
        contractId={contractId}
        schedule={editingSchedule}
        onClose={handleCloseCreateSchedule}
        onSuccess={handleScheduleSaved}
      />
      {selectedSchedule && (
        <ScheduleDatalModal
          key={`schedule-data-${selectedSchedule.id}`}
          open={scheduleDetailOpen}
          contractId={contractId}
          schedule={selectedSchedule}
          onClose={handleCloseScheduleDetail}
          onEdit={handleEditSchedule}
          onSuccess={handleScheduleSubmitted}
        />
      )}
    </>
  );
};
