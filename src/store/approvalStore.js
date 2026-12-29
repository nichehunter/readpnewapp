import { create } from "zustand";
import { loadPendingApprovalCount } from "@/services/approvalService";

export const useApprovalStore = create((set, get) => ({
  pendingCount: 0,
  loading: false,
  officerId: null,
  requestId: 0,

  fetchPendingCount: async (officerId) => {
    if (!officerId) return;

    const requestId = get().requestId + 1;

    set({
      loading: true,
      officerId,
      requestId,
      ...(get().officerId !== officerId ? { pendingCount: 0 } : {}),
    });

    try {
      const count = await loadPendingApprovalCount(officerId);

      if (get().requestId !== requestId) return;

      set({
        pendingCount: count,
        loading: false,
      });
    } catch (error) {
      if (get().requestId !== requestId) return;

      console.error("Unable to load pending approval count:", error);

      set({ loading: false });
    }
  },

  refreshPendingCount: async () => {
    const { officerId, fetchPendingCount } = get();

    if (officerId) {
      await fetchPendingCount(officerId);
    }
  },

  reset: () =>
    set((state) => ({
      pendingCount: 0,
      loading: false,
      officerId: null,
      requestId: state.requestId + 1,
    })),
}));
