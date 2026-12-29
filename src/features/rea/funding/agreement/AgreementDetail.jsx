"use client";

import { useEffect, useState } from "react";
import {
  AgreementSummaryTab,
  AgreementOverviewTab,
  AgreementAllocationTab,
} from "./data";
import { AgreementProjectTab } from "./project";
import { AgreementDisbursementTab } from "./disbursment";
import {
  PieChartOutlined,
  InfoCircleFilled,
  ProjectOutlined,
  TransactionOutlined,
  PartitionOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadAgreementShortDetail } from "@/services/fundingService";

export default function AgreementDetail({ agreementId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";

  const [agreement, setAgreement] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!agreementId) return;

    let cancelled = false;

    const fetchSponsor = async () => {
      setLoading(true);

      try {
        const response = await loadAgreementShortDetail(agreementId);

        if (!cancelled) {
          setAgreement(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setAgreement(null);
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
  }, [agreementId]);

  const handleTabChange = (key) => {
    if (loading) return;
    const params = new URLSearchParams(searchParams.toString());

    params.set("tab", key);

    router.replace(`?${params.toString()}`, {
      scroll: false,
    });
  };

  const tabs = [
    {
      key: "summary",
      label: "Summary",
      icon: <PieChartOutlined />,
      content: <AgreementSummaryTab agreementId={agreementId} />,
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: <AgreementOverviewTab agreementId={agreementId} />,
    },
    {
      key: "project",
      label: "Project",
      icon: <ProjectOutlined />,
      content: (
        <AgreementProjectTab
          agreementId={agreementId}
          status={agreement?.status}
        />
      ),
    },
    {
      key: "disbursements",
      label: "Disbursements",
      icon: <TransactionOutlined />,
      content: (
        <AgreementDisbursementTab
          agreementId={agreementId}
          status={agreement?.status}
        />
      ),
    },
    {
      key: "allocations",
      label: "Allocations",
      icon: <PartitionOutlined />,
      content: (
        <AgreementAllocationTab
          agreementId={agreementId}
          status={agreement?.status}
        />
      ),
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading agreement..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(agreement?.reference_number)} -{" "}
                </span>
                <span>{toSmartTitleCase(agreement?.title)}</span>
              </>
            ) || "Sponsor"
      }
      description="Manage agreement details and associated allocations."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() => router.push("/funding/agreements")}
    />
  );
}
