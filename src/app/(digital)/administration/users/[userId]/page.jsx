"use client";

import { useRouter } from "next/navigation";
import { use } from "react";

import UserDetail from "@/features/administration/user/UserDetail";

export default function UserDetailPage({ params }) {
  const router = useRouter();
  const { userId } = use(params);

  return (
    <UserDetail
      userId={userId}
      onBack={() => router.push("/administration/users")}
    />
  );
}
