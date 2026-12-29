"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadAgreements } from "@/services/fundingService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

export default function AgreementManagement() {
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
        const response = await loadAgreements({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          ordering: "-created_at",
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
        let errorMessage = "Unable to load agreements. Please try again.";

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
      dataIndex: "reference_number",
      key: "reference_number",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Title",
      dataIndex: "title",
      key: "title",
      width: 250,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Sponsor",
      dataIndex: "sponsor",
      key: "sponsor",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Funding Category",
      dataIndex: "funding_type",
      key: "funding_type",
      width: 150,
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
        <span className="rea-dictionary__table-name">{value}</span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (value) => {
        const statusConfig = {
          draft: { color: "default", label: "Draft" },
          submitted: { color: "processing", label: "Submitted" },
          approved: { color: "cyan", label: "Approved" },
          active: { color: "success", label: "Active" },
          suspended: { color: "warning", label: "Suspended" },
          completed: { color: "blue", label: "Completed" },
          cancelled: { color: "error", label: "Cancelled" },
        };

        const status = statusConfig[value] || {
          color: "default",
          label: value || "Unknown",
        };

        return <Tag color={status.color}>{status.label}</Tag>;
      },
    },
  ];

  return (
    <>
      <DataTable
        title="Agreements"
        description="Manage funding agreements used across READP modules."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search agreements..."
        addLabel={"Add Agreement"}
        onAdd={() => router.push("/funding/agreements/create")}
        onRowClick={(record) => router.push(`/funding/agreements/${record.id}`)}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No agreements found"
      />
    </>
  );
}
