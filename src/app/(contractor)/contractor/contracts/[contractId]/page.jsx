"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ContractDeatil from "@/features/contractor/contract/ContractDetail";
import "@/styles/digital/procurement/contractsummary.scss";

export default function ContractDeatilPage({ params }) {
  const router = useRouter();
  const { contractId } = use(params);

  return <ContractDeatil contractId={contractId} />;
}
