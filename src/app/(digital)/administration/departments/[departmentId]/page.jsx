"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import DepartmentDetail from "@/features/administration/department/DepartmentDetail";

export default function DepartmentDetailPage({ params }) {
  const router = useRouter();
  const { departmentId } = use(params);

  return (
    <DepartmentDetail
      departmentId={departmentId}
      onBack={() => router.push("/administration/departments")}
    />
  );
}
