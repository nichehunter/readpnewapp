"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";
import dayjs from "dayjs";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadScenarios } from "@/services/planningService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { fNumberDoublePoint } from "@/utils/number";

export const ProjectPlanningScenarioTab = ({ projectId }) => {
  const { showError } = useNotification();
  const router = useRouter();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [total, setTotal] = useState(0);

  const loadData = useCallback(
    async (signal) => {
      if (!projectId) return;

      setLoading(true);

      try {
        const response = await loadScenarios({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          project: projectId,
          ordering: "name",
          search,
        });

        if (signal?.aborted) return;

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
        let errorMessage = "Unable to load scenarios. Please try again.";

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
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [page, pageSize, search, projectId, showError],
  );

  useEffect(() => {
    const controller = new AbortController();

    setTimeout(() => loadData(controller.signal), 0);

    return () => controller.abort();
  }, [loadData, projectId]);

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
      title: "Code",
      dataIndex: "code",
      key: "code",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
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
      title: "Budget Limit",
      dataIndex: "budget_limit",
      key: "budget_limit",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {fNumberDoublePoint(value)}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_baseline",
      key: "is_baseline",
      width: 100,
      render: (is_baseline) => (
        <Tag color={is_baseline ? "success" : "default"}>
          {is_baseline ? "Approved" : "Alternative"}
        </Tag>
      ),
    },
    {
      title: "Created At",
      dataIndex: "created_at",
      key: "created_at",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-date">
          {value && dayjs(value).isValid()
            ? dayjs(value).format("DD MMM YYYY, HH:mm")
            : "—"}
        </span>
      ),
    },
  ];

  return (
    <>
      <DataTable
        title="Planning Scenarios"
        description="Manage planning scenarios used across READP modules."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search regions..."
        addLabel={"Add Scenario"}
        onAdd={() => router.push(`/projects/${projectId}/planning/scenarios`)}
        onRowClick={(record) =>
          router.push(`/projects/${projectId}/planning/scenarios/${record.id}`)
        }
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No planning scenarios found"
      />
    </>
  );
};
