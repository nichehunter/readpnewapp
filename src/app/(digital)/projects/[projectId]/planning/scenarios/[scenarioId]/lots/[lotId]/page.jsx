"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ProjectLotDetail from "@/features/project/lots/LotDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function ProjectLotDetailPage({ params }) {
  const router = useRouter();
  const { lotId, scenarioId, projectId } = use(params);

  return (
    <ProjectLotDetail
      scenarioId={scenarioId}
      projectId={projectId}
      lotId={lotId}
    />
  );
}
