"use client";

import { useEffect, useState } from "react";
import {
  PlanningScenarioCandidateTab,
  PlanningScenarioLotsTab,
  PlanningScenarioMilestoneActivitiesTab,
  PlanningScenarioOverviewTab,
  PlanningScenarioSummaryTab,
  ScenarioCostBOQTab,
} from "./data";
import {
  PieChartOutlined,
  InfoCircleOutlined,
  EnvironmentOutlined,
  PartitionOutlined,
  ProjectOutlined,
  CalculatorOutlined,
  HistoryOutlined,
  BranchesOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { loadProjectShort } from "@/services/projectService";
import { loadScenarioShortDetail } from "@/services/planningService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

export default function PlanningScenarioDetail({ scenarioId, projectId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";
  const [project, setProject] = useState(null);
  const [scenario, setScenario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProject = async () => {
      try {
        const data = await loadProjectShort(projectId);

        setProject(data);
      } catch (error) {}
    };

    if (projectId) {
      fetchProject();
    }
  }, [projectId]);

  useEffect(() => {
    if (!scenarioId) return;

    let cancelled = false;

    const fetchScenario = async () => {
      setLoading(true);

      try {
        const response = await loadScenarioShortDetail(scenarioId);

        if (!cancelled) {
          setScenario(response);
        }
      } catch (error) {
        if (!cancelled) {
          setScenario(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchScenario();

    return () => {
      cancelled = true;
    };
  }, [scenarioId]);

  const handleTabChange = (key) => {
    const params = new URLSearchParams(searchParams.toString());

    params.set("tab", key);

    router.replace(`?${params.toString()}`, {
      scroll: false,
    });
  };

  const tabs = [
    {
      key: "summary",
      label: "Summary",
      icon: <PieChartOutlined />,
      content: (
        <PlanningScenarioSummaryTab
          scenarioId={scenarioId}
          projectId={projectId}
        />
      ),
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleOutlined />,
      content: <PlanningScenarioOverviewTab scenarioId={scenarioId} />,
    },
    {
      key: "area",
      label: "Candidate Areas",
      icon: <EnvironmentOutlined />,
      content: (
        <PlanningScenarioCandidateTab
          scenarioId={scenarioId}
          scenario={scenario}
          project={project}
        />
      ),
    },
    {
      key: "lot",
      label: "Lots",
      icon: <PartitionOutlined />,
      content: (
        <PlanningScenarioLotsTab
          scenarioId={scenarioId}
          scenario={scenario}
          project={project}
        />
      ),
    },
    {
      key: "activity",
      label: "Milestones & Activities",
      icon: <ProjectOutlined />,
      content: (
        <PlanningScenarioMilestoneActivitiesTab scenarioId={scenarioId} />
      ),
    },
    {
      key: "cost",
      label: "Cost Estimation",
      icon: <CalculatorOutlined />,
      content: <ScenarioCostBOQTab scenarioId={scenarioId} />,
    },
    {
      key: "revision",
      label: "Revisions",
      icon: <HistoryOutlined />,
      content: <span>Revisions</span>,
    },
    {
      key: "variation",
      label: "Scope Variations",
      icon: <BranchesOutlined />,
      content: <span>Scope Variations</span>,
    },
  ];

  const handleBack = () => {
    const params = new URLSearchParams();
    params.set("tab", "planning");
    const query = params.toString();

    router.push(
      `/projects/${encodeURIComponent(projectId)}${query ? `?${query}` : ""}`,
    );
  };

  return (
    <DetailPage
      parent={{
        label: "Project",
        title: `${toUpperCase(project?.code) || ""} - ${toSmartTitleCase(project?.name) || ""}`,
        href: `/projects/${encodeURIComponent(projectId)}?tab=planning`,
      }}
      title={
        loading
          ? "Loading scenario..."
          : (
              <>
                <span className="me-2">{toUpperCase(scenario?.code)} - </span>
                <span>{toSmartTitleCase(scenario?.name)}</span>
              </>
            ) || "Scenario"
      }
      description="Manage scenario details and associated data."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={handleBack}
    />
  );
}
