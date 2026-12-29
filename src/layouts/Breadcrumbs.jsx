"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RightOutlined, HomeOutlined } from "@ant-design/icons";

import { pageOverrides, formatPageSegment } from "@/config/navigation/rea";

import {
  contractorPageOverrides,
  formatContractorPageSegment,
  CONTRACTOR_HOME_ROUTE,
} from "@/config/navigation/contractor";

import { useAuthStore } from "@/store/authStore";

export default function Breadcrumbs() {
  const pathname = usePathname();

  const userType = useAuthStore((state) =>
    state.user?.user_type?.toLowerCase(),
  );

  const isContractor = userType === "contractor";

  const homeRoute = isContractor ? CONTRACTOR_HOME_ROUTE : "/dashboard";

  const overrides = isContractor ? contractorPageOverrides : pageOverrides;

  const formatSegment = isContractor
    ? formatContractorPageSegment
    : formatPageSegment;

  const segments = pathname.split("/").filter(Boolean);

  const breadcrumbs = segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`;

    const previousSegment = segments[index - 1];

    // Staff project details
    const isProjectId =
      !isContractor &&
      previousSegment === "projects" &&
      segment !== "create" &&
      segment !== "dashboard";

    // Contractor contract details
    const isContractId =
      isContractor && previousSegment === "contracts" && segment !== "create";

    let label;

    if (isProjectId) {
      label = "Project Details";
    } else if (isContractId) {
      label = "Contract Details";
    } else {
      label = overrides[href] || formatSegment(segment);
    }

    return {
      href,
      label,
    };
  });

  // Avoid repeating Home > Contractor > Dashboard
  // when the user is already on the workspace dashboard.
  const visibleBreadcrumbs = breadcrumbs.filter((item) => {
    if (isContractor && item.href === "/contractor") {
      return false;
    }

    if (item.href === homeRoute) {
      return false;
    }

    return true;
  });

  return (
    <nav className="rea-breadcrumbs" aria-label="Breadcrumb">
      <Link href={homeRoute} className="rea-breadcrumbs__home">
        <HomeOutlined />
        <span>Home</span>
      </Link>

      {visibleBreadcrumbs.map((item, index) => {
        const last = index === visibleBreadcrumbs.length - 1;

        return (
          <div className="rea-breadcrumbs__item" key={item.href}>
            <RightOutlined className="rea-breadcrumbs__separator" />

            {last ? (
              <span className="rea-breadcrumbs__current" aria-current="page">
                {item.label}
              </span>
            ) : (
              <Link href={item.href}>{item.label}</Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}
