"use client";

import { useEffect, useState } from "react";
import {
  PieChartOutlined,
  InfoCircleFilled,
  DashboardOutlined,
  EnvironmentOutlined,
  FundOutlined,
  FileProtectOutlined,
  ToolOutlined,
  SafetyCertificateOutlined,
  DollarCircleOutlined,
  DeploymentUnitOutlined,
  ApartmentOutlined,
  HistoryOutlined,
  BranchesOutlined,
  FileTextOutlined,
  PartitionOutlined,
  ProjectOutlined,
  CalculatorOutlined,
  TransactionOutlined,
  LockOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ProjectOverviewTab,
  ProjectSummaryTab,
  ProjectPlanningScenarioTab,
  ProjectWorkflowTab,
  ProjectContractTab,
  ProjectClosureTab,
} from "./data";

import DetailPage from "@/components/common/DetailPage";
import { loadProjectShort } from "@/services/projectService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import {
  PlanningScenarioLotsTab,
  PlanningScenarioMilestoneActivitiesTab,
  PlanningScenarioSummaryTab,
  ScenarioCostBOQTab,
} from "./planning/data";
import { loadScenarioShortDetail } from "@/services/planningService";
import { ProjectLocationsTab } from "./lots/data";
import { ProjectFundingAgreementTab, ProjectAllocationTab } from "./funding";

export default function ProjectDetail({ projectId }) {
  const [scenario, setScenario] = useState(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectId) return;

    let cancelled = false;

    const fetchProject = async () => {
      setLoading(true);

      try {
        const response = await loadProjectShort(projectId);

        if (!cancelled) {
          setProject(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setProject(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchProject();

    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    if (!project?.baseline_scenario_id) return;

    let cancelled = false;

    const fetchScenario = async () => {
      setLoading(true);

      try {
        const response = await loadScenarioShortDetail(
          project?.baseline_scenario_id,
        );

        if (!cancelled) {
          setScenario(response?.data ?? response);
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
  }, [project]);

  const handleTabChange = (key) => {
    if (loading) return;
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
        <ProjectSummaryTab
          projectId={projectId}
          onTabChange={handleTabChange}
        />
      ),
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: (
        <ProjectOverviewTab
          projectId={projectId}
          onUpdated={(updatedProject) => {
            setProject((previous) => ({
              ...previous,
              ...updatedProject,
            }));
          }}
        />
      ),
    },
    {
      key: "planning",
      label: "Planning & GIS",
      icon: <EnvironmentOutlined />,

      ...(project?.has_baseline
        ? {
            children: [
              {
                key: "scenarios",
                label: "Scenarios",
                icon: <BranchesOutlined />,
                content: (
                  <PlanningScenarioSummaryTab
                    scenarioId={project?.baseline_scenario_id}
                    projectId={projectId}
                    hasBaseline={project?.has_baseline}
                  />
                ),
              },
              {
                key: "lot",
                label: "Lots",
                icon: <PartitionOutlined />,
                content: (
                  <PlanningScenarioLotsTab
                    scenarioId={project?.baseline_scenario_id}
                    scenario={scenario}
                    project={project}
                    hasBaseline={project?.has_baseline}
                  />
                ),
              },
              {
                key: "location",
                label: "Locations",
                icon: <EnvironmentOutlined />,
                content: <ProjectLocationsTab projectId={projectId} />,
              },
              {
                key: "activity",
                label: "Milestones",
                icon: <ProjectOutlined />,
                content: (
                  <PlanningScenarioMilestoneActivitiesTab
                    scenarioId={project?.baseline_scenario_id}
                    hasBaseline={project?.has_baseline}
                  />
                ),
              },
              {
                key: "cost",
                label: "Cost Estimation",
                icon: <CalculatorOutlined />,
                content: (
                  <ScenarioCostBOQTab
                    scenarioId={project?.baseline_scenario_id}
                  />
                ),
              },
            ],
          }
        : {
            content: <ProjectPlanningScenarioTab projectId={projectId} />,
          }),
    },
    {
      key: "funding",
      label: "Funding",
      icon: <FundOutlined />,
      children: [
        {
          key: "agreement",
          label: "Funding Agreement",
          icon: <FileProtectOutlined />,
          content: (
            <ProjectFundingAgreementTab
              projectId={projectId}
              status={project?.status}
            />
          ),
        },
        {
          key: "allocations",
          label: "Funding Allocations",
          icon: <PartitionOutlined />,
          content: (
            <ProjectAllocationTab
              projectId={projectId}
              status={project?.status}
            />
          ),
        },
        {
          key: "transactions",
          label: "Transactions",
          icon: <TransactionOutlined />,
          content: "Transaction",
        },
      ],
    },
    {
      key: "contracts",
      label: "Contracts",
      icon: <FileProtectOutlined />,
      content: <ProjectContractTab projectId={projectId} />,
    },
    {
      key: "execution",
      label: "Execution",
      icon: <ToolOutlined />,
      content: <span>Execution</span>,
    },
    {
      key: "quality",
      label: "Quality & Inspection",
      icon: <SafetyCertificateOutlined />,
      content: <span>Quality & Inspection</span>,
    },
    {
      key: "finance",
      label: "Finance",
      icon: <DollarCircleOutlined />,
      content: <span>Finance</span>,
    },
    {
      key: "closure",
      label: "Closure",
      icon: <LockOutlined />,
      content: <ProjectClosureTab projectId={projectId} />,
    },
    {
      key: "workflow",
      label: "Workflow",
      icon: <ApartmentOutlined />,
      content: <ProjectWorkflowTab projectId={projectId} />,
    },
    {
      key: "history",
      label: "History",
      icon: <HistoryOutlined />,
      content: <span>Project History</span>,
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading project..."
          : (
              <>
                <span className="me-2">{toUpperCase(project?.code)} - </span>
                <span>{toSmartTitleCase(project?.name)}</span>
              </>
            ) || "Project"
      }
      description="Manage project details and associated milestones."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() => router.push("/projects")}
    />
  );
}
