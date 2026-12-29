"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ContractDeatil from "@/features/rea/procurement/contract/ContractDeatil";
import "@/styles/digital/procurement/contractsummary.scss";

export default function ContractDeatilPage({ params }) {
  const router = useRouter();
  const { contractId } = use(params);

  return <ContractDeatil contractId={contractId} />;
}
