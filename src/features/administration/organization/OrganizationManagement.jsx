"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag, message } from "antd";
import dayjs from "dayjs";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadOrganization } from "@/services/managementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

export default function OrganizationManagement({ refreshKey }) {
  const { showError } = useNotification();
  const router = useRouter();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const loadData = useCallback(
    async (signal) => {
      setLoading(true);

      try {
        const response = await loadOrganization({
          limit: pageSize,
          offset: (page - 1) * pageSize,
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
        let errorMessage = "Unable to load organizations. Please try again.";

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
    [page, pageSize, search, showError],
  );

  useEffect(() => {
    const controller = new AbortController();

    setTimeout(() => loadData(controller.signal), 0);

    return () => controller.abort();
  }, [loadData, refreshKey]);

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
      width: 200,
      render: (value) => (
        <span className="rea-dictionary__table-code">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Organization Name",
      dataIndex: "name",
      key: "name",
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      width: 110,
      render: () => <Tag color="success">Active</Tag>,
    },
    {
      title: "Created At",
      dataIndex: "created_at",
      key: "created_at",
      width: 190,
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
        title="Organizations"
        description="Manage system organizations used across READP modules."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search organizations..."
        addLabel="Add Organization"
        onAdd={() => router.push(`/administration/organizations/create`)}
        onRowClick={(record) =>
          router.push(`/administration/organizations/${record.id}`)
        }
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No organizations found"
      />
    </>
  );
}
