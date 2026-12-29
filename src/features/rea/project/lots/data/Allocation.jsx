"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Tag } from "antd";

import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";

import {
  loadAllocations,
  loadDisbursementBalance,
} from "@/services/fundingService";

import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { fNumberDoublePoint } from "@/utils/number";

// Convert financial amounts to cents for exact comparisons.
const toCents = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const input = String(value).replace(/,/g, "").trim();

  if (!/^\d+(?:\.\d{1,2})?$/.test(input)) {
    return null;
  }

  const [whole, fraction = ""] = input.split(".");

  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.detail || data?.message || data?.error) {
    return String(data.detail || data.message || data.error);
  }

  if (data && typeof data === "object") {
    const first = Object.values(data)[0];

    if (Array.isArray(first)) return String(first[0]);
    if (typeof first === "string") return first;
  }

  return error?.message || "Unable to complete the request.";
};

export const LotFundingAllocationTab = ({ lotId, projectId }) => {
  const router = useRouter();
  const { showError } = useNotification();

  const [openAdd, setOpenAdd] = useState(false);

  // Allocation list state
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [total, setTotal] = useState(0);
  const [index, setIndex] = useState(0);

  // Disbursement balance state
  const [balance, setBalance] = useState(null);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [balanceError, setBalanceError] = useState("");

  const balanceRequestRef = useRef(0);
  const checkingAddRef = useRef(false);

  // --------------------------------------------------
  // Load allocations
  // --------------------------------------------------

  const loadData = useCallback(
    async (signal) => {
      if (!lotId) {
        setData([]);
        setTotal(0);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const response = await loadAllocations({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          lotId,
          ordering: "-created_at",
          search,
        });

        if (signal?.aborted) return;

        const result = response?.data ?? response;

        const records = Array.isArray(result) ? result : result?.results || [];

        setData(records);

        setTotal(
          Array.isArray(result)
            ? result.length
            : (result?.count ?? records.length),
        );
      } catch (error) {
        if (signal?.aborted) return;

        showError("Unable to Load Allocations", getErrorMessage(error));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [lotId, page, pageSize, search, showError],
  );

  useEffect(() => {
    const controller = new AbortController();

    setTimeout(() => {
      loadData(controller.signal);
    }, 0);

    return () => {
      controller.abort();
    };
  }, [loadData, index]);

  // --------------------------------------------------
  // Load disbursement balance
  // --------------------------------------------------

  const fetchDisbursementBalance = useCallback(
    async ({ silent = false } = {}) => {
      const id = lotId;

      if (!id) {
        setBalance(null);
        setBalanceError("Disbursement ID is missing.");
        return null;
      }

      const requestId = ++balanceRequestRef.current;

      if (!silent) {
        setLoadingBalance(true);
      }

      setBalanceError("");

      try {
        const response = await loadDisbursementBalance(id);

        const result = response?.data ?? response;

        const remaining = toCents(result?.remaining_balance);

        if (remaining === null) {
          throw new Error(
            "Invalid disbursement balance returned by the server.",
          );
        }

        // Reject a balance response for another disbursement.
        if (
          result?.disbursement_id &&
          String(result.disbursement_id) !== String(id)
        ) {
          throw new Error(
            "The balance response belongs to another disbursement.",
          );
        }

        // Prevent stale responses from replacing newer data.
        if (requestId !== balanceRequestRef.current) {
          return null;
        }

        setBalance(result);
        setBalanceError("");

        return result;
      } catch (error) {
        if (requestId === balanceRequestRef.current) {
          setBalance(null);
          setBalanceError(getErrorMessage(error));
        }

        throw error;
      } finally {
        if (requestId === balanceRequestRef.current) {
          setLoadingBalance(false);
        }
      }
    },
    [lotId],
  );

  // Load balance whenever the disbursement changes.
  useEffect(() => {
    balanceRequestRef.current += 1;

    setTimeout(() => {
      setBalance(null);
      setBalanceError("");
    }, 0);

    if (!lotId) {
      setTimeout(() => {
        setLoadingBalance(false);
      }, 0);
      return;
    }

    setTimeout(() => {
      fetchDisbursementBalance().catch(() => {});
    }, 0);

    return () => {
      balanceRequestRef.current += 1;
    };
  }, [lotId, fetchDisbursementBalance, index]);

  // --------------------------------------------------
  // Check balance before opening Add Allocation
  // --------------------------------------------------

  const handleAddAllocation = async () => {
    if (checkingAddRef.current) return;

    if (!lotId) {
      showError(
        "Missing Disbursement",
        "Disbursement information is not available.",
      );
      return;
    }

    checkingAddRef.current = true;
    setLoadingBalance(true);

    try {
      // Always check the latest balance before opening.
      const latest = await fetchDisbursementBalance({
        silent: true,
      });

      // A newer request or disbursement change invalidated this check.
      if (!latest) return;

      const remaining = toCents(latest.remaining_balance);

      if (remaining === null) {
        showError(
          "Balance Unavailable",
          "Unable to determine the remaining disbursement balance.",
        );
        return;
      }

      if (remaining <= 0n) {
        showError(
          "Insufficient Disbursement Balance",
          "This disbursement has no remaining balance available for allocation.",
        );
        return;
      }

      // Funds are available.
      setOpenAdd(true);
    } catch (error) {
      showError("Unable to Add Allocation", getErrorMessage(error));
    } finally {
      checkingAddRef.current = false;
      setLoadingBalance(false);
    }
  };

  // --------------------------------------------------
  // Allocation table columns
  // --------------------------------------------------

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
      title: "Reference",
      dataIndex: "reference_number",
      key: "reference_number",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toUpperCase(value || "—")}
        </span>
      ),
    },
    {
      title: "Sponsor",
      dataIndex: "sponsor",
      key: "sponsor",
      width: 200,
      render: (value, record) => (
        <span className="rea-dictionary__table-name">
          {toUpperCase(value)}
          {record.sponsor_name
            ? ` - ${toSmartTitleCase(record.sponsor_name)}`
            : ""}
        </span>
      ),
    },
    {
      title: "Agreement",
      dataIndex: "agreement",
      key: "agreement",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toUpperCase(value || "—")}
        </span>
      ),
    },
    {
      title: "Disbursement",
      dataIndex: "disbursement",
      key: "disbursement",
      width: 150,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toUpperCase(value || "—")}
        </span>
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
              {value
                ? isLot
                  ? toSmartTitleCase(value)
                  : toUpperCase(value)
                : "—"}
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
          draft: {
            color: "default",
            label: "Draft",
          },
          submitted: {
            color: "processing",
            label: "Submitted",
          },
          approved: {
            color: "success",
            label: "Approved",
          },
          rejected: {
            color: "warning",
            label: "Rejected",
          },
          cancelled: {
            color: "error",
            label: "Cancelled",
          },
        };

        const currentStatus = statusConfig[value] || {
          color: "default",
          label: value || "Unknown",
        };

        return <Tag color={currentStatus.color}>{currentStatus.label}</Tag>;
      },
    },
  ];

  // --------------------------------------------------
  // Navigate to allocation detail
  // --------------------------------------------------

  const handleView = (record) => {
    const params = new URLSearchParams({
      from: "lot",
      lotId: String(lotId),
      projectId: String(projectId),
      returnTab: "allocations",
      tab: "summary",
    });

    router.push(
      `/funding/agreements/${encodeURIComponent(
        record.agreement_id,
      )}/disbursement/${encodeURIComponent(
        lotId,
      )}/allocations/${encodeURIComponent(record.id)}/?${params.toString()}`,
    );
  };

  // --------------------------------------------------
  // Modal close
  // --------------------------------------------------

  const handleCloseAdd = (created = false) => {
    setOpenAdd(false);

    if (created) {
      setIndex((prev) => prev + 1);
    }
  };

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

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
        addLabel={null}
        onAdd={null}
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

      {/* <AllocationAddModal
        open={openAdd}
        onClose={handleCloseAdd}
        agreementId={agreementId}
        lotId={lotId}
      /> */}
    </>
  );
};
