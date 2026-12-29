"use client";

import { useEffect, useState } from "react";
import {
  PieChartOutlined,
  InfoCircleFilled,
  FileProtectOutlined,
  ProjectOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadSponsorShortDetail } from "@/services/fundingService";
import { SponsorSummaryTab, SponsorOverviewTab } from "./data";

export default function SponsorDetail({ sponsorId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";

  const [sponsor, setSponsor] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sponsorId) return;

    let cancelled = false;

    const fetchSponsor = async () => {
      setLoading(true);

      try {
        const response = await loadSponsorShortDetail(sponsorId);

        if (!cancelled) {
          setSponsor(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setSponsor(null);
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
  }, [sponsorId]);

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
      content: <SponsorSummaryTab sponsorId={sponsorId} />,
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: <SponsorOverviewTab sponsorId={sponsorId} />,
    },
    {
      key: "agreements",
      label: "Agreements",
      icon: <FileProtectOutlined />,
      content: <span>Agreements</span>,
    },
    {
      key: "project",
      label: "Project",
      icon: <ProjectOutlined />,
      content: <span>Project</span>,
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading sponsor..."
          : (
              <>
                <span className="me-2">{toUpperCase(sponsor?.code)} - </span>
                <span>{toSmartTitleCase(sponsor?.name)}</span>
              </>
            ) || "Sponsor"
      }
      description="Manage sponsor details and associated agreements."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() => router.push("/funding/sponsors")}
    />
  );
}
