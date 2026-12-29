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
  Tooltip,
} from "antd";

import {
  AimOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";

import { loadWorkSurvey } from "@/services/executionService";

import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/contractsurvey.scss";
import { WorkSurveyCreateModal, WorkSurveyDetailModal } from "../survey";

const DEFAULT_PAGE_SIZE = 8;

// ============================================================
// Helpers
// ============================================================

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

  console.log(error);

  return "Unable to load field surveys. Please try again.";
};

const SurveyCard = ({ survey, onView }) => {
  const handleView = () => {
    onView?.(survey);
  };

  const handleKeyDown = (event) => {
    if (!onView) return;

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleView();
    }
  };

  return (
    <article
      className={`contract-survey__card ${
        onView ? "contract-survey__card--clickable" : ""
      }`}
      onClick={onView ? handleView : undefined}
      onKeyDown={handleKeyDown}
      role={onView ? "button" : undefined}
      tabIndex={onView ? 0 : undefined}
      aria-label={`View survey ${survey.reference_number}`}
    >
      {/* Card header */}

      <div className="contract-survey__card-header">
        <div className="contract-survey__card-icon">
          <AimOutlined />
        </div>

        <div className="contract-survey__card-identity">
          <span
            className="contract-survey__card-reference"
            title={formatReference(survey.reference_number)}
          >
            {formatReference(survey.reference_number)}
          </span>

          <h3 title={formatText(survey.location_name)}>
            {formatText(survey.location_name)}
          </h3>
        </div>

        {onView && (
          <div className="contract-survey__card-arrow" aria-hidden="true">
            <ArrowRightOutlined />
          </div>
        )}
      </div>

      {/* Card body */}

      <div className="contract-survey__card-body">
        <div className="contract-survey__card-title">
          <FileTextOutlined />

          <span title={survey.title || "Field Survey"}>
            {survey.title ? formatText(survey.title) : "Field Survey"}
          </span>
        </div>

        <div
          className="contract-survey__card-description"
          title={survey.description || undefined}
        >
          {survey.description || (
            <span className="contract-survey__no-description">
              No description provided.
            </span>
          )}
        </div>
      </div>

      {/* Card footer */}

      <div className="contract-survey__card-footer">
        <Tooltip title="Survey date">
          <div className="contract-survey__survey-date">
            <CalendarOutlined />

            <span>{formatDate(survey.survey_date)}</span>
          </div>
        </Tooltip>

        {onView && (
          <span className="contract-survey__view-button">
            View Survey
            <ArrowRightOutlined />
          </span>
        )}
      </div>
    </article>
  );
};

const SurveyCardSkeleton = () => {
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
            rows: 2,
            width: ["70%", "100%"],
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
            width: 65,
            height: 14,
          }}
        />
      </div>
    </div>
  );
};

// ============================================================
// Main component
// ============================================================

export const ContractSurveyTab = ({ contractId, currentUserId, onView }) => {
  const [surveys, setSurveys] = useState([]);
  const [total, setTotal] = useState(0);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const [selectedSurvey, setSelectedSurvey] = useState(null);

  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [currentPage, setCurrentPage] = useState(1);

  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const [refreshKey, setRefreshKey] = useState(0);

  // ==========================================================
  // Debounced search
  // ==========================================================

  useEffect(() => {
    const timeout = setTimeout(() => {
      setCurrentPage(1);
      setSearchQuery(search.trim());
    }, 400);

    return () => clearTimeout(timeout);
  }, [search]);

  // ==========================================================
  // Reset pagination when contract changes
  // ==========================================================

  useEffect(() => {
    setCurrentPage(1);
  }, [contractId]);

  // ==========================================================
  // Load field surveys
  // ==========================================================

  useEffect(() => {
    if (!contractId) {
      setSurveys([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchSurveys = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await loadWorkSurvey({
          limit: pageSize,
          offset: (currentPage - 1) * pageSize,
          contractId,
          ordering: "-created_at",
          search: searchQuery || undefined,
        });

        if (cancelled) return;

        const result = response;
        const records = Array.isArray(result) ? result : result.results || [];
        const count = Number(response.count ?? records?.length);

        const lastPage = Math.max(1, Math.ceil(count / pageSize));

        if (currentPage > lastPage) {
          setCurrentPage(lastPage);
          return;
        }

        setSurveys(records);
        setTotal(count);
      } catch (error) {
        if (cancelled) return;

        setSurveys([]);
        setTotal(0);
        setError(getErrorMessage(error));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSurveys();

    return () => {
      cancelled = true;
    };
  }, [contractId, currentPage, pageSize, searchQuery, refreshKey]);

  // ==========================================================
  // Actions
  // ==========================================================

  const handleRefresh = () => {
    setRefreshKey((previous) => previous + 1);
  };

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

  const handleAddSurvey = () => {
    setCreateModalOpen(true);
  };

  const handleCloseCreateModal = () => {
    setCreateModalOpen(false);
  };

  const handleSurveyCreated = () => {
    setSearch("");
    setSearchQuery("");
    setCurrentPage(1);

    setRefreshKey((previous) => previous + 1);
  };

  const handleViewSurvey = (survey) => {
    setSelectedSurvey(survey);
    setDetailModalOpen(true);
  };

  const handleCloseDetailModal = () => {
    setDetailModalOpen(false);
  };

  const handleVersionSaved = () => {
    setRefreshKey((previous) => previous + 1);
  };

  // ==========================================================
  // Pagination information
  // ==========================================================

  const firstRecord = total > 0 ? (currentPage - 1) * pageSize + 1 : 0;

  const lastRecord = Math.min(currentPage * pageSize, total);

  // ==========================================================
  // Render
  // ==========================================================

  return (
    <>
      <div className="contract-survey">
        {/* Page header */}

        <div className="contract-survey__header">
          <div className="contract-survey__header-identity">
            <div className="contract-survey__header-icon">
              <AimOutlined />
            </div>

            <div>
              <h2>Field Survey</h2>

              <p>
                Manage field surveys and measurements across contract locations.
              </p>
            </div>
          </div>

          <Tooltip title="Refresh surveys">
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

        {/* Toolbar */}

        <div className="contract-survey__toolbar">
          <div className="contract-survey__search-wrapper">
            <Input
              allowClear
              value={search}
              onChange={handleSearch}
              prefix={<SearchOutlined />}
              placeholder="Search by reference number or title..."
              className="contract-survey__search"
              aria-label="Search field surveys"
            />
          </div>

          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAddSurvey}
            disabled={!contractId}
            className="contract-survey__add-button"
          >
            Add Survey
          </Button>
        </div>

        {/* Records information */}

        <div className="contract-survey__records-info">
          <div className="contract-survey__records-heading">
            <h3>Survey Records</h3>

            {!loading && !error && (
              <span className="contract-survey__records-count">{total}</span>
            )}
          </div>

          <span className="contract-survey__records-caption">
            One survey record per contract location
          </span>
        </div>

        {/* Error state */}

        {!loading && error && (
          <Alert
            type="error"
            showIcon
            title="Unable to load field surveys"
            description={error}
            action={
              <Button size="small" onClick={handleRefresh}>
                Retry
              </Button>
            }
          />
        )}

        {/* Loading state */}

        {loading && (
          <div className="contract-survey__grid">
            {Array.from({
              length: Math.min(pageSize, 8),
            }).map((_, index) => (
              <SurveyCardSkeleton key={index} />
            ))}
          </div>
        )}

        {/* Empty state */}

        {!loading && !error && surveys?.length === 0 && (
          <div className="contract-survey__empty">
            <div className="contract-survey__empty-icon">
              {searchQuery ? <SearchOutlined /> : <AimOutlined />}
            </div>

            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={false} />

            <h3>
              {searchQuery ? "No matching surveys" : "No field surveys yet"}
            </h3>

            <p>
              {searchQuery
                ? "Try searching using another reference number or survey title."
                : "Create a field survey to start recording measurements for a contract location."}
            </p>

            {searchQuery ? (
              <Button onClick={handleClearSearch}>Clear Search</Button>
            ) : (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleAddSurvey}
                disabled={!contractId}
                className="contract-survey__add-button"
              >
                Add Survey
              </Button>
            )}
          </div>
        )}

        {/* Survey cards */}

        {!loading && !error && surveys?.length > 0 && (
          <>
            <div className="contract-survey__grid">
              {surveys?.map((survey) => (
                <SurveyCard
                  key={survey.id}
                  survey={survey}
                  onView={handleViewSurvey}
                />
              ))}
            </div>

            {/* Pagination */}

            <div className="contract-survey__pagination">
              <div className="contract-survey__pagination-info">
                Showing <strong>{firstRecord}</strong>
                {" – "}
                <strong>{lastRecord}</strong>
                {" of "}
                <strong>{total}</strong>
                {" surveys"}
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
      <WorkSurveyCreateModal
        key={contractId}
        open={createModalOpen}
        contractId={contractId}
        onClose={handleCloseCreateModal}
        onSuccess={handleSurveyCreated}
      />
      {selectedSurvey && (
        <WorkSurveyDetailModal
          key={selectedSurvey.id}
          open={detailModalOpen}
          survey={selectedSurvey}
          contractId={contractId}
          currentUserId={currentUserId}
          onClose={handleCloseDetailModal}
          onSuccess={handleVersionSaved}
        />
      )}
    </>
  );
};
