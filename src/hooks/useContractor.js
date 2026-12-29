"use client";

import { useAuthStore } from "@/store/authStore";

export function useContractor() {
  const companyId = useAuthStore((state) =>
    state.user?.user_type === "contractor"
      ? (state.user?.company_id ?? null)
      : null,
  );

  return {
    companyId,
  };
}
