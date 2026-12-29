"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ContractorDetail from "@/features/rea/procurement/contractor/ContractorDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function ContractorDetailPage({ params }) {
  const router = useRouter();
  const { contractorId } = use(params);

  return <ContractorDetail contractorId={contractorId} />;
}
