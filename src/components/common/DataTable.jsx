"use client";

import { useState } from "react";
import { Button, Empty, Input, Table, Typography } from "antd";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";

import "@/styles/components/data-table.scss";

const { Text } = Typography;

export default function DataTable({
  columns = [],
  dataSource = [],
  rowKey = "id",

  title,
  description,

  searchValue,
  onSearch,
  searchPlaceholder = "Search records...",

  addLabel = "Add New",
  onAdd,
  showAdd = true,

  loading = false,
  onRowClick,

  page = 1,
  pageSize = 15,
  total,
  onPageChange,

  emptyText = "No records found",
}) {
  const [localSearch, setLocalSearch] = useState("");

  const search = searchValue ?? localSearch;

  const handleSearch = (value) => {
    if (onSearch) {
      onSearch(value);
    } else {
      setLocalSearch(value);
    }
  };

  return (
    <div className="rea-data-table">
      {/* Outer Card */}
      <div className="rea-data-table__card">
        {/* Page Header */}
        {(title || description) && (
          <div className="rea-data-table__heading">
            <div>
              {title && <h2>{title}</h2>}
              {description && <p>{description}</p>}
            </div>
          </div>
        )}

        {/* Inner Table Card */}
        <div className="rea-data-table__container">
          {/* Toolbar */}
          <div className="rea-data-table__toolbar">
            <Input
              prefix={<SearchOutlined />}
              placeholder={searchPlaceholder}
              value={search}
              onChange={(event) => handleSearch(event.target.value)}
              allowClear
              className="rea-data-table__search"
            />

            <div className="rea-data-table__toolbar-right">
              {showAdd && onAdd && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={onAdd}
                  className="rea-data-table__add"
                >
                  {addLabel}
                </Button>
              )}
            </div>
          </div>

          {/* Table */}
          <Table
            className="rea-data-table__table"
            rowKey={rowKey}
            columns={columns}
            dataSource={dataSource}
            loading={loading}
            size="small"
            tableLayout="auto"
            scroll={{
              x: 1000,
              y: 570,
            }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={emptyText}
                />
              ),
            }}
            onRow={(record) => ({
              onClick: () => onRowClick?.(record),
              onKeyDown: (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onRowClick?.(record);
                }
              },
              tabIndex: onRowClick ? 0 : undefined,
              role: onRowClick ? "button" : undefined,
              "aria-label": onRowClick
                ? `View ${record.name || record.code || "record"}`
                : undefined,
              className: onRowClick ? "rea-data-table__clickable-row" : "",
            })}
            pagination={{
              current: page,
              pageSize,
              total: total ?? dataSource.length,
              showSizeChanger: true,
              pageSizeOptions: [10, 20, 50, 100],
              showQuickJumper: false,
              placement: ["bottomRight"],
              showTotal: (count, range) =>
                `${range[0]}–${range[1]} of ${count}`,
              onChange: (nextPage, nextPageSize) =>
                onPageChange?.(nextPage, nextPageSize),
            }}
          />
        </div>
      </div>
    </div>
  );
}
