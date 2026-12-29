"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Progress,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  ApartmentOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  ReloadOutlined,
  SearchOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";

import { loadScenarioCost } from "@/services/planningService";
import "@/styles/digital/project/scenariocostboq.scss";

const { Text } = Typography;

const num = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const fmt = (value, digits = 2) =>
  new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(num(value));

const money = (value) => fmt(value);

const titleCase = (value) =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const isNamed = (value) => typeof value === "string" && value.trim().length > 0;

const nameOfItem = (item) => {
  const milestone = isNamed(item.milestone_name)
    ? titleCase(item.milestone_name)
    : "Unnamed milestone";

  if (item.type !== "activity") return milestone;

  const activity = isNamed(item.activity_name)
    ? titleCase(item.activity_name)
    : "Unnamed activity";

  return `${milestone} / ${activity}`;
};

const labelOfLocation = (location) =>
  titleCase(
    location.administrative_unit?.location_display ||
      location.administrative_unit?.name ||
      "Unnamed location",
  );

const matches = (value, search) =>
  String(value ?? "")
    .toLowerCase()
    .includes(search);

const fileSafe = (value) =>
  String(value || "scenario").replace(/[^a-z0-9_-]+/gi, "-");

const excelSafe = (value) => {
  const str = String(value ?? "");
  return /^[=+@\-\t\r]/.test(str) ? `'${str}` : str;
};

// --------------------------------------------------
// STATISTIC CARD
// --------------------------------------------------

function Metric({ label, value, suffix, tone = "default", icon }) {
  return (
    <div className={`scboq-metric scboq-metric--${tone}`}>
      <div className="scboq-metric__icon">{icon}</div>

      <div className="scboq-metric__body">
        <span>{label}</span>
        <strong>{value}</strong>
        {suffix ? <small>{suffix}</small> : null}
      </div>
    </div>
  );
}

// --------------------------------------------------
// EXPANDED BOQ COST ITEMS
// --------------------------------------------------

function CostLines({
  items = [],
  currency = "TZS",
  showLocationCount = false,
}) {
  const columns = [
    {
      title: "#",
      width: 48,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Cost level",
      dataIndex: "type",
      width: 112,
      render: (type) => (
        <Tag color={type === "activity" ? "blue" : "green"}>
          {type === "activity" ? "Activity" : "Milestone"}
        </Tag>
      ),
    },
    {
      title: "Milestone / Activity",
      key: "name",
      width: 270,
      render: (_, item) => (
        <div className="scboq-line-name">
          <strong>{nameOfItem(item)}</strong>
          {item.type === "activity" && isNamed(item.milestone_name) && (
            <small>Activity-level costing</small>
          )}
        </div>
      ),
    },
    {
      title: "Description",
      dataIndex: "description",
      render: (value) =>
        isNamed(value) ? value : <Text type="secondary">—</Text>,
    },
    {
      title: "Unit",
      dataIndex: "unit_of_measure",
      width: 90,
      render: (value) => (isNamed(value) ? value : "—"),
    },
    {
      title: "Quantity",
      dataIndex: "quantity",
      align: "right",
      width: 112,
      render: (value) => <span className="scboq-number">{fmt(value, 3)}</span>,
    },
    {
      title: `Unit rate (${currency})`,
      dataIndex: "unit_rate",
      align: "right",
      width: 155,
      render: (value) => <span className="scboq-number">{money(value)}</span>,
    },
    {
      title: `Amount (${currency})`,
      dataIndex: "amount",
      align: "right",
      width: 165,
      render: (value) => (
        <strong className="scboq-number">{money(value)}</strong>
      ),
    },
  ];

  if (showLocationCount) {
    columns.splice(5, 0, {
      title: "Locations",
      dataIndex: "location_count",
      align: "center",
      width: 100,
      render: (value) => value ?? "—",
    });
  }

  const total = items.reduce((sum, item) => sum + num(item.amount), 0);

  return (
    <div className="scboq-lines">
      <Table
        className="scboq-lines__table"
        rowKey="id"
        columns={columns}
        dataSource={items}
        size="small"
        pagination={false}
        scroll={{ x: showLocationCount ? 1300 : 1200 }}
        locale={{ emptyText: "No cost items for this record" }}
        summary={() =>
          items.length ? (
            <Table.Summary.Row className="scboq-lines__total">
              <Table.Summary.Cell index={0} colSpan={columns.length - 1}>
                <strong>Cost items total</strong>
              </Table.Summary.Cell>

              <Table.Summary.Cell index={columns.length - 1} align="right">
                <strong className="scboq-number">{money(total)}</strong>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          ) : null
        }
      />
    </div>
  );
}

// --------------------------------------------------
// EXCEL EXPORT
// --------------------------------------------------

function ExportWorkbook({ data, filteredLots, onExported }) {
  const handleExport = () => {
    if (!data || !filteredLots.length) return;

    const currency =
      data.scenario?.currency || data.cost_summary?.currency || "TZS";

    const cost = data.cost_summary || data.scenario || {};

    const summary = [
      ["Scenario BOQ", excelSafe(data.scenario?.code)],
      ["Scenario name", excelSafe(data.scenario?.name)],
      ["Project", excelSafe(data.project?.name)],
      ["Status", excelSafe(data.scenario?.status_label)],
      ["Currency", currency],
      ["Budget limit", num(cost.budget_limit)],
      ["Estimated cost", num(cost.estimated_cost)],
      ["Remaining budget", num(cost.remaining_budget)],
      ["Budget utilization (%)", num(cost.budget_utilization_percentage)],
      ["Lots (filtered)", filteredLots.length],
      [
        "Locations (filtered lots)",
        filteredLots.reduce(
          (sum, lot) => sum + (lot.locations || []).length,
          0,
        ),
      ],
    ];

    const lotRows = filteredLots.map((lot) => ({
      "Lot code": excelSafe(lot.code),
      "Lot name": excelSafe(lot.name),
      Locations: num(lot.statistics?.total_locations ?? lot.locations?.length),
      "Costed locations": num(lot.statistics?.costed_locations),
      "Budget limit": num(lot.budget_limit),
      "Estimated cost": num(lot.estimated_cost),
      "Current cost": num(lot.current_cost),
      "Remaining budget": num(lot.remaining_budget),
      "Utilization (%)": num(lot.budget_utilization_percentage),
      "Over budget": lot.is_over_budget ? "Yes" : "No",
      Currency: excelSafe(lot.currency || currency),
    }));

    const lotItems = filteredLots.flatMap((lot) =>
      (lot.cost_items || []).map((item) => ({
        "Lot code": excelSafe(lot.code),
        "Lot name": excelSafe(lot.name),
        Type: excelSafe(item.type),
        Milestone: excelSafe(item.milestone_name),
        Activity: excelSafe(item.activity_name),
        Description: excelSafe(item.description),
        Unit: excelSafe(item.unit_of_measure),
        Quantity: num(item.quantity),
        "Unit rate": num(item.unit_rate),
        Amount: num(item.amount),
        "Location count": num(item.location_count),
        Currency: excelSafe(item.currency || currency),
      })),
    );

    const locations = filteredLots.flatMap((lot) =>
      (lot.locations || []).map((loc) => ({
        "Lot code": excelSafe(lot.code),
        "Lot name": excelSafe(lot.name),
        Location: excelSafe(loc.administrative_unit?.name),
        "Location display": excelSafe(
          loc.administrative_unit?.location_display,
        ),
        Level: excelSafe(loc.administrative_unit?.level),
        Status: excelSafe(loc.status),
        Costed: loc.is_costed ? "Yes" : "No",
        "Estimated cost": num(loc.estimated_cost),
        "Current cost": num(loc.current_cost),
        Currency: excelSafe(loc.currency || currency),
      })),
    );

    const locationItems = filteredLots.flatMap((lot) =>
      (lot.locations || []).flatMap((loc) =>
        (loc.cost_items || []).map((item) => ({
          "Lot code": excelSafe(lot.code),
          "Lot name": excelSafe(lot.name),
          Location: excelSafe(loc.administrative_unit?.name),
          "Location display": excelSafe(
            loc.administrative_unit?.location_display,
          ),
          Level: excelSafe(loc.administrative_unit?.level),
          Type: excelSafe(item.type),
          Milestone: excelSafe(item.milestone_name),
          Activity: excelSafe(item.activity_name),
          Description: excelSafe(item.description),
          Unit: excelSafe(item.unit_of_measure),
          Quantity: num(item.quantity),
          "Unit rate": num(item.unit_rate),
          Amount: num(item.amount),
          Currency: excelSafe(item.currency || currency),
        })),
      ),
    );

    const workbook = XLSX.utils.book_new();

    const sheets = [
      ["Overview", XLSX.utils.aoa_to_sheet(summary)],
      ["Lots", XLSX.utils.json_to_sheet(lotRows)],
      ["Lot BOQ Items", XLSX.utils.json_to_sheet(lotItems)],
      ["Locations", XLSX.utils.json_to_sheet(locations)],
      ["Location BOQ Items", XLSX.utils.json_to_sheet(locationItems)],
    ];

    sheets.forEach(([name, sheet]) => {
      sheet["!cols"] = Array.from({ length: 15 }, () => ({ wch: 22 }));
      XLSX.utils.book_append_sheet(workbook, sheet, name);
    });

    XLSX.writeFile(workbook, `${fileSafe(data.scenario?.code)}-BOQ.xlsx`);

    onExported?.();
  };

  return (
    <Button
      type="primary"
      icon={<FileExcelOutlined />}
      onClick={handleExport}
      disabled={!filteredLots.length}
    >
      Download Excel
    </Button>
  );
}

// --------------------------------------------------
// MAIN SCENARIO BOQ COMPONENT
// --------------------------------------------------

export const ScenarioCostBOQTab = ({ scenarioId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [tab, setTab] = useState("lots");

  // Statistics hidden by default
  const [showStatistics, setShowStatistics] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedLot, setSelectedLot] = useState("all");
  const [budgetFilter, setBudgetFilter] = useState("all");

  const [expandedLots, setExpandedLots] = useState([]);
  const [expandedLocations, setExpandedLocations] = useState([]);

  const [messageApi, contextHolder] = message.useMessage();

  const fetchData = useCallback(async () => {
    if (!scenarioId) {
      setData(null);
      setError("Scenario ID is required.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await loadScenarioCost(scenarioId);

      setData(response?.data?.lots ? response.data : response);
    } catch (err) {
      setData(null);
      setError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          "Unable to load scenario BOQ.",
      );
    } finally {
      setLoading(false);
    }
  }, [scenarioId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setExpandedLots([]);
    setExpandedLocations([]);
    setSelectedLot("all");
    setSearch("");
    setBudgetFilter("all");
    setShowStatistics(false);
  }, [scenarioId]);

  const lots = useMemo(
    () =>
      [...(data?.lots || [])].sort((a, b) => num(a.sequence) - num(b.sequence)),
    [data],
  );

  const filteredLots = useMemo(() => {
    const query = search.trim().toLowerCase();

    return lots.filter((lot) => {
      if (selectedLot !== "all" && lot.id !== selectedLot) {
        return false;
      }

      if (budgetFilter === "over" && !lot.is_over_budget) {
        return false;
      }

      if (budgetFilter === "within" && lot.is_over_budget) {
        return false;
      }

      if (!query) return true;

      if (matches(lot.name, query) || matches(lot.code, query)) {
        return true;
      }

      if (tab === "locations") {
        return (lot.locations || []).some(
          (loc) =>
            matches(loc.administrative_unit?.name, query) ||
            matches(loc.administrative_unit?.location_display, query) ||
            matches(loc.administrative_unit?.level, query),
        );
      }

      return (lot.cost_items || []).some(
        (item) =>
          matches(item.milestone_name, query) ||
          matches(item.activity_name, query) ||
          matches(item.description, query),
      );
    });
  }, [lots, search, selectedLot, budgetFilter, tab]);

  const locationRows = useMemo(
    () =>
      filteredLots.flatMap((lot) =>
        (lot.locations || [])
          .filter((loc) => {
            const query = search.trim().toLowerCase();

            if (!query) return true;

            if (matches(lot.name, query) || matches(lot.code, query)) {
              return true;
            }

            return (
              matches(loc.administrative_unit?.name, query) ||
              matches(loc.administrative_unit?.location_display, query) ||
              matches(loc.administrative_unit?.level, query)
            );
          })
          .map((loc) => ({
            ...loc,
            lotName: lot.name,
            lotCode: lot.code,
            lotId: lot.id,
          })),
      ),
    [filteredLots, search],
  );

  const currency =
    data?.scenario?.currency || data?.cost_summary?.currency || "TZS";

  const cost = data?.cost_summary || data?.scenario || {};
  const stats = data?.statistics || {};

  const lotColumns = [
    {
      title: "#",
      width: 56,
      render: (_, __, index) => index + 1,
    },
    {
      title: "Lot",
      key: "lot",
      width: 200,
      render: (_, lot) => (
        <div className="scboq-name">
          <strong>{titleCase(lot.name)}</strong>
          <small>{lot.code}</small>
        </div>
      ),
    },
    {
      title: "Locations",
      key: "locations",
      align: "center",
      width: 50,
      render: (_, lot) =>
        lot.statistics?.total_locations ?? lot.locations?.length ?? 0,
    },
    {
      title: `Budget (${currency})`,
      dataIndex: "budget_limit",
      align: "right",
      width: 150,
      render: (value) => <span className="scboq-number">{money(value)}</span>,
    },
    {
      title: `Estimated (${currency})`,
      dataIndex: "estimated_cost",
      align: "right",
      width: 150,
      render: (value) => (
        <strong className="scboq-number">{money(value)}</strong>
      ),
    },
    {
      title: `Remaining (${currency})`,
      dataIndex: "remaining_budget",
      align: "right",
      width: 150,
      render: (value) => (
        <span
          className={`scboq-number ${num(value) < 0 ? "scboq-negative" : ""}`}
        >
          {money(value)}
        </span>
      ),
    },
    {
      title: "Utilization",
      key: "utilization",
      width: 100,
      render: (_, lot) => (
        <div className="scboq-utilization">
          <span className={lot.is_over_budget ? "scboq-negative" : ""}>
            {fmt(lot.budget_utilization_percentage)}%
          </span>

          <Progress
            percent={Math.min(
              100,
              Math.max(0, num(lot.budget_utilization_percentage)),
            )}
            showInfo={false}
            size="small"
            strokeColor={lot.is_over_budget ? "#dc2626" : "#7bb73d"}
          />
        </div>
      ),
    },
    {
      title: "Status",
      width: 120,
      render: (_, lot) =>
        lot.is_over_budget ? (
          <Tag color="red">Over budget</Tag>
        ) : (
          <Tag color="green">Within budget</Tag>
        ),
    },
  ];

  const locationColumns = [
    {
      title: "Location",
      width: 300,
      render: (_, loc) => (
        <div className="scboq-name">
          <strong>{labelOfLocation(loc)}</strong>
          <small>
            {titleCase(loc.administrative_unit?.level || "Location")}
          </small>
        </div>
      ),
    },
    {
      title: "Lot",
      width: 200,
      render: (_, loc) => (
        <div className="scboq-name">
          <strong>{titleCase(loc.lotName)}</strong>
          <small>{loc.lotCode}</small>
        </div>
      ),
    },
    {
      title: "Cost items",
      width: 110,
      align: "center",
      render: (_, loc) =>
        loc.statistics?.total_cost_items ?? loc.cost_items?.length ?? 0,
    },
    {
      title: `Estimated (${currency})`,
      dataIndex: "estimated_cost",
      width: 170,
      align: "right",
      render: (value) => (
        <strong className="scboq-number">{money(value)}</strong>
      ),
    },
    {
      title: `Current (${currency})`,
      dataIndex: "current_cost",
      width: 170,
      align: "right",
      render: (value) => <span className="scboq-number">{money(value)}</span>,
    },
    {
      title: "Costing",
      width: 110,
      render: (_, loc) =>
        loc.is_costed ? (
          <Tag color="green">Costed</Tag>
        ) : (
          <Tag color="orange">Not costed</Tag>
        ),
    },
  ];

  if (loading && !data) {
    return (
      <div className="scboq">
        <Card>
          <Skeleton active paragraph={{ rows: 8 }} />
        </Card>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="scboq">
        <Alert
          type="error"
          showIcon
          message="Unable to load BOQ"
          description={error}
          action={<Button onClick={fetchData}>Retry</Button>}
        />
      </div>
    );
  }

  if (!data) {
    return <Empty description="No BOQ data available" />;
  }

  return (
    <div className="scboq">
      {contextHolder}

      {/* HEADER */}
      <div className="scboq-header">
        <div className="scboq-header__title">
          <span className="scboq-eyebrow">
            <FileTextOutlined />
            Planning scenario / Cost estimation
          </span>

          <h2>Bill of Quantities (BOQ)</h2>

          <div className="scboq-header__meta">
            <span>
              {data.scenario?.code} — {titleCase(data.scenario?.name)}
            </span>

            <Tag color={data.scenario?.is_baseline ? "green" : "gold"}>
              {data.scenario?.status_label || titleCase(data.scenario?.status)}
            </Tag>

            {data.source?.is_editable === false && <Tag>Read-only</Tag>}
          </div>
        </div>

        {/* HEADER ACTIONS */}
        <Space wrap className="scboq-header__actions">
          <Button
            className={`scboq-statistics-toggle ${
              showStatistics ? "is-active" : ""
            }`}
            icon={showStatistics ? <EyeInvisibleOutlined /> : <EyeOutlined />}
            onClick={() => setShowStatistics((prev) => !prev)}
            aria-expanded={showStatistics}
            aria-controls="scboq-statistics"
          >
            {showStatistics ? "Hide Statistics" : "Show Statistics"}
          </Button>

          <Tooltip title="Reload BOQ">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={fetchData}
            >
              Refresh
            </Button>
          </Tooltip>

          <ExportWorkbook
            data={data}
            filteredLots={filteredLots}
            onExported={() => messageApi.success("BOQ workbook downloaded")}
          />
        </Space>
      </div>

      {/* STATISTICS - HIDDEN BY DEFAULT */}
      {showStatistics && (
        <div id="scboq-statistics" className="scboq-metrics">
          <Metric
            label="Budget limit"
            value={`${currency} ${money(cost.budget_limit)}`}
            icon={<ApartmentOutlined />}
          />

          <Metric
            label="Estimated cost"
            value={`${currency} ${money(cost.estimated_cost)}`}
            icon={<FileTextOutlined />}
          />

          <Metric
            label="Remaining budget"
            value={`${currency} ${money(cost.remaining_budget)}`}
            tone={num(cost.remaining_budget) < 0 ? "danger" : "success"}
            icon={<CheckCircleOutlined />}
          />

          <Metric
            label="Budget utilization"
            value={`${fmt(cost.budget_utilization_percentage)}%`}
            suffix={`${stats.total_lots ?? lots.length} lots · ${
              stats.total_locations ?? 0
            } locations`}
            tone={cost.is_over_budget ? "danger" : "success"}
            icon={<ApartmentOutlined />}
          />
        </div>
      )}

      {/* COST VALIDATION */}
      {cost.is_reconciled === false && (
        <Alert
          className="scboq-alert"
          type="error"
          showIcon
          title="Cost totals are not reconciled"
          description="Please verify the costing records before using this BOQ."
        />
      )}

      {/* BOQ TABLE PANEL */}
      <Card className="scboq-panel" variant="borderless">
        <div className="scboq-panel__top">
          <div className="scboq-tabs" role="tablist" aria-label="BOQ view">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "lots"}
              className={tab === "lots" ? "is-active" : ""}
              onClick={() => setTab("lots")}
            >
              <ApartmentOutlined />
              Lot BOQ
              <span>{stats.total_lots ?? lots.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === "locations"}
              className={tab === "locations" ? "is-active" : ""}
              onClick={() => setTab("locations")}
            >
              <EnvironmentOutlined />
              Location BOQ
              <span>{stats.total_locations ?? 0}</span>
            </button>
          </div>

          <div className="scboq-panel__subtitle">
            {tab === "lots"
              ? "Lot budgets and aggregated milestone/activity costing"
              : "Location-level costing grouped by lot"}
          </div>
        </div>

        {/* FILTERS */}
        <div className="scboq-toolbar">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder={
              tab === "lots"
                ? "Search lots or cost items..."
                : "Search locations or lots..."
            }
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="scboq-search"
          />

          <Select
            value={selectedLot}
            onChange={setSelectedLot}
            className="scboq-select"
            options={[
              {
                value: "all",
                label: "All lots",
              },
              ...lots.map((lot) => ({
                value: lot.id,
                label: titleCase(lot.name),
              })),
            ]}
          />

          <Select
            value={budgetFilter}
            onChange={setBudgetFilter}
            className="scboq-select"
            options={[
              {
                value: "all",
                label: "All budgets",
              },
              {
                value: "within",
                label: "Within budget",
              },
              {
                value: "over",
                label: "Over budget",
              },
            ]}
          />

          <span className="scboq-toolbar__count">
            {tab === "lots"
              ? `${filteredLots.length} lots`
              : `${locationRows.length} locations`}
          </span>
        </div>

        {/* LOT BOQ */}
        {tab === "lots" ? (
          <Table
            className="scboq-main-table"
            rowKey="id"
            size="middle"
            columns={lotColumns}
            dataSource={filteredLots}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `${total} lots`,
            }}
            scroll={{ x: 1320 }}
            expandable={{
              expandedRowKeys: expandedLots,
              onExpandedRowsChange: (keys) => setExpandedLots([...keys]),
              expandedRowRender: (lot) => (
                <div className="scboq-expanded">
                  <div className="scboq-expanded__heading">
                    <strong>{titleCase(lot.name)} — Cost items</strong>
                    <span>
                      {lot.statistics?.total_cost_items ??
                        lot.cost_items?.length ??
                        0}{" "}
                      BOQ lines · {lot.statistics?.costed_locations ?? 0} costed
                      locations
                    </span>
                  </div>

                  <CostLines
                    items={lot.cost_items || []}
                    currency={lot.currency || currency}
                    showLocationCount
                  />
                </div>
              ),
              rowExpandable: (lot) => (lot.cost_items || []).length > 0,
            }}
            summary={() =>
              filteredLots.length ? (
                <Table.Summary.Row className="scboq-main-total">
                  <Table.Summary.Cell index={0} colSpan={4}>
                    <strong>Filtered lots total</strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={4} align="center">
                    {filteredLots.reduce(
                      (sum, lot) =>
                        sum +
                        num(
                          lot.statistics?.total_locations ??
                            lot.locations?.length,
                        ),
                      0,
                    )}
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={5} align="right">
                    <strong>
                      {money(
                        filteredLots.reduce(
                          (sum, lot) => sum + num(lot.budget_limit),
                          0,
                        ),
                      )}
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={6} align="right">
                    <strong>
                      {money(
                        filteredLots.reduce(
                          (sum, lot) => sum + num(lot.estimated_cost),
                          0,
                        ),
                      )}
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={7} align="right">
                    <strong>
                      {money(
                        filteredLots.reduce(
                          (sum, lot) => sum + num(lot.remaining_budget),
                          0,
                        ),
                      )}
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={8} colSpan={2} />
                </Table.Summary.Row>
              ) : null
            }
          />
        ) : (
          /* LOCATION BOQ */
          <Table
            className="scboq-main-table"
            rowKey="id"
            size="middle"
            columns={locationColumns}
            dataSource={locationRows}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `${total} locations`,
            }}
            scroll={{ x: 1140 }}
            expandable={{
              expandedRowKeys: expandedLocations,
              onExpandedRowsChange: (keys) => setExpandedLocations([...keys]),
              expandedRowRender: (loc) => (
                <div className="scboq-expanded">
                  <div className="scboq-expanded__heading">
                    <strong>{labelOfLocation(loc)} — Cost items</strong>
                    <span>
                      {loc.statistics?.total_cost_items ??
                        loc.cost_items?.length ??
                        0}{" "}
                      BOQ lines
                    </span>
                  </div>

                  <CostLines
                    items={loc.cost_items || []}
                    currency={loc.currency || currency}
                  />
                </div>
              ),
              rowExpandable: (loc) => (loc.cost_items || []).length > 0,
            }}
            summary={() =>
              locationRows.length ? (
                <Table.Summary.Row className="scboq-main-total">
                  <Table.Summary.Cell index={0} colSpan={4}>
                    <strong>
                      Filtered locations total ({locationRows.length})
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={4} align="right">
                    <strong>
                      {money(
                        locationRows.reduce(
                          (sum, loc) => sum + num(loc.estimated_cost),
                          0,
                        ),
                      )}
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={5} align="right">
                    <strong>
                      {money(
                        locationRows.reduce(
                          (sum, loc) => sum + num(loc.current_cost),
                          0,
                        ),
                      )}
                    </strong>
                  </Table.Summary.Cell>

                  <Table.Summary.Cell index={6} />
                </Table.Summary.Row>
              ) : null
            }
          />
        )}

        {/* FOOTER */}
        <div className="scboq-footer">
          <span>
            <CheckCircleOutlined />
            {stats.total_costed_locations ?? 0} costed locations
          </span>

          <span>
            <WarningOutlined />
            {stats.total_uncosted_locations ?? 0} uncosted locations
          </span>

          <span>{stats.total_cost_items ?? 0} total cost items</span>
        </div>
      </Card>
    </div>
  );
};
