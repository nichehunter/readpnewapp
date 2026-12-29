"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import StaffDetail from "@/features/administration/staff/StaffDetail";

export default function StaffDetailPage({ params }) {
  const router = useRouter();
  const { staffId } = use(params);

  return (
    <StaffDetail
      staffId={staffId}
      onBack={() => router.push("/administration/staff")}
    />
  );
}
