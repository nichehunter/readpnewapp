"use client";

import { useRouter } from "next/navigation";

import HouseholdDetail from "@/features/rea/boundary/household/HouseholdDetail";

export default function HouseholdDetailPage({ params }) {
  const router = useRouter();
  const { householdId } = params;

  return <HouseholdDetail householdId={householdId} />;
}
