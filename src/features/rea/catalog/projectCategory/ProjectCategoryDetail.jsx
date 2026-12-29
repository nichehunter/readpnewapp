"use client";

import { useEffect, useState } from "react";
import { InfoCircleFilled, CheckCircleFilled } from "@ant-design/icons";
import { useRouter, useSearchParams } from "next/navigation";

import { ProjectCategoryTab, ProjectCategoryMilestoneTab } from "./detail";

import DetailPage from "@/components/common/DetailPage";
import { loadProjectCategoryDetail } from "@/services/catalogService";
import { toSmartTitleCase } from "@/utils/char";

export default function ProjectCategoryDetail({ projectCategoryId }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeTab = searchParams.get("tab") || "info";

  const [category, setCategory] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectCategoryId) return;

    let cancelled = false;

    const fetchCategory = async () => {
      setLoading(true);

      try {
        const response = await loadProjectCategoryDetail(projectCategoryId);

        if (!cancelled) {
          setCategory(response?.data ?? response);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load project category:", error);
          setCategory(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchCategory();

    return () => {
      cancelled = true;
    };
  }, [projectCategoryId]);

  const tabs = [
    {
      key: "info",
      label: "Category Info",
      icon: <InfoCircleFilled />,
      content: (
        <ProjectCategoryTab
          projectCategoryId={projectCategoryId}
          onUpdated={(updatedCategory) => {
            setCategory((previous) => ({
              ...previous,
              ...updatedCategory,
            }));
          }}
        />
      ),
    },
    {
      key: "milestones",
      label: "Milestones",
      icon: <CheckCircleFilled />,
      content: (
        <ProjectCategoryMilestoneTab projectCategoryId={projectCategoryId} />
      ),
    },
  ];

  const handleTabChange = (key) => {
    const params = new URLSearchParams(searchParams.toString());

    params.set("tab", key);

    router.replace(`?${params.toString()}`, {
      scroll: false,
    });
  };

  return (
    <DetailPage
      title={
        loading
          ? "Loading category..."
          : toSmartTitleCase(category?.name) || "Project Category"
      }
      description="Manage project category details and associated milestones."
      tabs={tabs}
      defaultActiveTab={activeTab}
      onTabChange={handleTabChange}
      onBack={() => router.push("/catalog/project-categories")}
    />
  );
}
