"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Dropdown,
  Empty,
  Input,
  Select,
  Skeleton,
  Table,
  Tag,
  Tooltip,
  Segmented,
  Alert,
  App,
  Badge,
} from "antd";
import {
  AppstoreOutlined,
  EnvironmentOutlined,
  SearchOutlined,
  PlusOutlined,
  MoreOutlined,
  ReloadOutlined,
  AimOutlined,
  SelectOutlined,
  RobotOutlined,
  CalculatorOutlined,
  UnorderedListOutlined,
  GlobalOutlined,
  SettingOutlined,
  EyeOutlined,
  DeleteOutlined,
  ExportOutlined,
  FilterOutlined,
} from "@ant-design/icons";
import useNotification from "@/hooks/useNotification";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import {
  changeScenarioCandidateAreaStatus,
  loadScenarioCandidateArea,
} from "@/services/planningService";

import "@/styles/digital/project/scenariocandidatearea.scss";
import { AutomaticCandidateAreaModal, ManualCandidateAreaModal } from "./add";
import { toSmartTitleCase } from "@/utils/char";

// ======================================================
// HELPERS
// ======================================================

const formatNumber = (value) =>
  new Intl.NumberFormat("en-TZ").format(Number(value) || 0);

const formatMoney = (value, currency = "TZS") => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  return new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

const formatText = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const normalizeSource = (value) => {
  const source = String(value || "").toLowerCase();

  if (["manual", "manually"].includes(source)) {
    return "manual";
  }

  if (["automatic", "auto", "automated"].includes(source)) {
    return "automatic";
  }

  return source;
};

const getSourceColor = (source) => {
  const value = normalizeSource(source);

  if (value === "manual") return "blue";
  if (value === "automatic") return "purple";

  return "default";
};

const getStatusColor = (status) => {
  const value = String(status || "").toLowerCase();

  const colors = {
    draft: "default",
    selected: "green",
    planned: "green",
    approved: "green",
    pending: "orange",
    in_progress: "blue",
    rejected: "red",
    excluded: "red",
  };

  return colors[value] || "default";
};

const getTypeColor = (type) => {
  const value = String(type || "").toLowerCase();

  if (value.includes("settlement")) return "green";
  if (value.includes("service")) return "geekblue";

  return "default";
};

const buildLocation = (area) => {
  if (area.location_display) return area.location_display;

  if (typeof area.location === "string") {
    return area.location;
  }

  const location = area.location || {};

  const values = [
    area.region_name ?? location.region_name,
    area.district_name ?? location.district_name,
    area.ward_name ?? location.ward_name,
    area.village_name ?? location.village_name,
    area.hamlet_name ?? location.hamlet_name,
  ].filter(Boolean);

  return values.length ? values.join(" > ") : "—";
};

// Adjust these mappings to your actual CandidateArea serializer.
const normalizeCandidateArea = (item) => ({
  ...item,
  id: item.id,
  code: item.code ?? item.area_code ?? "",
  name: item.name ?? item.area_name ?? item.location?.hamlet ?? "",
  location_display: buildLocation(item),
  type: item.type ?? item.area_type ?? "",
  type_label:
    item.type_label ??
    item.area_type_label ??
    formatText(item.type ?? item.area_type),
  source: normalizeSource(
    item.source ?? item.selection_source ?? item.selection_method,
  ),
  status: item.status ?? "",
  status_label: item.status_label ?? formatText(item.status),
  estimated_cost: item.estimated_cost ?? item.total_estimated_cost ?? null,
});

// ======================================================
// STAT CARD
// ======================================================

function CandidateStat({
  title,
  value,
  icon,
  tone = "green",
  subtitle,
  loading,
}) {
  return (
    <div className={`rea-candidate-stat rea-candidate-stat--${tone}`}>
      {loading ? (
        <Skeleton active paragraph={{ rows: 1 }} />
      ) : (
        <>
          <div className="rea-candidate-stat__icon">{icon}</div>

          <div className="rea-candidate-stat__details">
            <span>{title}</span>
            <strong>{value}</strong>

            {subtitle && <small>{subtitle}</small>}
          </div>
        </>
      )}
    </div>
  );
}

// ======================================================
// MAIN COMPONENT
// ======================================================

export const PlanningScenarioCandidateTab = ({
  scenarioId,
  scenario,
  project,
  hasBaseline,
  onView,
  onMapView,
}) => {
  const { modal, message } = App.useApp();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [openManual, setOpenManual] = useState(false);
  const [openAutomatic, setOpenAutomatic] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [areas, setAreas] = useState([]);
  const [total, setTotal] = useState(0);
  const [serverStatistics, setServerStatistics] = useState(null);
  const [serverFilters, setServerFilters] = useState({
    types: [],
    sources: [],
    statuses: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);

  const [view, setView] = useState("list");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount = [
    search.trim(),
    typeFilter !== "all",
    sourceFilter !== "all",
    statusFilter !== "all",
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setSourceFilter("all");
    setStatusFilter("all");
    resetPage();
  };

  const currency = scenario?.currency || "TZS";
  const canEditCandidates = scenario?.is_baseline === false;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
    setSelectedRowKeys([]);
  }, [scenarioId]);

  const fetchAreas = useCallback(async () => {
    if (!scenarioId) {
      setAreas([]);
      setTotal(0);
      setServerStatistics(null);
      setServerFilters({ types: [], sources: [], statuses: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      // The service must forward these query parameters to the API.
      const response = await loadScenarioCandidateArea(scenarioId, {
        page,
        page_size: pageSize,
        search: debouncedSearch,
        source: sourceFilter === "all" ? undefined : sourceFilter,
        status: statusFilter === "all" ? undefined : statusFilter,
      });
      const payload = response?.data ?? response;
      const candidateData = payload?.candidate_areas ?? payload;
      const records = Array.isArray(candidateData)
        ? candidateData
        : Array.isArray(candidateData?.results)
          ? candidateData.results
          : [];

      setAreas(records.map(normalizeCandidateArea));
      setTotal(Number(candidateData?.count ?? records.length));
      setServerStatistics(payload?.statistics ?? null);
      setServerFilters(
        payload?.filters ?? { types: [], sources: [], statuses: [] },
      );
    } catch (err) {
      setError("Unable to load candidate areas. Please try again.");
      setAreas([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [
    scenarioId,
    index,
    page,
    pageSize,
    debouncedSearch,
    typeFilter,
    sourceFilter,
    statusFilter,
  ]);

  useEffect(() => {
    fetchAreas();
  }, [fetchAreas]);

  const typeOptions = useMemo(
    () => [
      { value: "all", label: "All Types" },
      ...(serverFilters.types || []).map(({ value, label }) => ({
        value,
        label,
      })),
    ],
    [serverFilters.types],
  );

  const sourceOptions = useMemo(
    () => [
      { value: "all", label: "All Sources" },
      ...(serverFilters.sources || []).map(({ value, label }) => ({
        value,
        label,
      })),
    ],
    [serverFilters.sources],
  );

  const statusOptions = useMemo(
    () => [
      { value: "all", label: "All Status" },
      ...(serverFilters.statuses || []).map(({ value, label }) => ({
        value,
        label,
      })),
    ],
    [serverFilters.statuses],
  );

  const statistics = {
    total: Number(serverStatistics?.total_candidate_areas ?? total),
    manual: Number(serverStatistics?.manual_candidate_areas ?? 0),
    automatic: Number(serverStatistics?.automatic_candidate_areas ?? 0),
    totalEstimatedCost: Number(serverStatistics?.total_estimated_cost ?? 0),
  };

  const columns = [
    {
      title: "#",
      key: "index",
      width: 55,
      render: (_, __, index) => (page - 1) * pageSize + index + 1,
    },
    {
      title: "Area Name",
      dataIndex: "name",
      key: "name",
      width: 200,
      render: (value) => (
        <span className="rea-candidate-table__name">
          {toSmartTitleCase(value) || "—"}
        </span>
      ),
    },
    {
      title: "Location",
      dataIndex: "location_display",
      key: "location",
      width: 300,
      ellipsis: {
        showTitle: false,
      },
      render: (value) => (
        <Tooltip title={value}>
          <span className="rea-candidate-table__location">
            <EnvironmentOutlined />
            {value || "—"}
          </span>
        </Tooltip>
      ),
    },
    {
      title: "Type",
      key: "type",
      width: 120,
      align: "center",
      render: (_, record) => (
        <Tag color={getTypeColor(record.type)}>{record.type_label || "—"}</Tag>
      ),
    },
    {
      title: "Source",
      dataIndex: "source",
      key: "source",
      width: 100,
      render: (value) => (
        <Tag color={getSourceColor(value)}>{formatText(value)}</Tag>
      ),
    },
    {
      title: `Estimated Cost (${currency})`,
      dataIndex: "estimated_cost",
      key: "estimated_cost",
      width: 150,
      align: "right",
      render: (value) => (
        <span className="rea-candidate-table__amount">
          {value == null ? "—" : formatMoney(value, currency)}
        </span>
      ),
    },
    {
      title: "Status",
      key: "status",
      width: 125,
      render: (_, record) => (
        <Tag color={getStatusColor(record.status)}>
          {record.status_label || "—"}
        </Tag>
      ),
    },
  ];

  const resetPage = () => setPage(1);

  const changeCandidateStatus = () => {
    if (!canEditCandidates || updatingStatus || selectedRowKeys.length === 0) {
      return;
    }

    const ids = [...selectedRowKeys];

    modal.confirm({
      title: "Restore Candidate Status",
      content: `Are you sure you want to update the status of ${ids.length} selected candidate area(s)? Candidate areas will be excluded, and excluded areas will be restored as candidates.`,
      okText: "Restore Status",
      okType: "primary",
      cancelText: "Cancel",
      centered: true,
      onOk: async () => {
        setUpdatingStatus(true);
        showLoading();
        try {
          await changeScenarioCandidateAreaStatus(scenarioId, ids);
          setSelectedRowKeys([]);
          showSuccess(
            "Success",
            "Selected candidate area statuses updated successfully.",
          );
          void fetchAreas();
        } catch (error) {
          const responseData = error?.response?.data;
          let errorMessage =
            "Unable to update candidate areas. Please try again.";

          if (typeof responseData === "string") {
            errorMessage = responseData;
          } else if (responseData?.error) {
            errorMessage = responseData.error;
          } else if (responseData?.detail) {
            errorMessage = responseData.detail;
          } else if (responseData?.message) {
            errorMessage = responseData.message;
          } else if (responseData && typeof responseData === "object") {
            const firstError = Object.values(responseData)[0];
            if (Array.isArray(firstError)) {
              errorMessage = String(firstError[0]);
            }
          }
          showError("Error", errorMessage);
          throw error;
        } finally {
          setUpdatingStatus(false);
          hideLoading();
        }
      },
    });
  };

  return (
    <>
      <div className="rea-scenario-candidates">
        {/* HEADER */}
        <div className="rea-scenario-candidates__header">
          <div className="rea-scenario-candidates__header-text">
            <h2>{hasBaseline ? "Project Locations" : "Candidate Areas"}</h2>
            <p>
              {hasBaseline
                ? "Manage project locations for this baseline scenario."
                : "Manage candidate areas for this planning scenario, including manual and automatic selection."}
            </p>
          </div>

          <div className="rea-scenario-candidates__header-meta">
            <Tag color={scenario?.status === "draft" ? "default" : "green"}>
              {formatText(scenario?.status)}
            </Tag>

            <div className="rea-scenario-candidates__meta-item">
              <span>Scenario Code</span>
              <strong>{scenario?.code?.toUpperCase() || "—"}</strong>
            </div>
          </div>
        </div>

        {/* SUMMARY STATISTICS */}
        <div className="rea-scenario-candidates__stats">
          <CandidateStat
            title="Total Candidate Areas"
            value={formatNumber(statistics.total)}
            icon={<AppstoreOutlined />}
            tone="green"
            loading={loading}
          />

          <CandidateStat
            title="Manual Selection"
            value={formatNumber(statistics.manual)}
            icon={<SelectOutlined />}
            tone="blue"
            loading={loading}
          />

          <CandidateStat
            title="Automatic Selection"
            value={formatNumber(statistics.automatic)}
            icon={<RobotOutlined />}
            tone="amber"
            loading={loading}
          />

          <CandidateStat
            title="Total Estimated Cost"
            value={`${currency} ${formatMoney(
              statistics.totalEstimatedCost,
              currency,
            )}`}
            icon={<CalculatorOutlined />}
            tone="purple"
            loading={loading}
          />
        </div>

        {/* TOOLBAR */}
        <div className="rea-scenario-candidates__toolbar">
          <Segmented
            className="rea-scenario-candidates__view-switch"
            value={view}
            onChange={setView}
            options={[
              {
                value: "list",
                label: "List View",
                icon: <UnorderedListOutlined />,
              },
              {
                value: "map",
                label: "Map View",
                icon: <GlobalOutlined />,
              },
            ]}
          />

          <div className="rea-scenario-candidates__actions">
            {hasBaseline ? null : (
              <>
                <Button
                  icon={<RobotOutlined />}
                  className="rea-scenario-candidates__auto-button"
                  onClick={() => setOpenAutomatic(true)}
                >
                  Automatic Selection
                </Button>

                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  className="rea-scenario-candidates__add-button"
                  onClick={() => setOpenManual(true)}
                >
                  Add Candidate Area
                </Button>
              </>
            )}

            <Dropdown
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              trigger={["click"]}
              placement="bottomRight"
              popupRender={() => (
                <div className="rea-scenario-candidates__filter-dropdown">
                  <div className="rea-scenario-candidates__filter-header">
                    <div>
                      <FilterOutlined />
                      <strong>Filter Candidate Areas</strong>
                    </div>

                    <Button type="link" size="small" onClick={clearFilters}>
                      Clear All
                    </Button>
                  </div>

                  <div className="rea-scenario-candidates__filter-content">
                    <div className="rea-scenario-candidates__filter-field">
                      <label>Search Areas</label>
                      <Input
                        allowClear
                        prefix={<SearchOutlined />}
                        placeholder="Search by area name, code or location..."
                        value={search}
                        onChange={(event) => {
                          setSearch(event.target.value);
                          resetPage();
                        }}
                      />
                    </div>

                    <div className="rea-scenario-candidates__filter-field">
                      <label>Area Type</label>
                      <Select
                        value={typeFilter}
                        options={typeOptions}
                        onChange={(value) => {
                          setTypeFilter(value);
                          resetPage();
                        }}
                        style={{ width: "100%" }}
                      />
                    </div>

                    <div className="rea-scenario-candidates__filter-field">
                      <label>Selection Source</label>
                      <Select
                        value={sourceFilter}
                        options={sourceOptions}
                        onChange={(value) => {
                          setSourceFilter(value);
                          resetPage();
                        }}
                        style={{ width: "100%" }}
                      />
                    </div>

                    <div className="rea-scenario-candidates__filter-field">
                      <label>Status</label>
                      <Select
                        value={statusFilter}
                        options={statusOptions}
                        onChange={(value) => {
                          setStatusFilter(value);
                          resetPage();
                        }}
                        style={{ width: "100%" }}
                      />
                    </div>
                  </div>

                  <div className="rea-scenario-candidates__filter-footer">
                    <Button
                      size="small"
                      icon={<ReloadOutlined />}
                      onClick={() => {
                        fetchAreas();
                        setFiltersOpen(false);
                      }}
                    >
                      Refresh
                    </Button>

                    <Button
                      type="primary"
                      size="small"
                      onClick={() => setFiltersOpen(false)}
                    >
                      Done
                    </Button>
                  </div>
                </div>
              )}
            >
              <Badge count={activeFilterCount} size="small">
                <Button icon={<MoreOutlined />} />
              </Badge>
            </Dropdown>
          </div>
        </div>

        {/* LIST VIEW */}
        {view === "list" ? (
          <>
            {canEditCandidates && selectedRowKeys.length > 0 && (
              <div
                className="rea-scenario-candidates__bulk-actions"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginBottom: 12,
                  flexWrap: "wrap",
                }}
              >
                <span style={{ fontSize: 11 }}>
                  {selectedRowKeys.length} selected
                </span>
                <Button
                  type="primary"
                  size="small"
                  loading={updatingStatus}
                  onClick={changeCandidateStatus}
                >
                  Restore Status ({selectedRowKeys.length})
                </Button>
                <Button
                  size="small"
                  onClick={() => {
                    setSelectedRowKeys([]);
                  }}
                >
                  Clear Selection
                </Button>
              </div>
            )}

            {error && (
              <Alert
                type="error"
                showIcon
                message={error}
                action={
                  <Button size="small" onClick={fetchAreas}>
                    Retry
                  </Button>
                }
                className="rea-scenario-candidates__error"
              />
            )}

            {/* TABLE */}
            <div className="rea-scenario-candidates__table-wrap">
              <Table
                className="rea-candidate-table"
                rowKey="id"
                rowSelection={
                  canEditCandidates
                    ? {
                        selectedRowKeys,
                        preserveSelectedRowKeys: true,
                        onChange: (keys) => {
                          setSelectedRowKeys(keys);
                        },
                        getCheckboxProps: (record) => ({
                          disabled:
                            updatingStatus ||
                            !["candidate", "excluded"].includes(record.status),
                        }),
                      }
                    : undefined
                }
                columns={columns}
                dataSource={areas}
                loading={loading}
                size="small"
                scroll={{ x: 1250 }}
                pagination={{
                  current: page,
                  pageSize,
                  total,
                  showSizeChanger: true,
                  pageSizeOptions: ["5", "10", "20", "50"],
                  showTotal: (total, range) =>
                    `Showing ${range[0]} - ${range[1]} of ${total} candidate areas`,
                  onChange: (nextPage, nextPageSize) => {
                    setPage(nextPageSize !== pageSize ? 1 : nextPage);
                    setPageSize(nextPageSize);
                  },
                }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        areas.length
                          ? "No candidate areas match your filters."
                          : "No candidate areas have been selected yet."
                      }
                    />
                  ),
                }}
                onRow={(record) => ({
                  onClick: () => onView?.(record),
                  className: onView ? "rea-candidate-table__clickable" : "",
                })}
              />
            </div>
          </>
        ) : (
          <div className="rea-scenario-candidates__map-placeholder">
            <GlobalOutlined />
            <h3>Candidate Areas Map</h3>
            <p>Selected candidate areas will be displayed on the GIS map.</p>

            {onMapView && (
              <Button
                type="primary"
                onClick={() => onMapView(scenarioId, areas)}
              >
                Open GIS Map
              </Button>
            )}
          </div>
        )}
      </div>
      <ManualCandidateAreaModal
        open={openManual}
        scenarioId={scenarioId}
        project={project}
        onCancel={() => {
          setOpenManual(false);
          setIndex((prev) => prev + 1);
        }}
      />
      <AutomaticCandidateAreaModal
        open={openAutomatic}
        scenarioId={scenarioId}
        project={project}
        onCancel={() => {
          setOpenAutomatic(false);
          setIndex((prev) => prev + 1);
        }}
      />
    </>
  );
};
