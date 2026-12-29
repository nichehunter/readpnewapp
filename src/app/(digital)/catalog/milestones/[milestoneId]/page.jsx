"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import MilestoneDetail from "@/features/rea/catalog/milestone/MilestoneDetail";

export default function MilestoneDetailPage({ params }) {
  const router = useRouter();
  const { milestoneId } = use(params);

  return (
    <MilestoneDetail
      milestoneId={milestoneId}
    />
  );
}
