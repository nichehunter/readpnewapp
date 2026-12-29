"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import SecurityDetail from "@/features/rea/procurement/contract/security/SecurityDetail";

export default function SecurityDetailPage({ params }) {
  const router = useRouter();
  const { contractId, securityId } = use(params);

  return <SecurityDetail contractId={contractId} securityId={securityId} />;
}
