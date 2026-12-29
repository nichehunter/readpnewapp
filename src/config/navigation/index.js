import { WORKSPACES, getUserWorkspace, getHomeRoute } from "./workspace";

import { digitalNavigation, getPageTitle } from "./rea";

import { contractorNavigation, getContractorPageTitle } from "./contractor";

import {
  contractManagerNavigation,
  getContractManagerPageTitle,
} from "./contractManager";

const workspaceConfigs = {
  [WORKSPACES.STAFF]: {
    navigation: digitalNavigation,
    sectionLabel: "MAIN NAVIGATION",
    brandLabel: "Rural Energy Agency",
    userLabel: "Staff",
    settingsRoute: "/settings",
    profileRoute: "/settings",
    profileLabel: "My Profile",
    getPageTitle,
  },

  [WORKSPACES.CONTRACTOR]: {
    navigation: contractorNavigation,
    sectionLabel: "CONTRACTOR NAVIGATION",
    brandLabel: "Contractor Portal",
    userLabel: "Contractor",
    settingsRoute: "/contractor/settings",
    profileRoute: "/contractor/company",
    profileLabel: "Company Profile",
    getPageTitle: getContractorPageTitle,
  },

  [WORKSPACES.CONTRACT_MANAGER]: {
    navigation: contractManagerNavigation,
    sectionLabel: "CONTRACT MANAGER NAVIGATION",
    brandLabel: "Contract Manager Portal",
    userLabel: "Contract Manager",
    settingsRoute: "/settings",
    profileRoute: "/settings",
    profileLabel: "My Profile",
    getPageTitle: getContractManagerPageTitle,
  },

  [WORKSPACES.UNKNOWN]: {
    navigation: [],
    sectionLabel: "MAIN NAVIGATION",
    brandLabel: "Rural Energy Agency",
    userLabel: "System User",
    settingsRoute: "/settings",
    profileRoute: "/settings",
    profileLabel: "My Profile",
    getPageTitle: () => "READP",
  },
};

export const getNavigationConfig = (user, titles = []) => {
  const workspace = getUserWorkspace(user, titles);

  return {
    workspace,
    home: getHomeRoute(user, titles),
    ...workspaceConfigs[workspace],
  };
};

export const getWorkspacePageTitle = (pathname, user, titles = []) =>
  getNavigationConfig(user, titles).getPageTitle(pathname);
