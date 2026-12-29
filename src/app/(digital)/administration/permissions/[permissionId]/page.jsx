"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import PermissionDetail from "@/features/administration/permission/PermissionDetail";

export default function PermissionDetailPage({ params }) {
  const router = useRouter();
  const { permissionId } = use(params);

  return (
    <PermissionDetail
      permissionId={permissionId}
      onBack={() => router.push("/administration/permissions")}
    />
  );
}
