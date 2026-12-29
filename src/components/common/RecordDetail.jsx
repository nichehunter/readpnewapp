"use client";

import { Button, Dropdown, Tag } from "antd";
import {
  EditOutlined,
  CheckOutlined,
  CloseOutlined,
  MoreOutlined,
} from "@ant-design/icons";
import { toSmartTitleCase } from "@/utils/char";
import "@/styles/components/record-detail.scss";

export const STATUS_COLORS = {
  // Success
  verified: "success",
  approved: "success",
  active: "success",
  completed: "success",
  closed: "success",

  // Initial / Waiting
  draft: "default",
  pending: "processing",
  submitted: "processing",

  // Paused
  suspended: "warning",

  // Negative / Terminated
  cancelled: "error",
  canceled: "error",
  rejected: "error",
  terminated: "error",

  // Other
  expired: "volcano",
  superseded: "default",
  released: "cyan",
  claimed: "purple",
};

export default function RecordDetail({
  recordName,
  recordType,
  recordId,
  status,
  icon,
  fields = [],
  extra,
  editing = false,
  saving = false,
  hasChanges = true,
  onEdit,
  onCancel,
  onSave,
  actions = [],
  actionLoading = false,
  children,
}) {
  const statusKey =
    typeof status === "string" ? status.trim().toLowerCase() : status;

  const statusLabel =
    typeof status === "boolean"
      ? status
        ? "Active"
        : "Inactive"
      : toSmartTitleCase(statusKey || "Unknown");

  const menuItems = actions.map(
    ({ key, label, icon: actionIcon, danger, disabled }) => ({
      key,
      label,
      icon: actionIcon,
      danger,
      disabled,
    }),
  );

  const actionMap = Object.fromEntries(
    actions.map((action) => [action.key, action]),
  );

  return (
    <div className="rea-record-detail">
      <div className="rea-record-detail__header">
        <div className="rea-record-detail__heading">
          {icon && <div className="rea-record-detail__icon">{icon}</div>}

          <div className="rea-record-detail__summary-info">
            <h3>{toSmartTitleCase(recordName) || "Unnamed Record"}</h3>

            <div className="rea-record-detail__meta">
              {recordType && (
                <span className="rea-record-detail__type">{recordType}</span>
              )}

              <Tag
                color={
                  typeof status === "boolean"
                    ? status
                      ? "success"
                      : "default"
                    : (STATUS_COLORS[statusKey] ?? "default")
                }
                className="rea-record-detail__status"
              >
                {statusLabel}
              </Tag>
            </div>
          </div>
        </div>

        <div className="rea-record-detail__actions">
          {editing ? (
            <>
              <Button
                icon={<CloseOutlined />}
                onClick={onCancel}
                disabled={saving}
              >
                Cancel
              </Button>

              <Button
                type="primary"
                icon={<CheckOutlined />}
                loading={saving}
                disabled={!hasChanges || saving}
                onClick={onSave}
              >
                Save Changes
              </Button>
            </>
          ) : (
            <>
              {onEdit && (
                <Button
                  type="primary"
                  icon={<EditOutlined />}
                  onClick={onEdit}
                  disabled={actionLoading}
                >
                  Edit Details
                </Button>
              )}

              {menuItems.length > 0 && (
                <Dropdown
                  menu={{
                    items: menuItems,
                    onClick: ({ key }) => actionMap[key]?.onClick?.(),
                  }}
                  trigger={["click"]}
                  placement="bottomRight"
                  disabled={actionLoading}
                >
                  <Button icon={<MoreOutlined />} loading={actionLoading}>
                    More Actions
                  </Button>
                </Dropdown>
              )}
            </>
          )}
        </div>
      </div>

      {editing ? (
        <div className="rea-record-detail__form">{children}</div>
      ) : (
        <>
          <div className="rea-record-detail__fields">
            {fields.map((field) => {
              const hasValue =
                field.value !== null &&
                field.value !== undefined &&
                field.value !== "";

              return (
                <div
                  key={field.key}
                  className={[
                    "rea-record-detail__field",
                    field.fullWidth
                      ? "rea-record-detail__field--full"
                      : field.halfWidth
                        ? "rea-record-detail__field--half"
                        : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <div className="rea-record-detail__field-inner">
                    <span className="rea-record-detail__field-label">
                      {field.label}
                    </span>

                    <div
                      className={`rea-record-detail__field-value ${
                        !hasValue ? "rea-record-detail__field-value--empty" : ""
                      }`}
                    >
                      {hasValue ? field.value : "Not provided"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {extra && <div className="rea-record-detail__extra">{extra}</div>}
        </>
      )}
    </div>
  );
}
