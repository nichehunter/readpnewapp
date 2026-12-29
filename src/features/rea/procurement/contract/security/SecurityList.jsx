/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";
import dayjs from "dayjs";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadContractSecurities } from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { fNumberDoublePoint } from "@/utils/number";
import { SecurityAddModal } from "./SecurityAdd";

export const ContractSecurityTab = ({ contractId, status }) => {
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
      if (!contractId) return;

      setLoading(true);

      try {
        const response = await loadContractSecurities({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          contractId: contractId,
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
  }, [loadData, contractId, index]);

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
      title: "Reference Number",
      dataIndex: "reference_number",
      key: "reference_number",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Category",
      dataIndex: "security_type",
      key: "security_type",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Institution",
      dataIndex: "issuing_institution",
      key: "issuing_institution",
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
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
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
      title: "Issue Date",
      dataIndex: "issue_date",
      key: "issue_date",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-date">
          {value && dayjs(value).isValid()
            ? dayjs(value).format("MMM DD, YYYY")
            : "—"}
        </span>
      ),
    },
    {
      title: "Effective Date",
      dataIndex: "effective_date",
      key: "effective_date",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-date">
          {value && dayjs(value).isValid()
            ? dayjs(value).format("MMM DD, YYYY")
            : "—"}
        </span>
      ),
    },
    {
      title: "Expiry Date",
      dataIndex: "current_expiry_date",
      key: "current_expiry_date",
      width: 100,
      render: (value) => (
        <span className="rea-dictionary__table-date">
          {value && dayjs(value).isValid()
            ? dayjs(value).format("MMM DD, YYYY")
            : "—"}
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
          submitted: { color: "processing", label: "Submitted" },
          verified: { color: "success", label: "Verified" },
          released: { color: "cyan", label: "Released" },
          cancelled: { color: "error", label: "Cancelled" },
          claimed: { color: "volcano", label: "Claimed" },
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
        title="Contract Securities"
        description="Manage securities related to the contract."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search contract securities..."
        addLabel={"Add Contract Security"}
        onAdd={() => {
          status === "approved" || status === "active"
            ? setOpenAdd(true)
            : showError(
                "Cannot add security",
                "Contract must be approved or active.",
              );
        }}
        onRowClick={(record) =>
          router.push(
            `/procurement/contracts/${contractId}/securities/${record.id}`,
          )
        }
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No contract securities found"
      />
      <SecurityAddModal
        open={openAdd}
        onClose={() => {
          setOpenAdd(false);
          setIndex((prev) => prev + 1);
        }}
        contractId={contractId}
      />
    </>
  );
};
