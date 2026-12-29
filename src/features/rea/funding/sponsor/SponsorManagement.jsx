"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadSponsors } from "@/services/fundingService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

export default function SponsorManagement() {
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
      setLoading(true);

      try {
        const response = await loadSponsors({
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
        let errorMessage = "Unable to load sponsors. Please try again.";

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
  }, [loadData]);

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
      width: 250,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Category",
      dataIndex: "sponsor_type",
      key: "sponsor_type",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Address",
      dataIndex: "address",
      key: "address",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Phone Number",
      dataIndex: "phone_number",
      key: "phone_number",
      width: 120,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {value ? `+${value}` : "-"}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      width: 100,
      render: (value) =>
        value ? (
          <Tag color="success">Active</Tag>
        ) : (
          <Tag color="error">Inactive</Tag>
        ),
    },
  ];

  return (
    <>
      <DataTable
        title="Sponsors"
        description="Manage sponsors used across READP modules."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search sponsors..."
        addLabel={"Add Sponsor"}
        onAdd={() => router.push("/funding/sponsors/create")}
        onRowClick={(record) => router.push(`/funding/sponsors/${record.id}`)}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No sponsors found"
      />
    </>
  );
}
