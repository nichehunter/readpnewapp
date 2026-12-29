"use client";

import { useEffect, useRef } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

import { useAuthStore, AUTH_STAGES } from "@/store/authStore";

import {
  refreshAccessToken,
  renewSession,
  validateSession,
} from "@/services/authSessionService";

const SESSION_RENEW_WINDOW = 15 * 60 * 60 * 1000; // 15 hours
const TOKEN_REFRESH_WINDOW = 12 * 60 * 60 * 1000; // 12 hours

// Consider the user idle after 5 minutes without activity.
// Adjust this to your application's policy.
const IDLE_TIMEOUT = 5 * 60 * 60 * 1000; // 5 hours
const CHECK_INTERVAL = 60 * 60 * 1000; // 1 hour

// const SESSION_RENEW_WINDOW = 5 * 60 * 1000;
// const TOKEN_REFRESH_WINDOW = 2 * 60 * 1000;

// // Consider the user idle after 5 minutes without activity.
// // Adjust this to your application's policy.
// const IDLE_TIMEOUT = 5 * 60 * 1000;

// const CHECK_INTERVAL = 15 * 1000;

export default function useAuthSession() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const runningRef = useRef(false);
  const lastActivityWriteRef = useRef(0);

  const stage = useAuthStore((state) => state.stage);

  useEffect(() => {
    if (stage !== AUTH_STAGES.AUTHENTICATED) return;

    let disposed = false;

    const logout = () => {
      useAuthStore.getState().logout();
      router.replace("/login");
    };

    const lock = () => {
      const state = useAuthStore.getState();

      if (state.isLocked) {
        router.replace("/lock");
        return;
      }

      const pathname = window.location.pathname;
      const search = window.location.search;

      const currentPage = `${pathname}${search}`;

      const excludedPages = ["/login", "/lock", "/otp", "/password", "/reset"];

      if (!excludedPages.includes(pathname)) {
        // Save the exact page before locking.
        state.setReturnTo(currentPage);
      }

      state.lock();

      router.replace("/lock");
    };

    const checkSession = async () => {
      if (disposed || runningRef.current) return;

      runningRef.current = true;

      try {
        const state = useAuthStore.getState();

        if (state.stage !== AUTH_STAGES.AUTHENTICATED) {
          return;
        }

        const now = Date.now();

        const sessionExpiresAt = Date.parse(state.session?.expires_at || "");

        const accessExpiresAt = state.accessExpiresAt;

        const lastActivityAt = state.lastActivityAt || 0;

        const isActive =
          document.visibilityState === "visible" &&
          now - lastActivityAt < IDLE_TIMEOUT;

        if (!Number.isFinite(sessionExpiresAt) || now >= sessionExpiresAt) {
          logout();
          return;
        }

        if (state.isLocked) return;

        // Idle users must not renew their sessions or tokens.
        if (!isActive) {
          console.log("[AUTH] User is idle");

          if (!accessExpiresAt || now >= accessExpiresAt) {
            console.log("[AUTH] Token expired while idle");

            lock();
            return;
          }

          // Do not refresh token or renew session.
          return;
        }

        let accessToken = state.tokens.access;

        if (!accessToken) {
          lock();
          return;
        }

        // Refresh JWT when it has 2 minutes remaining.
        if (!accessExpiresAt || accessExpiresAt - now <= TOKEN_REFRESH_WINDOW) {
          const response = await refreshAccessToken(state.tokens.refresh);

          if (disposed) return;

          const newAccess = response.data.access;

          if (!newAccess) {
            lock();
            return;
          }

          useAuthStore.getState().setTokens({
            access: newAccess,
            refresh: response.data.refresh || state.tokens.refresh,
          });

          accessToken = newAccess;
        }

        // Renew session when it has 3 minutes remaining.
        if (sessionExpiresAt - Date.now() <= SESSION_RENEW_WINDOW) {
          const response = await renewSession(
            state.session.session_id,
            accessToken,
          );

          if (disposed) return;

          if (!response.data?.session?.expires_at) {
            throw new Error("Session renewal returned no expiry.");
          }

          useAuthStore.getState().setSession(response.data.session);
        }
      } catch (error) {
        if (disposed) return;

        const status = error.response?.status;

        if (status === 401 || status === 403) {
          // The server must distinguish expired/revoked
          // sessions from refresh-token failures.
          logout();
        } else {
          console.error("Authentication session check failed:", error);

          // Do not silently extend an unverified session.
          const state = useAuthStore.getState();
          const expiry = Date.parse(state.session?.expires_at || "");

          if (!Number.isFinite(expiry) || Date.now() >= expiry) {
            logout();
          }
        }
      } finally {
        runningRef.current = false;
      }
    };

    const recordActivity = () => {
      if (disposed) return;

      const now = Date.now();
      const state = useAuthStore.getState();

      if (state.stage !== AUTH_STAGES.AUTHENTICATED || state.isLocked) {
        return;
      }

      const sessionExpiresAt = Date.parse(state.session?.expires_at || "");

      // Server session has expired.
      if (!Number.isFinite(sessionExpiresAt) || now >= sessionExpiresAt) {
        logout();
        return;
      }

      // Check access token BEFORE updating activity.
      if (!state.accessExpiresAt || now >= state.accessExpiresAt) {
        lock();
        return;
      }

      // Throttle activity writes.
      if (now - lastActivityWriteRef.current < 15000) {
        return;
      }

      lastActivityWriteRef.current = now;

      state.setLastActivity();
    };

    const handleReturn = async () => {
      const state = useAuthStore.getState();

      const expiry = Date.parse(state.session?.expires_at || "");

      if (!Number.isFinite(expiry) || Date.now() >= expiry) {
        logout();
        return;
      }

      if (
        state.isLocked ||
        !state.accessExpiresAt ||
        Date.now() >= state.accessExpiresAt
      ) {
        lock();
        return;
      }

      // Validate before treating a returning idle user
      // as active again.
      try {
        await validateSession(state.session.session_id, state.tokens.access);

        if (!disposed) {
          recordActivity();
          await checkSession();
        }
      } catch (error) {
        if (disposed) return;

        if ([401, 403].includes(error.response?.status)) {
          logout();
        } else {
          // Fail closed until validation is possible.
          lock();
        }
      }
    };

    const activityEvents = ["pointerdown", "keydown", "touchstart", "scroll"];

    activityEvents.forEach((event) => {
      window.addEventListener(event, recordActivity, {
        passive: true,
      });
    });

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleReturn();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    const interval = window.setInterval(checkSession, CHECK_INTERVAL);

    checkSession();

    return () => {
      disposed = true;

      window.clearInterval(interval);

      activityEvents.forEach((event) => {
        window.removeEventListener(event, recordActivity);
      });

      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [stage, router]);
}
