"use client";

import {
  AppstoreOutlined,
  DollarCircleOutlined,
  InfoCircleFilled,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";
import { loadMilestoneDetail } from "@/services/catalogService";
import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase } from "@/utils/char";
import { MilestoneTab, RateTab, ActivityTab } from "./detail";
import { ActivityRateTab } from "./detail/ActivityRateTab";

export default function MilestoneDetail({ milestoneId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const from = searchParams.get("from");
  const categoryId = searchParams.get("categoryId");
  const returnTab = searchParams.get("tab");
  const activeTab = searchParams.get("tab") || "info";

  const [milestone, setMilestone] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!milestoneId) return;

    let cancelled = false;

    const fetchMilestone = async () => {
      setLoading(true);

      try {
        const response = await loadMilestoneDetail(milestoneId);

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
  }, [milestoneId]);

  const handleBack = () => {
    if (from === "project-category" && categoryId) {
      const params = new URLSearchParams();

      if (returnTab) {
        params.set("tab", returnTab);
      }

      const query = params.toString();

      router.push(
        `/catalog/project-categories/${encodeURIComponent(categoryId)}${
          query ? `?${query}` : ""
        }`,
      );

      return;
    }

    router.push("/catalog/milestones");
  };

  const hasRate = milestone?.costing_method === "milestone";

  const tabs = [
    {
      key: "info",
      label: "Milestone Info",
      icon: <InfoCircleFilled />,
      content: <MilestoneTab milestoneId={milestoneId} />,
    },
    {
      key: "activities",
      label: "Activities",
      icon: <AppstoreOutlined />,
      content: <ActivityTab milestoneId={milestoneId} />,
    },
    ...(hasRate
      ? [
          {
            key: "rate",
            label: "Rate",
            icon: <DollarCircleOutlined />,
            content: <RateTab milestoneId={milestoneId} />,
          },
        ]
      : [
          {
            key: "rate",
            label: "Rate",
            icon: <DollarCircleOutlined />,
            content: <ActivityRateTab milestoneId={milestoneId} />,
          },
        ]),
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
          ? "Loading milestone..."
          : toSmartTitleCase(milestone?.name) || "Milestone"
      }
      description="Manage milestone details and associated activities."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onBack={handleBack}
      onTabChange={handleTabChange}
    />
  );
}
