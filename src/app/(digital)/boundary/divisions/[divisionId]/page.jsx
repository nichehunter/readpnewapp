"use client";

import { useRouter } from "next/navigation";

import DivisionDetail from "@/features/rea/boundary/division/DivisionDetail";

export default function DivisionDetailPage({ params }) {
  const router = useRouter();
  const { divisionId } = params;

  return <DivisionDetail divisionId={divisionId} />;
}
