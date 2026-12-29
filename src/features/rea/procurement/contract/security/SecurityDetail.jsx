"use client";

import { useEffect, useState } from "react";
import {
  InfoCircleFilled,
  FileProtectOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadContractSecurityShortDetail } from "@/services/procurementService";
import { SecurityOverviewTab } from "./data";

export default function SecurityDetail({ contractId, securityId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "overview";

  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!securityId) return;

    let cancelled = false;

    const fetchContract = async () => {
      setLoading(true);

      try {
        const response = await loadContractSecurityShortDetail(securityId);

        if (!cancelled) {
          setContract(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setContract(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchContract();

    return () => {
      cancelled = true;
    };
  }, [securityId]);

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
      key: "overview",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: <SecurityOverviewTab securityId={securityId} />,
    },
    {
      key: "extensions",
      label: "Extensions",
      icon: <SafetyCertificateOutlined />,
      content: "extension",
    },
    {
      key: "claims",
      label: "Claims",
      icon: <FileProtectOutlined />,
      content: <span>BoQ</span>,
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading contract..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(contract?.reference_number)} -{" "}
                </span>
                <span>{toSmartTitleCase(contract?.security_type)}</span>
              </>
            ) || "Contractor"
      }
      description="Manage contract security details and associated information."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() =>
        router.push(
          `/procurement/contracts/${encodeURIComponent(contractId)}/?tab=${"securities"}`,
        )
      }
    />
  );
}
