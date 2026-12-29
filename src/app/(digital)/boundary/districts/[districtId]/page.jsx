"use client";

import { useRouter } from "next/navigation";

import DistrictDetail from "@/features/rea/boundary/district/DistrictDetail";

export default function DistrictDetailPage({ params }) {
  const router = useRouter();
  const { districtId } = params;

  return <DistrictDetail districtId={districtId} />;
}
