"use client";

import { useEffect, useState } from "react";
import { ContractSummaryTab, ContractOverviewTab } from "./data";
import {
  PieChartOutlined,
  InfoCircleFilled,
  FileProtectOutlined,
  UnorderedListOutlined,
  SafetyCertificateOutlined,
  FileAddOutlined,
  FileDoneOutlined,
  ApartmentOutlined,
  ProfileOutlined,
  AimOutlined,
  AppstoreOutlined,
  ScheduleOutlined,
  ProjectOutlined,
  DeploymentUnitOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadContractShortDetail } from "@/services/procurementService";
import { ContractSecurityTab } from "./security";
import { ContractDocumentTab } from "./document";
import { ContractBoQTab } from "./boq";

export default function ContractDetail({ contractId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const from = searchParams.get("from");
  const contractorId = searchParams.get("contractorId");
  const returnTab = searchParams.get("returnTab");
  const activeTab = searchParams.get("tab") || "summary";

  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!contractId) return;

    let cancelled = false;

    const fetchContract = async () => {
      setLoading(true);

      try {
        const response = await loadContractShortDetail(contractId);

        if (!cancelled) {
          setContract(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setContract(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchContract();

    return () => {
      cancelled = true;
    };
  }, [contractId]);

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
      content: <ContractSummaryTab contractId={contractId} />,
    },
    {
      key: "info",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: <ContractOverviewTab contractId={contractId} />,
    },
    {
      key: "securities",
      label: "Securities",
      icon: <SafetyCertificateOutlined />,
      content: (
        <ContractSecurityTab
          contractId={contractId}
          status={contract?.status}
        />
      ),
    },
    {
      key: "documents",
      label: "Documents",
      icon: <FileProtectOutlined />,
      content: (
        <ContractDocumentTab
          contractId={contractId}
          status={contract?.status}
        />
      ),
    },
    {
      key: "addendums",
      label: "Addendums",
      icon: <FileAddOutlined />,
      content: <span>Addendums</span>,
    },
    {
      key: "boq",
      label: "BoQ",
      icon: <ApartmentOutlined />,
      content: (
        <ContractBoQTab contractId={contractId} status={contract?.status} />
      ),
    },
    {
      key: "scope",
      label: "Work Scope",
      icon: <ProfileOutlined />,
      content: <span>Work Scope</span>,
    },
    {
      key: "survey",
      label: "Survey",
      icon: <AimOutlined />,
      content: <span>Survey</span>,
    },
    {
      key: "register",
      label: "Material Register",
      icon: <AppstoreOutlined />,
      content: <span>Material Register</span>,
    },
    {
      key: "schedules",
      label: "Schedules",
      icon: <ScheduleOutlined />,
      children: [
        {
          key: "implementation",
          label: "Implementation",
          icon: <ProjectOutlined />,
          content: <span>Implementation</span>,
        },
        {
          key: "materials",
          label: "Materials",
          icon: <AppstoreOutlined />,
          content: <span>Materials</span>,
        },
        {
          key: "poles",
          label: "Pole Schedule",
          icon: <DeploymentUnitOutlined />,
          content: <span>Pole Schedule</span>,
        },
      ],
    },
    {
      key: "invoice",
      label: "Invoice",
      icon: <FileDoneOutlined />,
      content: <span>Invoice</span>,
    },
  ];

  const handleBack = () => {
    if (contractorId) {
      const params = new URLSearchParams();
      params.set("tab", returnTab);
      router.push(
        `/procurement/contractors/${encodeURIComponent(contractorId)}?${params.toString()}`,
      );
      return;
    }

    router.push("/procurement/contracts");
  };

  return (
    <DetailPage
      title={
        loading
          ? "Loading contract..."
          : (
              <>
                <span className="me-2">
                  {toUpperCase(contract?.contract_number)} -{" "}
                </span>
                <span>{toSmartTitleCase(contract?.title)}</span>
              </>
            ) || "Contractor"
      }
      description="Manage contract details and associated information."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={handleBack}
    />
  );
}
