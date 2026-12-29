"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import MilestoneActivityDetail from "@/features/rea/catalog/milestone/detail/activity/MilestoneActivityDetail";

export default function MilestoneActivityDetailPage({ params }) {
  const router = useRouter();
  const { milestoneId, activityId } = use(params);

  return (
    <MilestoneActivityDetail
      milestoneId={milestoneId}
      milestoneActivityId={activityId}
    />
  );
}
