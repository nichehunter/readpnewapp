"use client";

import { usePathname, useRouter } from "next/navigation";
import { Avatar, Dropdown, Tooltip } from "antd";

import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MenuOutlined,
  BellOutlined,
  UserOutlined,
  SettingOutlined,
  LogoutOutlined,
  DownOutlined,
} from "@ant-design/icons";

import Breadcrumbs from "./Breadcrumbs";

import { useAppStore } from "@/store/appStore";
import { useAuthStore } from "@/store/authStore";

import { getNavigationConfig } from "@/config/navigation";

import { toTitleCase } from "@/utils/char";

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();

  const collapsed = useAppStore((state) => state.sidebarCollapsed);

  const toggleSidebar = useAppStore((state) => state.toggleSidebar);

  const setMobileSidebarOpen = useAppStore(
    (state) => state.setMobileSidebarOpen,
  );

  const user = useAuthStore((state) => state.user);
  const titles = useAuthStore((state) => state.titles);
  const logout = useAuthStore((state) => state.logout);

  const { userLabel, settingsRoute, profileRoute, profileLabel, getPageTitle } =
    getNavigationConfig(user, titles);

  const pageTitle = getPageTitle(pathname);

  const fullName = user?.full_name || user?.email || "User";

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const userMenu = {
    items: [
      {
        key: "profile",
        label: profileLabel,
        icon: <UserOutlined />,
      },
      {
        key: "settings",
        label: "Settings",
        icon: <SettingOutlined />,
      },
      {
        type: "divider",
      },
      {
        key: "logout",
        label: "Sign Out",
        icon: <LogoutOutlined />,
        danger: true,
      },
    ],

    onClick: ({ key }) => {
      switch (key) {
        case "logout":
          handleLogout();
          break;

        case "profile":
          router.push(profileRoute);
          break;

        case "settings":
          router.push(settingsRoute);
          break;

        default:
          break;
      }
    },
  };

  return (
    <header className="rea-header">
      <div className="rea-header__left">
        <Tooltip title={collapsed ? "Expand menu" : "Collapse menu"}>
          <button
            type="button"
            className="rea-header__toggle rea-header__desktop-toggle"
            onClick={toggleSidebar}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          </button>
        </Tooltip>

        <button
          type="button"
          className="rea-header__toggle rea-header__mobile-toggle"
          onClick={() => setMobileSidebarOpen(true)}
          aria-label="Open navigation"
        >
          <MenuOutlined />
        </button>

        <div className="rea-header__page">
          <h1>{pageTitle}</h1>
          <Breadcrumbs />
        </div>
      </div>

      <div className="rea-header__right">
        <Tooltip title="Notifications">
          <button
            type="button"
            className="rea-header__notification"
            aria-label="Notifications"
            disabled
          >
            <BellOutlined />
          </button>
        </Tooltip>

        <div className="rea-header__separator" />

        <Dropdown menu={userMenu} trigger={["click"]} placement="bottomRight">
          <button
            type="button"
            className="rea-header__user"
            aria-label="User account menu"
          >
            <Avatar size={38} className="rea-header__avatar">
              {initials || <UserOutlined />}
            </Avatar>

            <div className="rea-header__user-info">
              <strong>{toTitleCase(fullName)}</strong>
              <span>{userLabel}</span>
            </div>

            <DownOutlined className="rea-header__user-arrow" />
          </button>
        </Dropdown>
      </div>
    </header>
  );
}
