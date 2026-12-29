"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import OrganizationDetail from "@/features/administration/organization/OrganizationDetail";

export default function OrganizationDetailPage({ params }) {
  const router = useRouter();
  const { organizationId } = use(params);

  return (
    <OrganizationDetail
      organizationId={organizationId}
      onBack={() => router.push("/administration/organizations")}
    />
  );
}
