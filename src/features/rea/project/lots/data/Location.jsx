"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Alert, Button, Empty, Input, Select, Table, Tag, Tooltip } from "antd";

import {
  EnvironmentOutlined,
  UnorderedListOutlined,
  SearchOutlined,
  ReloadOutlined,
  DownOutlined,
  RightOutlined,
  ApartmentOutlined,
  InfoCircleOutlined,
  LeftOutlined,
} from "@ant-design/icons";

import {
  loadLotLocations,
  loadLotLocationsByUrl,
} from "@/services/planningService";

import "@/styles/digital/project/lotlocations.scss";

const EMPTY_ARRAY = [];

const PAGE_SIZE_OPTIONS = [
  { value: 10, label: "10 / page" },
  { value: 20, label: "20 / page" },
  { value: 50, label: "50 / page" },
  { value: 100, label: "100 / page" },
];

const STATUS_COLORS = {
  planned: "gold",
  active: "green",
  completed: "blue",
};

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function formatNumber(value, digits = 0) {
  return new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(toNumber(value));
}

function formatMoney(value, currency = "TZS") {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return `${currency} ${formatNumber(value, 2)}`;
}

function titleCase(value) {
  if (!value) return "—";

  return String(value)
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function StatusTag({ status, label }) {
  return (
    <Tag color={STATUS_COLORS[status] || "default"} className="ploc-status-tag">
      {titleCase(label || status)}
    </Tag>
  );
}

function MilestoneExpandedTable({ record, currency }) {
  const milestones = record.milestones || EMPTY_ARRAY;
  const totals = record.milestone_totals || {};

  const totalActivities =
    totals.total_activities ??
    milestones.reduce((sum, item) => sum + toNumber(item.activities_count), 0);

  const totalEstimated =
    totals.estimated_cost ??
    milestones.reduce((sum, item) => sum + toNumber(item.estimated_cost), 0);

  const totalCurrent =
    totals.current_cost ??
    milestones.reduce((sum, item) => sum + toNumber(item.current_cost), 0);

  const columns = [
    {
      title: "#",
      key: "index",
      width: 45,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Milestone",
      dataIndex: "name",
      key: "name",
      width: 190,
      render: (value) => (
        <strong className="ploc-milestone-name">{titleCase(value)}</strong>
      ),
    },
    {
      title: "Planned Qty",
      dataIndex: "planned_quantity",
      key: "planned_quantity",
      align: "right",
      width: 110,
      render: (value) => formatNumber(value, 3),
    },
    {
      title: "Surveyed Qty",
      dataIndex: "surveyed_quantity",
      key: "surveyed_quantity",
      align: "right",
      width: 110,
      render: (value) => formatNumber(value, 3),
    },
    {
      title: "Current Qty",
      dataIndex: "current_quantity",
      key: "current_quantity",
      align: "right",
      width: 110,
      render: (value) => formatNumber(value, 3),
    },
    {
      title: "Unit",
      dataIndex: "unit_of_measure",
      key: "unit_of_measure",
      width: 105,
      render: (value) => titleCase(value),
    },
    {
      title: "Activities",
      dataIndex: "activities_count",
      key: "activities_count",
      align: "center",
      width: 90,
      render: (value) => formatNumber(value),
    },
    {
      title: "Estimated Cost",
      dataIndex: "estimated_cost",
      key: "estimated_cost",
      align: "right",
      width: 175,
      render: (value, item) => (
        <Tooltip
          title={
            item.cost_source === "activities"
              ? "Cost aggregated from milestone activities"
              : "Direct milestone cost"
          }
        >
          <span className="ploc-cost">{formatMoney(value, currency)}</span>
        </Tooltip>
      ),
    },
    {
      title: "Current Cost",
      dataIndex: "current_cost",
      key: "current_cost",
      align: "right",
      width: 175,
      render: (value, item) => (
        <Tooltip
          title={
            item.cost_source === "activities"
              ? "Cost aggregated from milestone activities"
              : "Direct milestone cost"
          }
        >
          <span className="ploc-cost">{formatMoney(value, currency)}</span>
        </Tooltip>
      ),
    },
  ];

  return (
    <div className="ploc-expanded">
      <div className="ploc-expanded__header">
        <div className="ploc-expanded__heading">
          <span className="ploc-expanded__icon">
            <ApartmentOutlined />
          </span>

          <div>
            <strong>Location Milestones</strong>
            <span>{titleCase(record.administrative_unit?.name)}</span>
          </div>
        </div>

        <span className="ploc-expanded__count">
          {formatNumber(totals.total_milestones ?? milestones.length)}{" "}
          Milestones
        </span>
      </div>

      <Table
        className="ploc-milestone-table"
        columns={columns}
        dataSource={milestones}
        rowKey="id"
        pagination={false}
        size="small"
        scroll={{ x: 1100 }}
        locale={{
          emptyText: "No milestones available",
        }}
        summary={() =>
          milestones.length > 0 ? (
            <Table.Summary.Row className="ploc-milestone-total">
              <Table.Summary.Cell index={0} colSpan={6}>
                <strong>Total</strong>
              </Table.Summary.Cell>

              <Table.Summary.Cell index={6} align="center">
                <strong>{formatNumber(totalActivities)}</strong>
              </Table.Summary.Cell>

              <Table.Summary.Cell index={7} align="right">
                <strong>{formatMoney(totalEstimated, currency)}</strong>
              </Table.Summary.Cell>

              <Table.Summary.Cell index={8} align="right">
                <strong>{formatMoney(totalCurrent, currency)}</strong>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          ) : null
        }
      />

      <div className="ploc-expanded__note">
        <InfoCircleOutlined />
        <span>
          Milestone costs include activity costs when a milestone does not have
          a direct cost estimate.
        </span>
      </div>
    </div>
  );
}

export const ProjectLocationsTab = ({ projectId, lotId }) => {
  const [activeView, setActiveView] = useState("list");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // Null means initial endpoint; otherwise use the backend URL.
  const [paginationUrl, setPaginationUrl] = useState(null);

  const [expandedRowKeys, setExpandedRowKeys] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const hasProject = Boolean(projectId);
  const hasLot = Boolean(lotId);
  const validContext = hasProject !== hasLot;

  const contextKey = hasProject
    ? `project:${projectId}`
    : hasLot
      ? `lot:${lotId}`
      : "invalid";

  // Reset pagination and search when switching project or lot.
  useEffect(() => {
    setPaginationUrl(null);
    setSearch("");
    setSearchInput("");
    setExpandedRowKeys([]);
    setData(null);
  }, [contextKey]);

  useEffect(() => {
    if (!validContext) {
      setData(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchLocations = async () => {
      setLoading(true);
      setError("");

      try {
        let response;

        if (paginationUrl) {
          response = await loadLotLocationsByUrl(paginationUrl);
        } else {
          response = await loadLotLocations({
            page_size: pageSize,
            ...(hasProject ? { project_id: projectId } : { lot_id: lotId }),
            search,
          });
        }

        if (!cancelled) {
          setData(response?.data ?? response);
          setExpandedRowKeys([]);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load locations:", err);

          setError("Unable to load locations. Please try again.");

          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchLocations();

    return () => {
      cancelled = true;
    };
  }, [
    validContext,
    hasProject,
    projectId,
    lotId,
    pageSize,
    search,
    paginationUrl,
    refreshKey,
  ]);

  const handleRefresh = useCallback(() => {
    setExpandedRowKeys([]);
    setRefreshKey((previous) => previous + 1);
  }, []);

  const handleSearch = useCallback((value) => {
    const nextSearch = value.trim();

    setSearchInput(value);
    setSearch(nextSearch);
    setPaginationUrl(null);
    setExpandedRowKeys([]);
  }, []);

  const handlePageSizeChange = useCallback((value) => {
    setPageSize(value);
    setPaginationUrl(null);
    setExpandedRowKeys([]);
  }, []);

  const handleNextPage = useCallback(() => {
    if (!data?.pagination?.next || loading) return;

    setPaginationUrl(data.pagination.next);
    setExpandedRowKeys([]);
  }, [data, loading]);

  const handlePreviousPage = useCallback(() => {
    if (!data?.pagination?.previous || loading) return;

    setPaginationUrl(data.pagination.previous);
    setExpandedRowKeys([]);
  }, [data, loading]);

  const rows = data?.results || EMPTY_ARRAY;
  const pagination = data?.pagination || {};

  const currentPage = pagination.page || 1;
  const currentPageSize = pagination.page_size || pageSize;
  const totalCount = pagination.count || 0;
  const totalPages = pagination.total_pages || 1;

  const startRecord =
    totalCount > 0 ? (currentPage - 1) * currentPageSize + 1 : 0;

  const endRecord = Math.min(currentPage * currentPageSize, totalCount);

  const currency = data?.lot?.currency || "TZS";

  const columns = useMemo(
    () => [
      {
        title: "#",
        key: "index",
        width: 55,
        render: (_, __, index) =>
          (currentPage - 1) * currentPageSize + index + 1,
      },
      {
        title: "Location Name",
        key: "name",
        width: 260,
        render: (_, record) => (
          <div className="ploc-location">
            <div className="ploc-location__icon">
              <EnvironmentOutlined />
            </div>

            <div className="ploc-location__details">
              <strong>{titleCase(record.administrative_unit?.name)}</strong>

              <span>{record.administrative_unit?.location_display || "—"}</span>
            </div>
          </div>
        ),
      },
      {
        title: "Level",
        key: "level",
        width: 105,
        render: (_, record) => titleCase(record.administrative_unit?.level),
      },
      {
        title: "Status",
        key: "status",
        width: 110,
        render: (_, record) => (
          <StatusTag status={record.status} label={record.status_label} />
        ),
      },
      {
        title: "Scope",
        dataIndex: "scope_status",
        key: "scope_status",
        width: 105,
        render: (value) => (
          <Tag color={value === "active" ? "green" : "default"}>
            {titleCase(value)}
          </Tag>
        ),
      },
      {
        title: "Milestones",
        dataIndex: "milestones_count",
        key: "milestones_count",
        align: "center",
        width: 105,
        render: (value) => formatNumber(value),
      },
      {
        title: "Activities",
        dataIndex: "activities_count",
        key: "activities_count",
        align: "center",
        width: 100,
        render: (value) => formatNumber(value),
      },
      {
        title: "Estimated Cost",
        dataIndex: "estimated_cost",
        key: "estimated_cost",
        align: "right",
        width: 175,
        render: (value) => (
          <span className="ploc-cost">{formatMoney(value, currency)}</span>
        ),
      },
      {
        title: "Current Cost",
        dataIndex: "current_cost",
        key: "current_cost",
        align: "right",
        width: 175,
        render: (value) => (
          <span className="ploc-cost">{formatMoney(value, currency)}</span>
        ),
      },
    ],
    [currentPage, currentPageSize, currency],
  );

  if (!validContext) {
    return (
      <Alert
        type="warning"
        showIcon
        title="Invalid locations context"
        description="Provide either projectId or lotId, but not both."
      />
    );
  }

  return (
    <div className="project-locations">
      {/* View tabs */}
      <div className="ploc-tabs">
        <button
          type="button"
          className={`ploc-tabs__item ${
            activeView === "list" ? "is-active" : ""
          }`}
          onClick={() => setActiveView("list")}
        >
          <UnorderedListOutlined />
          <span>List View</span>
        </button>

        <button
          type="button"
          className={`ploc-tabs__item ${
            activeView === "map" ? "is-active" : ""
          }`}
          onClick={() => setActiveView("map")}
        >
          <EnvironmentOutlined />
          <span>Map View</span>
        </button>
      </div>

      {activeView === "list" ? (
        <div className="ploc-panel">
          {/* Toolbar */}
          <div className="ploc-toolbar">
            <div className="ploc-toolbar__left">
              <div className="ploc-toolbar__title">
                <h3>Locations</h3>

                <span>{formatNumber(totalCount)} locations</span>
              </div>
            </div>

            <div className="ploc-toolbar__right">
              <Input.Search
                className="ploc-search"
                placeholder="Search locations..."
                prefix={<SearchOutlined />}
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onSearch={handleSearch}
                allowClear
                enterButton={false}
              />

              <Button
                icon={<ReloadOutlined />}
                onClick={handleRefresh}
                loading={loading}
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <Alert
              className="ploc-error"
              type="error"
              showIcon
              title={error}
              action={
                <Button size="small" onClick={handleRefresh}>
                  Retry
                </Button>
              }
            />
          )}

          {/* Table */}
          <div className="ploc-table-container">
            <Table
              className="ploc-table"
              columns={columns}
              dataSource={rows}
              rowKey="id"
              loading={loading}
              pagination={false}
              size="small"
              scroll={{ x: 1200 }}
              expandable={{
                expandedRowKeys,
                onExpandedRowsChange: (keys) => setExpandedRowKeys(keys),
                expandedRowRender: (record) => (
                  <MilestoneExpandedTable record={record} currency={currency} />
                ),
                rowExpandable: (record) =>
                  Array.isArray(record.milestones) &&
                  record.milestones.length > 0,
                expandIcon: ({ expanded, onExpand, record, expandable }) => {
                  if (!expandable) return null;

                  return (
                    <button
                      type="button"
                      className={`ploc-expand-button ${
                        expanded ? "is-expanded" : ""
                      }`}
                      onClick={(event) => onExpand(record, event)}
                      aria-label={
                        expanded ? "Collapse milestones" : "Expand milestones"
                      }
                      aria-expanded={expanded}
                    >
                      {expanded ? <DownOutlined /> : <RightOutlined />}
                    </button>
                  );
                },
              }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No locations found"
                  />
                ),
              }}
            />
          </div>

          {/* Backend URL pagination */}
          <div className="ploc-pagination">
            <div className="ploc-pagination__left">
              <span className="ploc-pagination__info">
                Showing {formatNumber(startRecord)}–{formatNumber(endRecord)} of{" "}
                {formatNumber(totalCount)} locations
              </span>

              <Select
                className="ploc-pagination__size"
                value={pageSize}
                options={PAGE_SIZE_OPTIONS}
                onChange={handlePageSizeChange}
                disabled={loading}
                size="small"
              />
            </div>

            <div className="ploc-pagination__actions">
              <span className="ploc-pagination__page">
                Page {formatNumber(currentPage)} of {formatNumber(totalPages)}
              </span>

              <Button
                icon={<LeftOutlined />}
                disabled={!pagination.previous || loading}
                onClick={handlePreviousPage}
              >
                Previous
              </Button>

              <Button
                disabled={!pagination.next || loading}
                onClick={handleNextPage}
              >
                Next <RightOutlined />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="ploc-map-empty">
          <div className="ploc-map-empty__icon">
            <EnvironmentOutlined />
          </div>

          <h3>Locations Map</h3>

          <p>Map visualization will be available here.</p>
        </div>
      )}
    </div>
  );
};
