"use client";

import { useCallback, useEffect, useState } from "react";
import { Tag } from "antd";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadContractorBank } from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { BankAddModal } from "./BankAdd";
import { BankUpdateModal } from "./BankUpdate";

export const ContractorBankTab = ({ contractorId }) => {
  const [openAdd, setOpenAdd] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState(null);

  const [index, setIndex] = useState(0);
  const { showError } = useNotification();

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
        const response = await loadContractorBank({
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
        let errorMessage = "Unable to load contractor banks. Please try again.";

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

    const timeout = setTimeout(() => loadData(controller.signal), 0);

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [loadData, index]);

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
      title: "Bank Name",
      dataIndex: "bank_name",
      key: "bank_name",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Account Name",
      dataIndex: "account_name",
      key: "account_name",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Account Number",
      dataIndex: "account_number",
      key: "account_number",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">{value}</span>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      width: 120,
      render: (value) => {
        const statusConfig = {
          true: { color: "success", label: "Active" },
          false: { color: "error", label: "Inactive" },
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
    setSelectedBankId(record.id);
    setOpenEdit(true);
  };

  const handleUpdated = () => {
    setIndex((prev) => prev + 1);
  };

  return (
    <>
      <DataTable
        title="Contractor's Bank Accounts"
        description="Manage contractor's bank accounts used across READP modules."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search bank accounts..."
        addLabel="Add Bank Account"
        onAdd={() => setOpenAdd(true)}
        onRowClick={(record) => handleView(record)}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No bank accounts found"
      />

      {/* Add Bank Account */}
      <BankAddModal
        open={openAdd}
        onClose={() => {
          setOpenAdd(false);
          setIndex((prev) => prev + 1);
        }}
        contractorId={contractorId}
      />

      {/* Edit Bank Account */}
      <BankUpdateModal
        open={openEdit}
        bankId={selectedBankId}
        onClose={() => {
          setOpenEdit(false);
          setSelectedBankId(null);
          setIndex((prev) => prev + 1);
        }}
      />
    </>
  );
};
