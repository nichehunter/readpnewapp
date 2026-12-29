"use client";

import dayjs from "dayjs";
import { MilestoneActivityRateAddModal } from "./add";
import { useState, useEffect, useCallback } from "react";
import { loadActivityCostRate } from "@/services/catalogService";
import useNotification from "@/hooks/useNotification";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { fNumberDoublePoint } from "@/utils/number";
import DataTable from "@/components/common/DataTable";
import { Tag } from "antd";

export const ActivityRateTab = ({ milestoneId }) => {
  const [openAdd, setOpenAdd] = useState(false);
  const { showError } = useNotification();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const loadData = useCallback(
    async (signal) => {
      if (!milestoneId) return;
      setLoading(true);
      try {
        const response = await loadActivityCostRate({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          milestoneId,
          ordering: "-created_at",
          search,
        });

        if (signal?.aborted) return;

        console.log(response);

        const result = response;
        const records = Array.isArray(result) ? result : result.results || [];

        setData(records);

        setTotal(
          Array.isArray(result)
            ? result.length
            : (result.count ?? records.length),
        );
      } catch (error) {
        if (signal?.aborted) return;
        const responseData = error?.response?.data;
        let errorMessage =
          "Unable to load activity cost rate. Please try again.";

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
        setData([]);
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, search, showError, milestoneId],
  );

  useEffect(() => {
    if (!milestoneId) return;
    const controller = new AbortController();

    setTimeout(() => loadData(controller.signal), 0);

    return () => controller.abort();
  }, [loadData, milestoneId, index]);

  const columns = [
    {
      title: "#",
      key: "serial_number",
      width: 70,
      align: "center",
      render: (_, record, index) => (
        <span className="rea-dictionary__table-sn">
          {(page - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      title: "Activity",
      dataIndex: "activity",
      key: "activity",
      width: 200,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Currency",
      dataIndex: "currency",
      key: "currency",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Unit Rate",
      dataIndex: "unit_rate",
      key: "unit_rate",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {fNumberDoublePoint(value)}
        </span>
      ),
    },
    {
      title: "Used From",
      dataIndex: "effective_from",
      key: "effective_from",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-date">
          {value && dayjs(value).isValid()
            ? dayjs(value).format("DD MMM YYYY")
            : "—"}
        </span>
      ),
    },
    {
      title: "Used Till",
      dataIndex: "effective_to",
      key: "effective_to",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-date">
          {value && dayjs(value).isValid()
            ? dayjs(value).format("DD MMM YYYY")
            : "—"}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      width: 70,
      render: (is_active) => (
        <Tag color={is_active ? "success" : "error"}>
          {is_active ? "Active" : "Inactive"}
        </Tag>
      ),
    },
  ];
  return (
    <>
      <DataTable
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search activity rate..."
        addLabel={"Add Rate"}
        onAdd={() => {
          setOpenAdd(true);
        }}
        onRowClick={null}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No activity rates found"
      />
      <MilestoneActivityRateAddModal
        open={openAdd}
        onClose={() => {
          setOpenAdd(false);
          setIndex((prev) => prev + 1);
        }}
        milestoneId={milestoneId}
      />
    </>
  );
};
