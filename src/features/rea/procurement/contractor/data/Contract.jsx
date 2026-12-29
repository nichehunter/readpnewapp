"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadContracts } from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import dayjs from "dayjs";

export const ContractorContractTab = ({ contractorId }) => {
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
        const response = await loadContracts({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          contractorId,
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
        let errorMessage = "Unable to load contracts. Please try again.";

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
    [page, pageSize, search, contractorId, showError],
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
      title: "Number",
      dataIndex: "contract_number",
      key: "contract_number",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Lot",
      dataIndex: "lot_name",
      key: "lot_name",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Signed Date",
      dataIndex: "signed_date",
      key: "signed_date",
      width: 120,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {value ? dayjs(value).format("MMM DD, YYYY") : "-"}
        </span>
      ),
    },
    {
      title: "Commencement Date",
      dataIndex: "commencement_date",
      key: "commencement_date",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {value ? dayjs(value).format("MMM DD, YYYY") : "-"}
        </span>
      ),
    },
    {
      title: "Contact Manager",
      dataIndex: "manager_name",
      key: "manager_name",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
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
          approved: { color: "processing", label: "Approved" },
          active: { color: "success", label: "Active" },
          suspended: { color: "warning", label: "Suspended" },
          completed: { color: "cyan", label: "Completed" },
          terminated: { color: "error", label: "Terminated" },
          closed: { color: "purple", label: "Closed" },
        };

        const status = statusConfig[value] || {
          color: "default",
          label: value || "Unknown",
        };

        return <Tag color={status.color}>{status.label}</Tag>;
      },
    },
  ];

  const handleView = (record) => {
    const params = new URLSearchParams({
      from: "contractor",
      contractorId: String(contractorId),
      returnTab: "contracts",
      tab: "summary",
    });

    router.push(
      `/procurement/contracts/${encodeURIComponent(
        record.id,
      )}/?${params.toString()}`,
    );
  };

  return (
    <>
      <DataTable
        title="Contractor's Contracts"
        description="Manage contractor's contracts used across READP modules."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search contracts..."
        onRowClick={(record) => handleView(record)}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No contracts found"
      />
    </>
  );
};
