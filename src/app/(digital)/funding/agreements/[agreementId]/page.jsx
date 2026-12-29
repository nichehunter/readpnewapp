"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import AgreementDetail from "@/features/rea/funding/agreement/AgreementDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function AgreementDetailPage({ params }) {
  const router = useRouter();
  const { agreementId } = use(params);

  return <AgreementDetail agreementId={agreementId} />;
}
