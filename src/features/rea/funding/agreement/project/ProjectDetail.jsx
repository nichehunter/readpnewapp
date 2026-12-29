"use client";

import { useEffect, useState } from "react";
import {
  AgreementProjectOverviewTab,
  AgreementProjectSummaryTab,
} from "./data";
import { AgreementProjectAllocationTab } from "./allocation";
import {
  PieChartOutlined,
  InfoCircleFilled,
  PartitionOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadAgreementProjectShortDetail } from "@/services/fundingService";

export default function ProjectDetail({ agreementProjectId, agreementId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const from = searchParams.get("from");
  const projectId = searchParams.get("projectId");
  const returnTab = searchParams.get("returnTab");
  const activeTab = searchParams.get("tab") || "summary";

  const [agreedProject, setAgreedProject] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!agreementProjectId) return;

    let cancelled = false;

    const fetchSponsor = async () => {
      setLoading(true);

      try {
        const response =
          await loadAgreementProjectShortDetail(agreementProjectId);

        if (!cancelled) {
          setAgreedProject(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setAgreedProject(null);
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
  }, [agreementProjectId]);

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
        <AgreementProjectSummaryTab agreementProjectId={agreementProjectId} />
      ),
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: (
        <AgreementProjectOverviewTab
          agreementProjectId={agreementProjectId}
          agreementId={agreementId}
        />
      ),
    },
    {
      key: "allocations",
      label: "Allocations",
      icon: <PartitionOutlined />,
      content: (
        <AgreementProjectAllocationTab
          agreementId={agreementId}
          agreementProjectId={agreementProjectId}
          projectId={agreedProject?.project__id}
          status={agreedProject?.status}
        />
      ),
    },
  ];

  const handleBack = () => {
    const params = new URLSearchParams();
    params.set("tab", "project");
    const query = params.toString();

    if (from === "project" && projectId && returnTab) {
      router.push(
        `/projects/${encodeURIComponent(projectId)}/?tab=${returnTab}`,
      );
      return;
    }

    router.push(
      `/funding/agreements/${encodeURIComponent(agreementId)}${query ? `?${query}` : ""}`,
    );
  };

  return (
    <DetailPage
      title={
        loading
          ? "Loading agreement project..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(agreedProject?.project__code)} {" -- "}
                  {toUpperCase(agreedProject?.agreement__reference_number)}
                </span>
              </>
            ) || "Agreement Project"
      }
      description="Manage agreement project details and associated allocations."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={handleBack}
    />
  );
}
