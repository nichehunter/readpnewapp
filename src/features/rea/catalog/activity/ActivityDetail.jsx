"use client";

import { InfoCircleFilled } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { loadActivityDetail } from "@/services/catalogService";
import { useRouter } from "next/navigation";
import DetailPage from "@/components/common/DetailPage";
import { ActivityTab } from "./detail";
import { toSmartTitleCase } from "@/utils/char";

export default function ActivityDetail({ activityId }) {
  const router = useRouter();
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activityId) return;

    let cancelled = false;

    const fetchActivity = async () => {
      setLoading(true);

      try {
        const response = await loadActivityDetail(activityId);

        if (!cancelled) {
          setActivity(response);
        }
      } catch (error) {
        if (!cancelled) {
          setActivity(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchActivity();

    return () => {
      cancelled = true;
    };
  }, [activityId]);

  const tabs = [
    {
      key: "info",
      label: "Activity Info",
      icon: <InfoCircleFilled />,
      content: <ActivityTab activityId={activityId} />,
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
          ? "Loading activity..."
          : toSmartTitleCase(activity?.name) || "Activity"
      }
      description="Manage activity details and settings"
      tabs={tabs}
      defaultActiveTab="info"
      onTabChange={handleTabChange}
      onBack={() => router.push("/catalog/activities")}
    />
  );
}
