"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ProjectLotDetail from "@/features/rea/project/lots/LotDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function ProjectLotDetailPage({ params }) {
  const router = useRouter();
  const { lotId, projectId } = use(params);

  return <ProjectLotDetail projectId={projectId} lotId={lotId} />;
}
