"use client";

import { useEffect, useState } from "react";
import { InfoCircleFilled, ProjectOutlined } from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";
import { RegistryOverviewTab, RegistryCategoryTab } from "./data";

import DetailPage from "@/components/common/DetailPage";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { loadBOQItemRegistryShortDetail } from "@/services/procurementService";

export default function RegistryDetail({ registryId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "overview";

  const [registry, setRegistry] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!registryId) return;

    let cancelled = false;

    const fetchSponsor = async () => {
      setLoading(true);

      try {
        const response = await loadBOQItemRegistryShortDetail(registryId);

        if (!cancelled) {
          setRegistry(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          setRegistry(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchSponsor();

    return () => {
      cancelled = true;
    };
  }, [registryId]);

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
      key: "overview",
      label: "Overview",
      icon: <InfoCircleFilled />,
      content: <RegistryOverviewTab registryId={registryId} />,
    },
    {
      key: "project",
      label: "Project Category",
      icon: <ProjectOutlined />,
      content: <RegistryCategoryTab registryId={registryId} />,
    },
  ];

  return (
    <DetailPage
      title={
        loading
          ? "Loading registry..."
          : (
              <>
                <span className="me-2">{toUpperCase(registry?.code)} - </span>
                <span>{toSmartTitleCase(registry?.name)}</span>
              </>
            ) || "Sponsor"
      }
      description="Manage registry details and associated allocations."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() => router.push("/procurement/boqitemregistry")}
    />
  );
}
