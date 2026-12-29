import {
  DashboardOutlined,
  FileProtectOutlined,
  AuditOutlined,
  BarChartOutlined,
  SettingOutlined,
  CarryOutOutlined,
} from "@ant-design/icons";

export const CONTRACT_MANAGER_HOME_ROUTE = "/contract-manager/dashboard";

export const contractManagerNavigation = [
  {
    key: "cm-dashboard",
    label: "Dashboard",
    href: "/contract-manager/dashboard",
    icon: DashboardOutlined,
  },
  {
    key: "cm-contracts",
    label: "My Contracts",
    href: "/contract-manager/contracts",
    icon: FileProtectOutlined,
  },
  {
    key: "cm-inspections",
    label: "Inspections",
    href: "/contract-manager/inspections",
    icon: CarryOutOutlined,
  },
  {
    key: "cm-approvals",
    label: "Pending Approvals",
    href: "/contract-manager/approvals",
    icon: AuditOutlined,
    badgeKey: "pendingApprovals",
  },
  {
    key: "cm-reports",
    label: "Reports & Analytics",
    href: "/contract-manager/reports",
    icon: BarChartOutlined,
  },
  {
    key: "cm-settings",
    label: "Settings",
    href: "/contract-manager/settings",
    icon: SettingOutlined,
  },
];

export const contractManagerPageOverrides = {
  "/contract-manager": "Dashboard",
  "/contract-manager/dashboard": "Dashboard",
  "/contract-manager/contracts": "My Contracts",
  "/contract-manager/approvals": "Pending Approvals",
  "/contract-manager/reports": "Reports & Analytics",
  "/contract-manager/settings": "Settings",
};

export const getContractManagerPageTitle = (pathname) => {
  const path = pathname?.replace(/\/+$/, "") || "/contract-manager";

  if (contractManagerPageOverrides[path]) {
    return contractManagerPageOverrides[path];
  }

  if (/^\/contract-manager\/contracts\/[^/]+(?:\/.*)?$/.test(path)) {
    return "Contract Details";
  }

  const matchedPath = Object.keys(contractManagerPageOverrides)
    .filter((route) => path.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];

  if (matchedPath) {
    return contractManagerPageOverrides[matchedPath];
  }

  return "Contract Manager Portal";
};

export const formatContractManagerPageSegment = (segment) =>
  decodeURIComponent(segment)
    .replace(/-/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const getContractManagerContractUrl = (contractId, tab = "overview") => {
  if (!contractId) return "/contract-manager/contracts";

  return `/contract-manager/contracts/${encodeURIComponent(
    contractId,
  )}?tab=${encodeURIComponent(tab)}`;
};
