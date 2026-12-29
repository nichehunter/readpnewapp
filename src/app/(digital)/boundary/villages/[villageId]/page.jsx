"use client";

import { useRouter } from "next/navigation";

import VillageDetail from "@/features/rea/boundary/village/VillageDetail";

export default function VillageDetailPage({ params }) {
  const router = useRouter();
  const { villageId } = params;

  return <VillageDetail villageId={villageId} />;
}
