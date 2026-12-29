"use client";

import { useAuthStore } from "@/store/authStore";

import {
  getUserWorkspace,
  getHomeRoute,
  WORKSPACES,
} from "@/config/navigation/workspace";

export const useUser = () => useAuthStore((state) => state.user);

export const useUserId = () => useAuthStore((state) => state.user?.id ?? null);

export const useUserType = () =>
  useAuthStore((state) => state.user?.user_type ?? null);

export const useUserEmail = () =>
  useAuthStore((state) => state.user?.email ?? null);

export const useUserFullName = () =>
  useAuthStore((state) => state.user?.full_name ?? null);

export const useDepartmentId = () =>
  useAuthStore((state) => state.user?.department?.id ?? null);

export const useOrganizationId = () =>
  useAuthStore((state) => state.user?.organization?.id ?? null);

export const useTitles = () => useAuthStore((state) => state.titles);

export const usePermissions = () => useAuthStore((state) => state.permissions);

export const useHasTitle = (title) =>
  useAuthStore((state) => state.titles.includes(title));

export const useHasPermission = (permission) =>
  useAuthStore((state) => state.permissions.includes(permission));

export const useHasAnyPermission = (permissions = []) =>
  useAuthStore((state) =>
    permissions.some((permission) => state.permissions.includes(permission)),
  );

export const useHasAllPermissions = (permissions = []) =>
  useAuthStore((state) =>
    permissions.every((permission) => state.permissions.includes(permission)),
  );

export const useWorkspace = () =>
  useAuthStore((state) => getUserWorkspace(state.user, state.titles));

export const useHomeRoute = () =>
  useAuthStore((state) => getHomeRoute(state.user, state.titles));

export const useIsStaff = () =>
  useAuthStore((state) => state.user?.user_type === "staff");

export const useIsContractor = () =>
  useAuthStore((state) => state.user?.user_type === "contractor");

export const useIsContractManager = () =>
  useAuthStore(
    (state) =>
      getUserWorkspace(state.user, state.titles) ===
      WORKSPACES.CONTRACT_MANAGER,
  );
