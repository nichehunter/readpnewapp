"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ContractDetail from "@/features/contractmanager/contracts/ContractDetail";
import "@/styles/digital/procurement/contractsummary.scss";

export default function ContractDetailPage({ params }) {
  const router = useRouter();
  const { contractId } = use(params);

  return <ContractDetail contractId={contractId} />;
}
