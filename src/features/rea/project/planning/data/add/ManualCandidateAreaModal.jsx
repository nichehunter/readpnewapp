"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Input,
  Modal,
  Select,
  Skeleton,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd";

import {
  ApartmentOutlined,
  CheckCircleFilled,
  CheckCircleOutlined,
  CloseOutlined,
  EnvironmentOutlined,
  FilterOutlined,
  FolderOpenOutlined,
  GlobalOutlined,
  InfoCircleOutlined,
  LeftOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
  SearchOutlined,
  UnorderedListOutlined,
  CheckOutlined,
  SettingOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import {
  loadScenarioDetail,
  createScenarioCandidateArea,
} from "@/services/planningService";

import {
  loadBoundaryCandidate,
  loadBoundaryCandidateAvailable,
} from "@/services/boundaryService";

import "@/styles/digital/project/manualcandidatemodal.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

const BOUNDARIES = [
  { key: "region", label: "Region" },
  { key: "district", label: "District" },
  { key: "council", label: "Council" },
  { key: "constituency", label: "Constituency" },
  { key: "division", label: "Division" },
  { key: "ward", label: "Ward" },
  { key: "village", label: "Village / Street" },
  { key: "hamlet", label: "Hamlet" },
];

const TARGET_LEVEL_OPTIONS = BOUNDARIES.map(({ key, label }) => ({
  value: key,
  label,
}));

const getLevelLabel = (level) =>
  TARGET_LEVEL_OPTIONS.find(({ value }) => value === level)?.label ||
  "Location";

const MANUAL_STEP_ITEMS = [
  {
    title: "Select Locations",
    description: "Filter and choose locations",
    icon: SettingOutlined,
  },
  {
    title: "Review Selection",
    description: "Review selected locations",
    icon: UnorderedListOutlined,
  },
  {
    title: "Submit",
    description: "Add to planning scenario",
    icon: SafetyCertificateOutlined,
  },
];

const EMPTY_FILTERS = {
  region: undefined,
  district: undefined,
  council: undefined,
  constituency: undefined,
  division: undefined,
  ward: undefined,
  village: undefined,
  hamlet: undefined,
};

const EMPTY_OPTIONS = {};

const COVERAGE_OPTIONS = [
  { value: "all", label: "All Coverage" },
  { value: "served", label: "Served" },
  { value: "not_served", label: "Not Served" },
  { value: "partial", label: "Partially Served" },
  { value: "assumed_not_served", label: "Assumed Not Served" },
];

const PLANNING_OPTIONS = [
  { value: "all", label: "All Planning Statuses" },
  { value: "not_planned", label: "Not Planned" },
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In Progress" },
];

const toApiBoundaryParams = (filters, targetLevel) => {
  const targetIndex = BOUNDARIES.findIndex(({ key }) => key === targetLevel);
  return Object.fromEntries(
    BOUNDARIES.slice(0, Math.max(0, targetIndex))
      .map(({ key }) => [`${key}Id`, filters[key]])
      .filter(
        ([, value]) => value !== undefined && value !== null && value !== "",
      ),
  );
};

const formatNumber = (value) =>
  new Intl.NumberFormat("en-TZ").format(Number(value) || 0);

const formatMoney = (value, currency = "TZS") => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  return `${currency} ${new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
};

const titleCase = (value) => {
  if (!value) return "—";

  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const getStatusColor = (value) => {
  const status = String(value || "").toLowerCase();

  if (status === "served") return "green";
  if (status === "not_served") return "red";
  if (status === "partial") return "orange";
  if (status === "assumed_not_served") return "default";
  if (status === "planned") return "gold";
  if (status === "in_progress") return "processing";

  return "default";
};

const getLocationPath = (item) => {
  if (item.location_display) return item.location_display;

  const values = [
    item.region_name,
    item.district_name,
    item.council_name,
    item.constituency_name,
    item.division_name,
    item.ward_name,
    item.village_name,
    item.hamlet_name,
  ].filter(Boolean);

  return values.join(" > ") || "—";
};

const normalizeLocation = (item, targetLevel) => ({
  ...item,
  id: String(item.id),
  name: item.name ?? item[`${targetLevel}_name`] ?? item.hamlet_name ?? "",
  location_display: getLocationPath(item),
  coverage: item.coverage ?? null,
  planned_project: item.planned_project ?? null,
  coverage_status: item.coverage?.status ?? "assumed_not_served",
  coverage_label: item.coverage?.status_label ?? "Assumed Not Served",
  selectable: item.selectable === true,
  selection_reason: item.selection_reason ?? null,
  planning_status:
    item.planning_status ?? (item.planned_project ? "planned" : "not_planned"),
  planning_status_label: item.planning_status_label ?? null,
});

const normalizeOptions = (options = {}) => {
  const normalized = {};

  BOUNDARIES.forEach(({ key }) => {
    normalized[key] = (options[key] || []).map((item) => ({
      value: item.value ?? item.id,
      label: toSmartTitleCase(item.label) ?? toSmartTitleCase(item.name),
    }));
  });

  return normalized;
};

function ScenarioInformation({ scenario, loading, project }) {
  if (loading) {
    return (
      <div className="rea-manual-modal__scenario">
        <Skeleton active paragraph={{ rows: 2 }} />
      </div>
    );
  }

  const currency = scenario?.currency || "TZS";

  return (
    <div className="rea-manual-modal__scenario">
      <div className="rea-manual-modal__scenario-main">
        <div className="rea-manual-modal__scenario-icon">
          <ApartmentOutlined />
        </div>

        <div className="rea-manual-modal__scenario-title">
          <span>Planning Scenario</span>

          <strong>
            {scenario?.code?.toUpperCase() || "—"} — {scenario?.name || "—"}
          </strong>

          <small>
            <FolderOpenOutlined />
            Project: {toUpperCase(project?.code) || "—"} —{" "}
            {toSmartTitleCase(project?.name) || "—"}
          </small>
        </div>
      </div>

      <div className="rea-manual-modal__scenario-meta">
        <div>
          <span>Budget</span>
          <strong>
            {formatMoney(scenario?.budget_limit ?? scenario?.budget, currency)}
          </strong>
        </div>

        <div>
          <span>Currency</span>
          <strong>{currency}</strong>
        </div>

        <div>
          <span>Status</span>
          <Tag color={scenario?.status === "draft" ? "default" : "green"}>
            {scenario?.status_label || titleCase(scenario?.status)}
          </Tag>
        </div>
      </div>
    </div>
  );
}

function AdministrativeFilters({
  targetLevel,
  onTargetLevelChange,
  filters,
  options,
  loading,
  onChange,
  onReset,
}) {
  const targetIndex = BOUNDARIES.findIndex(({ key }) => key === targetLevel);
  const visibleBoundaries = BOUNDARIES.slice(0, Math.max(0, targetIndex));

  return (
    <div className="rea-manual-modal__filters">

      <div className="rea-manual-modal__filter-field rea-manual-modal__target-level">
        <label>Target Administrative Level</label>
        <Select
          value={targetLevel}
          options={TARGET_LEVEL_OPTIONS}
          onChange={onTargetLevelChange}
          style={{ width: "100%" }}
        />
      </div>

      {visibleBoundaries.length > 0 && (
        <div className="rea-manual-modal__filters-fields">
          {visibleBoundaries.map((boundary) => (
            <div key={boundary.key} className="rea-manual-modal__filter-field">
              <label>{boundary.label}</label>

              <Select
                showSearch
                allowClear
                optionFilterProp="label"
                placeholder={`All ${boundary.label}`}
                value={filters[boundary.key]}
                options={options[boundary.key] || []}
                loading={loading}
                onChange={(value) => onChange(boundary.key, value)}
                getPopupContainer={(trigger) => trigger.parentElement}
                style={{ width: "100%" }}
              />
            </div>
          ))}
        </div>
      )}

      <Button
        block
        icon={<ReloadOutlined />}
        onClick={onReset}
        className="rea-manual-modal__reset"
      >
        Reset Filters
      </Button>
    </div>
  );
}

export const ManualCandidateAreaModal = ({
  open = false,
  scenarioId,
  project,
  onCancel,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [scenario, setScenario] = useState(null);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioError, setScenarioError] = useState("");

  const [step, setStep] = useState(0);
  const [view, setView] = useState("list");
  const [targetLevel, setTargetLevel] = useState("hamlet");

  const [filters, setFilters] = useState({
    ...EMPTY_FILTERS,
  });

  const [boundaryOptions, setBoundaryOptions] = useState(EMPTY_OPTIONS);
  const [coverageStatus, setCoverageStatus] = useState("all");
  const [planningStatus, setPlanningStatus] = useState("all");

  const [filtersLoading, setFiltersLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [locations, setLocations] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const locationRequestRef = useRef(0);

  const [selectedLocations, setSelectedLocations] = useState({});

  const [submitting, setSubmitting] = useState(false);

  const selectedIds = useMemo(
    () => Object.keys(selectedLocations),
    [selectedLocations],
  );

  const selectedList = useMemo(
    () => Object.values(selectedLocations),
    [selectedLocations],
  );

  const selectedCount = selectedIds.length;

  useEffect(() => {
    if (!open) return;

    setStep(0);
    setView("list");
    setTargetLevel("hamlet");

    setScenario(null);
    setScenarioError("");

    setFilters({ ...EMPTY_FILTERS });
    setBoundaryOptions({});
    setCoverageStatus("all");
    setPlanningStatus("all");

    setSearch("");
    setDebouncedSearch("");

    setPage(1);
    setPageSize(10);

    locationRequestRef.current += 1;
    setLocations([]);
    setTotal(0);

    setSelectedLocations({});
    setError("");
  }, [open, scenarioId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  const fetchScenario = useCallback(async () => {
    if (!open || !scenarioId) return;

    setScenarioLoading(true);
    setScenarioError("");

    try {
      const response = await loadScenarioDetail(scenarioId);

      const payload = response?.data ?? response;

      setScenario(payload?.scenario ?? payload);
    } catch (err) {
      console.error("Failed to load scenario:", err);

      setScenario(null);
      setScenarioError("Unable to load planning scenario information.");
    } finally {
      setScenarioLoading(false);
    }
  }, [open, scenarioId]);

  useEffect(() => {
    fetchScenario();
  }, [fetchScenario]);

  useEffect(() => {
    if (!open || !scenarioId || step !== 0) return;

    let cancelled = false;

    const fetchOptions = async () => {
      setFiltersLoading(true);

      try {
        const params = {
          target_level: targetLevel,
          ...toApiBoundaryParams(filters, targetLevel),
        };

        const response = await loadBoundaryCandidate(params);

        const payload = response?.data ?? response;

        if (!cancelled) {
          setBoundaryOptions(
            normalizeOptions(
              payload?.boundaries ?? payload?.filters ?? payload ?? {},
            ),
          );
        }
      } catch (err) {
        console.error("Failed to load boundaries:", err);

        if (!cancelled) {
          setBoundaryOptions({});
        }
      } finally {
        if (!cancelled) {
          setFiltersLoading(false);
        }
      }
    };

    fetchOptions();

    return () => {
      cancelled = true;
    };
  }, [open, scenarioId, filters, step, targetLevel]);

  const fetchLocations = useCallback(async () => {
    if (!open || !scenarioId) return;

    const requestId = ++locationRequestRef.current;
    setLoading(true);
    setError("");

    try {
      const params = {
        scenarioId,
        targetLevel: targetLevel,
        ...toApiBoundaryParams(filters, targetLevel),
        search: debouncedSearch,
        coverageStatus: coverageStatus === "all" ? undefined : coverageStatus,
        planningStatus: planningStatus === "all" ? undefined : planningStatus,
        page,
        pageSize,
      };

      const response = await loadBoundaryCandidateAvailable(params);

      const payload = response?.data ?? response;

      const locationData = payload?.locations ?? payload;

      const records = Array.isArray(locationData)
        ? locationData
        : (locationData?.results ?? []);

      if (requestId !== locationRequestRef.current) return;

      const normalized = records.map((item) =>
        normalizeLocation(item, targetLevel),
      );
      setLocations(normalized);

      // Reconcile previously selected items with the latest
      // availability data for records visible on this page.
      setSelectedLocations((previous) => {
        const next = { ...previous };
        normalized.forEach((item) => {
          if (!item.selectable) delete next[item.id];
          else if (next[item.id]) next[item.id] = item;
        });
        return next;
      });

      setTotal(
        Array.isArray(locationData)
          ? locationData.length
          : Number(locationData?.count ?? records.length),
      );
    } catch (err) {
      if (requestId !== locationRequestRef.current) return;
      setLocations([]);
      setTotal(0);
      setError("Unable to load available locations.");
    } finally {
      if (requestId === locationRequestRef.current) setLoading(false);
    }
  }, [
    open,
    scenarioId,
    targetLevel,
    filters,
    debouncedSearch,
    coverageStatus,
    planningStatus,
    page,
    pageSize,
  ]);

  useEffect(() => {
    if (step !== 0) {
      locationRequestRef.current += 1;
      return;
    }

    fetchLocations();
  }, [step, fetchLocations]);

  const handleTargetLevelChange = (value) => {
    locationRequestRef.current += 1;
    setTargetLevel(value);
    setFilters({ ...EMPTY_FILTERS });
    setBoundaryOptions({});
    setSelectedLocations({});
    setLocations([]);
    setTotal(0);
    setSearch("");
    setDebouncedSearch("");
    setCoverageStatus("all");
    setPlanningStatus("all");
    setPage(1);
  };

  const handleFilterChange = (key, value) => {
    const index = BOUNDARIES.findIndex((item) => item.key === key);

    setFilters((previous) => {
      const next = {
        ...previous,
        [key]: value,
      };

      BOUNDARIES.slice(index + 1).forEach((boundary) => {
        next[boundary.key] = undefined;
      });

      return next;
    });

    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters({ ...EMPTY_FILTERS });
    setCoverageStatus("all");
    setPlanningStatus("all");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  };

  const handleSelectLocation = useCallback((location, checked) => {
    if (checked && !location.selectable) return;

    setSelectedLocations((previous) => {
      const next = { ...previous };

      if (checked) {
        next[location.id] = location;
      } else {
        delete next[location.id];
      }

      return next;
    });
  }, []);

  const handleSelectionChange = (nextSelectedRowKeys, selectedRows, info) => {
    const currentPageIds = new Set(locations.map((location) => location.id));

    const nextPageSelectedIds = new Set(nextSelectedRowKeys.map(String));

    setSelectedLocations((previous) => {
      const next = { ...previous };

      // Remove deselected records from current page only.
      currentPageIds.forEach((id) => {
        if (!nextPageSelectedIds.has(id)) {
          delete next[id];
        }
      });

      // Add selected records from current page.
      locations.forEach((location) => {
        if (nextPageSelectedIds.has(location.id) && location.selectable) {
          next[location.id] = location;
        }
      });

      return next;
    });
  };

  const handleRemoveSelected = (locationId) => {
    setSelectedLocations((previous) => {
      const next = { ...previous };
      delete next[String(locationId)];
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedLocations({});
  };

  const handleSubmit = async () => {
    if (!scenarioId) {
      showError("Error", "Planning scenario is missing.");
      return;
    }

    if (!selectedCount) {
      showError("Error", "Please select at least one location.");
      return;
    }

    if (!scenario) {
      showError("Error", "Planning scenario information is unavailable.");
      return;
    }

    setSubmitting(true);
    showLoading({
      title: "Creating Candidate Area",
      description: "Please wait while we save selected locations.",
    });

    try {
      await createScenarioCandidateArea(scenarioId, {
        selection_method: "manual",
        target_level: targetLevel,
        ids: selectedIds,
      });

      showSuccess(
        "Success",
        `${selectedCount} candidate area location(s) submitted successfully.`,
      );

      onCancel?.();
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to create candidate area. Please try again.";

      if (typeof responseData === "string") {
        errorMessage = responseData;
      } else if (responseData?.error) {
        errorMessage = responseData.error;
      } else if (responseData?.detail) {
        errorMessage = responseData.detail;
      } else if (responseData?.message) {
        errorMessage = responseData.message;
      } else if (typeof responseData === "object") {
        const firstKey = Object.keys(responseData)[0];
        const firstError = responseData[firstKey];
        if (Array.isArray(firstError)) {
          errorMessage = `${firstError[0]}`;
        }
      }
      showError("Error", errorMessage);
    } finally {
      hideLoading();
      setSubmitting(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        title: "#",
        key: "index",
        width: 55,
        render: (_, __, index) => (page - 1) * pageSize + index + 1,
      },
      {
        title: `${getLevelLabel(targetLevel)} Name`,
        dataIndex: "name",
        key: "name",
        width: 220,
        render: (value, record) => (
          <div>
            <span className="rea-manual-modal__location-name">
              {toSmartTitleCase(value) || "—"}
            </span>

            {!record.selectable && record.selection_reason && (
              <div>
                <Tooltip title={record.selection_reason}>
                  <Tag color="default">Unavailable</Tag>
                </Tooltip>
              </div>
            )}
          </div>
        ),
      },
      {
        title: "Administrative Hierarchy",
        dataIndex: "location_display",
        key: "location",
        ellipsis: {
          showTitle: false,
        },
        render: (value) => (
          <Tooltip title={value}>
            <span className="rea-manual-modal__location-path">{value}</span>
          </Tooltip>
        ),
      },
      {
        title: (
          <span>
            Service Coverage{" "}
            <Tooltip title="Confirmed coverage or assumed not served when no record exists">
              <InfoCircleOutlined />
            </Tooltip>
          </span>
        ),
        key: "coverage",
        width: 185,
        render: (_, record) => (
          <Tooltip
            title={
              record.coverage?.source
                ? `Source: ${titleCase(record.coverage.source)}`
                : "No confirmed coverage record"
            }
          >
            <Tag color={getStatusColor(record.coverage_status)}>
              {record.coverage_label}
            </Tag>
          </Tooltip>
        ),
      },
      {
        title: "Planning Status",
        key: "planning",
        width: 230,
        render: (_, record) => {
          if (record.planning_status === "in_progress") {
            return <Tag color="processing">In Progress</Tag>;
          }
          if (record.planned_project || record.planning_status === "planned") {
            return (
              <Tooltip
                title={
                  record.planned_project
                    ? `${record.planned_project.name} — ${record.planned_project.scenario_name || "Approved scenario"}`
                    : "Planned in an approved scenario"
                }
              >
                <Tag color="gold">Planned</Tag>
              </Tooltip>
            );
          }
          if (record.already_added) {
            return <Tag color="blue">Already in this scenario</Tag>;
          }
          return <Tag>Not Planned</Tag>;
        },
      },
    ],
    [page, pageSize, targetLevel],
  );

  const renderSelectionStep = () => (
    <div className="rea-manual-modal__workspace" >
      <AdministrativeFilters
        targetLevel={targetLevel}
        onTargetLevelChange={handleTargetLevelChange}
        filters={filters}
        options={boundaryOptions}
        loading={filtersLoading}
        onChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      <div className="rea-manual-modal__workspace-main">
        <div className="rea-manual-modal__view-tabs">
          <button
            type="button"
            className={view === "list" ? "active" : ""}
            onClick={() => setView("list")}
          >
            <UnorderedListOutlined />
            List View
          </button>

          <button
            type="button"
            className={view === "map" ? "active" : ""}
            onClick={() => setView("map")}
          >
            <GlobalOutlined />
            Map View
          </button>
        </div>

        {view === "list" ? (
          <>
            <div className="rea-manual-modal__searchbar">
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder={`Search ${getLevelLabel(targetLevel).toLowerCase()} or location...`}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />

              <Select
                className="rea-manual-modal__search-filter"
                aria-label="Filter by service coverage"
                value={coverageStatus}
                options={COVERAGE_OPTIONS}
                onChange={(value) => {
                  setCoverageStatus(value);
                  setPage(1);
                }}
                getPopupContainer={(trigger) => trigger.parentElement}
              />

              <Select
                className="rea-manual-modal__search-filter"
                aria-label="Filter by planning status"
                value={planningStatus}
                options={PLANNING_OPTIONS}
                onChange={(value) => {
                  setPlanningStatus(value);
                  setPage(1);
                }}
                getPopupContainer={(trigger) => trigger.parentElement}
              />

              <div className="rea-manual-modal__available">
                <EnvironmentOutlined />
                <strong>{formatNumber(total)}</strong>
                Matching Locations
              </div>
            </div>

            {error && (
              <Alert
                type="error"
                showIcon
                title={error}
                action={
                  <Button size="small" onClick={fetchLocations}>
                    Retry
                  </Button>
                }
              />
            )}

            <Table
              className="rea-manual-modal__table"
              rowKey="id"
              columns={columns}
              dataSource={locations}
              loading={loading}
              size="small"
              scroll={{ x: 1100 }}
              rowSelection={{
                selectedRowKeys: selectedIds,
                preserveSelectedRowKeys: true,
                getCheckboxProps: (record) => ({
                  disabled: !record.selectable,
                }),
                onChange: handleSelectionChange,
              }}
              onRow={(record) => ({
                onClick: (event) => {
                  // Checkbox clicks are handled by rowSelection.
                  if (event.target.closest(".ant-table-selection-column")) {
                    return;
                  }

                  if (!record.selectable) return;

                  handleSelectLocation(
                    record,
                    !Boolean(selectedLocations[record.id]),
                  );
                },
                className: selectedLocations[record.id]
                  ? "rea-manual-modal__row-selected"
                  : "",
              })}
              pagination={{
                current: page,
                pageSize,
                total,
                showSizeChanger: true,
                pageSizeOptions: ["5", "10", "20", "50"],
                showTotal: (count, range) =>
                  `Showing ${range[0]} - ${range[1]} of ${count} locations`,
                onChange: (nextPage, nextSize) => {
                  setPage(nextSize !== pageSize ? 1 : nextPage);
                  setPageSize(nextSize);
                },
              }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No matching locations found."
                  />
                ),
              }}
            />
          </>
        ) : (
          <div className="rea-manual-modal__map">
            <Empty
              image={<GlobalOutlined />}
              description="GIS map selection will be integrated here."
            />
          </div>
        )}
      </div>
    </div>
  );

  const renderReviewStep = () => (
    <div className="rea-manual-modal__review">
      <div className="rea-manual-modal__step-heading">
        <div>
          <h3>Review Selected Locations</h3>
          <p>
            Review the geographical locations selected for this planning
            scenario.
          </p>
        </div>
        <div style={{ textAlign: "right", marginTop: "-50px" }}>
          <Button
            size="small"
            danger
            icon={<CloseOutlined />}
            onClick={handleClearSelection}
          >
            Clear Selection
          </Button>
        </div>
      </div>

      <Table
        rowKey="id"
        size="small"
        className="rea-manual-modal__table"
        style={{
          marginTop: "10px",
        }}
        dataSource={selectedList}
        pagination={false}
        scroll={{ x: 750, y: "calc(94dvh - 450px)" }}
        columns={[
          {
            title: "#",
            width: 55,
            render: (_, __, index) => index + 1,
          },
          {
            title: `${getLevelLabel(targetLevel)} Name`,
            dataIndex: "name",
            render: (value) => (
              <span className="rea-manual-modal__location-name">
                {toSmartTitleCase(value)}
              </span>
            ),
          },
          {
            title: "Administrative Hierarchy",
            dataIndex: "location_display",
            ellipsis: true,
          },
          {
            title: "Service Coverage",
            width: 175,
            render: (_, record) => (
              <Tag color={getStatusColor(record.coverage_status)}>
                {record.coverage_label}
              </Tag>
            ),
          },
          {
            title: "",
            width: 65,
            align: "center",
            render: (_, record) => (
              <Tooltip title="Remove location">
                <Button
                  type="text"
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => handleRemoveSelected(record.id)}
                />
              </Tooltip>
            ),
          },
        ]}
        locale={{
          emptyText: <Empty description="No locations selected." />,
        }}
      />
    </div>
  );

  const renderConfirmationStep = () => (
    <div className="rea-manual-modal__confirmation">
      <div className="rea-manual-modal__confirmation-icon">
        <CheckCircleOutlined />
      </div>

      <h3>Confirm Candidate Area Selection</h3>

      <p>
        You are about to add the selected geographical locations to this
        planning scenario.
      </p>

      <div className="rea-manual-modal__confirmation-summary">
        <div>
          <span>Planning Scenario</span>
          <strong>
            {toUpperCase(scenario?.code)} — {toSmartTitleCase(scenario?.name)}
          </strong>
        </div>

        <div>
          <span>Project</span>
          <strong>
            {toUpperCase(project?.code)} — {toSmartTitleCase(project?.name)}
          </strong>
        </div>

        <div>
          <span>Selection Method</span>
          <strong>Manual</strong>
        </div>

        <div>
          <span>Target Level</span>
          <strong>{getLevelLabel(targetLevel)}</strong>
        </div>

        <div>
          <span>Selected Locations</span>
          <strong>{formatNumber(selectedCount)}</strong>
        </div>
      </div>

      <Alert
        type="info"
        showIcon
        title="Candidate areas will be added to this scenario."
        description="Lots, milestones, activities and cost estimates will be configured separately."
      />
    </div>
  );

  const footer = (
    <div className="rea-manual-modal__footer">
      <div className="rea-manual-modal__selection-count">
        <CheckCircleFilled />
        <strong>{formatNumber(selectedCount)}</strong>
        locations selected
      </div>

      <div className="rea-manual-modal__footer-actions">
        <Button onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>

        {step > 0 && (
          <Button
            icon={<LeftOutlined />}
            onClick={() => setStep((previous) => previous - 1)}
            disabled={submitting}
          >
            Previous
          </Button>
        )}

        {step < 2 ? (
          <Button
            type="primary"
            icon={<RightOutlined />}
            iconPlacement="end"
            disabled={selectedCount === 0 || submitting || scenarioLoading}
            onClick={() => setStep((previous) => previous + 1)}
          >
            {step === 0 ? "Next: Review Selection" : "Next: Confirm"}
          </Button>
        ) : (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            loading={submitting}
            disabled={!selectedCount || !scenario || scenarioLoading}
            onClick={handleSubmit}
          >
            Add Candidate Areas
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onCancel={() => {
          if (!submitting) {
            onCancel?.();
          }
        }}
        footer={footer}
        width="min(1800px, 96vw)"
        centered
        destroyOnHidden
        mask={{ closable: false }}
        keyboard={!submitting}
        closable={!submitting}
        className="rea-manual-modal"
        title={
          <div className="rea-manual-modal__custom-header">
            <ScenarioInformation
              scenario={scenario}
              project={project}
              loading={scenarioLoading}
            />
          </div>
        }
      >
        {scenarioError && (
          <Alert
            type="error"
            showIcon
            title={scenarioError}
            action={
              <Button size="small" onClick={fetchScenario}>
                Retry
              </Button>
            }
            style={{ marginTop: 12 }}
          />
        )}

        <div
          className="rea-manual-modal__stepper"
          aria-label="Manual candidate selection progress"
        >
          {MANUAL_STEP_ITEMS.map((item, index) => {
            const active = index === step;
            const completed = index < step;
            const StepIcon = item.icon;
            return (
              <div
                key={item.title}
                className={[
                  "rea-manual-modal__step",
                  active && "is-active",
                  completed && "is-completed",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-current={active ? "step" : undefined}
              >
                <div className="rea-manual-modal__step-icon">
                  {completed ? <CheckOutlined /> : <StepIcon />}
                </div>
                <div className="rea-manual-modal__step-content">
                  <span className="rea-manual-modal__step-number">
                    STEP {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="rea-manual-modal__step-title">
                    {item.title}
                  </span>
                  <span className="rea-manual-modal__step-description">
                    {item.description}
                  </span>
                </div>
                {index < MANUAL_STEP_ITEMS.length - 1 && (
                  <div
                    className="rea-manual-modal__step-connector"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="rea-manual-modal__content">
          {step === 0 && renderSelectionStep()}

          {step === 1 && renderReviewStep()}

          {step === 2 && renderConfirmationStep()}
        </div>
      </Modal>
    </>
  );
};
