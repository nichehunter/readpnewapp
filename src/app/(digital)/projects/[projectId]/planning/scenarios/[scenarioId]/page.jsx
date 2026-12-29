"use client";

import { useRouter } from "next/navigation";
import { use } from "react";
import PlanningScenarioDetail from "@/features/rea/project/planning/PlanningScenarioDetail";
import "@/styles/digital/project/projectsummarytab.scss";

export default function PlanningScenarioDetailPage({ params }) {
  const router = useRouter();
  const { scenarioId, projectId } = use(params);

  return (
    <PlanningScenarioDetail scenarioId={scenarioId} projectId={projectId} />
  );
}
