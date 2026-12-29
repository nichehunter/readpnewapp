"use client";

import { useState } from "react";
import { Tooltip } from "antd";
import {
  FolderOpenOutlined,
  LeftOutlined,
  RightOutlined,
} from "@ant-design/icons";
import Link from "next/link";
import "@/styles/components/detail-page.scss";

// Get all selectable tabs, including nested children.
const flattenTabs = (tabs = []) => {
  return tabs.flatMap((tab) =>
    tab.children?.length ? flattenTabs(tab.children) : [tab],
  );
};

// Find all parent group keys for a selected tab.
const findParentKeys = (tabs = [], activeKey, parents = []) => {
  for (const tab of tabs) {
    if (tab.key === activeKey) {
      return parents;
    }

    if (tab.children?.length) {
      const result = findParentKeys(tab.children, activeKey, [
        ...parents,
        tab.key,
      ]);

      if (result) return result;
    }
  }

  return null;
};

export default function DetailPage({
  parent,
  title = "Record Details",
  description = "",
  tabs = [],
  defaultActiveTab,
  onTabChange,
  onBack,
  backLabel = "Back",
  children,
}) {
  const [internalActiveTab, setInternalActiveTab] = useState(defaultActiveTab);

  const [openGroups, setOpenGroups] = useState([]);

  const leafTabs = flattenTabs(tabs);

  // A valid defaultActiveTab acts as a controlled selection.
  // Otherwise use the locally selected tab.
  const requestedTab = defaultActiveTab ?? internalActiveTab;

  const currentTab =
    leafTabs.find((tab) => tab.key === requestedTab) || leafTabs[0];

  const selectedTab = currentTab?.key;

  // The active tab's parent groups stay open.
  const activeParentKeys = findParentKeys(tabs, selectedTab) || [];

  const isGroupOpen = (key) =>
    activeParentKeys.includes(key) || openGroups.includes(key);

  const handleTabChange = (key) => {
    setInternalActiveTab(key);
    onTabChange?.(key);
  };

  const toggleGroup = (key) => {
    // If this group contains the active tab, allow manual
    // collapsing through an explicit closed state.
    setOpenGroups((previous) =>
      previous.includes(key)
        ? previous.filter((item) => item !== key)
        : [...previous, key],
    );
  };

  const parents = parent ? (Array.isArray(parent) ? parent : [parent]) : [];

  const [closedGroups, setClosedGroups] = useState([]);

  const groupExpanded = (key) => {
    if (closedGroups.includes(key)) return false;
    return isGroupOpen(key);
  };

  const handleGroupToggle = (key) => {
    const expanded = groupExpanded(key);

    if (expanded) {
      setClosedGroups((previous) =>
        previous.includes(key) ? previous : [...previous, key],
      );

      setOpenGroups((previous) => previous.filter((item) => item !== key));
    } else {
      setClosedGroups((previous) => previous.filter((item) => item !== key));

      toggleGroup(key);
    }
  };

  const handleSelectTab = (key) => {
    const parents = findParentKeys(tabs, key) || [];

    setClosedGroups((previous) =>
      previous.filter((item) => !parents.includes(item)),
    );

    handleTabChange(key);
  };

  const renderTab = (tab, level = 0) => {
    const hasChildren = Boolean(tab.children?.length);

    // Parent tab: expandable group.
    if (hasChildren) {
      const expanded = groupExpanded(tab.key);

      const isParentActive = activeParentKeys.includes(tab.key);

      return (
        <div key={tab.key} className="rea-detail-page__tab-group">
          <button
            type="button"
            className={[
              "rea-detail-page__tab",
              "rea-detail-page__tab--parent",
              isParentActive ? "rea-detail-page__tab--parent-active" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => handleGroupToggle(tab.key)}
            aria-expanded={expanded}
            aria-controls={`detail-group-${tab.key}`}
          >
            {tab.icon && (
              <span className="rea-detail-page__tab-icon">{tab.icon}</span>
            )}

            <span className="rea-detail-page__tab-label">{tab.label}</span>

            <RightOutlined
              className={[
                "rea-detail-page__tab-chevron",
                expanded ? "is-expanded" : "",
              ].join(" ")}
            />
          </button>

          {expanded && (
            <div
              id={`detail-group-${tab.key}`}
              className="rea-detail-page__tab-children"
            >
              {tab.children.map((child) => renderTab(child, level + 1))}
            </div>
          )}
        </div>
      );
    }

    // Normal selectable tab.
    const isActive = selectedTab === tab.key;

    return (
      <button
        key={tab.key}
        type="button"
        className={[
          "rea-detail-page__tab",
          level > 0 ? "rea-detail-page__tab--nested" : "",
          isActive ? "rea-detail-page__tab--active" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={() => handleSelectTab(tab.key)}
        aria-current={isActive ? "page" : undefined}
      >
        {tab.icon && (
          <span className="rea-detail-page__tab-icon">{tab.icon}</span>
        )}

        <span className="rea-detail-page__tab-label">{tab.label}</span>

        {isActive && <span className="rea-detail-page__tab-indicator" />}
      </button>
    );
  };

  return (
    <div className="rea-detail-page">
      <div className="rea-detail-page__card">
        {/* Header */}
        <div className="rea-detail-page__header">
          <div className="rea-detail-page__header-left">
            {onBack && (
              <Tooltip title={backLabel} placement="bottom">
                <button
                  type="button"
                  onClick={onBack}
                  aria-label={backLabel}
                  className="rea-detail-page__back"
                >
                  <LeftOutlined />
                </button>
              </Tooltip>
            )}

            <div className="rea-detail-page__header-info">
              {parents.length > 0 && (
                <div className="rea-detail-page__parent">
                  <FolderOpenOutlined className="rea-detail-page__parent-icon" />

                  {parents.map((item, index) => (
                    <div
                      key={item.href || index}
                      className="rea-detail-page__parent-item"
                    >
                      {index > 0 && (
                        <RightOutlined className="rea-detail-page__parent-chevron" />
                      )}

                      <span className="rea-detail-page__parent-label">
                        {item.label || "Parent"}
                      </span>

                      <RightOutlined className="rea-detail-page__parent-chevron" />

                      {item.href ? (
                        <Link
                          href={item.href}
                          className="rea-detail-page__parent-link"
                          title={item.title}
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <span className="rea-detail-page__parent-title">
                          {item.title}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="rea-detail-page__heading">
                <h2>{title}</h2>

                {description && <p>{description}</p>}
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar and Content */}
        <div className="rea-detail-page__body">
          <aside className="rea-detail-page__sidebar">
            <div className="rea-detail-page__sidebar-heading">
              <span>DETAIL SECTIONS</span>
            </div>

            <nav className="rea-detail-page__tabs" aria-label="Detail sections">
              {tabs.map((tab) => renderTab(tab))}
            </nav>
          </aside>

          <main className="rea-detail-page__content">
            {currentTab?.content ?? children}
          </main>
        </div>
      </div>
    </div>
  );
}
