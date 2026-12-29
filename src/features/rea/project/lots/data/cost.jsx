"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Alert, Button, Empty, Input, Select, Table, Tag, Tooltip } from "antd";

import {
  EnvironmentOutlined,
  ApartmentOutlined,
  SearchOutlined,
  ReloadOutlined,
  ExpandOutlined,
  ShrinkOutlined,
  DownOutlined,
  RightOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";

import { loadLotCostItem } from "@/services/planningService";

import "@/styles/digital/project/lotcostestimation.scss";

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
    <Tag
      className="lcost-status-tag"
      color={STATUS_COLORS[status] || "default"}
    >
      {titleCase(label || status)}
    </Tag>
  );
}

function CostValue({ value, currency, source }) {
  const content = (
    <span className="lcost-cost">{formatMoney(value, currency)}</span>
  );

  if (!source) return content;

  const sourceLabels = {
    milestone: "Cost calculated from milestone estimates",
    activities: "Cost aggregated from activity estimates",
    mixed: "Cost calculated from milestone and activity estimates",
  };

  return (
    <Tooltip title={sourceLabels[source] || "Cost estimate"}>{content}</Tooltip>
  );
}

function MilestoneExpandedTable({ record, currency }) {
  const milestones = Array.isArray(record.milestones)
    ? record.milestones
    : EMPTY_ARRAY;

  const totals = record.milestone_totals || {};

  const totalEstimated = totals.estimated_cost ?? record.estimated_cost;

  const totalCurrent = totals.current_cost ?? record.current_cost;

  const columns = [
    {
      title: "#",
      key: "index",
      width: 50,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Milestone",
      dataIndex: "name",
      key: "name",
      width: 220,
      render: (value) => (
        <div className="lcost-milestone">
          <span className="lcost-milestone__icon">
            <ApartmentOutlined />
          </span>

          <strong>{titleCase(value)}</strong>
        </div>
      ),
    },
    {
      title: "Planned Qty",
      dataIndex: "planned_quantity",
      key: "planned_quantity",
      align: "right",
      width: 115,
      render: (value) => formatNumber(value, 3),
    },
    {
      title: "Surveyed Qty",
      dataIndex: "surveyed_quantity",
      key: "surveyed_quantity",
      align: "right",
      width: 115,
      render: (value) => formatNumber(value, 3),
    },
    {
      title: "Current Qty",
      dataIndex: "current_quantity",
      key: "current_quantity",
      align: "right",
      width: 115,
      render: (value) => formatNumber(value, 3),
    },
    {
      title: "Unit",
      dataIndex: "unit_of_measure",
      key: "unit_of_measure",
      width: 120,
      render: (value) => titleCase(value),
    },
    {
      title: "Estimated Cost",
      dataIndex: "estimated_cost",
      key: "estimated_cost",
      align: "right",
      width: 185,
      render: (value, milestone) => (
        <CostValue
          value={value}
          currency={currency}
          source={milestone.cost_source}
        />
      ),
    },
    {
      title: "Current Cost",
      dataIndex: "current_cost",
      key: "current_cost",
      align: "right",
      width: 185,
      render: (value, milestone) => (
        <CostValue
          value={value}
          currency={currency}
          source={milestone.cost_source}
        />
      ),
    },
  ];

  return (
    <div className="lcost-expanded">
      <div className="lcost-expanded__header">
        <div className="lcost-expanded__heading">
          <span className="lcost-expanded__icon">
            <ApartmentOutlined />
          </span>

          <div>
            <strong>Location Milestone Costs</strong>
            <span>{titleCase(record.administrative_unit?.name)}</span>
          </div>
        </div>

        <span className="lcost-expanded__count">
          {formatNumber(totals.total_milestones ?? milestones.length)}{" "}
          Milestones
        </span>
      </div>

      <Table
        className="lcost-milestone-table"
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
            <Table.Summary.Row className="lcost-location-total">
              <Table.Summary.Cell index={0} colSpan={6}>
                <strong>
                  Total — {titleCase(record.administrative_unit?.name)}
                </strong>
              </Table.Summary.Cell>

              <Table.Summary.Cell index={6} align="right">
                <strong>{formatMoney(totalEstimated, currency)}</strong>
              </Table.Summary.Cell>

              <Table.Summary.Cell index={7} align="right">
                <strong>{formatMoney(totalCurrent, currency)}</strong>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          ) : null
        }
      />

      <div className="lcost-expanded__note">
        <InfoCircleOutlined />
        <span>
          Costs are resolved from milestone estimates or their associated
          activity estimates. Activities are not displayed in this BoQ.
        </span>
      </div>
    </div>
  );
}

export const LotCostEstimationTab = ({ lotId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [expandedRowKeys, setExpandedRowKeys] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setPage(1);
    setData(null);
    setExpandedRowKeys([]);
    setSearch("");
    setSearchInput("");
  }, [lotId]);

  useEffect(() => {
    if (!lotId) {
      setData(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchCosts = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await loadLotCostItem({
          page,
          page_size: pageSize,
          lot_id: lotId,
        });

        if (!cancelled) {
          setData(response?.data ?? response);
          setExpandedRowKeys([]);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load lot cost estimation:", err);
          setError("Unable to load cost estimation. Please try again.");
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchCosts();

    return () => {
      cancelled = true;
    };
  }, [lotId, page, pageSize, refreshKey]);

  const rows = data?.results || EMPTY_ARRAY;
  const pagination = data?.pagination || {};
  const totals = data?.totals || {};

  const currency = data?.lot?.currency || totals.currency || "TZS";

  const currentPage = pagination.page || page;
  const currentPageSize = pagination.page_size || pageSize;
  const totalCount = pagination.count || 0;
  const totalPages = pagination.total_pages || 1;

  const filteredRows = useMemo(() => {
    if (!search) return rows;

    const query = search.toLowerCase();

    return rows.filter((location) => {
      const unit = location.administrative_unit || {};

      const locationMatch = [unit.name, unit.level, unit.location_display].some(
        (value) =>
          String(value || "")
            .toLowerCase()
            .includes(query),
      );

      const milestoneMatch = (location.milestones || []).some((milestone) =>
        String(milestone.name || "")
          .toLowerCase()
          .includes(query),
      );

      return locationMatch || milestoneMatch;
    });
  }, [rows, search]);

  const expandableRowKeys = useMemo(
    () =>
      filteredRows
        .filter(
          (item) =>
            Array.isArray(item.milestones) && item.milestones.length > 0,
        )
        .map((item) => item.id),
    [filteredRows],
  );

  const handleRefresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
  }, []);

  const handleSearch = useCallback((value) => {
    setSearch(value.trim());
    setExpandedRowKeys([]);
  }, []);

  const handlePageSizeChange = useCallback((value) => {
    setPageSize(value);
    setPage(1);
    setExpandedRowKeys([]);
  }, []);

  const handlePageChange = useCallback((nextPage) => {
    setPage(nextPage);
    setExpandedRowKeys([]);
  }, []);

  const handleExpandAll = useCallback(() => {
    setExpandedRowKeys(expandableRowKeys);
  }, [expandableRowKeys]);

  const handleCollapseAll = useCallback(() => {
    setExpandedRowKeys([]);
  }, []);

  const startRecord =
    totalCount > 0 ? (currentPage - 1) * currentPageSize + 1 : 0;

  const endRecord = Math.min(currentPage * currentPageSize, totalCount);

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
        title: "Location",
        key: "location",
        width: 300,
        render: (_, record) => (
          <div className="lcost-location">
            <span className="lcost-location__icon">
              <EnvironmentOutlined />
            </span>

            <div className="lcost-location__details">
              <strong>{titleCase(record.administrative_unit?.name)}</strong>

              <span>
                {titleCase(record.administrative_unit?.location_display)}
              </span>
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
        title: "Milestones",
        dataIndex: "milestones_count",
        key: "milestones_count",
        align: "center",
        width: 110,
        render: (value) => formatNumber(value),
      },
      {
        title: "Estimated Cost",
        dataIndex: "estimated_cost",
        key: "estimated_cost",
        align: "right",
        width: 190,
        render: (value) => <CostValue value={value} currency={currency} />,
      },
      {
        title: "Current Cost",
        dataIndex: "current_cost",
        key: "current_cost",
        align: "right",
        width: 190,
        render: (value) => <CostValue value={value} currency={currency} />,
      },
    ],
    [currentPage, currentPageSize, currency],
  );

  if (!lotId) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Lot is required"
        description="Provide a lotId to load the cost estimation."
      />
    );
  }

  return (
    <div className="lot-cost-estimation">
      <div className="lcost-panel">
        {/* Toolbar */}
        <div className="lcost-toolbar">
          <div className="lcost-toolbar__left">
            <div>
              <h3>Cost Items (BoQ)</h3>
              <p>Bill of Quantities by location and milestone</p>
            </div>
          </div>

          <div className="lcost-toolbar__right">
            <Input.Search
              className="lcost-search"
              placeholder="Search location or milestone..."
              prefix={<SearchOutlined />}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onSearch={handleSearch}
              allowClear
            />

            <Tooltip title="Expand all locations with milestones">
              <Button
                icon={<ExpandOutlined />}
                onClick={handleExpandAll}
                disabled={expandableRowKeys.length === 0}
              >
                Expand All
              </Button>
            </Tooltip>

            <Button
              icon={<ShrinkOutlined />}
              onClick={handleCollapseAll}
              disabled={expandedRowKeys.length === 0}
            >
              Collapse All
            </Button>

            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefresh}
              loading={loading}
            >
              Refresh
            </Button>
          </div>
        </div>

        {error && (
          <Alert
            className="lcost-error"
            type="error"
            showIcon
            message={error}
            action={
              <Button size="small" onClick={handleRefresh}>
                Retry
              </Button>
            }
          />
        )}

        {/* Location table */}
        <div className="lcost-table-container">
          <Table
            className="lcost-table"
            columns={columns}
            dataSource={filteredRows}
            rowKey="id"
            loading={loading}
            pagination={false}
            size="small"
            scroll={{ x: 1100 }}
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
                    className={`lcost-expand-button ${
                      expanded ? "is-expanded" : ""
                    }`}
                    onClick={(event) => onExpand(record, event)}
                    aria-label={
                      expanded
                        ? "Collapse location milestones"
                        : "Expand location milestones"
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
                  description="No cost estimation records found"
                />
              ),
            }}
            summary={() =>
              !loading && !error && !search && rows.length > 0 ? (
                <Table.Summary.Row className="lcost-lot-total">
                  <Table.Summary.Cell index={0} colSpan={5}>
                    <strong>
                      Lot Total — {formatNumber(totals.total_locations)}{" "}
                      Locations
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={4} align="center">
                    <strong>{formatNumber(totals.total_milestones)}</strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={5} align="right">
                    <strong>
                      {formatMoney(totals.estimated_cost, currency)}
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={6} align="right">
                    <strong>
                      {formatMoney(totals.current_cost, currency)}
                    </strong>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              ) : null
            }
          />
        </div>

        {/* Pagination */}
        <div className="lcost-pagination">
          <div className="lcost-pagination__left">
            <span className="lcost-pagination__info">
              Showing {formatNumber(startRecord)}–{formatNumber(endRecord)} of{" "}
              {formatNumber(totalCount)} locations
            </span>

            <Select
              className="lcost-pagination__size"
              value={pageSize}
              options={PAGE_SIZE_OPTIONS}
              onChange={handlePageSizeChange}
              disabled={loading}
              size="small"
            />
          </div>

          <div className="lcost-pagination__actions">
            <span className="lcost-pagination__page">
              Page {formatNumber(currentPage)} of {formatNumber(totalPages)}
            </span>

            <Button
              disabled={currentPage <= 1 || loading}
              onClick={() => handlePageChange(currentPage - 1)}
            >
              Previous
            </Button>

            <Button
              disabled={currentPage >= totalPages || loading}
              onClick={() => handlePageChange(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
