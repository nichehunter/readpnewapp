"use client";

import { useEffect, useState } from "react";
import {
  PieChartOutlined,
  InfoCircleFilled,
  PartitionOutlined,
} from "@ant-design/icons";
import {
  DisbursementSummaryTab,
  DisbursementOverviewTab,
  DisbursementAllocationTab,
} from "./data";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadDisbursementShortDetail } from "@/services/fundingService";

export default function DisbursementDetail({ disbursementId, agreementId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";

  const [disbursement, setDisbursement] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!disbursementId) return;

    let cancelled = false;

    const fetchSponsor = async () => {
      setLoading(true);

      try {
        const response = await loadDisbursementShortDetail(disbursementId);

        if (!cancelled) {
          setDisbursement(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setDisbursement(null);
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
  }, [disbursementId]);

  const handleTabChange = (key) => {
    if (loading) return;
    const params = new URLSearchParams(searchParams.toString());

    params.set("tab", key);

    router.replace(`?${params.toString()}`, {
      scroll: false,
    });
  };

  const handleOpenAgreement = () => {
    router.push(`/funding/agreements/${encodeURIComponent(agreementId)}`);
  };

  const tabs = [
    {
      key: "summary",
      label: "Summary",
      icon: <PieChartOutlined />,
      content: (
        <DisbursementSummaryTab
          disbursementId={disbursementId}
          onOpenAgreement={handleOpenAgreement}
        />
      ),
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: (
        <DisbursementOverviewTab
          disbursementId={disbursementId}
          agreementId={agreementId}
        />
      ),
    },
    {
      key: "allocations",
      label: "Allocations",
      icon: <PartitionOutlined />,
      content: (
        <DisbursementAllocationTab
          disbursementId={disbursementId}
          agreementId={agreementId}
        />
      ),
    },
  ];

  const handleBack = () => {
    const params = new URLSearchParams();
    params.set("tab", "disbursements");
    const query = params.toString();

    router.push(
      `/funding/agreements/${encodeURIComponent(agreementId)}${query ? `?${query}` : ""}`,
    );
  };

  return (
    <DetailPage
      title={
        loading
          ? "Loading disbursement..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(disbursement?.reference_number)}
                </span>
              </>
            ) || "Sponsor"
      }
      description="Manage disbursement details and associated allocations."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={handleBack}
    />
  );
}
