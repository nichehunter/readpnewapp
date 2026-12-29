"use client";

import { useRouter } from "next/navigation";

import RegionDetail from "@/features/rea/boundary/region/RegionDetail";
import { use } from "react";

export default function RegionDetailPage({ params }) {
  const router = useRouter();
  const { regionId } = use(params);

  return <RegionDetail regionId={regionId} />;
}
