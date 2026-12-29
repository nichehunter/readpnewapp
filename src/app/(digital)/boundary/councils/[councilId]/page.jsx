"use client";

import { useRouter } from "next/navigation";

import CouncilDetail from "@/features/rea/boundary/council/CouncilDetail";

export default function CouncilDetailPage({ params }) {
  const router = useRouter();
  const { councilId } = params;

  return <CouncilDetail councilId={councilId} />;
}
