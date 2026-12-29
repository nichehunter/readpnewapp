"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Select,
  Skeleton,
  Switch,
  Tag,
  Tooltip,
} from "antd";
import {
  ApartmentOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  FileDoneOutlined,
  FileSearchOutlined,
  InfoCircleOutlined,
  OrderedListOutlined,
  ProfileOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  UnorderedListOutlined,
  WarningOutlined,
} from "@ant-design/icons";

import {
  loadContractLocations,
  loadContractWorkScopes,
} from "@/services/contractorService";

import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/contractworkscope.scss";

// ============================================================
// Status configuration
// ============================================================

const STATUS_CONFIG = {
  draft: {
    color: "default",
    label: "Draft",
  },
  planned: {
    color: "default",
    label: "Planned",
  },
  approved: {
    color: "success",
    label: "Approved",
  },
  active: {
    color: "success",
    label: "Active",
  },
  ongoing: {
    color: "processing",
    label: "Ongoing",
  },
  in_progress: {
    color: "processing",
    label: "In Progress",
  },
  completed: {
    color: "cyan",
    label: "Completed",
  },
  suspended: {
    color: "warning",
    label: "Suspended",
  },
  cancelled: {
    color: "error",
    label: "Cancelled",
  },
  terminated: {
    color: "error",
    label: "Terminated",
  },
  closed: {
    color: "default",
    label: "Closed",
  },
};

// ============================================================
// Helpers
// ============================================================

const formatText = (value) => (value ? toSmartTitleCase(String(value)) : "—");

const formatReference = (value) => (value ? toUpperCase(String(value)) : "—");

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return "—";
  }

  return new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(numericValue);
};

const formatUnit = (value) => {
  if (!value) return "—";

  const units = {
    kilometer: "km",
    kilometre: "km",
    kilometers: "km",
    kilometres: "km",
    km: "km",
    meter: "m",
    metre: "m",
    meters: "m",
    metres: "m",
    number: "No.",
    numbers: "No.",
    piece: "Pcs",
    pieces: "Pcs",
    pcs: "Pcs",
    each: "Ea",
    ea: "Ea",
    connection: "Conn.",
    connections: "Conn.",
    kilogram: "kg",
    kilograms: "kg",
    lump_sum: "LS",
    "lump sum": "LS",
  };

  return units[String(value).toLowerCase()] || value;
};

const getErrorMessage = (error, fallback) => {
  const data = error?.response?.data;

  if (typeof data === "string") {
    return data;
  }

  if (data?.detail || data?.error || data?.message) {
    return String(data.detail || data.error || data.message);
  }

  if (data && typeof data === "object") {
    const firstError = Object.values(data)[0];

    if (Array.isArray(firstError)) {
      return String(firstError[0]);
    }
  }

  return error?.message || fallback;
};

// ============================================================
// Status tag
// ============================================================

const ScopeStatus = ({ status }) => {
  const config = STATUS_CONFIG[status] || {
    color: "default",
    label: formatText(status),
  };

  return (
    <Tag color={config.color} className="contractor-work-scope__status">
      {config.label}
    </Tag>
  );
};

// ============================================================
// Summary card
// ============================================================

const SummaryCard = ({
  icon,
  label,
  value,
  variant = "default",
  description,
}) => {
  return (
    <div className={`contractor-work-scope__summary-card is-${variant}`}>
      <div className="contractor-work-scope__summary-icon">{icon}</div>

      <div className="contractor-work-scope__summary-content">
        <span className="contractor-work-scope__summary-label">{label}</span>

        <strong className="contractor-work-scope__summary-value">
          {formatQuantity(value)}
        </strong>

        {description && (
          <span className="contractor-work-scope__summary-description">
            {description}
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================
// BOQ quantity
// ============================================================

const BoqQuantity = ({ item }) => {
  const rows = Array.isArray(item.boq_rows) ? item.boq_rows : [];

  if (!item.has_boq) {
    return (
      <Tooltip title="This work item is not included in the approved BOQ">
        <span className="contractor-work-scope__missing-boq">
          <WarningOutlined />
          <span>—</span>
        </span>
      </Tooltip>
    );
  }

  const hasMultipleRows = rows.length > 1;

  const tooltipContent = rows.length ? (
    <div className="contractor-work-scope__boq-tooltip">
      {rows.map((row) => (
        <div key={row.id} className="contractor-work-scope__boq-tooltip-item">
          <strong>{formatReference(row.item_number)}</strong>

          <span>{formatText(row.description)}</span>

          <span>
            Quantity: {formatQuantity(row.quantity)} {formatUnit(row.unit)}
          </span>
        </div>
      ))}
    </div>
  ) : (
    "Approved BOQ quantity"
  );

  return (
    <Tooltip title={tooltipContent}>
      <span className="contractor-work-scope__boq-value">
        {hasMultipleRows ? (
          <>
            <span>{rows.length} items</span>
            <InfoCircleOutlined />
          </>
        ) : (
          <>
            <span>{formatQuantity(item.boq_quantity)}</span>
            <InfoCircleOutlined />
          </>
        )}
      </span>
    </Tooltip>
  );
};

// ============================================================
// Quantity cell
// ============================================================

const QuantityCell = ({ value, variant = "default" }) => {
  const isMissing = value === null || value === undefined || value === "";

  const isZero =
    !isMissing && Number.isFinite(Number(value)) && Number(value) === 0;

  return (
    <td
      className={[
        "contractor-work-scope__numeric",
        `is-${variant}`,
        isZero ? "is-zero" : "",
        isMissing ? "is-missing" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {formatQuantity(value)}
    </td>
  );
};

// ============================================================
// Work scope table row
// ============================================================

const WorkScopeRow = ({ item, index, isActivity = false, showPlanned }) => {
  return (
    <tr
      className={[
        "contractor-work-scope__item-row",
        isActivity ? "is-activity" : "is-milestone",
      ].join(" ")}
    >
      <td className="contractor-work-scope__serial">{index}</td>

      <td>
        <div className="contractor-work-scope__item-description">
          {isActivity ? (
            <span className="contractor-work-scope__activity-indent" />
          ) : (
            <span className="contractor-work-scope__milestone-dot" />
          )}

          <div className="contractor-work-scope__item-identity">
            <span className="contractor-work-scope__item-name">
              {formatText(item.name)}
            </span>

            {!isActivity && (
              <span className="contractor-work-scope__item-type">
                Milestone based
              </span>
            )}
          </div>
        </div>
      </td>

      <td className="contractor-work-scope__unit">
        <Tooltip title={formatText(item.unit)}>{formatUnit(item.unit)}</Tooltip>
      </td>

      {showPlanned && (
        <QuantityCell value={item.planned_quantity} variant="planned" />
      )}

      <QuantityCell value={item.current_quantity} variant="current" />

      <QuantityCell value={item.surveyed_quantity} variant="surveyed" />

      <td className="contractor-work-scope__numeric is-boq">
        <BoqQuantity item={item} />
      </td>

      <QuantityCell value={item.completed_quantity} variant="completed" />
    </tr>
  );
};

// ============================================================
// Work scope table
// ============================================================

const WorkScopeTable = ({ milestones, showPlanned }) => {
  const columnCount = showPlanned ? 8 : 7;

  const tableRows = useMemo(() => {
    let itemIndex = 0;

    return milestones.flatMap((milestone) => {
      const items = Array.isArray(milestone.items) ? milestone.items : [];

      const isActivity = milestone.costing_type === "activity";

      const rows = [];

      // Activity-based milestones become section headings.
      if (isActivity) {
        rows.push({
          key: `section-${milestone.id}`,
          type: "section",
          milestone,
          totalItems: items.length,
        });
      }

      // Milestone-based items appear directly as table rows.
      items.forEach((item) => {
        itemIndex += 1;

        rows.push({
          key: `${item.source_type}-${item.id}`,
          type: "item",
          item,
          index: itemIndex,
          isActivity,
        });
      });

      if (isActivity && items.length === 0) {
        rows.push({
          key: `empty-${milestone.id}`,
          type: "empty",
        });
      }

      return rows;
    });
  }, [milestones]);

  if (!tableRows.length) {
    return (
      <div className="contractor-work-scope__empty">
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No work scope items found for this location"
        />
      </div>
    );
  }

  return (
    <div className="contractor-work-scope__table-scroll">
      <table className="contractor-work-scope__table">
        <colgroup>
          <col style={{ width: 55 }} />
          <col style={{ minWidth: 250 }} />
          <col style={{ width: 85 }} />

          {showPlanned && <col style={{ width: 115 }} />}

          <col style={{ width: 115 }} />
          <col style={{ width: 115 }} />
          <col style={{ width: 115 }} />
          <col style={{ width: 115 }} />
        </colgroup>

        <thead>
          <tr>
            <th className="contractor-work-scope__serial">#</th>

            <th>Work Description</th>

            <th className="contractor-work-scope__unit">Unit</th>

            {showPlanned && (
              <th className="contractor-work-scope__numeric">
                <Tooltip title="Original planned quantity">Planned</Tooltip>
              </th>
            )}

            <th className="contractor-work-scope__numeric">
              <Tooltip title="Current physical scope quantity">Current</Tooltip>
            </th>

            <th className="contractor-work-scope__numeric">
              <Tooltip title="Quantity recorded during survey">
                Surveyed
              </Tooltip>
            </th>

            <th className="contractor-work-scope__numeric is-boq">
              <Tooltip title="Quantity in the approved contract BOQ">
                BOQ
              </Tooltip>
            </th>

            <th className="contractor-work-scope__numeric is-completed">
              <Tooltip title="Completed quantity">Done</Tooltip>
            </th>
          </tr>
        </thead>

        <tbody>
          {tableRows.map((row) => {
            if (row.type === "section") {
              return (
                <tr
                  key={row.key}
                  className="contractor-work-scope__section-row"
                >
                  <td colSpan={columnCount}>
                    <div className="contractor-work-scope__section-content">
                      <div className="contractor-work-scope__section-name">
                        <ApartmentOutlined />

                        <strong>{formatText(row.milestone.name)}</strong>
                      </div>

                      <span className="contractor-work-scope__section-count">
                        {row.totalItems}{" "}
                        {row.totalItems === 1 ? "activity" : "activities"}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            }

            if (row.type === "empty") {
              return (
                <tr key={row.key}>
                  <td
                    colSpan={columnCount}
                    className="contractor-work-scope__empty-row"
                  >
                    No activities assigned to this milestone.
                  </td>
                </tr>
              );
            }

            return (
              <WorkScopeRow
                key={row.key}
                item={row.item}
                index={row.index}
                isActivity={row.isActivity}
                showPlanned={showPlanned}
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

// ============================================================
// Approved BOQ information
// ============================================================

const BoqInformation = ({ boq }) => {
  if (!boq) {
    return (
      <Alert
        type="warning"
        showIcon
        title="Approved BOQ not available"
        description="Contractual quantities will be available once the contract BOQ has been approved."
      />
    );
  }

  return (
    <div className="contractor-work-scope__boq-information">
      <div className="contractor-work-scope__boq-icon">
        <SafetyCertificateOutlined />
      </div>

      <div className="contractor-work-scope__boq-identity">
        <span>Approved Contract BOQ</span>

        <strong>{formatReference(boq.reference_number)}</strong>
      </div>

      <div className="contractor-work-scope__boq-meta">
        <Tag>Version {boq.version ?? 1}</Tag>

        <ScopeStatus status={boq.status} />
      </div>
    </div>
  );
};

// ============================================================
// Loading skeleton
// ============================================================

const WorkScopeSkeleton = () => {
  return (
    <div className="contractor-work-scope__loading">
      <div className="contractor-work-scope__summary-grid">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="contractor-work-scope__summary-card">
            <Skeleton active title={false} paragraph={{ rows: 2 }} />
          </div>
        ))}
      </div>

      <div className="contractor-work-scope__panel">
        <Skeleton active title paragraph={{ rows: 7 }} />
      </div>
    </div>
  );
};

// ============================================================
// Main component
// ============================================================

export const ContractWorkScopeTab = ({ contractId }) => {
  const [locations, setLocations] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null);

  const [scope, setScope] = useState(null);

  const [loadingLocations, setLoadingLocations] = useState(false);

  const [loadingScope, setLoadingScope] = useState(false);

  const [locationError, setLocationError] = useState(null);

  const [scopeError, setScopeError] = useState(null);

  const [showPlanned, setShowPlanned] = useState(true);

  const [locationRefresh, setLocationRefresh] = useState(0);

  const [scopeRefresh, setScopeRefresh] = useState(0);

  // ==========================================================
  // Load contract locations
  // ==========================================================

  useEffect(() => {
    if (!contractId) return;

    let cancelled = false;

    const fetchLocations = async () => {
      setLoadingLocations(true);
      setLocationError(null);
      setScope(null);
      setScopeError(null);
      setLocations([]);
      setSelectedLocation(null);

      try {
        const response = await loadContractLocations({
          contractId,
        });

        if (cancelled) return;

        const records = Array.isArray(response)
          ? response
          : response?.results || [];

        setLocations(records);

        // Automatically select the first location.
        setSelectedLocation(records.length ? records[0].id : null);
      } catch (error) {
        if (cancelled) return;

        setLocationError(
          getErrorMessage(error, "Unable to load contract locations."),
        );
      } finally {
        if (!cancelled) {
          setLoadingLocations(false);
        }
      }
    };

    fetchLocations();

    return () => {
      cancelled = true;
    };
  }, [contractId, locationRefresh]);

  // ==========================================================
  // Load selected location work scope
  // ==========================================================

  useEffect(() => {
    if (!contractId || !selectedLocation || loadingLocations) {
      return;
    }

    let cancelled = false;

    const fetchWorkScope = async () => {
      setLoadingScope(true);
      setScopeError(null);
      setScope(null);

      try {
        const response = await loadContractWorkScopes({
          contractId,
          locationId: selectedLocation,
        });

        if (cancelled) return;

        if (!response || !Array.isArray(response.milestones)) {
          throw new Error("Invalid work scope response.");
        }

        setScope(response);
      } catch (error) {
        if (cancelled) return;

        setScopeError(
          getErrorMessage(error, "Unable to load location work scope."),
        );
      } finally {
        if (!cancelled) {
          setLoadingScope(false);
        }
      }
    };

    fetchWorkScope();

    return () => {
      cancelled = true;
    };
  }, [contractId, selectedLocation, loadingLocations, scopeRefresh]);

  // ==========================================================
  // Location options
  // ==========================================================

  const locationOptions = useMemo(
    () =>
      locations.map((location) => ({
        value: location.id,
        label: `${formatText(location.name)} — ${formatText(
          location.administrative_level,
        )}`,
      })),
    [locations],
  );

  const summary = scope?.summary || {};
  const milestones = scope?.milestones || [];

  const isLoading = loadingLocations || loadingScope;

  const hasCurrentScope =
    scope &&
    String(scope.contract?.id) === String(contractId) &&
    String(scope.location?.id) === String(selectedLocation);

  // ==========================================================
  // Actions
  // ==========================================================

  const handleLocationChange = (value) => {
    setScope(null);
    setScopeError(null);
    setSelectedLocation(value || null);
  };

  const handleRefresh = () => {
    if (locationError || !locations.length) {
      setLocationRefresh((previous) => previous + 1);
      return;
    }

    if (selectedLocation) {
      setScopeRefresh((previous) => previous + 1);
    } else {
      setLocationRefresh((previous) => previous + 1);
    }
  };

  // ==========================================================
  // Render
  // ==========================================================

  return (
    <div className="contractor-work-scope">
      {/* Header */}

      <div className="contractor-work-scope__header">
        <div className="contractor-work-scope__header-identity">
          <div className="contractor-work-scope__header-icon">
            <ProfileOutlined />
          </div>

          <div>
            <h2>Contract Work Scope</h2>

            <p>
              View assigned milestones, activities and work quantities for each
              contract location.
            </p>
          </div>
        </div>

        <Tooltip title="Refresh work scope">
          <Button
            icon={<ReloadOutlined />}
            loading={isLoading}
            disabled={!contractId}
            onClick={handleRefresh}
            className="contractor-work-scope__refresh"
          >
            Refresh
          </Button>
        </Tooltip>
      </div>

      {/* Location selector */}

      <div className="contractor-work-scope__selector-panel">
        <div className="contractor-work-scope__selector-content">
          <div className="contractor-work-scope__selector-heading">
            <EnvironmentOutlined />

            <div>
              <h3>Contract Location</h3>

              <p>Select a location to view its assigned work scope.</p>
            </div>
          </div>

          <div className="contractor-work-scope__selector-field">
            <Select
              aria-label="Select contract location"
              size="large"
              showSearch
              allowClear
              optionFilterProp="label"
              placeholder="Select contract location"
              loading={loadingLocations}
              disabled={loadingLocations || !locations.length}
              options={locationOptions}
              value={selectedLocation ?? undefined}
              onChange={handleLocationChange}
              className="contractor-work-scope__select"
              notFoundContent="No locations found"
            />

            <span className="contractor-work-scope__location-count">
              {locations.length}{" "}
              {locations.length === 1 ? "location" : "locations"} assigned to
              this contract
            </span>
          </div>
        </div>
      </div>

      {/* Location loading error */}

      {locationError && (
        <Alert
          type="error"
          showIcon
          title="Unable to load locations"
          description={locationError}
          action={
            <Button
              size="small"
              onClick={() => setLocationRefresh((previous) => previous + 1)}
            >
              Retry
            </Button>
          }
        />
      )}

      {/* Loading state */}

      {isLoading && <WorkScopeSkeleton />}

      {/* No locations */}

      {!isLoading && !locationError && locations.length === 0 && (
        <div className="contractor-work-scope__empty">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No locations assigned to this contract"
          />
        </div>
      )}

      {/* No selected location */}

      {!isLoading &&
        !locationError &&
        locations.length > 0 &&
        !selectedLocation && (
          <div className="contractor-work-scope__empty">
            <EnvironmentOutlined />

            <h3>Select a contract location</h3>

            <p>
              Choose a location above to view its milestones and activities.
            </p>
          </div>
        )}

      {/* Work scope loading error */}

      {!isLoading && scopeError && (
        <Alert
          type="error"
          showIcon
          title="Unable to load work scope"
          description={scopeError}
          action={
            <Button
              size="small"
              onClick={() => setScopeRefresh((previous) => previous + 1)}
            >
              Retry
            </Button>
          }
        />
      )}

      {/* Selected location content */}

      {!isLoading && hasCurrentScope && (
        <>
          {/* Summary cards */}

          <div className="contractor-work-scope__summary-grid">
            <SummaryCard
              icon={<ApartmentOutlined />}
              label="Total Milestones"
              value={summary.total_milestones ?? 0}
              description="Assigned milestones"
              variant="green"
            />

            <SummaryCard
              icon={<OrderedListOutlined />}
              label="Work Items"
              value={summary.total_work_items ?? 0}
              description="Milestones and activities"
              variant="blue"
            />

            <SummaryCard
              icon={<FileDoneOutlined />}
              label="Items With BOQ"
              value={summary.items_with_boq ?? 0}
              description="Contractual work items"
              variant="teal"
            />

            <SummaryCard
              icon={<FileSearchOutlined />}
              label="Items Without BOQ"
              value={summary.items_without_boq ?? 0}
              description="Not included in approved BOQ"
              variant={
                Number(summary.items_without_boq) > 0 ? "warning" : "default"
              }
            />
          </div>

          {/* Work scope panel */}

          <div className="contractor-work-scope__panel">
            {/* Selected location identity */}

            <div className="contractor-work-scope__location-header">
              <div className="contractor-work-scope__location-identity">
                <div className="contractor-work-scope__location-icon">
                  <EnvironmentOutlined />
                </div>

                <div>
                  <div className="contractor-work-scope__location-title">
                    <h3>{formatText(scope.location?.name)}</h3>

                    <ScopeStatus status={scope.location?.status} />
                  </div>

                  <div className="contractor-work-scope__location-meta">
                    <span>
                      {formatText(scope.location?.administrative_level)}
                    </span>

                    <span className="contractor-work-scope__meta-dot" />

                    <span>{formatText(scope.lot?.name)}</span>
                  </div>
                </div>
              </div>

              <div className="contractor-work-scope__contract-reference">
                <span>Contract Reference</span>

                <strong>
                  {formatReference(scope.contract?.contract_number)}
                </strong>
              </div>
            </div>

            {/* Table toolbar */}

            <div className="contractor-work-scope__table-toolbar">
              <div className="contractor-work-scope__table-heading">
                <UnorderedListOutlined />

                <div>
                  <h3>Work Scope Details</h3>

                  <p>Physical and contractual work quantities.</p>
                </div>
              </div>

              <div className="contractor-work-scope__table-actions">
                <span>Show planned quantity</span>

                <Switch
                  size="small"
                  checked={showPlanned}
                  onChange={setShowPlanned}
                  aria-label="Show planned quantity"
                />
              </div>
            </div>

            {/* Work scope table */}

            <WorkScopeTable milestones={milestones} showPlanned={showPlanned} />

            {/* Table footer */}

            <div className="contractor-work-scope__table-footer">
              <div className="contractor-work-scope__table-legend">
                <span>
                  <span className="contractor-work-scope__legend-dot is-milestone" />
                  Milestone based
                </span>

                <span>
                  <span className="contractor-work-scope__legend-dot is-activity" />
                  Activity based
                </span>
              </div>

              <span className="contractor-work-scope__table-count">
                {formatQuantity(summary.total_work_items ?? 0)} work items
              </span>
            </div>
          </div>

          {/* Approved BOQ */}

          <BoqInformation boq={scope.boq} />

          {/* Information */}

          <div className="contractor-work-scope__information">
            <InfoCircleOutlined />

            <div>
              <strong>Understanding work quantities</strong>

              <p>
                Planned and current quantities represent the physical project
                scope. Surveyed quantities represent field measurements, while
                BOQ quantities represent approved contractual work. Done
                represents the completed work quantity.
              </p>

              <p>
                Differences between surveyed and BOQ quantities do not
                automatically authorize additional contractual work.
              </p>
            </div>
          </div>

          {Number(summary.items_without_boq) === 0 &&
            Number(summary.total_work_items) > 0 &&
            scope.boq && (
              <div className="contractor-work-scope__coverage">
                <CheckCircleOutlined />
                All listed work items are included in the approved contract BOQ.
              </div>
            )}
        </>
      )}
    </div>
  );
};
