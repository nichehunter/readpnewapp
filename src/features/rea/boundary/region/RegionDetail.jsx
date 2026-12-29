"use client";

import { useEffect, useState } from "react";
import { InfoCircleFilled, PieChartOutlined } from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { loadBoundaryShortDetail } from "@/services/boundaryService";
import BoundarySummaryTab from "@/features/boundary/dasboard/Summary";
import { toSmartTitleCase } from "@/utils/char";

export default function RegionDetail({ regionId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";

  const [region, setRegion] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!regionId) return;

    let cancelled = false;

    const fetchRegion = async () => {
      setLoading(true);

      try {
        const response = await loadBoundaryShortDetail(regionId);

        if (!cancelled) {
          setRegion(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load project category:", error);
          setRegion(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchRegion();

    return () => {
      cancelled = true;
    };
  }, [regionId]);

  const tabs = [
    {
      key: "summary",
      label: "Summary",
      icon: <PieChartOutlined />,
      content: <BoundarySummaryTab boundaryId={regionId} />,
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: <span>Overview goes here</span>,
    },
  ];

  const handleTabChange = (key) => {
    const params = new URLSearchParams(searchParams.toString());

    params.set("tab", key);

    router.replace(`?${params.toString()}`, {
      scroll: false,
    });
  };

  return (
    <DetailPage
      title={
        loading
          ? "Loading region..."
          : toSmartTitleCase(region?.name) || "Project Category"
      }
      description="Manage region details and associated milestones."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() => router.push("/boundary/regions")}
    />
  );
}
