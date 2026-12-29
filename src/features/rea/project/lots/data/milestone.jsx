"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Alert, Button, Empty, Input, Select, Table, Tooltip } from "antd";

import {
  ApartmentOutlined,
  DownOutlined,
  RightOutlined,
  ReloadOutlined,
  SearchOutlined,
  ExpandOutlined,
  ShrinkOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";

import { loadLotMilestones } from "@/services/planningService";

import "@/styles/digital/project/lotmilestones.scss";

const EMPTY_ARRAY = [];

const PAGE_SIZE_OPTIONS = [
  { value: 10, label: "10 / page" },
  { value: 20, label: "20 / page" },
  { value: 50, label: "50 / page" },
  { value: 100, label: "100 / page" },
];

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

function CostValue({ value, currency, source }) {
  const content = (
    <span className="lmil-cost">{formatMoney(value, currency)}</span>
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

function ActivityExpandedTable({ milestone, currency }) {
  const activities = Array.isArray(milestone.activities)
    ? milestone.activities
    : EMPTY_ARRAY;

  const columns = [
    {
      title: "#",
      key: "index",
      width: 48,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Activity",
      dataIndex: "name",
      key: "name",
      width: 220,
      render: (value) => (
        <strong className="lmil-activity-name">{titleCase(value)}</strong>
      ),
    },
    {
      title: "Locations",
      dataIndex: "locations_count",
      key: "locations_count",
      align: "center",
      width: 90,
      render: (value) => formatNumber(value),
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
      width: 110,
      render: (value) => titleCase(value),
    },
    {
      title: "Estimated Cost",
      dataIndex: "estimated_cost",
      key: "estimated_cost",
      align: "right",
      width: 175,
      render: (value) => <CostValue value={value} currency={currency} />,
    },
    {
      title: "Current Cost",
      dataIndex: "current_cost",
      key: "current_cost",
      align: "right",
      width: 175,
      render: (value) => <CostValue value={value} currency={currency} />,
    },
  ];

  return (
    <div className="lmil-expanded">
      <div className="lmil-expanded__header">
        <div className="lmil-expanded__heading">
          <span className="lmil-expanded__icon">
            <ApartmentOutlined />
          </span>

          <div>
            <strong>Milestone Activities</strong>
            <span>{titleCase(milestone.name)}</span>
          </div>
        </div>

        <span className="lmil-expanded__count">
          {formatNumber(activities.length)} Activity Types
        </span>
      </div>

      <Table
        className="lmil-activity-table"
        columns={columns}
        dataSource={activities}
        rowKey="template_id"
        pagination={false}
        size="small"
        scroll={{ x: 1200 }}
        locale={{
          emptyText: "No activities available for this milestone",
        }}
      />

      <div className="lmil-expanded__note">
        <InfoCircleOutlined />
        <span>
          Activity quantities and costs are aggregated across the locations
          assigned to this lot.
        </span>
      </div>
    </div>
  );
}

export const LotMilestonesTab = ({ lotId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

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

    const fetchMilestones = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await loadLotMilestones({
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
          setError("Unable to load milestones. Please try again.");
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchMilestones();

    return () => {
      cancelled = true;
    };
  }, [lotId, page, pageSize, refreshKey]);

  const rows = data?.results || EMPTY_ARRAY;
  const pagination = data?.pagination || {};
  const totals = data?.totals || {};

  const currency = data?.lot?.currency || "TZS";

  const currentPage = pagination.page || page;
  const currentPageSize = pagination.page_size || pageSize;
  const totalCount = pagination.count || 0;
  const totalPages = pagination.total_pages || 1;

  const filteredRows = useMemo(() => {
    if (!search) return rows;

    const query = search.toLowerCase();

    return rows.filter((milestone) => {
      const milestoneMatch = String(milestone.name || "")
        .toLowerCase()
        .includes(query);

      const activityMatch = (milestone.activities || []).some((activity) =>
        String(activity.name || "")
          .toLowerCase()
          .includes(query),
      );

      return milestoneMatch || activityMatch;
    });
  }, [rows, search]);

  const expandableRowKeys = useMemo(
    () =>
      filteredRows
        .filter(
          (item) =>
            Array.isArray(item.activities) && item.activities.length > 0,
        )
        .map((item) => item.template_id),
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
        title: "Milestone",
        dataIndex: "name",
        key: "name",
        width: 220,
        render: (value) => (
          <div className="lmil-milestone">
            <span className="lmil-milestone__icon">
              <ApartmentOutlined />
            </span>

            <strong>{titleCase(value)}</strong>
          </div>
        ),
      },
      {
        title: "Locations",
        dataIndex: "locations_count",
        key: "locations_count",
        align: "center",
        width: 90,
        render: (value) => formatNumber(value),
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
        width: 110,
        render: (value) => titleCase(value),
      },
      {
        title: "Estimated Cost",
        dataIndex: "estimated_cost",
        key: "estimated_cost",
        align: "right",
        width: 175,
        render: (value, record) => (
          <CostValue
            value={value}
            currency={currency}
            source={record.cost_source}
          />
        ),
      },
      {
        title: "Current Cost",
        dataIndex: "current_cost",
        key: "current_cost",
        align: "right",
        width: 175,
        render: (value, record) => (
          <CostValue
            value={value}
            currency={currency}
            source={record.cost_source}
          />
        ),
      },
    ],
    [currentPage, currentPageSize, currency],
  );

  if (!lotId) {
    return (
      <Alert
        type="warning"
        showIcon
        title="Lot is required"
        description="Provide a lotId to load milestones and activities."
      />
    );
  }

  return (
    <div className="lot-milestones">
      <div className="lmil-panel">
        {/* Toolbar */}
        <div className="lmil-toolbar">
          <div className="lmil-toolbar__left">
            <h3>Milestones & Activities</h3>
          </div>

          <div className="lmil-toolbar__right">
            <Input.Search
              className="lmil-search"
              placeholder="Search milestone or activity..."
              prefix={<SearchOutlined />}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onSearch={handleSearch}
              allowClear
            />

            <Tooltip title="Expand all milestones with activities">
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
            className="lmil-error"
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

        {/* Main table */}
        <div className="lmil-table-container">
          <Table
            className="lmil-table"
            columns={columns}
            dataSource={filteredRows}
            rowKey="template_id"
            loading={loading}
            pagination={false}
            size="small"
            scroll={{ x: 1350 }}
            expandable={{
              expandedRowKeys,
              onExpandedRowsChange: (keys) => setExpandedRowKeys(keys),
              expandedRowRender: (record) => (
                <ActivityExpandedTable milestone={record} currency={currency} />
              ),
              rowExpandable: (record) =>
                Array.isArray(record.activities) &&
                record.activities.length > 0,
              expandIcon: ({ expanded, onExpand, record, expandable }) => {
                if (!expandable) return null;

                return (
                  <button
                    type="button"
                    className={`lmil-expand-button ${
                      expanded ? "is-expanded" : ""
                    }`}
                    onClick={(event) => onExpand(record, event)}
                    aria-label={
                      expanded
                        ? "Collapse milestone activities"
                        : "Expand milestone activities"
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
                  description="No milestones found"
                />
              ),
            }}
            summary={() =>
              !loading && !error && !search && rows.length > 0 ? (
                <Table.Summary.Row className="lmil-total-row">
                  <Table.Summary.Cell index={0} colSpan={4}>
                    <strong>Total</strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={4} align="center">
                    <strong>
                      {formatNumber(totals.total_activity_records)}
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={5} colSpan={5}>
                    <span className="lmil-total-costs">
                      <strong>
                        Estimated:{" "}
                        {formatMoney(totals.estimated_cost, currency)}
                      </strong>

                      <strong>
                        Current: {formatMoney(totals.current_cost, currency)}
                      </strong>
                    </span>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              ) : null
            }
          />
        </div>

        {/* Pagination */}
        <div className="lmil-pagination">
          <div className="lmil-pagination__left">
            <span className="lmil-pagination__info">
              Showing {formatNumber(startRecord)}–{formatNumber(endRecord)} of{" "}
              {formatNumber(totalCount)} milestones
            </span>

            <Select
              className="lmil-pagination__size"
              value={pageSize}
              options={PAGE_SIZE_OPTIONS}
              onChange={handlePageSizeChange}
              disabled={loading}
              size="small"
            />
          </div>

          <div className="lmil-pagination__actions">
            <span className="lmil-pagination__page">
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
