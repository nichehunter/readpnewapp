"use client";

import { useEffect, useState } from "react";
import {
  PieChartOutlined,
  InfoCircleOutlined,
  EnvironmentOutlined,
  PartitionOutlined,
  ProjectOutlined,
  CalculatorOutlined,
  HistoryOutlined,
  BranchesOutlined,
  FundOutlined,
  TransactionOutlined,
  FileProtectOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { loadProjectShort } from "@/services/projectService";
import {
  loadScenarioShortDetail,
  loadLotShortDetail,
} from "@/services/planningService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import {
  LotContractTab,
  LotCostEstimationTab,
  LotFundingAllocationTab,
  LotMilestonesTab,
  ProjectLocationsTab,
  ProjectLotOverviewTab,
  ProjectLotSummaryTab,
} from "./data";

export default function ProjectLotDetail({ scenarioId, projectId, lotId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "summary";
  const [project, setProject] = useState(null);
  const [scenario, setScenario] = useState(null);
  const [lot, setLot] = useState(null);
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
      try {
        const response = await loadScenarioShortDetail(scenarioId);

        if (!cancelled) {
          setScenario(response);
        }
      } catch (error) {
        if (!cancelled) {
          setScenario(null);
        }
      }
    };

    fetchScenario();

    return () => {
      cancelled = true;
    };
  }, [scenarioId]);

  useEffect(() => {
    const fetchLot = async () => {
      setLoading(true);
      try {
        const data = await loadLotShortDetail(lotId);

        setLot(data);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };

    if (lotId) {
      fetchLot();
    }
  }, [lotId]);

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
      content: <ProjectLotSummaryTab lotId={lotId} />,
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleOutlined />,
      content: <ProjectLotOverviewTab lotId={lotId} project={project} />,
    },
    {
      key: "location",
      label: "Location",
      icon: <EnvironmentOutlined />,
      content: <ProjectLocationsTab lotId={lotId} />,
    },
    {
      key: "activity",
      label: "Milestones & Activities",
      icon: <ProjectOutlined />,
      content: <LotMilestonesTab lotId={lotId} />,
    },
    {
      key: "cost",
      label: "Cost Items",
      icon: <CalculatorOutlined />,
      content: <LotCostEstimationTab lotId={lotId} />,
    },
    {
      key: "funding",
      label: "Funding",
      icon: <FundOutlined />,
      children: [
        {
          key: "allocations",
          label: "Funding Allocations",
          icon: <PartitionOutlined />,
          content: (
            <LotFundingAllocationTab lotId={lotId} projectId={projectId} />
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
      content: <LotContractTab lotId={lotId} />,
    },
  ];

  const handleBack = () => {
    const params = new URLSearchParams();
    if (scenarioId) {
      params.set("tab", "lot");
      const query = params.toString();

      router.push(
        `/projects/${encodeURIComponent(projectId)}/planning/scenarios/${encodeURIComponent(scenarioId)}${query ? `?${query}` : ""}`,
      );
    } else {
      params.set("tab", "lot");
      const query = params.toString();

      router.push(
        `/projects/${encodeURIComponent(projectId)}${query ? `?${query}` : ""}`,
      );
    }
  };

  return (
    <DetailPage
      parent={[
        {
          label: "Project",
          title: `${toUpperCase(project?.code) || ""} - ${toSmartTitleCase(project?.name) || ""}`,
          href: `/projects/${encodeURIComponent(projectId)}?tab=lot`,
        },
        ...(scenarioId
          ? [
              {
                label: "Scenario",
                title: `${toUpperCase(scenario?.code) || ""} - ${toSmartTitleCase(scenario?.name) || ""}`,
                href: `/projects/${encodeURIComponent(projectId)}/planning/scenarios/${encodeURIComponent(scenarioId)}?tab=lot`,
              },
            ]
          : []),
      ]}
      title={
        loading
          ? "Loading lot..."
          : (
              <>
                <span className="me-2">{toUpperCase(lot?.code)} - </span>
                <span>{toSmartTitleCase(lot?.name)}</span>
              </>
            ) || "Scenario"
      }
      description="Manage lot details and associated data."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={handleBack}
    />
  );
}
