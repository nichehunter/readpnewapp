"use client";

import { useEffect, useState } from "react";
import { DocumentOverviewTab } from "./data";
import {
  InfoCircleFilled,
  FileProtectOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadContractDocumentShortDetail } from "@/services/procurementService";

export default function DocumentDetail({ contractId, documentId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "overview";

  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!documentId) return;

    let cancelled = false;

    const fetchContract = async () => {
      setLoading(true);

      try {
        const response = await loadContractDocumentShortDetail(documentId);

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
  }, [documentId]);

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
      content: <DocumentOverviewTab documentId={documentId} />,
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading contract document..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(contract?.reference_number)} -{" "}
                </span>
                <span>{toSmartTitleCase(contract?.category)}</span>
              </>
            ) || "Contractor"
      }
      description="Manage contract document details and associated information."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() =>
        router.push(
          `/procurement/contracts/${encodeURIComponent(contractId)}/?tab=${"documents"}`,
        )
      }
    />
  );
}
