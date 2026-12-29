"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";
import dayjs from "dayjs";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadAllocations } from "@/services/fundingService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { fNumberDoublePoint } from "@/utils/number";
import { AllocationAddModal } from "./AllocationAdd";

export const AgreementAllocationTab = ({
  agreementId,
  agreementProjectId,
  status,
}) => {
  const [openAdd, setOpenAdd] = useState(false);
  const { showError } = useNotification();
  const router = useRouter();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [total, setTotal] = useState(0);
  const [index, setIndex] = useState(0);

  const loadData = useCallback(
    async (signal) => {
      if (!agreementId) return;

      setLoading(true);

      try {
        const response = await loadAllocations({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          agreementId: agreementId,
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
    [page, pageSize, search, showError],
  );

  useEffect(() => {
    const controller = new AbortController();

    setTimeout(() => loadData(controller.signal), 0);

    return () => controller.abort();
  }, [loadData, agreementId, index]);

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
      title: "Reference",
      dataIndex: "reference_number",
      key: "reference_number",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Disbursement",
      dataIndex: "disbursement",
      key: "disbursement",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Project",
      dataIndex: "project_code",
      key: "project_code",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Allocation Target",
      key: "allocation_target",
      width: 200,
      render: (_, record) => {
        const isLot = Boolean(record.lot);
        const value = record.lot || record.variation;

        return (
          <div className="rea-dictionary__table-target">
            <Tag color={isLot ? "blue" : "purple"}>
              {isLot ? "Lot" : "Variation"}
            </Tag>

            <span className="rea-dictionary__table-name">
              {isLot ? toSmartTitleCase(value) : toUpperCase(value)}
            </span>
          </div>
        );
      },
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {fNumberDoublePoint(value)}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (value) => {
        const statusConfig = {
          draft: { color: "default", label: "Draft" },
          submitted: { color: "processing", label: "Submitted" },
          approved: { color: "success", label: "Approved" },
          rejected: { color: "warning", label: "Rejected" },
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

  const handleView = (record) => {
    const params = new URLSearchParams({
      from: "agreement",
      agreementId: String(agreementId),
      returnTab: "allocations",
      tab: "summary",
    });

    router.push(
      `/funding/agreements/${agreementId}/allocations/${record.id}/?${params.toString()}`,
    );
  };

  return (
    <>
      <DataTable
        title="Funding Allocations"
        description="Manage funding allocations used across READP modules."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search funding allocations..."
        addLabel={"Add Funding Allocation"}
        onAdd={() => {
          status === "approved" || status === "active"
            ? setOpenAdd(true)
            : showError(
                "Cannot add project",
                "Agreement must be approved or active.",
              );
        }}
        onRowClick={(record) => handleView(record)}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No funding allocations found"
      />
      <AllocationAddModal
        open={openAdd}
        onClose={() => {
          setOpenAdd(false);
          setIndex((prev) => prev + 1);
        }}
        agreementId={agreementId}
      />
    </>
  );
};
