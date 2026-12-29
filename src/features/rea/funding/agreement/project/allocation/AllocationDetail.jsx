"use client";

import { useEffect, useState } from "react";
import { AllocationOverviewTab } from "./data";
import {
  PieChartOutlined,
  InfoCircleFilled,
  SwapOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadAllocationShortDetail } from "@/services/fundingService";

export default function AllocationDetail({
  allocationId,
  agreementId,
  agreementProjectId,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const from = searchParams.get("from");
  const projectId = searchParams.get("projectId");
  const lotId = searchParams.get("lotId");
  const disbursementId = searchParams.get("disbursementId");
  const returnTab = searchParams.get("returnTab");
  const activeTab = searchParams.get("tab") || "summary";

  const [allocation, setAllocation] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!allocationId) return;

    let cancelled = false;

    const fetchSponsor = async () => {
      setLoading(true);

      try {
        const response = await loadAllocationShortDetail(allocationId);

        if (!cancelled) {
          setAllocation(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setAllocation(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSponsor();

    return () => {
      cancelled = true;
    };
  }, [allocationId]);

  const handleTabChange = (key) => {
    if (loading) return;
    const params = new URLSearchParams(searchParams.toString());

    params.set("tab", key);

    router.replace(`?${params.toString()}`, {
      scroll: false,
    });
  };

  console.log(projectId);

  const tabs = [
    {
      key: "summary",
      label: "Summary",
      icon: <PieChartOutlined />,
      content: "Summary",
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: (
        <AllocationOverviewTab
          allocationId={allocationId}
          agreementProjectId={agreementProjectId}
          agreementId={agreementId}
          projectId={allocation?.agreement_project__project__id}
        />
      ),
    },
    {
      key: "transactions",
      label: "Transactions",
      icon: <SwapOutlined />,
      content: <span>Transactions</span>,
    },
  ];

  const handleBack = () => {
    let pathname = `/funding/agreements/${encodeURIComponent(
      agreementId,
    )}/projects/${encodeURIComponent(agreementProjectId)}`;

    let tab = "allocations";

    switch (from) {
      case "project":
        if (projectId) {
          pathname = `/projects/${encodeURIComponent(projectId)}`;
          tab = returnTab || "funding";
        }
        break;

      case "lot":
        if (lotId) {
          pathname = `/projects/${encodeURIComponent(projectId)}/planning/lots/${encodeURIComponent(lotId)}`;
          tab = returnTab || "allocations";
        }
        break;

      case "disbursement":
        if (disbursementId) {
          pathname = `/funding/agreements/${encodeURIComponent(agreementId)}/disbursement/${encodeURIComponent(disbursementId)}`;
          tab = returnTab || "allocations";
        }
        break;

      case "agreement":
        if (agreementId) {
          pathname = `/funding/agreements/${encodeURIComponent(agreementId)}`;
          tab = returnTab || "projects";
        }
        break;

      default:
        tab = returnTab || "allocations";
        break;
    }

    const params = new URLSearchParams();

    if (tab) {
      params.set("tab", tab);
    }

    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <DetailPage
      title={
        loading
          ? "Loading allocation..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(allocation?.reference_number)}
                </span>
              </>
            ) || "Allocation"
      }
      description="Manage allocation details and associated transactions."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={handleBack}
    />
  );
}
