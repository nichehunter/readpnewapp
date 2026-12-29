"use client";

import { InfoCircleFilled, DollarCircleOutlined } from "@ant-design/icons";
import { MilestoneActivityRateTab, MilestoneActivityTab } from "./detail";
import { useRouter, useSearchParams } from "next/navigation";
import DetailPage from "@/components/common/DetailPage";
import { useEffect, useState } from "react";
import { loadMilestoneActivityDetail } from "@/services/catalogService";
import { toSmartTitleCase } from "@/utils/char";

export default function MilestoneActivityDetail({
  milestoneId,
  milestoneActivityId,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const from = searchParams.get("from");
  const returnTab = searchParams.get("tab");
  const activeTab = searchParams.get("tab") || "info";

  const [milestone, setMilestone] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!milestoneActivityId) return;

    let cancelled = false;

    const fetchMilestone = async () => {
      setLoading(true);

      try {
        const response = await loadMilestoneActivityDetail(milestoneActivityId);

        if (!cancelled) {
          setMilestone(response);
        }
      } catch (error) {
        if (!cancelled) {
          setMilestone(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchMilestone();

    return () => {
      cancelled = true;
    };
  }, [milestoneActivityId]);

  const handleBack = () => {
    if (from === "milestone" && milestoneId) {
      const params = new URLSearchParams();

      if (returnTab) {
        params.set("tab", returnTab);
      }

      const query = params.toString();

      router.push(
        `/catalog/milestones/${encodeURIComponent(milestoneId)}${
          query ? `?${query}` : ""
        }`,
      );

      return;
    }

    router.push(`/catalog/milestones/${encodeURIComponent(milestoneId)}`);
  };

  const tabs = [
    {
      key: "info",
      label: "Activity Info",
      icon: <InfoCircleFilled />,
      content: (
        <MilestoneActivityTab milestoneActivityId={milestoneActivityId} />
      ),
    },
    {
      key: "rate",
      label: "Rate",
      icon: <DollarCircleOutlined />,
      content: (
        <MilestoneActivityRateTab milestoneActivityId={milestoneActivityId} />
      ),
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading milestone activity..."
          : toSmartTitleCase(milestone?.activity) || "Milestone Activity"
      }
      description="Manage activity details and associated rates."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onBack={handleBack}
    />
  );
}
