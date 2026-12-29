"use client";

import { useEffect, useState } from "react";
import {
  PieChartOutlined,
  InfoCircleFilled,
  FileProtectOutlined,
  ApartmentOutlined,
  SafetyCertificateOutlined,
  FileAddOutlined,
  FileDoneOutlined,
  ScheduleOutlined,
  ProjectOutlined,
  AppstoreOutlined,
  DeploymentUnitOutlined,
  ProfileOutlined,
  AimOutlined,
  FieldTimeOutlined,
  FileSearchOutlined,
} from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadContractShortDetail } from "@/services/procurementService";
import {
  ContractSummaryTab,
  ContractOverviewTab,
  ContractSecurityTab,
  ContractDocumentTab,
  ContractBoQTab,
  ContractSurveyTab,
  ContractWorkScopeTab,
  ContractScheduleTab,
  ContractMaterialTab,
  ContractMaterialDeliveryTab,
  ContractPoleLineTab,
} from "./data";
import {} from "./data";
import { useAuthStore } from "@/store/authStore";
import {
  ContractInspectionRequestTab,
  ContractMaterialOrderTab,
  ContractWorkProgressTab,
} from "@/features/contractor/contract/data";

export default function ContractDetail({ contractId }) {
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const searchParams = useSearchParams();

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
      content: <ContractSecurityTab contractId={contractId} />,
    },
    {
      key: "documents",
      label: "Documents",
      icon: <FileProtectOutlined />,
      content: <ContractDocumentTab contractId={contractId} />,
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
      content: <ContractBoQTab contractId={contractId} />,
    },
    {
      key: "scope",
      label: "Work Scope",
      icon: <ProfileOutlined />,
      content: <ContractWorkScopeTab contractId={contractId} />,
    },
    {
      key: "survey",
      label: "Survey",
      icon: <AimOutlined />,
      content: (
        <ContractSurveyTab contractId={contractId} currentUserId={user?.id} />
      ),
    },
    {
      key: "register",
      label: "Material Register",
      icon: <AppstoreOutlined />,
      content: <ContractMaterialTab contractId={contractId} />,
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
          content: (
            <ContractScheduleTab
              contractId={contractId}
              contractManagerId={user?.id}
              currentUserId={user?.id}
            />
          ),
        },
        {
          key: "materials",
          label: "Materials",
          icon: <AppstoreOutlined />,
          content: (
            <ContractMaterialOrderTab contractId={contractId} mode="cm"s />
          ),
        },
        {
          key: "poles",
          label: "Pole Schedule",
          icon: <DeploymentUnitOutlined />,
          content: <ContractPoleLineTab contractId={contractId} />,
        },
      ],
    },
    {
      key: "progress",
      label: "Work Progress",
      icon: <FieldTimeOutlined />,
      content: <ContractWorkProgressTab mode="cm" contractId={contractId} />,
    },
    {
      key: "inspection",
      label: "Inspection",
      icon: <FileSearchOutlined />,
      content: (
        <ContractInspectionRequestTab mode="cm" contractId={contractId} />
      ),
    },
    {
      key: "invoice",
      label: "Invoice",
      icon: <FileDoneOutlined />,
      content: <span>Invoice</span>,
    },
  ];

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
      onBack={() => {
        router.push("/contractor/contracts");
      }}
    />
  );
}
