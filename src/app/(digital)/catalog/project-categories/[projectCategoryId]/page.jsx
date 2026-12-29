"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import ProjectCategoryDetail from "@/features/rea/catalog/projectCategory/ProjectCategoryDetail";

export default function ProjectCategoryDetailPage({ params }) {
  const router = useRouter();
  const { projectCategoryId } = use(params);

  return (
    <ProjectCategoryDetail
      projectCategoryId={projectCategoryId}
      onBack={() => router.push("/administration/project-categories")}
    />
  );
}
