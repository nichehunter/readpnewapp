/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useState } from "react";

import {
  Alert,
  App,
  Button,
  Checkbox,
  DatePicker,
  Empty,
  Input,
  InputNumber,
  Modal,
  Skeleton,
  Space,
  Tag,
  Tooltip,
} from "antd";

import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  EnvironmentOutlined,
  FileTextOutlined,
  ApartmentOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  ScheduleOutlined,
  SearchOutlined,
  SendOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import {
  ScheduleScope,
  loadScheduleData,
  createSchedule,
  updateSchedule,
} from "@/services/executionService";

import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/schedulecreate.scss";

const { TextArea } = Input;
const { RangePicker } = DatePicker;

const EDITABLE_STATUSES = ["draft", "rejected", "returned"];

const STATUS_COLORS = {
  draft: "default",
  submitted: "processing",
  approved: "success",
  rejected: "error",
  returned: "warning",
  cancelled: "default",
};

const formatText = (value) => {
  if (!value) return "—";

  return toSmartTitleCase(String(value));
};

const formatDate = (value) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid() ? date.format("DD MMM YYYY") : "—";
};

const formatQuantity = (value) => {
  if (value === null || value === undefined) return "—";

  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return number.toLocaleString("en-US", {
    maximumFractionDigits: 3,
  });
};

const getTargetKey = (target) => {
  return `${target.target_type}:${target.id}`;
};

const getItemTargetKey = (item) => {
  if (item.location_activity) {
    return `activity:${item.location_activity}`;
  }

  return `milestone:${item.location_milestone}`;
};

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (!data) {
    return error?.message || "An unexpected error occurred.";
  }

  if (typeof data === "string") {
    return data;
  }

  if (data.detail) {
    return String(data.detail);
  }

  if (data.message) {
    return String(data.message);
  }

  const messages = [];

  const collectErrors = (value, prefix = "") => {
    if (Array.isArray(value)) {
      value.forEach((item) => collectErrors(item, prefix));
      return;
    }

    if (value && typeof value === "object") {
      Object.entries(value).forEach(([key, item]) => {
        collectErrors(item, prefix ? `${prefix}.${key}` : key);
      });

      return;
    }

    if (value !== null && value !== undefined) {
      messages.push(prefix ? `${prefix}: ${value}` : String(value));
    }
  };

  collectErrors(data);

  return messages.join("\n") || "Unable to save implementation schedule.";
};

const flattenScope = (locations = []) => {
  const targets = [];

  locations.forEach((location) => {
    (location.milestones || []).forEach((milestone) => {
      if (milestone.is_schedulable) {
        targets.push({
          ...milestone,
          key: getTargetKey(milestone),
          location_id: location.id,
          location_name: location.name,
          milestone_name: milestone.name,
        });

        return;
      }

      (milestone.activities || []).forEach((activity) => {
        if (!activity.is_schedulable) return;

        targets.push({
          ...activity,
          key: getTargetKey(activity),
          location_id: location.id,
          location_name: location.name,
          milestone_name: milestone.name,
        });
      });
    });
  });

  return targets;
};

const buildNewItem = (target, quantity = null) => ({
  rowKey: `new:${crypto.randomUUID()}`,
  id: null,
  targetKey: getTargetKey(target),
  location_milestone: target.target_type === "milestone" ? target.id : null,
  location_activity: target.target_type === "activity" ? target.id : null,
  survey_item: null,
  planned_quantity: quantity,
  planned_start_date: null,
  planned_end_date: null,
  unit: target.unit || null,
  remarks: "",
});

const normalizeExistingItem = (item) => ({
  rowKey: `existing:${item.id}`,
  id: item.id,
  targetKey: getItemTargetKey(item),
  location_milestone: item.location_milestone,
  location_activity: item.location_activity,
  survey_item: item.survey_item || null,
  planned_quantity:
    item.planned_quantity !== null && item.planned_quantity !== undefined
      ? String(item.planned_quantity)
      : null,
  planned_start_date: item.planned_start_date || null,
  planned_end_date: item.planned_end_date || null,
  unit: item.unit || null,
  remarks: item.remarks || "",
});

const quantityToInteger = (value) => {
  const number = Number(value);

  if (!Number.isFinite(number)) return 0;

  return Math.round(number * 1000);
};

const getTotalQuantity = (items) => {
  return (
    items.reduce(
      (total, item) => total + quantityToInteger(item.planned_quantity),
      0,
    ) / 1000
  );
};

const getTargetErrors = (target, items) => {
  const errors = [];

  if (!items.length) return errors;

  const total = getTotalQuantity(items);
  const remaining = Number(target.remaining_quantity || 0);

  if (quantityToInteger(total) > quantityToInteger(remaining)) {
    errors.push(
      `Selected quantity exceeds the available quantity of ${formatQuantity(
        remaining,
      )} ${target.unit || ""}.`,
    );
  }

  return errors;
};

const getItemErrors = (item) => {
  const errors = {};

  const quantity = Number(item.planned_quantity);

  if (
    item.planned_quantity === null ||
    item.planned_quantity === "" ||
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    errors.planned_quantity = "Enter a quantity greater than zero.";
  } else if (!/^\d{1,15}(\.\d{1,3})?$/.test(String(item.planned_quantity))) {
    errors.planned_quantity = "Use up to three decimal places.";
  }

  if (!item.planned_start_date || !dayjs(item.planned_start_date).isValid()) {
    errors.planned_start_date = "Select a start date.";
  } else if (dayjs(item.planned_start_date).isBefore(dayjs(), "day")) {
    errors.planned_start_date = "Start date cannot be earlier than today.";
  }

  if (!item.planned_end_date || !dayjs(item.planned_end_date).isValid()) {
    errors.planned_end_date = "Select an end date.";
  }

  if (
    item.planned_start_date &&
    item.planned_end_date &&
    !dayjs(item.planned_end_date).isAfter(dayjs(item.planned_start_date), "day")
  ) {
    errors.planned_end_date = "End date must be greater than start date.";
  }

  return errors;
};

const ScheduleEntryModal = ({ editor, items, onCancel, onConfirm }) => {
  const { target, item } = editor;
  const [draft, setDraft] = useState(item);
  const [attempted, setAttempted] = useState(false);
  const otherItems = items.filter(
    (entry) =>
      entry.targetKey === item.targetKey && entry.rowKey !== item.rowKey,
  );
  const maximum = Math.max(
    0,
    (quantityToInteger(target.remaining_quantity) -
      quantityToInteger(getTotalQuantity(otherItems))) /
      1000,
  );
  const errors = getItemErrors(draft);
  if (quantityToInteger(draft.planned_quantity) > quantityToInteger(maximum)) {
    errors.planned_quantity = `Maximum available quantity is ${formatQuantity(maximum)} ${target.unit || ""}.`;
  }
  const change = (field, value) =>
    setDraft((previous) => ({ ...previous, [field]: value }));

  const handleDateRangeChange = (dates) => {
    setDraft((previous) => ({
      ...previous,
      planned_start_date: dates?.[0]?.format("YYYY-MM-DD") || null,
      planned_end_date: dates?.[1]?.format("YYYY-MM-DD") || null,
    }));
  };
  const duration =
    draft.planned_start_date && draft.planned_end_date
      ? dayjs(draft.planned_end_date).diff(
          dayjs(draft.planned_start_date),
          "day",
        ) + 1
      : 0;
  const confirm = () => {
    setAttempted(true);
    if (Object.keys(errors).length) return;
    onConfirm(draft);
  };
  return (
    <Modal
      open
      centered
      width={680}
      className="schedule-entry-modal"
      title={editor.editing ? "Edit Schedule Entry" : "Schedule Work Item"}
      onCancel={onCancel}
      mask={{ closable: false }}
      footer={
        <>
          <Button onClick={onCancel}>Cancel</Button>
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            onClick={confirm}
          >
            {editor.editing ? "Update Entry" : "Add to Schedule"}
          </Button>
        </>
      }
    >
      <div className="schedule-entry">
        <div className="schedule-entry__identity">
          <span>
            {formatText(target.location_name)} /{" "}
            {formatText(target.milestone_name)}
          </span>
          <h2>{formatText(target.name)}</h2>
          <span>
            {target.target_type === "activity"
              ? "Implementation activity"
              : "Direct milestone scheduling"}
          </span>
        </div>
        <div className="schedule-entry__metrics">
          {[
            ["Required", target.required_quantity],
            ["Scheduled", target.scheduled_quantity],
            ["Available for this entry", maximum],
          ].map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>
                {formatQuantity(value)} <small>{target.unit}</small>
              </strong>
            </div>
          ))}
        </div>
        <div className="schedule-entry__field">
          <label htmlFor="schedule-entry-quantity">Planned Quantity *</label>
          <Space.Compact block>
            <InputNumber
              id="schedule-entry-quantity"
              size="large"
              stringMode
              controls={false}
              min={0}
              value={draft.planned_quantity}
              onChange={(value) => change("planned_quantity", value)}
              status={
                errors.planned_quantity &&
                (attempted || Number(draft.planned_quantity) > maximum)
                  ? "error"
                  : undefined
              }
              style={{
                flex: 1,
                minWidth: 0,
                ...(target.unit
                  ? { borderStartEndRadius: 0, borderEndEndRadius: 0 }
                  : {}),
              }}
            />
            {target.unit && (
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "0 16px",
                  border: "1px solid #d9d9d9",
                  borderLeft: 0,
                  borderRadius: "0 8px 8px 0",
                  background: "#f8fafc",
                  whiteSpace: "nowrap",
                }}
              >
                {target.unit}
              </span>
            )}
          </Space.Compact>
          <span className="schedule-entry__hint">
            Maximum: {formatQuantity(maximum)} {target.unit}
          </span>
          {(attempted || Number(draft.planned_quantity) > maximum) &&
            errors.planned_quantity && (
              <span className="schedule-entry__error">
                {errors.planned_quantity}
              </span>
            )}
        </div>
        <div className="schedule-entry__field">
          <label htmlFor="schedule-entry-start-date">
            Planned Date Range *
          </label>
          <RangePicker
            id={{
              start: "schedule-entry-start-date",
              end: "schedule-entry-end-date",
            }}
            size="large"
            style={{ width: "100%" }}
            format="DD MMM YYYY"
            placeholder={["Start date", "End date"]}
            value={[
              draft.planned_start_date ? dayjs(draft.planned_start_date) : null,
              draft.planned_end_date ? dayjs(draft.planned_end_date) : null,
            ]}
            onChange={handleDateRangeChange}
            order={false}
            disabledDate={(date, info) =>
              date.isBefore(dayjs(), "day") ||
              Boolean(
                info.from &&
                info.type === "date" &&
                !date.isAfter(info.from, "day"),
              )
            }
            status={
              attempted &&
              (errors.planned_start_date || errors.planned_end_date)
                ? "error"
                : undefined
            }
          />
          {attempted &&
            (errors.planned_start_date || errors.planned_end_date) && (
              <span className="schedule-entry__error">
                {errors.planned_start_date || errors.planned_end_date}
              </span>
            )}
        </div>
        <div className="schedule-entry__balance">
          <span>
            <ClockCircleOutlined /> Duration:{" "}
            <strong>{duration > 0 ? `${duration} days` : "—"}</strong>
          </span>
          <span>
            Balance:{" "}
            <strong>
              {formatQuantity(
                Math.max(
                  0,
                  (quantityToInteger(maximum) -
                    quantityToInteger(draft.planned_quantity)) /
                    1000,
                ),
              )}{" "}
              {target.unit}
            </strong>
          </span>
        </div>
        <div className="schedule-entry__field">
          <label htmlFor="schedule-entry-remarks">Remarks (optional)</label>
          <TextArea
            id="schedule-entry-remarks"
            rows={3}
            value={draft.remarks}
            onChange={(event) => change("remarks", event.target.value)}
            placeholder="Enter implementation remarks"
          />
        </div>
      </div>
    </Modal>
  );
};

const ScheduleTargetCard = ({
  target,
  items,
  disabled,
  onSelect,
  onAddEntry,
  onEdit,
  onRemove,
}) => {
  const selected = items.length > 0;
  const remaining = Number(target.remaining_quantity || 0);
  const balance = Math.max(
    0,
    (quantityToInteger(remaining) -
      quantityToInteger(getTotalQuantity(items))) /
      1000,
  );
  const unavailable = remaining <= 0 && !selected;
  const errors = getTargetErrors(target, items);
  return (
    <div
      className={`schedule-create__target schedule-target-row ${selected ? "schedule-create__target--selected" : ""}`}
    >
      <div className="schedule-target-row__main">
        <Checkbox
          aria-label={`Select ${target.name}`}
          checked={selected}
          disabled={disabled || unavailable}
          onChange={(event) => onSelect(target, event.target.checked)}
        />
        <div className="schedule-target-row__identity">
          <strong>{formatText(target.name)}</strong>
          <span>
            {target.target_type === "milestone"
              ? "Direct milestone"
              : "Activity"}
            {target.quantity_source === "milestone" &&
            target.target_type === "activity"
              ? " · Milestone quantity"
              : ""}
          </span>
        </div>
        <div className="schedule-target-row__quantity">
          <span>Remaining</span>
          <strong>
            {formatQuantity(balance)} {target.unit}
          </strong>
        </div>
        {unavailable ? (
          <Tag color="success">Fully scheduled</Tag>
        ) : selected ? (
          <Tag color="success">Selected</Tag>
        ) : (
          <Button
            disabled={disabled}
            icon={<PlusOutlined />}
            onClick={() => onSelect(target, true)}
          >
            Schedule
          </Button>
        )}
      </div>
      {selected && (
        <div className="schedule-target-row__entries">
          {items.map((item) => (
            <div className="schedule-target-row__entry" key={item.rowKey}>
              <div>
                <strong>
                  {formatQuantity(item.planned_quantity)} {target.unit}
                </strong>
                <span>
                  {formatDate(item.planned_start_date)} –{" "}
                  {formatDate(item.planned_end_date)}
                </span>
              </div>
              {!disabled && (
                <>
                  <Button type="text" onClick={() => onEdit(target, item)}>
                    Edit
                  </Button>
                  <Button
                    type="text"
                    danger
                    aria-label="Remove entry"
                    icon={<DeleteOutlined />}
                    onClick={() => onRemove(item.rowKey)}
                  />
                </>
              )}
            </div>
          ))}
          {errors.length > 0 && (
            <Alert type="error" showIcon title={errors[0]} />
          )}
          {!disabled && balance > 0 && (
            <Button
              type="dashed"
              icon={<PlusOutlined />}
              onClick={() => onAddEntry(target)}
            >
              Add another period
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

export const ScheduleCreateModal = ({
  open = false,
  contractId,
  schedule = null,
  scheduleId = null,
  onClose,
  onSuccess,
}) => {
  const { modal } = App.useApp();

  const { showSuccess, showError } = useNotification();

  const { showLoading, hideLoading } = useGlobalLoading();

  const editingId = scheduleId || schedule?.id || null;

  const isEditing = Boolean(editingId);

  const [scope, setScope] = useState(null);
  const [scheduleData, setScheduleData] = useState(null);

  const [title, setTitle] = useState("");
  const [titleTouched, setTitleTouched] = useState(false);
  const [remarks, setRemarks] = useState("");

  const [items, setItems] = useState([]);
  const [entryEditor, setEntryEditor] = useState(null);
  const [originalItems, setOriginalItems] = useState([]);

  const [selectedLocationId, setSelectedLocationId] = useState(null);

  const [locationSearch, setLocationSearch] = useState("");
  const [activitySearch, setActivitySearch] = useState("");

  const [showSelectedOnly, setShowSelectedOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [dirty, setDirty] = useState(false);

  const currentStatus = isEditing
    ? scheduleData?.status || schedule?.status
    : "draft";

  const canEdit = !isEditing || EDITABLE_STATUSES.includes(currentStatus);

  const disabled = Boolean(loading || saving || !canEdit);

  const locations = useMemo(() => scope?.locations || [], [scope]);

  const allTargets = useMemo(() => flattenScope(locations), [locations]);

  const targetMap = useMemo(
    () => new Map(allTargets.map((target) => [target.key, target])),
    [allTargets],
  );

  const itemsByTarget = useMemo(() => {
    const grouped = new Map();

    items.forEach((item) => {
      if (!grouped.has(item.targetKey)) {
        grouped.set(item.targetKey, []);
      }

      grouped.get(item.targetKey).push(item);
    });

    return grouped;
  }, [items]);

  const locationItemCounts = useMemo(() => {
    const counts = {};

    items.forEach((item) => {
      const target = targetMap.get(item.targetKey);

      if (!target) return;

      const locationId = String(target.location_id);

      counts[locationId] = (counts[locationId] || 0) + 1;
    });

    return counts;
  }, [items, targetMap]);

  const filteredLocations = useMemo(() => {
    const query = locationSearch.trim().toLowerCase();

    if (!query) return locations;

    return locations.filter((location) =>
      String(location.name || "")
        .toLowerCase()
        .includes(query),
    );
  }, [locations, locationSearch]);

  const selectedLocation = useMemo(
    () =>
      locations.find(
        (location) => String(location.id) === String(selectedLocationId),
      ) || null,
    [locations, selectedLocationId],
  );

  const visibleMilestones = useMemo(() => {
    if (!selectedLocation) return [];

    const query = activitySearch.trim().toLowerCase();

    const matchesSearch = (value) =>
      !query ||
      String(value || "")
        .toLowerCase()
        .includes(query);

    return (selectedLocation.milestones || [])
      .map((milestone) => {
        const milestoneMatches = matchesSearch(milestone.name);

        if (milestone.is_schedulable) {
          const key = getTargetKey(milestone);

          if (showSelectedOnly && !itemsByTarget.has(key)) {
            return null;
          }

          return milestoneMatches ? milestone : null;
        }

        const activities = (milestone.activities || []).filter((activity) => {
          const key = getTargetKey(activity);

          if (showSelectedOnly && !itemsByTarget.has(key)) {
            return false;
          }

          return milestoneMatches || matchesSearch(activity.name);
        });

        if (!activities.length) return null;

        return {
          ...milestone,
          activities,
        };
      })
      .filter(Boolean);
  }, [selectedLocation, activitySearch, showSelectedOnly, itemsByTarget]);

  const orphanItems = useMemo(
    () => items.filter((item) => !targetMap.has(item.targetKey)),
    [items, targetMap],
  );

  const summary = useMemo(() => {
    const starts = items
      .map((item) => item.planned_start_date)
      .filter(Boolean)
      .sort();

    const ends = items
      .map((item) => item.planned_end_date)
      .filter(Boolean)
      .sort();

    const startDate = starts[0] || null;
    const endDate = ends[ends.length - 1] || null;

    const selectedLocations = new Set();
    const selectedTargets = new Set();

    let completedEntries = 0;

    items.forEach((item) => {
      const target = targetMap.get(item.targetKey);

      if (target) {
        selectedLocations.add(String(target.location_id));

        selectedTargets.add(item.targetKey);
      }

      if (!Object.keys(getItemErrors(item)).length) {
        completedEntries += 1;
      }
    });

    return {
      startDate,
      endDate,
      totalItems: items.length,
      totalLocations: selectedLocations.size,
      totalTargets: selectedTargets.size,
      completedEntries,
      duration:
        startDate && endDate
          ? Math.max(0, dayjs(endDate).diff(dayjs(startDate), "day") + 1)
          : 0,
    };
  }, [items, targetMap]);

  useEffect(() => {
    if (!open) return;

    setScope(null);
    setScheduleData(null);

    setTitle("");
    setTitleTouched(false);
    setRemarks("");

    setItems([]);
    setEntryEditor(null);
    setOriginalItems([]);

    setSelectedLocationId(null);
    setLocationSearch("");
    setActivitySearch("");
    setShowSelectedOnly(false);

    setLoadError(null);
    setSaveError(null);
    setDirty(false);
  }, [open, contractId, editingId]);

  useEffect(() => {
    if (!open || !contractId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const initialize = async () => {
      setLoading(true);
      setLoadError(null);
      setSaveError(null);

      try {
        let detail = null;

        if (editingId) {
          detail = await loadScheduleData(editingId);

          if (String(detail.contract) !== String(contractId)) {
            throw new Error(
              "This schedule does not belong to the selected contract.",
            );
          }
        }

        if (cancelled) return;

        const editable = !detail || EDITABLE_STATUSES.includes(detail.status);

        const scopeResponse = await ScheduleScope({
          contractId,
          excludeScheduleId: detail && editable ? editingId : undefined,
        });

        if (cancelled) return;

        const records = detail?.items || [];

        const normalizedItems = records.map(normalizeExistingItem);

        const availableLocations = scopeResponse?.locations || [];

        const targets = flattenScope(availableLocations);

        const firstSelectedTarget =
          normalizedItems.length > 0
            ? targets.find(
                (target) => target.key === normalizedItems[0].targetKey,
              )
            : null;

        setScope(scopeResponse);
        setScheduleData(detail);

        setTitle(detail?.title || "");
        setTitleTouched(false);
        setRemarks(detail?.remarks || "");

        setOriginalItems(records);
        setItems(normalizedItems);

        setSelectedLocationId(
          firstSelectedTarget?.location_id || availableLocations[0]?.id || null,
        );

        setDirty(false);
      } catch (error) {
        if (cancelled) return;

        setLoadError(getErrorMessage(error));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    initialize();

    return () => {
      cancelled = true;
    };
  }, [open, contractId, editingId, refreshKey]);

  const markChanged = () => {
    setDirty(true);
    setSaveError(null);
  };

  const handleLocationChange = (locationId) => {
    setSelectedLocationId(locationId);
    setActivitySearch("");
  };

  const handleTitleChange = (event) => {
    setTitle(event.target.value);
    markChanged();
  };

  const handleRemarksChange = (event) => {
    setRemarks(event.target.value);
    markChanged();
  };

  const openEntry = (target, existing = null) => {
    if (disabled) return;
    const key = getTargetKey(target);
    const otherItems = (itemsByTarget.get(key) || []).filter(
      (item) => item.rowKey !== existing?.rowKey,
    );
    const balance = Math.max(
      0,
      (quantityToInteger(target.remaining_quantity) -
        quantityToInteger(getTotalQuantity(otherItems))) /
        1000,
    );
    if (!existing && balance <= 0) return;
    setEntryEditor({
      target,
      editing: Boolean(existing),
      item: existing ? { ...existing } : buildNewItem(target, String(balance)),
    });
  };

  const handleSelectTarget = (target, checked) => {
    if (disabled) return;
    if (checked) {
      openEntry(target);
    } else {
      setItems((previous) =>
        previous.filter((item) => item.targetKey !== getTargetKey(target)),
      );
      markChanged();
    }
  };

  const handleConfirmEntry = (item) => {
    if (disabled) return;
    setItems((previous) =>
      previous.some((entry) => entry.rowKey === item.rowKey)
        ? previous.map((entry) => (entry.rowKey === item.rowKey ? item : entry))
        : [...previous, item],
    );
    setEntryEditor(null);
    markChanged();
  };

  const handleRemoveItem = (rowKey) => {
    if (disabled) return;

    setItems((previous) => previous.filter((item) => item.rowKey !== rowKey));

    markChanged();
  };

  const handleClearLocation = () => {
    if (disabled || !selectedLocation) return;

    modal.confirm({
      title: "Clear location selection?",
      content:
        "All schedule entries selected for this location will be removed. Entries from other locations will remain unchanged.",
      okText: "Clear Location",
      cancelText: "Cancel",
      okButtonProps: {
        danger: true,
      },
      onOk: () => {
        setItems((previous) =>
          previous.filter((item) => {
            const target = targetMap.get(item.targetKey);

            return (
              !target ||
              String(target.location_id) !== String(selectedLocation.id)
            );
          }),
        );

        markChanged();
      },
    });
  };

  const handleRefresh = () => {
    if (saving) return;

    if (dirty) {
      modal.confirm({
        title: "Reload work scope?",
        content: "Unsaved changes will be discarded. Do you want to continue?",
        okText: "Reload",
        cancelText: "Cancel",
        onOk: () => {
          setRefreshKey((previous) => previous + 1);
        },
      });

      return;
    }

    setRefreshKey((previous) => previous + 1);
  };

  const handleClose = () => {
    if (saving) return;

    if (!dirty) {
      onClose?.();
      return;
    }

    modal.confirm({
      title: "Discard unsaved changes?",
      content:
        "Your implementation schedule contains unsaved changes. Closing this window will discard them.",
      okText: "Discard Changes",
      cancelText: "Continue Editing",
      okButtonProps: {
        danger: true,
      },
      onOk: () => {
        setDirty(false);
        onClose?.();
      },
    });
  };

  const validateSchedule = () => {
    setSaveError(null);

    if (!contractId) {
      showError("Error", "Contract is required.");
      return false;
    }

    if (!items.length) {
      showError("Error", "Select at least one activity or milestone.");

      return false;
    }

    if (!title.trim()) {
      setTitleTouched(true);
      showError("Error", "Schedule title is required.");
      document.getElementById("implementation-schedule-title")?.focus();
      return false;
    }

    if (title.trim().length > 255) {
      showError("Error", "Schedule title cannot exceed 255 characters.");

      return false;
    }

    if (orphanItems.length > 0) {
      showError(
        "Error",
        "Remove schedule entries that are no longer available in the contract work scope.",
      );

      return false;
    }

    for (const item of items) {
      const errors = getItemErrors(item);

      if (Object.keys(errors).length > 0) {
        const target = targetMap.get(item.targetKey);

        if (target) {
          setSelectedLocationId(target.location_id);
        }

        setActivitySearch("");
        setShowSelectedOnly(true);

        if (target) openEntry(target, item);
        showError(
          "Error",
          `Complete the required fields for ${
            target?.name || "the selected activity"
          }.`,
        );

        return false;
      }
    }

    for (const [key, targetItems] of itemsByTarget) {
      const target = targetMap.get(key);

      if (!target) continue;

      const errors = getTargetErrors(target, targetItems);

      if (errors.length > 0) {
        setSelectedLocationId(target.location_id);

        setActivitySearch("");
        setShowSelectedOnly(true);

        showError("Error", `${formatText(target.name)}: ${errors[0]}`);

        return false;
      }
    }

    return true;
  };

  const buildPayload = (status) => {
    const scheduleItems = items.map((item, index) => {
      const target = targetMap.get(item.targetKey);

      return {
        ...(item.id ? { id: item.id } : {}),

        location_milestone: item.location_milestone || null,

        location_activity: item.location_activity || null,

        survey_item: item.survey_item || null,

        sequence: index + 1,

        planned_quantity: String(item.planned_quantity),

        planned_start_date: item.planned_start_date,

        planned_end_date: item.planned_end_date,

        unit: target?.unit || item.unit || null,

        remarks: item.remarks?.trim() || null,
      };
    });

    if (isEditing) {
      const retainedIds = new Set(
        items.filter((item) => item.id).map((item) => String(item.id)),
      );

      const deletedItems = originalItems
        .filter((item) => !retainedIds.has(String(item.id)))
        .map((item) => ({
          id: item.id,
          _delete: true,
        }));

      scheduleItems.push(...deletedItems);
    }

    return {
      ...(!isEditing ? { contract: contractId } : {}),

      title: title.trim(),
      remarks: remarks.trim() || null,
      status,
      items: scheduleItems,
    };
  };

  const saveSchedule = async (status) => {
    if (!canEdit || saving) return;

    setSaving(status);
    setSaveError(null);

    showLoading({
      title:
        status === "submitted"
          ? "Submitting Implementation Schedule"
          : "Saving Implementation Schedule",
      description:
        status === "submitted"
          ? "Please wait while we submit your schedule for approval."
          : "Please wait while we save your schedule as a draft.",
    });

    try {
      const payload = buildPayload(status);

      const response = isEditing
        ? await updateSchedule(editingId, payload)
        : await createSchedule(payload);

      setDirty(false);

      showSuccess(
        status === "submitted" ? "Schedule Submitted" : "Draft Saved",
        response?.message ||
          (status === "submitted"
            ? "Implementation schedule submitted successfully."
            : "Implementation schedule saved as draft."),
      );

      onSuccess?.(response);
      onClose?.();
    } catch (error) {
      const errorMessage = getErrorMessage(error);

      setSaveError(errorMessage);

      showError("Error", errorMessage);
    } finally {
      hideLoading();
      setSaving(null);
    }
  };

  const handleSaveDraft = () => {
    if (!validateSchedule()) return;

    return saveSchedule("draft");
  };

  const handleSubmit = () => {
    if (!validateSchedule()) return;

    modal.confirm({
      title: "Submit implementation schedule?",
      icon: <SendOutlined />,
      content: (
        <div className="schedule-create__confirm">
          <p>
            This schedule will be submitted to the assigned contract manager for
            review and approval.
          </p>

          <div>
            <strong>{summary.totalItems}</strong> schedule entries across{" "}
            <strong>{summary.totalLocations}</strong> locations.
          </div>

          <p>
            You will not be able to edit the schedule after submission unless it
            is returned for correction.
          </p>
        </div>
      ),
      okText: "Submit Schedule",
      cancelText: "Continue Editing",
      onOk: () => saveSchedule("submitted"),
    });
  };

  const renderTarget = (target) => {
    const key = getTargetKey(target);

    return (
      <ScheduleTargetCard
        key={key}
        target={targetMap.get(key) || target}
        items={itemsByTarget.get(key) || []}
        disabled={disabled}
        onSelect={handleSelectTarget}
        onAddEntry={openEntry}
        onEdit={openEntry}
        onRemove={handleRemoveItem}
      />
    );
  };

  const modalTitle = (
    <div className="schedule-create__modal-title">
      <div className="schedule-create__modal-icon">
        <ScheduleOutlined />
      </div>

      <div className="schedule-create__modal-identity">
        <h2>
          {isEditing
            ? "Implementation Schedule"
            : "Create Implementation Schedule"}
        </h2>

        <p>
          {isEditing
            ? toUpperCase(
                scheduleData?.reference_number ||
                  schedule?.reference_number ||
                  "",
              )
            : "Plan activities, quantities and execution timelines"}
        </p>
      </div>

      {isEditing && currentStatus && (
        <Tag color={STATUS_COLORS[currentStatus] || "default"}>
          {formatText(currentStatus)}
        </Tag>
      )}
    </div>
  );

  const modalFooter = (
    <div className="schedule-create__footer">
      <div className="schedule-create__footer-info">
        <div className="schedule-create__footer-indicator">
          <CheckCircleOutlined />
        </div>

        <div>
          <strong>
            {summary.completedEntries} of {summary.totalItems} entries ready
          </strong>

          <span>
            {dirty
              ? "You have unsaved changes"
              : isEditing
                ? "Implementation schedule"
                : "Save as draft or submit for approval"}
          </span>
        </div>
      </div>

      <div className="schedule-create__footer-actions">
        <Button disabled={Boolean(saving)} onClick={handleClose}>
          {canEdit ? "Cancel" : "Close"}
        </Button>

        {canEdit && (
          <>
            <Button
              icon={<SaveOutlined />}
              loading={saving === "draft"}
              disabled={
                loading ||
                Boolean(loadError) ||
                !scope ||
                !items.length ||
                Boolean(saving)
              }
              onClick={handleSaveDraft}
              className="schedule-create__draft-button"
            >
              Save Draft
            </Button>

            <Button
              type="primary"
              icon={<SendOutlined />}
              loading={saving === "submitted"}
              disabled={
                loading ||
                Boolean(loadError) ||
                !scope ||
                !items.length ||
                Boolean(saving)
              }
              onClick={handleSubmit}
              className="schedule-create__submit-button"
            >
              Submit Schedule
            </Button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        title={modalTitle}
        footer={modalFooter}
        width={1440}
        centered
        destroyOnHidden
        mask={{ closable: false }}
        keyboard={!saving}
        closable={!saving}
        onCancel={handleClose}
        className="schedule-create-modal"
        closeIcon={<CloseOutlined />}
      >
        <div className="schedule-create">
          {loading ? (
            <div className="schedule-create__loading">
              <Skeleton active paragraph={{ rows: 3 }} />

              <div className="schedule-create__loading-grid">
                <Skeleton active paragraph={{ rows: 10 }} />

                <Skeleton active paragraph={{ rows: 12 }} />
              </div>
            </div>
          ) : loadError ? (
            <div className="schedule-create__load-error">
              <Alert
                type="error"
                showIcon
                title="Unable to load implementation scope"
                description={loadError}
                action={
                  <Button
                    size="small"
                    icon={<ReloadOutlined />}
                    onClick={handleRefresh}
                  >
                    Retry
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              {!canEdit && (
                <Alert
                  type="info"
                  showIcon
                  title="Read-only implementation schedule"
                  description="Only draft, rejected or returned schedules can be edited."
                  className="schedule-create__status-alert"
                />
              )}

              {["returned", "rejected"].includes(currentStatus) && (
                <Alert
                  type="warning"
                  showIcon
                  title="Schedule requires correction"
                  description="Update the implementation schedule and resubmit it for approval."
                  className="schedule-create__status-alert"
                />
              )}

              {saveError && (
                <Alert
                  type="error"
                  showIcon
                  closable
                  title="Unable to save schedule"
                  description={
                    <div className="schedule-create__error-description">
                      {saveError}
                    </div>
                  }
                  onClose={() => setSaveError(null)}
                  className="schedule-create__status-alert"
                />
              )}

              <div className="schedule-create__contract-bar">
                <div className="schedule-create__contract-identity">
                  <div className="schedule-create__contract-icon">
                    <FileTextOutlined />
                  </div>

                  <div>
                    <span>Contract</span>

                    <strong>
                      {toUpperCase(scope?.contract?.contract_number || "")}
                    </strong>

                    <p>{formatText(scope?.contract?.title)}</p>
                  </div>
                </div>

                <div className="schedule-create__contract-dates">
                  <div>
                    <span>Commencement</span>

                    <strong>
                      {formatDate(scope?.contract?.commencement_date)}
                    </strong>
                  </div>

                  <div>
                    <span>Completion</span>

                    <strong>
                      {formatDate(scope?.contract?.completion_date)}
                    </strong>
                  </div>

                  {isEditing && (
                    <div>
                      <span>Version</span>

                      <strong>V{scheduleData?.version || "—"}</strong>
                    </div>
                  )}
                </div>

                <Tooltip title="Reload contract work scope">
                  <Button
                    icon={<ReloadOutlined />}
                    disabled={Boolean(saving)}
                    onClick={handleRefresh}
                  >
                    Refresh
                  </Button>
                </Tooltip>
              </div>

              <div className="schedule-create__information">
                <div className="schedule-create__field">
                  <label htmlFor="implementation-schedule-title">
                    Schedule Title *
                  </label>

                  <Input
                    id="implementation-schedule-title"
                    aria-required="true"
                    status={titleTouched && !title.trim() ? "error" : undefined}
                    onBlur={() => setTitleTouched(true)}
                    value={title}
                    disabled={disabled}
                    maxLength={255}
                    placeholder="e.g. Phase One Implementation Schedule"
                    onChange={handleTitleChange}
                  />
                  {titleTouched && !title.trim() && (
                    <span className="schedule-entry__error">
                      Schedule title is required.
                    </span>
                  )}
                </div>

                <div className="schedule-create__field">
                  <label>Schedule Remarks</label>

                  <TextArea
                    value={remarks}
                    disabled={disabled}
                    autoSize={{
                      minRows: 1,
                      maxRows: 3,
                    }}
                    placeholder="Optional implementation remarks"
                    onChange={handleRemarksChange}
                  />
                </div>
              </div>

              <div className="schedule-create__summary">
                <div className="schedule-create__summary-item">
                  <div className="schedule-create__summary-icon">
                    <EnvironmentOutlined />
                  </div>

                  <div>
                    <span>Contract Locations</span>

                    <strong>{locations.length}</strong>
                  </div>
                </div>

                <div className="schedule-create__summary-item">
                  <div className="schedule-create__summary-icon">
                    <UnorderedListOutlined />
                  </div>

                  <div>
                    <span>Available Work Items</span>

                    <strong>
                      {scope?.summary?.total_available_items || 0}
                    </strong>
                  </div>
                </div>

                <div className="schedule-create__summary-item">
                  <div className="schedule-create__summary-icon schedule-create__summary-icon--green">
                    <CheckCircleOutlined />
                  </div>

                  <div>
                    <span>Selected Entries</span>

                    <strong>{summary.totalItems}</strong>
                  </div>
                </div>

                <div className="schedule-create__summary-item">
                  <div className="schedule-create__summary-icon">
                    <CalendarOutlined />
                  </div>

                  <div>
                    <span>Schedule Duration</span>

                    <strong>
                      {summary.duration || "—"}

                      {summary.duration > 0 && <small> days</small>}
                    </strong>
                  </div>
                </div>
              </div>

              {orphanItems.length > 0 && (
                <div className="schedule-create__orphan-items">
                  <Alert
                    type="warning"
                    showIcon
                    title="Unavailable work items"
                    description="These existing entries are no longer present in the active contract scope. Remove them before saving."
                  />

                  {orphanItems.map((item) => (
                    <div
                      key={item.rowKey}
                      className="schedule-create__orphan-item"
                    >
                      <div>
                        <strong>{item.targetKey}</strong>

                        <span>
                          {formatQuantity(item.planned_quantity)} {item.unit}
                          {" · "}
                          {formatDate(item.planned_start_date)}
                          {" – "}
                          {formatDate(item.planned_end_date)}
                        </span>
                      </div>

                      <Button
                        danger
                        size="small"
                        disabled={disabled}
                        icon={<DeleteOutlined />}
                        onClick={() => handleRemoveItem(item.rowKey)}
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="schedule-create__workspace">
                <aside className="schedule-create__sidebar">
                  <div className="schedule-create__sidebar-header">
                    <div>
                      <h3>Contract Locations</h3>

                      <span>Select a location to plan its activities</span>
                    </div>

                    <Input
                      allowClear
                      prefix={<SearchOutlined />}
                      placeholder="Search locations..."
                      value={locationSearch}
                      onChange={(event) =>
                        setLocationSearch(event.target.value)
                      }
                    />
                  </div>

                  <div className="schedule-create__location-list">
                    {filteredLocations.length === 0 ? (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="No locations found"
                      />
                    ) : (
                      filteredLocations.map((location) => {
                        const active =
                          String(location.id) === String(selectedLocationId);

                        const count =
                          locationItemCounts[String(location.id)] || 0;

                        return (
                          <button
                            type="button"
                            key={location.id}
                            aria-pressed={active}
                            className={[
                              "schedule-create__location",
                              active ? "schedule-create__location--active" : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                            onClick={() => handleLocationChange(location.id)}
                          >
                            <div className="schedule-create__location-icon">
                              <EnvironmentOutlined />
                            </div>

                            <div className="schedule-create__location-content">
                              <strong title={formatText(location.name)}>
                                {formatText(location.name)}
                              </strong>

                              <span>
                                {location.total_milestones} milestones
                                {" · "}
                                {location.total_available_items} available
                              </span>
                            </div>

                            {count > 0 && (
                              <span className="schedule-create__location-count">
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="schedule-create__sidebar-footer">
                    <CheckCircleOutlined />

                    <span>
                      {summary.totalLocations} of {locations.length} locations
                      selected
                    </span>
                  </div>
                </aside>

                <section className="schedule-create__main">
                  {!selectedLocation ? (
                    <div className="schedule-create__empty">
                      <Empty description="No contract work scope available" />
                    </div>
                  ) : (
                    <>
                      <div className="schedule-create__main-header">
                        <div className="schedule-create__main-identity">
                          <div className="schedule-create__main-icon">
                            <EnvironmentOutlined />
                          </div>

                          <div>
                            <h3>{formatText(selectedLocation.name)}</h3>

                            <p>
                              {selectedLocation.total_milestones} milestones
                              {" · "}
                              {selectedLocation.total_schedulable_items} work
                              items
                            </p>
                          </div>
                        </div>

                        {canEdit && (
                          <Button
                            type="text"
                            danger
                            size="small"
                            icon={<DeleteOutlined />}
                            disabled={
                              disabled ||
                              !locationItemCounts[String(selectedLocation.id)]
                            }
                            onClick={handleClearLocation}
                          >
                            Clear Selection
                          </Button>
                        )}
                      </div>

                      <div className="schedule-create__main-toolbar">
                        <Input
                          allowClear
                          prefix={<SearchOutlined />}
                          placeholder="Search milestones or activities..."
                          value={activitySearch}
                          onChange={(event) =>
                            setActivitySearch(event.target.value)
                          }
                        />

                        <Checkbox
                          checked={showSelectedOnly}
                          onChange={(event) =>
                            setShowSelectedOnly(event.target.checked)
                          }
                        >
                          Selected only
                        </Checkbox>
                      </div>

                      <div className="schedule-create__milestone-list">
                        {visibleMilestones.length === 0 ? (
                          <div className="schedule-create__empty">
                            <Empty
                              image={Empty.PRESENTED_IMAGE_SIMPLE}
                              description={
                                showSelectedOnly
                                  ? "No selected work items"
                                  : "No matching work items"
                              }
                            />

                            {(activitySearch || showSelectedOnly) && (
                              <Button
                                onClick={() => {
                                  setActivitySearch("");
                                  setShowSelectedOnly(false);
                                }}
                              >
                                Clear Filters
                              </Button>
                            )}
                          </div>
                        ) : (
                          visibleMilestones.map((milestone) => (
                            <div
                              key={milestone.id}
                              className="schedule-create__milestone"
                            >
                              <div className="schedule-create__milestone-header">
                                <div className="schedule-create__milestone-icon">
                                  <ApartmentOutlined />
                                </div>

                                <div className="schedule-create__milestone-identity">
                                  <h4>{formatText(milestone.name)}</h4>

                                  <span>
                                    {milestone.costing_method_name}
                                    {" · "}
                                    {milestone.is_schedulable
                                      ? "Direct milestone scheduling"
                                      : `${
                                          milestone.total_activities
                                        } activities`}
                                  </span>
                                </div>

                                <div className="schedule-create__milestone-quantity">
                                  {formatQuantity(milestone.required_quantity)}{" "}
                                  <small>{milestone.unit}</small>
                                </div>
                              </div>

                              <div className="schedule-create__milestone-body">
                                {milestone.is_schedulable
                                  ? renderTarget(milestone)
                                  : (milestone.activities || []).map(
                                      renderTarget,
                                    )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </section>
              </div>

              <div className="schedule-create__timeline">
                <div className="schedule-create__timeline-heading">
                  <CalendarOutlined />

                  <div>
                    <strong>Schedule Timeline</strong>

                    <span>
                      Automatically calculated from selected work entries
                    </span>
                  </div>
                </div>

                <div className="schedule-create__timeline-date">
                  <span>Planned Start</span>

                  <strong>{formatDate(summary.startDate)}</strong>
                </div>

                <div className="schedule-create__timeline-track">
                  <span />

                  <div />

                  <span />
                </div>

                <div className="schedule-create__timeline-date">
                  <span>Planned End</span>

                  <strong>{formatDate(summary.endDate)}</strong>
                </div>

                <div className="schedule-create__timeline-total">
                  <span>Selected Activities</span>

                  <strong>{summary.totalTargets}</strong>
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>
      {open && entryEditor && (
        <ScheduleEntryModal
          key={entryEditor.item.rowKey}
          editor={entryEditor}
          items={items}
          onCancel={() => setEntryEditor(null)}
          onConfirm={handleConfirmEntry}
        />
      )}
    </>
  );
};
