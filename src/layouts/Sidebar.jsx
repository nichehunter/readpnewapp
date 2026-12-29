/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";

import {
  ThunderboltFilled,
  CloseOutlined,
  RightOutlined,
} from "@ant-design/icons";

import { Badge } from "antd";
import { useApprovalCount } from "@/hooks/useApprovalCount";
import { getNavigationConfig } from "@/config/navigation";

import { useAuthStore } from "@/store/authStore";
import { useAppStore } from "@/store/appStore";

const normalizePath = (path) => path?.replace(/\/+$/, "") || "/";

const getAllNavigationItems = (items) =>
  items.flatMap((item) => [
    ...(item.href ? [item] : []),
    ...(item.children ? getAllNavigationItems(item.children) : []),
  ]);

export default function Sidebar() {
  const pathname = usePathname();

  const user = useAuthStore((state) => state.user);
  const titles = useAuthStore((state) => state.titles);

  const collapsed = useAppStore((state) => state.sidebarCollapsed);

  const mobileOpen = useAppStore((state) => state.mobileSidebarOpen);

  const closeMobile = useAppStore((state) => state.closeMobileSidebar);

  const toggleSidebar = useAppStore((state) => state.toggleSidebar);

  const [openGroups, setOpenGroups] = useState([]);

  const { navigation, home, sectionLabel, brandLabel } = getNavigationConfig(
    user,
    titles,
  );

  const currentPath = normalizePath(pathname);

  const navigationItems = useMemo(
    () => getAllNavigationItems(navigation),
    [navigation],
  );

  const hasPendingApprovals = navigationItems.some(
    (item) => item.badgeKey === "pendingApprovals",
  );

  const pendingCount = useApprovalCount(hasPendingApprovals);

  const navigationBadges = {
    pendingApprovals: pendingCount,
  };

  const activeItem = useMemo(() => {
    const exactMatch = navigationItems.find(
      (item) => normalizePath(item.href) === currentPath,
    );

    if (exactMatch) return exactMatch;

    return navigationItems
      .filter((item) => {
        const href = normalizePath(item.href);

        return href !== "/" && currentPath.startsWith(`${href}/`);
      })
      .sort(
        (a, b) => normalizePath(b.href).length - normalizePath(a.href).length,
      )[0];
  }, [navigationItems, currentPath]);

  const isActive = (href) =>
    !!href &&
    !!activeItem &&
    normalizePath(activeItem.href) === normalizePath(href);

  useEffect(() => {
    const matchingGroups = navigation
      .filter((item) =>
        item.children?.some((child) => {
          const childPath = normalizePath(child.href);

          return (
            currentPath === childPath || currentPath.startsWith(`${childPath}/`)
          );
        }),
      )
      .map((item) => item.key);

    setOpenGroups((previous) => [...new Set([...previous, ...matchingGroups])]);
  }, [currentPath, navigation]);

  const toggleGroup = (key) => {
    setOpenGroups((previous) =>
      previous.includes(key)
        ? previous.filter((item) => item !== key)
        : [...previous, key],
    );
  };

  const getBadgeCount = (item) => {
    if (item.badgeKey) {
      return navigationBadges[item.badgeKey] ?? 0;
    }

    if (item.children?.length) {
      return item.children.reduce(
        (total, child) => total + getBadgeCount(child),
        0,
      );
    }

    return 0;
  };

  const renderItemIcon = (Icon, badgeCount) => {
    if (!Icon) return null;

    if (collapsed && badgeCount > 0) {
      return (
        <Badge dot offset={[-2, 2]} className="rea-sidebar__icon-badge">
          <Icon className="rea-sidebar__icon" />
        </Badge>
      );
    }

    return <Icon className="rea-sidebar__icon" />;
  };

  const renderItemBadge = (badgeCount) => {
    if (collapsed || badgeCount <= 0) return null;

    return (
      <Badge
        count={badgeCount}
        overflowCount={99}
        className="rea-sidebar__item-badge"
      />
    );
  };

  const renderItem = (item, nested = false) => {
    const Icon = item.icon;
    const badgeCount = getBadgeCount(item);

    const itemTitle =
      badgeCount > 0 ? `${item.label} (${badgeCount})` : item.label;

    if (item.children?.length) {
      const groupActive = item.children.some((child) => isActive(child.href));

      const expanded = openGroups.includes(item.key);

      return (
        <div className="rea-sidebar__group" key={item.key}>
          <button
            type="button"
            className={[
              "rea-sidebar__item",
              groupActive ? "is-active-parent" : "",
            ].join(" ")}
            onClick={() => {
              if (collapsed) toggleSidebar();
              toggleGroup(item.key);
            }}
            title={collapsed ? itemTitle : undefined}
            aria-label={itemTitle}
            aria-expanded={expanded && !collapsed}
          >
            {renderItemIcon(Icon, badgeCount)}

            {!collapsed && (
              <>
                <span className="rea-sidebar__item-label">{item.label}</span>

                {!expanded && renderItemBadge(badgeCount)}

                <RightOutlined
                  className={[
                    "rea-sidebar__chevron",
                    expanded ? "is-open" : "",
                  ].join(" ")}
                />
              </>
            )}
          </button>

          {!collapsed && expanded && (
            <div className="rea-sidebar__submenu">
              {item.children.map((child) => renderItem(child, true))}
            </div>
          )}
        </div>
      );
    }

    return (
      <Link
        key={item.key}
        href={item.href}
        title={collapsed ? itemTitle : undefined}
        aria-label={itemTitle}
        aria-current={isActive(item.href) ? "page" : undefined}
        onClick={closeMobile}
        className={[
          "rea-sidebar__item",
          nested ? "is-nested" : "",
          isActive(item.href) ? "is-active" : "",
        ].join(" ")}
      >
        {renderItemIcon(Icon, badgeCount)}

        {!collapsed && (
          <>
            <span className="rea-sidebar__item-label">{item.label}</span>

            {renderItemBadge(badgeCount)}
          </>
        )}

        {!collapsed && isActive(item.href) && (
          <span className="rea-sidebar__active-indicator" />
        )}
      </Link>
    );
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          className="rea-sidebar__overlay"
          onClick={closeMobile}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={[
          "rea-sidebar",
          collapsed ? "is-collapsed" : "",
          mobileOpen ? "is-mobile-open" : "",
        ].join(" ")}
      >
        <div className="rea-sidebar__brand">
          <Link
            href={home}
            className="rea-sidebar__brand-link"
            onClick={closeMobile}
          >
            <div className="rea-sidebar__brand-logo">
              <Image
                src="/images/logo.png"
                alt="Rural Energy Agency Logo"
                width={44}
                height={44}
                priority
                className="rea-sidebar__logo-image"
              />
            </div>

            {!collapsed && (
              <div className="rea-sidebar__brand-text">
                <strong>READP</strong>
                <span>{brandLabel}</span>
              </div>
            )}
          </Link>

          <button
            type="button"
            className="rea-sidebar__mobile-close"
            onClick={closeMobile}
            aria-label="Close sidebar"
          >
            <CloseOutlined />
          </button>
        </div>

        <div className="rea-sidebar__navigation">
          {!collapsed && (
            <div className="rea-sidebar__section-label">{sectionLabel}</div>
          )}

          <nav aria-label="Main navigation">
            {navigation.map((item) => renderItem(item))}
          </nav>
        </div>

        <div className="rea-sidebar__footer">
          {!collapsed ? (
            <>
              <div className="rea-sidebar__footer-icon">
                <ThunderboltFilled />
              </div>

              <div>
                <strong>Energising Rural</strong>
                <span>Transformation</span>
              </div>
            </>
          ) : (
            <ThunderboltFilled />
          )}
        </div>
      </aside>
    </>
  );
}
