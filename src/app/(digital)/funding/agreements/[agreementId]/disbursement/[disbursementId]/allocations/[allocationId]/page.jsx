"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import AllocationDetail from "@/features/rea/funding/agreement/project/allocation/AllocationDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function AllocationDetailPage({ params }) {
  const router = useRouter();
  const { agreementId, projectId, allocationId } = use(params);

  return (
    <AllocationDetail
      agreementId={agreementId}
      agreementProjectId={projectId}
      allocationId={allocationId}
    />
  );
}
