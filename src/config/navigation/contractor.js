import {
  DashboardOutlined,
  FileDoneOutlined,
  BarChartOutlined,
  BankOutlined,
  SettingOutlined,
  ProfileOutlined,
  ApartmentOutlined,
  ScheduleOutlined,
  ThunderboltOutlined,
  AuditOutlined,
  SafetyCertificateOutlined,
  FileTextOutlined,
  DollarOutlined,
  FileProtectOutlined,
  FolderOpenOutlined,
} from "@ant-design/icons";

/**
 * Contractor sidebar navigation.
 *
 * All contract-related operations are accessed
 * through the Contract Details page.
 */
export const contractorNavigation = [
  {
    key: "contractor-dashboard",
    label: "Dashboard",
    href: "/contractor/dashboard",
    icon: DashboardOutlined,
  },
  {
    key: "contractor-contracts",
    label: "My Contracts",
    href: "/contractor/contracts",
    icon: FileDoneOutlined,
  },
  {
    key: "contractor-reports",
    label: "Reports & Analytics",
    href: "/contractor/reports",
    icon: BarChartOutlined,
  },
  {
    key: "contractor-company",
    label: "Company Profile",
    href: "/contractor/company",
    icon: BankOutlined,
  },
  {
    key: "contractor-settings",
    label: "Settings",
    href: "/contractor/settings",
    icon: SettingOutlined,
  },
];

/**
 * Contract detail tabs.
 *
 * These are not sidebar menu items.
 * They are displayed inside the selected contract.
 *
 * Example:
 * /contractor/contracts/{contractId}?tab=execution
 */
export const contractorContractTabs = [
  {
    key: "overview",
    label: "Overview",
    icon: ProfileOutlined,
  },
  {
    key: "scope",
    label: "Scope & BoQ",
    icon: ApartmentOutlined,
  },
  {
    key: "schedule",
    label: "Schedule",
    icon: ScheduleOutlined,
  },
  {
    key: "execution",
    label: "Execution",
    icon: ThunderboltOutlined,
  },
  {
    key: "inspections",
    label: "Inspections",
    icon: AuditOutlined,
  },
  {
    key: "certificates",
    label: "Certificates",
    icon: SafetyCertificateOutlined,
  },
  {
    key: "invoices",
    label: "Invoices",
    icon: FileTextOutlined,
  },
  {
    key: "payments",
    label: "Payments",
    icon: DollarOutlined,
  },
  {
    key: "guarantees",
    label: "Guarantees",
    icon: FileProtectOutlined,
  },
  {
    key: "documents",
    label: "Documents",
    icon: FolderOpenOutlined,
  },
];

/**
 * Sub-tabs within the Scope & BoQ tab.
 */
export const contractorScopeTabs = [
  {
    key: "lots",
    label: "Assigned Lots",
  },
  {
    key: "locations",
    label: "Locations",
  },
  {
    key: "milestones",
    label: "Milestones & Activities",
  },
  {
    key: "boq",
    label: "Contract BoQ",
  },
];

/**
 * Sub-tabs within the Execution tab.
 */
export const contractorExecutionTabs = [
  {
    key: "progress",
    label: "Progress Submissions",
  },
  {
    key: "daily-reports",
    label: "Daily Site Reports",
  },
  {
    key: "materials",
    label: "Material Deliveries",
  },
];

/**
 * Sub-tabs within the Inspections tab.
 */
export const contractorInspectionTabs = [
  {
    key: "results",
    label: "Inspection Results",
  },
  {
    key: "defects",
    label: "Defects & Corrections",
  },
];

/**
 * Page titles.
 */
export const contractorPageOverrides = {
  "/contractor": "Dashboard",
  "/contractor/dashboard": "Dashboard",
  "/contractor/contracts": "My Contracts",
  "/contractor/reports": "Reports & Analytics",
  "/contractor/company": "Company Profile",
  "/contractor/settings": "Settings",
};

/**
 * Resolve contractor page title.
 *
 * Handles both static and dynamic routes.
 */
export const getContractorPageTitle = (pathname) => {
  const path = pathname?.replace(/\/+$/, "") || "/contractor";

  if (contractorPageOverrides[path]) {
    return contractorPageOverrides[path];
  }

  // Dynamic contract details route:
  // /contractor/contracts/{contractId}
  if (/^\/contractor\/contracts\/[^/]+(?:\/.*)?$/.test(path)) {
    return "Contract Details";
  }

  const matchedPath = Object.keys(contractorPageOverrides)
    .filter((route) => path.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];

  if (matchedPath) {
    return contractorPageOverrides[matchedPath];
  }

  return "Contractor Portal";
};

/**
 * Format breadcrumb segment.
 */
export const formatContractorPageSegment = (segment) =>
  decodeURIComponent(segment)
    .replace(/-/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

/**
 * Contractor default landing page.
 */
export const CONTRACTOR_HOME_ROUTE = "/contractor/dashboard";

/**
 * Build contract details URL.
 */
export const getContractorContractUrl = (contractId, tab = "overview") => {
  if (!contractId) return "/contractor/contracts";

  const validTab = contractorContractTabs.some((item) => item.key === tab);

  const selectedTab = validTab ? tab : "overview";

  return `/contractor/contracts/${encodeURIComponent(
    contractId,
  )}?tab=${selectedTab}`;
};
