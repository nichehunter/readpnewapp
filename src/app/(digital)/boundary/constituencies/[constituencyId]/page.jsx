"use client";

import { useRouter } from "next/navigation";

import ConstituencyDetail from "@/features/rea/boundary/constituency/ConstituencyDetail";

export default function ConstituencyDetailPage({ params }) {
  const router = useRouter();
  const { constituencyId } = params;

  return <ConstituencyDetail constituencyId={constituencyId} />;
}
