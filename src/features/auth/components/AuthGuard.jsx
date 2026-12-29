"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { AUTH_STAGES, useAuthStore } from "@/store/authStore";

import {
  getHomeRoute,
  getUserWorkspace,
  WORKSPACES,
} from "@/config/navigation/workspace";

import AuthLoading from "@/components/common/AuthLoading";

const STAGE_ROUTES = {
  [AUTH_STAGES.CHANGE_PASSWORD]: "/password",
  [AUTH_STAGES.OTP_VERIFICATION]: "/otp",
};

const EXCLUDED_RETURN_ROUTES = [
  "/login",
  "/lock",
  "/otp",
  "/password",
  "/reset",
];

const SHARED_STAFF_ROUTES = ["/settings"];

const matchesRoute = (pathname, route) =>
  pathname === route || pathname.startsWith(`${route}/`);

const getSafeReturnPath = (path, fallback) => {
  if (
    typeof path !== "string" ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(path)
  ) {
    return fallback;
  }

  const pathname = path.split(/[?#]/)[0];

  if (EXCLUDED_RETURN_ROUTES.some((route) => matchesRoute(pathname, route))) {
    return fallback;
  }

  return path;
};

const isWorkspacePathAllowed = (pathname, workspace) => {
  switch (workspace) {
    case WORKSPACES.CONTRACTOR:
      return matchesRoute(pathname, "/contractor");

    case WORKSPACES.CONTRACT_MANAGER:
      return (
        matchesRoute(pathname, "/contract-manager") ||
        SHARED_STAFF_ROUTES.some((route) => matchesRoute(pathname, route))
      );

    case WORKSPACES.STAFF:
      return (
        !matchesRoute(pathname, "/contractor") &&
        !matchesRoute(pathname, "/contract-manager")
      );

    default:
      return false;
  }
};

export default function AuthGuard({
  children,
  allowedStage,
  allowedUserTypes,
  allowedWorkspaces,
  publicOnly = false,
  lockOnly = false,
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const stage = useAuthStore((state) => state.stage);
  const user = useAuthStore((state) => state.user);
  const titles = useAuthStore((state) => state.titles);
  const expiresAt = useAuthStore((state) => state.expiresAt);
  const session = useAuthStore((state) => state.session);
  const isLocked = useAuthStore((state) => state.isLocked);
  const returnTo = useAuthStore((state) => state.returnTo);
  const logout = useAuthStore((state) => state.logout);

  const [hydrated, setHydrated] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const unsubscribe = useAuthStore.persist.onFinishHydration(() => {
      setHydrated(true);
    });

    let timer;

    if (useAuthStore.persist.hasHydrated()) {
      timer = setTimeout(() => setHydrated(true), 0);
    }

    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const initialTimer = setTimeout(() => setNow(Date.now()), 0);

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => {
      clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, []);

  const otpExpired =
    stage === AUTH_STAGES.OTP_VERIFICATION &&
    Boolean(expiresAt) &&
    now > 0 &&
    now >= expiresAt;

  const sessionExpiresAt = Date.parse(session?.expires_at || "");

  const sessionExpired =
    stage === AUTH_STAGES.AUTHENTICATED &&
    now > 0 &&
    (!Number.isFinite(sessionExpiresAt) || now >= sessionExpiresAt);

  const isAuthenticated = stage === AUTH_STAGES.AUTHENTICATED;

  const isScreenLocked = isAuthenticated && isLocked === true;

  const userType = user?.user_type?.trim().toLowerCase();

  const workspace = getUserWorkspace(user, titles);

  const dashboardRoute = getHomeRoute(user, titles);

  const isUserTypeAllowed =
    !allowedUserTypes ||
    allowedUserTypes.some((type) => type.toLowerCase() === userType);

  const isWorkspaceAllowed =
    !allowedWorkspaces || allowedWorkspaces.includes(workspace);

  const isWorkspaceRouteAllowed =
    !isAuthenticated || isWorkspacePathAllowed(pathname, workspace);

  const getReturnDestination = () => {
    const safePath = getSafeReturnPath(returnTo, dashboardRoute);

    const returnPathname = safePath.split(/[?#]/)[0];

    return isWorkspacePathAllowed(returnPathname, workspace)
      ? safePath
      : dashboardRoute;
  };

  const getDestination = () => {
    if (!stage || otpExpired || sessionExpired) {
      return "/login";
    }

    if (isScreenLocked) {
      return "/lock";
    }

    if (isAuthenticated) {
      if (lockOnly) {
        return getReturnDestination();
      }

      return dashboardRoute;
    }

    return STAGE_ROUTES[stage] || "/login";
  };

  const destination = getDestination();

  let canRender = false;

  if (hydrated && now > 0 && !otpExpired && !sessionExpired) {
    if (lockOnly) {
      canRender = isScreenLocked;
    } else if (publicOnly) {
      canRender = !stage;
    } else {
      canRender =
        stage === allowedStage &&
        !isScreenLocked &&
        isUserTypeAllowed &&
        isWorkspaceAllowed &&
        isWorkspaceRouteAllowed;
    }
  }

  useEffect(() => {
    if (!hydrated || now === 0) return;

    if (otpExpired || sessionExpired) {
      logout();

      if (pathname !== "/login") {
        router.replace("/login");
      }

      return;
    }

    if (canRender) {
      return;
    }

    if (pathname === destination) {
      return;
    }

    if (
      destination === "/lock" &&
      isScreenLocked &&
      !lockOnly &&
      !EXCLUDED_RETURN_ROUTES.includes(pathname)
    ) {
      const state = useAuthStore.getState();

      if (!state.returnTo) {
        const query = searchParams.toString();

        const currentPage = query ? `${pathname}?${query}` : pathname;

        const safePath = getSafeReturnPath(currentPage, dashboardRoute);

        const returnPathname = safePath.split(/[?#]/)[0];

        state.setReturnTo(
          isWorkspacePathAllowed(returnPathname, workspace)
            ? safePath
            : dashboardRoute,
        );
      }
    }

    router.replace(destination);
  }, [
    hydrated,
    now,
    otpExpired,
    sessionExpired,
    canRender,
    destination,
    pathname,
    searchParams,
    isScreenLocked,
    lockOnly,
    router,
    logout,
    dashboardRoute,
    workspace,
  ]);

  if (!hydrated || now === 0 || !canRender) {
    return <AuthLoading />;
  }

  return children;
}
