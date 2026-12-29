"use client";

import { useEffect } from "react";
import { useUserId } from "@/hooks/useAuth";
import { useApprovalStore } from "@/store/approvalStore";

const REFRESH_INTERVAL = 60 * 1000;

export function useApprovalCount(enabled = true) {
  const userId = useUserId();

  const pendingCount = useApprovalStore((state) => state.pendingCount);

  const officerId = useApprovalStore((state) => state.officerId);

  const fetchPendingCount = useApprovalStore(
    (state) => state.fetchPendingCount,
  );

  const reset = useApprovalStore((state) => state.reset);

  useEffect(() => {
    if (!userId || !enabled) {
      reset();
      return;
    }

    fetchPendingCount(userId);

    const refresh = () => {
      if (document.visibilityState === "visible") {
        fetchPendingCount(userId);
      }
    };

    const interval = setInterval(refresh, REFRESH_INTERVAL);

    window.addEventListener("focus", refresh);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refresh);
      reset();
    };
  }, [userId, enabled, fetchPendingCount, reset]);

  return enabled && officerId === userId ? pendingCount : 0;
}
