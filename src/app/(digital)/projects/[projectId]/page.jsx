"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import ProjectDetail from "@/features/rea/project/ProjectDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function ProjectDetailPage({ params }) {
  const router = useRouter();
  const { projectId } = use(params);

  return <ProjectDetail projectId={projectId} />;
}
