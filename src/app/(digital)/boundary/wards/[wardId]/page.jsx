"use client";

import { useRouter } from "next/navigation";

import WardDetail from "@/features/rea/boundary/ward/WardDetail";

export default function WardDetailPage({ params }) {
  const router = useRouter();
  const { wardId } = params;

  return <WardDetail wardId={wardId} />;
}
