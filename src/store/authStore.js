import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export const AUTH_STAGES = {
  CHANGE_PASSWORD: "change_password",
  OTP_VERIFICATION: "otp_verification",
  AUTHENTICATED: "authenticated",
};

export const USER_TYPES = {
  STAFF: "staff",
  CONTRACTOR: "contractor",
  SPONSOR: "sponsor",
  CONSULTANT: "consultant",
  OTHERS: "others",
};

export const USER_TITLES = {
  CONTRACT_MANAGER: "contract_manager",
  FINANCE_MANAGER: "finance_manager",
  FINANCE_DIRECTOR: "finance_director",
  FINANCE_OFFICER: "finance_officer",
};

const getTokenExpiry = (token) => {
  if (!token || typeof window === "undefined") return null;

  try {
    const payload = token.split(".")[1];

    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");

    const decoded = JSON.parse(
      atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")),
    );

    return typeof decoded.exp === "number" ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
};

const initialState = {
  // Authentication stage
  stage: null,

  accessExpiresAt: null,
  lastActivityAt: null,
  isLocked: false,
  returnTo: null,

  // Pending authentication
  challengeId: null,
  userId: null,
  expiresAt: null,

  // Authentication tokens
  tokens: {
    access: null,
    refresh: null,
  },

  // Authenticated user
  user: null,

  // User titles and permissions
  titles: [],
  permissions: [],

  // User session
  session: null,
};

export const useAuthStore = create(
  persist(
    (set, get) => ({
      ...initialState,

      // ==========================================
      // TEMPORARY PASSWORD CHANGE
      // ==========================================
      setChangePassword: ({ userId }) =>
        set({
          ...initialState,
          stage: AUTH_STAGES.CHANGE_PASSWORD,
          userId,
        }),

      // ==========================================
      // OTP VERIFICATION
      // ==========================================
      setOtpVerification: ({ userId, challengeId, expiresIn }) =>
        set({
          ...initialState,
          stage: AUTH_STAGES.OTP_VERIFICATION,
          userId,
          challengeId,
          expiresAt: Date.now() + Number(expiresIn || 180) * 1000,
        }),

      // ==========================================
      // AUTHENTICATION SUCCESS
      // ==========================================
      setAuthenticated: (data) =>
        set((state) => ({
          ...initialState,

          stage: AUTH_STAGES.AUTHENTICATED,

          tokens: {
            access: data.access ?? null,
            refresh: data.refresh ?? null,
          },

          accessExpiresAt: getTokenExpiry(data.access),
          lastActivityAt: Date.now(),
          isLocked: false,

          // Preserve the previous page when unlocking.
          returnTo: state.returnTo,

          user: data.user ?? null,
          titles: data.titles ?? [],
          permissions: data.permissions ?? [],
          session: data.session ?? null,
        })),

      // ==========================================
      // UPDATE TOKENS
      // ==========================================
      setTokens: ({ access, refresh }) =>
        set((state) => ({
          tokens: {
            access: access ?? state.tokens.access,
            refresh: refresh ?? state.tokens.refresh,
          },

          accessExpiresAt: access
            ? getTokenExpiry(access)
            : state.accessExpiresAt,
        })),

      setAccessToken: (access) =>
        set((state) => ({
          tokens: {
            ...state.tokens,
            access,
          },
        })),

      setRefreshToken: (refresh) =>
        set((state) => ({
          tokens: {
            ...state.tokens,
            refresh,
          },
        })),

      setLastActivity: () => set({ lastActivityAt: Date.now() }),

      lock: () => set({ isLocked: true }),

      unlock: () =>
        set({
          isLocked: false,
          lastActivityAt: Date.now(),
        }),

      // ==========================================
      // UPDATE USER
      // ==========================================
      setUser: (user) =>
        set({
          user,
        }),

      // ==========================================
      // UPDATE TITLES
      // ==========================================
      setTitles: (titles) =>
        set({
          titles,
        }),

      // ==========================================
      // UPDATE PERMISSIONS
      // ==========================================
      setPermissions: (permissions) =>
        set({
          permissions,
        }),

      // ==========================================
      // UPDATE SESSION
      // ==========================================
      setSession: (session) =>
        set({
          session,
        }),

      setReturnTo: (path) =>
        set({
          returnTo: path,
        }),

      clearReturnTo: () =>
        set({
          returnTo: null,
        }),

      // ==========================================
      // PERMISSION CHECK
      // ==========================================
      hasPermission: (permission) => get().permissions.includes(permission),

      hasAnyPermission: (requiredPermissions = []) =>
        requiredPermissions.some((permission) =>
          get().permissions.includes(permission),
        ),

      hasAllPermissions: (requiredPermissions = []) =>
        requiredPermissions.every((permission) =>
          get().permissions.includes(permission),
        ),

      // ==========================================
      // USER TYPE CHECK
      // ==========================================
      getUserType: () => get().user?.user_type?.toLowerCase() ?? null,

      isStaff: () => get().user?.user_type?.toLowerCase() === USER_TYPES.STAFF,

      isContractor: () =>
        get().user?.user_type?.toLowerCase() === USER_TYPES.CONTRACTOR,

      isSponsor: () =>
        get().user?.user_type?.toLowerCase() === USER_TYPES.SPONSOR,

      isConsultant: () =>
        get().user?.user_type?.toLowerCase() === USER_TYPES.CONSULTANT,

      // ==========================================
      // USER TITLE CHECK
      // ==========================================
      hasTitle: (title) => get().titles.includes(title),

      hasAnyTitle: (requiredTitles = []) =>
        requiredTitles.some((title) => get().titles.includes(title)),

      hasAllTitles: (requiredTitles = []) =>
        requiredTitles.every((title) => get().titles.includes(title)),

      // ==========================================
      // CONTRACT MANAGER
      // ==========================================
      isContractManager: () =>
        get().isStaff() && get().hasTitle(USER_TITLES.CONTRACT_MANAGER),

      // ==========================================
      // FINANCE MANAGER
      // ==========================================
      isFinanceManager: () =>
        get().isStaff() && get().hasTitle(USER_TITLES.FINANCE_MANAGER),

      // ==========================================
      // FINANCE DIRECTOR
      // ==========================================
      isFinanceDirector: () =>
        get().isStaff() && get().hasTitle(USER_TITLES.FINANCE_DIRECTOR),

      // ==========================================
      // FINANCE OFFICER
      // ==========================================
      isFinanceOfficer: () =>
        get().isStaff() && get().hasTitle(USER_TITLES.FINANCE_OFFICER),

      // ==========================================
      // FINANCE STAFF
      // ==========================================
      isFinanceStaff: () =>
        get().isStaff() &&
        get().hasAnyTitle([
          USER_TITLES.FINANCE_MANAGER,
          USER_TITLES.FINANCE_DIRECTOR,
          USER_TITLES.FINANCE_OFFICER,
        ]),

      // ==========================================
      // AUTHENTICATION HELPERS
      // ==========================================
      isAuthenticated: () => {
        const state = get();

        return (
          state.stage === AUTH_STAGES.AUTHENTICATED &&
          Boolean(state.tokens.access)
        );
      },

      isOtpVerification: () => get().stage === AUTH_STAGES.OTP_VERIFICATION,

      isChangePassword: () => get().stage === AUTH_STAGES.CHANGE_PASSWORD,

      // ==========================================
      // LOGOUT / RESET AUTHENTICATION
      // ==========================================
      logout: () =>
        set({
          ...initialState,
        }),
    }),

    // ==========================================
    // PERSIST CONFIGURATION
    // ==========================================
    {
      name: "rea-auth-storage",

      storage: createJSONStorage(() => sessionStorage),

      partialize: (state) => ({
        stage: state.stage,
        challengeId: state.challengeId,
        userId: state.userId,
        expiresAt: state.expiresAt,

        tokens: state.tokens,
        accessExpiresAt: state.accessExpiresAt,
        lastActivityAt: state.lastActivityAt,
        isLocked: state.isLocked,
        returnTo: state.returnTo,

        user: state.user,
        titles: state.titles,
        permissions: state.permissions,
        session: state.session,
      }),
    },
  ),
);
