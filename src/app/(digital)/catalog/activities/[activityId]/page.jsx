"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import ActivityDetail from "@/features/rea/catalog/activity/ActivityDetail";

export default function ActivityDetailPage({ params }) {
  const router = useRouter();
  const { activityId } = use(params);

  return (
    <ActivityDetail
      activityId={activityId}
      onBack={() => router.push("/administration/activities")}
    />
  );
}
