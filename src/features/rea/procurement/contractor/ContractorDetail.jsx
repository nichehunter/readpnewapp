"use client";

import { useEffect, useState } from "react";
import {
  PieChartOutlined,
  InfoCircleFilled,
  FileProtectOutlined,
  HomeOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ContractorOverviewTab,
  ContractorSummaryTab,
  ContractorContractTab,
  ContractorBankTab,
} from "./data";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadContractorShortDetail } from "@/services/procurementService";

export default function ContractorDetail({ contractorId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";

  const [contractor, setContractor] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!contractorId) return;

    let cancelled = false;

    const fetchContractor = async () => {
      setLoading(true);

      try {
        const response = await loadContractorShortDetail(contractorId);

        if (!cancelled) {
          setContractor(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setContractor(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchContractor();

    return () => {
      cancelled = true;
    };
  }, [contractorId]);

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
      content: <ContractorSummaryTab contractorId={contractorId} />,
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: <ContractorOverviewTab contractorId={contractorId} />,
    },
    {
      key: "banks",
      label: "Bank Details",
      icon: <HomeOutlined />,
      content: <ContractorBankTab contractorId={contractorId} />,
    },
    {
      key: "contracts",
      label: "Contracts",
      icon: <FileProtectOutlined />,
      content: <ContractorContractTab contractorId={contractorId} />,
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading contractor..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(contractor?.tin_number)} -{" "}
                </span>
                <span>{toSmartTitleCase(contractor?.name)}</span>
              </>
            ) || "Contractor"
      }
      description="Manage contractor details and associated contracts."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() => router.push("/procurement/contractors")}
    />
  );
}
