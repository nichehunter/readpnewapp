"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import DisbursementDetail from "@/features/rea/funding/agreement/disbursment/DisbursementDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function DisbursementDetailPage({ params }) {
  const router = useRouter();
  const { agreementId, disbursementId } = use(params);

  return (
    <DisbursementDetail
      agreementId={agreementId}
      disbursementId={disbursementId}
    />
  );
}
