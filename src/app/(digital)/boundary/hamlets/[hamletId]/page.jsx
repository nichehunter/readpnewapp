"use client";

import { useRouter } from "next/navigation";

import HamletDetail from "@/features/rea/boundary/hamlet/HamletDetail";

export default function HamletDetailPage({ params }) {
  const router = useRouter();
  const { hamletId } = params;

  return <HamletDetail hamletId={hamletId} />;
}
