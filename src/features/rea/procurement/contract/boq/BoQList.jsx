"use client";

import { useCallback, useEffect, useState } from "react";
import { Tag } from "antd";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";
import { loadContractBOQ } from "@/services/procurementService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { fNumber, fNumberDoublePoint } from "@/utils/number";
import { BOQGenerateModal } from "./BOQGenerateModal";

export const ContractBoQTab = ({ contractId, status }) => {
  const [openAdd, setOpenAdd] = useState(false);
  const [selectedBoqId, setSelectedBoqId] = useState(null);
  const { showError } = useNotification();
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
        const response = await loadContractBOQ({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          contractId,
          ordering: "-created_at",
          search,
        });
        if (signal?.aborted) return;
        const records = Array.isArray(response)
          ? response
          : response?.results || [];
        setData(records);
        setTotal(
          Array.isArray(response)
            ? response.length
            : (response?.count ?? records.length),
        );
      } catch (error) {
        if (signal?.aborted) return;
        const responseData = error?.response?.data;
        let message = "Unable to load contract BOQ. Please try again.";
        if (typeof responseData === "string") message = responseData;
        else if (
          responseData?.error ||
          responseData?.detail ||
          responseData?.message
        )
          message =
            responseData.error || responseData.detail || responseData.message;
        else if (responseData && typeof responseData === "object") {
          const firstError = Object.values(responseData)[0];
          if (Array.isArray(firstError)) message = String(firstError[0]);
        }
        showError("Error", message);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [contractId, page, pageSize, search, showError],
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
      render: (_, record, rowIndex) => (
        <span className="rea-dictionary__table-sn">
          {(page - 1) * pageSize + rowIndex + 1}
        </span>
      ),
    },
    {
      title: "Reference Number",
      dataIndex: "reference_number",
      key: "reference_number",
      width: 150,
      ellipsis: true,
      render: (value) => (
        <span className="rea-dictionary__table-name">{toUpperCase(value)}</span>
      ),
    },
    {
      title: "Title",
      dataIndex: "title",
      key: "title",
      width: 150,
      ellipsis: true,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Version",
      dataIndex: "version",
      key: "version",
      width: 50,
      align: "center",
      render: (value) => (
        <span className="rea-dictionary__table-name">{fNumber(value)}</span>
      ),
    },
    {
      title: "Schedules",
      dataIndex: "total_schedules",
      key: "total_schedules",
      width: 70,
      align: "center",
      render: (value) => (
        <span className="rea-dictionary__table-name">{fNumber(value)}</span>
      ),
    },
    {
      title: "Items",
      dataIndex: "total_items",
      key: "total_items",
      width: 70,
      align: "center",
      render: (value) => (
        <span className="rea-dictionary__table-name">{fNumber(value)}</span>
      ),
    },
    {
      title: "Amount",
      dataIndex: "total_amount",
      key: "total_amount",
      width: 150,
      align: "center",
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
        const config = {
          draft: { color: "default", label: "Draft" },
          submitted: { color: "processing", label: "Submitted" },
          approved: { color: "success", label: "Approved" },
          rejected: { color: "error", label: "Rejected" },
          superseded: { color: "warning", label: "Superseded" },
        };
        const current = config[value] || {
          color: "default",
          label: value || "Unknown",
        };
        return <Tag color={current.color}>{current.label}</Tag>;
      },
    },
  ];

  const refresh = () => {
    setPage(1);
    setIndex((previous) => previous + 1);
  };
  const closeModal = () => {
    setOpenAdd(false);
    setSelectedBoqId(null);
  };

  return (
    <>
      <DataTable
        title="Contract BoQ"
        description="Manage BoQ related to the contract."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search contract BoQ..."
        addLabel="Add Contract BoQ"
        onAdd={() => {
          if (total > 0)
            return showError(
              "Cannot add BoQ",
              "Only one BoQ can be added per contract.",
            );
          if (status !== "approved" && status !== "active")
            return showError(
              "Cannot add BoQ",
              "Contract must be approved or active.",
            );
          setSelectedBoqId(null);
          setOpenAdd(true);
        }}
        onRowClick={(record) => {
          setSelectedBoqId(record.id);
          setOpenAdd(true);
        }}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No contract BoQ found"
      />
      <BOQGenerateModal
        open={openAdd}
        contractId={contractId}
        boqId={selectedBoqId}
        onClose={closeModal}
        onSaved={refresh}
      />
    </>
  );
};
