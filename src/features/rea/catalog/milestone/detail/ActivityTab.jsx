"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";
import dayjs from "dayjs";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadMilestoneActivities } from "@/services/catalogService";
import { toSmartTitleCase } from "@/utils/char";
import { fNumberPoint } from "@/utils/number";
import { MilestoneActivityAddModal } from "./add";

export const ActivityTab = ({ milestoneId }) => {
  const [openAdd, setOpenAdd] = useState(false);
  const { showError } = useNotification();
  const router = useRouter();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const loadData = useCallback(
    async (signal) => {
      setLoading(true);

      try {
        const response = await loadMilestoneActivities({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          milestoneId,
          ordering: "sequence",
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
        let errorMessage =
          "Unable to load project categories. Please try again.";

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
      title: "Unit Measure",
      dataIndex: "unit",
      key: "unit",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Weight",
      dataIndex: "weight",
      key: "weight",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {fNumberPoint(value)}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      width: 100,
      render: () => <Tag color="success">Active</Tag>,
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

  const handleViewActivity = (record) => {
    const params = new URLSearchParams({
      from: "milestone",
      tab: "activities",
    });

    router.push(
      `/catalog/milestones/${milestoneId}/${record.id}?${params.toString()}`,
    );
  };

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
        searchPlaceholder="Search milestone activities..."
        addLabel="Add Activity"
        onAdd={() => setOpenAdd(true)}
        onRowClick={(record) => handleViewActivity(record)}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No milestone activities found"
      />
      <MilestoneActivityAddModal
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
