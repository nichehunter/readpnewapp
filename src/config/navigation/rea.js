import {
  AppstoreOutlined,
  ProjectOutlined,
  CalendarOutlined,
  GlobalOutlined,
  DollarOutlined,
  ShoppingCartOutlined,
  ThunderboltOutlined,
  AuditOutlined,
  BankOutlined,
  HomeOutlined,
  BarChartOutlined,
  TeamOutlined,
  ApartmentOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  DatabaseOutlined,
  UnorderedListOutlined,
  BookOutlined,
  FlagOutlined,
  ProfileOutlined,
  EnvironmentOutlined,
  PartitionOutlined,
  BranchesOutlined,
  ClusterOutlined,
  PushpinOutlined,
  UsergroupAddOutlined,
  AimOutlined,
  DashboardOutlined,
  WalletOutlined,
  HeartOutlined,
  FileProtectOutlined,
  GiftOutlined,
  FileDoneOutlined,
} from "@ant-design/icons";

export const digitalNavigation = [
  {
    key: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: AppstoreOutlined,
  },
  {
    key: "pending-approvals",
    label: "Pending Activities",
    href: "/approvals/pending",
    icon: FileDoneOutlined,
  },
  {
    key: "catalog",
    label: "Catalog Management",
    icon: DatabaseOutlined,
    children: [
      {
        key: "dictionaries",
        label: "Dictionaries",
        href: "/catalog/dictionaries",
        icon: BookOutlined,
      },
      {
        key: "dictionary-items",
        label: "Dictionary Items",
        href: "/catalog/dictionary-items",
        icon: UnorderedListOutlined,
      },
      {
        key: "project-categories",
        label: "Project Categories",
        href: "/catalog/project-categories",
        icon: AppstoreOutlined,
      },
      {
        key: "milestones",
        label: "Milestones",
        href: "/catalog/milestones",
        icon: FlagOutlined,
      },
      {
        key: "activities",
        label: "Activities",
        href: "/catalog/activities",
        icon: ProfileOutlined,
      },
    ],
  },
  {
    key: "boundary",
    label: "Administrative Boundary",
    icon: GlobalOutlined,
    children: [
      {
        key: "regions",
        label: "Regions",
        href: "/boundary/regions",
        icon: EnvironmentOutlined,
      },
      {
        key: "districts",
        label: "Districts",
        href: "/boundary/districts",
        icon: PartitionOutlined,
      },
      {
        key: "councils",
        label: "Councils",
        href: "/boundary/councils",
        icon: BankOutlined,
      },
      {
        key: "constituencies",
        label: "Constituencies",
        href: "/boundary/constituencies",
        icon: AimOutlined,
      },
      {
        key: "divisions",
        label: "Divisions",
        href: "/boundary/divisions",
        icon: BranchesOutlined,
      },
      {
        key: "wards",
        label: "Wards",
        href: "/boundary/wards",
        icon: ClusterOutlined,
      },
      {
        key: "villages",
        label: "Villages",
        href: "/boundary/villages",
        icon: HomeOutlined,
      },
      {
        key: "hamlets",
        label: "Hamlets",
        href: "/boundary/hamlets",
        icon: PushpinOutlined,
      },
      {
        key: "households",
        label: "Households",
        href: "/boundary/households",
        icon: UsergroupAddOutlined,
      },
    ],
  },
  {
    key: "projects",
    label: "Project Management",
    icon: ProjectOutlined,
    children: [
      {
        key: "project-dashboard",
        label: "Dashboard",
        href: "/projects/dashboard",
        icon: DashboardOutlined,
      },
      {
        key: "project-list",
        label: "Projects",
        href: "/projects",
        icon: ProjectOutlined,
      },
    ],
  },
  {
    key: "funding",
    label: "Funding",
    icon: WalletOutlined,
    children: [
      {
        key: "fund-dashboard",
        label: "Dashboard",
        href: "/funding/dashboard",
        icon: DashboardOutlined,
      },
      {
        key: "funding-sponsors",
        label: "Sponsors",
        href: "/funding/sponsors",
        icon: GiftOutlined,
      },
      {
        key: "funding-agreements",
        label: "Agreements",
        href: "/funding/agreements",
        icon: FileProtectOutlined,
      },
    ],
  },
  {
    key: "procurement",
    label: "Contract Management",
    icon: AuditOutlined,
    children: [
      {
        key: "proc-dashboard",
        label: "Dashboard",
        href: "/procurement/dashboard",
        icon: DashboardOutlined,
      },
      {
        key: "procurement-contractors",
        label: "Contractors",
        href: "/procurement/contractors",
        icon: TeamOutlined,
      },
      {
        key: "procurement-boq-item-registry",
        label: "BOQ Item Registry",
        href: "/procurement/boqitemregistry",
        icon: AppstoreOutlined,
      },
      {
        key: "procurement-contract",
        label: "Contracts",
        href: "/procurement/contracts",
        icon: FileDoneOutlined,
      },
    ],
  },
  {
    key: "gis",
    label: "GIS & Mapping",
    href: "/gis",
    icon: GlobalOutlined,
  },
  {
    key: "execution",
    label: "Project Execution",
    href: "/execution",
    icon: ThunderboltOutlined,
  },
  {
    key: "inspections",
    label: "Inspections",
    href: "/inspections",
    icon: AuditOutlined,
  },
  {
    key: "finance",
    label: "Financial Management",
    href: "/finance",
    icon: BankOutlined,
  },
  {
    key: "assets",
    label: "Assets",
    href: "/assets",
    icon: HomeOutlined,
  },
  {
    key: "reports",
    label: "Reports & Analytics",
    href: "/reports",
    icon: BarChartOutlined,
  },
  {
    key: "administration",
    label: "Administration",
    icon: AppstoreOutlined,
    children: [
      {
        key: "staff",
        label: "Staff",
        href: "/administration/staff",
        icon: TeamOutlined,
      },
      {
        key: "users",
        label: "Users",
        href: "/administration/users",
        icon: TeamOutlined,
      },
      {
        key: "departments",
        label: "Departments",
        href: "/administration/departments",
        icon: ApartmentOutlined,
      },
      {
        key: "organizations",
        label: "Organizations",
        href: "/administration/organizations",
        icon: ApartmentOutlined,
      },
      {
        key: "permissions",
        label: "Permissions",
        href: "/administration/permissions",
        icon: SafetyCertificateOutlined,
      },
    ],
  },
  {
    key: "settings",
    label: "Settings",
    href: "/settings",
    icon: SettingOutlined,
  },
];

export const getPageTitle = (pathname) => {
  const path = pathname?.replace(/\/+$/, "") || "/";

  // Exact match first
  if (pageOverrides[path]) {
    return pageOverrides[path];
  }

  // Match nested routes using the longest matching parent path
  const matchedPath = Object.keys(pageOverrides)
    .filter((route) => path.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];

  if (matchedPath) {
    return pageOverrides[matchedPath];
  }

  return "Dashboard";
};

// Dynamic route titles
export const pageOverrides = {
  "/dashboard": "Dashboard",
  "/catalog/dictionaries": "Dictionaries",
  "/catalog/dictionary-items": "Dictionary Items",
  "/catalog/project-categories": "Project Categories",
  "/catalog/milestones": "Milestones",
  "/catalog/activities": "Activities",
  "/boundary/regions": "Regions",
  "/boundary/districts": "Districts",
  "/boundary/councils": "Councils",
  "/boundary/constituencies": "Constituencies",
  "/boundary/divisions": "Divisions",
  "/boundary/wards": "Wards",
  "/boundary/villages": "Villages",
  "/boundary/hamlets": "Hamlets",
  "/boundary/households": "Households",
  "/projects": "Project Management",
  "/planning": "Planning",
  "/gis": "GIS & Mapping",
  "/funding": "Funding",
  "/procurement": "Contract Management",
  "/execution": "Project Execution",
  "/inspections": "Inspections",
  "/finance": "Financial Management",
  "/assets": "Assets Management",
  "/reports": "Reports & Analytics",
  "/administration/staff": "Staff Management",
  "/administration/users": "User Management",
  "/administration/departments": "Departments",
  "/administration/organizations": "Organizations",
  "/administration/permissions": "Permissions",
  "/settings": "Settings",
};

export const formatPageSegment = (segment) =>
  segment.replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
