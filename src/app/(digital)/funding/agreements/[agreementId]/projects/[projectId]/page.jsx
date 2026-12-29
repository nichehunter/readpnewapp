"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ProjectDetail from "@/features/rea/funding/agreement/project/ProjectDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function DisbursementDetailPage({ params }) {
  const router = useRouter();
  const { agreementId, projectId } = use(params);

  return (
    <ProjectDetail
      agreementId={agreementId}
      agreementProjectId={projectId}
    />
  );
}
