"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Checkbox,
  Button,
  Empty,
  Input,
  InputNumber,
  Modal,
  Skeleton,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
  Badge,
  message,
} from "antd";

import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleFilled,
  CloseOutlined,
  ClusterOutlined,
  DollarOutlined,
  DownOutlined,
  EnvironmentOutlined,
  FlagOutlined,
  InfoCircleOutlined,
  OrderedListOutlined,
  PlusOutlined,
  ReloadOutlined,
  DeleteOutlined,
  SearchOutlined,
  SettingOutlined,
  UpOutlined,
} from "@ant-design/icons";
import useNotification from "@/hooks/useNotification";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import {
  loadScenarioLotLocations,
  loadScenarioLocationsCosting,
  createScenarioLocationsCosting,
} from "@/services/planningService";

import {
  loadProjectCategoriesMilestoneActivities,
  loadProjectCategoryCostRates,
} from "@/services/catalogService";

import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/digital/project/locationcosting.scss";

const { Text, Title } = Typography;

const formatNumber = (value, decimals = 0) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(number);
};

const formatMoney = (value, currency = "TZS") => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return `${currency} ${formatNumber(value, 2)}`;
};

const formatError = (value) => {
  if (value == null) return "";

  if (typeof value === "string") return value;

  if (Array.isArray(value)) {
    return value.map(formatError).filter(Boolean).join(", ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => {
        const message = formatError(item);

        if (!message) return "";

        if (["detail", "message", "error"].includes(key)) {
          return message;
        }

        return `${key.replace(/_/g, " ")}: ${message}`;
      })
      .filter(Boolean)
      .join("; ");
  }

  return String(value);
};

const getError = (error) =>
  formatError(error?.response?.data) ||
  error?.message ||
  "Unable to load data.";

const getCostingMethodLabel = (method) => {
  if (method === "activity") return "Activity-based";
  if (method === "milestone") return "Milestone-based";
  return method || "—";
};

export const LocationCostingModal = ({
  open = false,
  scenarioId,
  onCancel,
}) => {
  // Sidebar state
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { showSuccess, showError, showInfo } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [search, setSearch] = useState("");
  const [expandedLots, setExpandedLots] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState(null);

  // Selected location costing state
  const [costingData, setCostingData] = useState(null);
  const [costingLoading, setCostingLoading] = useState(false);
  const [costingError, setCostingError] = useState("");

  // Available category templates and unsaved location drafts
  const [templateData, setTemplateData] = useState(null);
  const [templateLoading, setTemplateLoading] = useState(false);
  const [templateError, setTemplateError] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState([]);
  const [selectedActivitiesByTemplate, setSelectedActivitiesByTemplate] =
    useState({});
  const [activityPickerMilestoneId, setActivityPickerMilestoneId] =
    useState(null);
  const [activityPickerSelection, setActivityPickerSelection] = useState([]);
  const [draftMilestones, setDraftMilestones] = useState([]);
  const [rateData, setRateData] = useState(null);
  const [rateLoading, setRateLoading] = useState(false);
  const [rateError, setRateError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isDirty, setIsDirty] = useState(false);

  // Milestone row expansion
  const [expandedMilestones, setExpandedMilestones] = useState([]);

  // Main content tab
  const [activeTab, setActiveTab] = useState("milestones");

  // --------------------------------------------------
  // 1. Load sidebar
  // --------------------------------------------------

  useEffect(() => {
    if (!open || !scenarioId) {
      setData(null);
      setSelectedLocationId(null);
      setCostingData(null);
      setDraftMilestones([]);
      setIsDirty(false);
      setSaveError("");
      setTemplateData(null);
      setRateData(null);
      setAddModalOpen(false);
      return;
    }

    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");
      setData(null);
      setSearch("");
      setExpandedLots([]);
      setSelectedLocationId(null);
      setCostingData(null);

      try {
        const response = await loadScenarioLotLocations(scenarioId);

        if (!active) return;

        const result = response?.data ?? response;

        if (!Array.isArray(result?.lots)) {
          throw new Error("Invalid lots and locations response.");
        }

        setData(result);

        const firstLot = result.lots.find(
          (lot) => Array.isArray(lot.locations) && lot.locations.length > 0,
        );

        if (firstLot) {
          setExpandedLots([String(firstLot.id)]);
          setSelectedLocationId(String(firstLot.locations[0].id));
        }
      } catch (err) {
        if (!active) return;
        setError(getError(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [open, scenarioId]);

  // --------------------------------------------------
  // 2. Load selected location costing
  // --------------------------------------------------

  useEffect(() => {
    if (!open || !selectedLocationId) {
      setCostingData(null);
      setCostingError("");
      setCostingLoading(false);
      return;
    }

    let active = true;

    const load = async () => {
      setCostingLoading(true);
      setCostingError("");
      setCostingData(null);
      setDraftMilestones([]);
      setIsDirty(false);
      setSaveError("");
      setTemplateError("");
      setAddModalOpen(false);
      setActivityPickerMilestoneId(null);
      setExpandedMilestones([]);
      setActiveTab("milestones");

      try {
        const response = await loadScenarioLocationsCosting(selectedLocationId);

        if (!active) return;

        const result = response?.data ?? response;

        if (!Array.isArray(result?.milestones)) {
          throw new Error("Invalid location costing response.");
        }

        if (String(result?.location?.id) !== String(selectedLocationId)) {
          throw new Error(
            "Location costing response does not match the selected location.",
          );
        }

        setCostingData(result);
        setDraftMilestones(
          result.milestones.map((item) => ({
            ...item,
            isDraft: true,
            activities: (item.activities ?? []).map((activity) => ({
              ...activity,
              isDraft: true,
            })),
          })),
        );
        setIsDirty(false);

        // Expand activity-based milestones by default
        const activityMilestoneIds = result.milestones
          .filter((milestone) => milestone.activities?.length > 0)
          .map((milestone) => String(milestone.id));

        setExpandedMilestones(activityMilestoneIds);
      } catch (err) {
        if (!active) return;
        setCostingError(getError(err));
      } finally {
        if (active) setCostingLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [open, selectedLocationId]);

  // Rates are catalog data, scoped to the selected category and currency.
  const categoryId = costingData?.project_category?.id;
  const currency = costingData?.currency || data?.scenario?.currency || "TZS";

  useEffect(() => {
    if (!open || !categoryId) {
      setRateData(null);
      setRateError("");
      setRateLoading(false);
      return;
    }

    let active = true;
    setRateData(null);
    setRateError("");
    setRateLoading(true);

    loadProjectCategoryCostRates(categoryId, { currency })
      .then((response) => {
        if (!active) return;
        const result = response?.data ?? response;
        if (!Array.isArray(result?.rates) || result.currency !== currency) {
          throw new Error("Invalid category cost rates response.");
        }
        setRateData(result);
      })
      .catch((err) => {
        if (active) setRateError(getError(err));
      })
      .finally(() => {
        if (active) setRateLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, categoryId, currency]);

  // Load template mappings for saved milestones as well as new drafts.
  // The rate API uses Milestone.id, while saved rows use category template IDs.
  useEffect(() => {
    if (!open || !categoryId) return;
    let active = true;
    setTemplateLoading(true);
    loadProjectCategoriesMilestoneActivities(categoryId)
      .then((response) => {
        if (active) setTemplateData(response?.data ?? response);
      })
      .catch((err) => {
        if (active) setTemplateError(getError(err));
      })
      .finally(() => {
        if (active) setTemplateLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, categoryId]);

  // Rate target IDs: Milestone.id for milestone rates,
  // MilestoneActivity.id for activity rates (not Activity.id).
  const rateLookup = useMemo(() => {
    const lookup = new Map();
    for (const rate of rateData?.rates ?? []) {
      lookup.set(`${rate.target_type}:${rate.target_id}`, rate);
    }
    return lookup;
  }, [rateData]);

  // --------------------------------------------------
  // 3. Sidebar data
  // --------------------------------------------------

  const lots = useMemo(() => data?.lots ?? [], [data]);

  const allLocations = useMemo(
    () =>
      lots.flatMap((lot) =>
        (lot.locations ?? []).map((location) => ({
          ...location,
          lotId: String(lot.id),
          lotCode: lot.code,
          lotName: lot.name,
        })),
      ),
    [lots],
  );

  const selectedLocation = useMemo(
    () =>
      allLocations.find(
        (location) => String(location.id) === selectedLocationId,
      ) ?? null,
    [allLocations, selectedLocationId],
  );

  const selectedIndex = allLocations.findIndex(
    (location) => String(location.id) === selectedLocationId,
  );

  const filteredLots = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return lots;

    return lots
      .map((lot) => {
        const lotMatches = `${lot.name} ${lot.code}`
          .toLowerCase()
          .includes(term);

        if (lotMatches) return lot;

        const locations = (lot.locations ?? []).filter((location) =>
          location.name?.toLowerCase().includes(term),
        );

        return locations.length ? { ...lot, locations } : null;
      })
      .filter(Boolean);
  }, [lots, search]);

  const toggleLot = useCallback((lotId) => {
    const key = String(lotId);

    setExpandedLots((previous) =>
      previous.includes(key)
        ? previous.filter((id) => id !== key)
        : [...previous, key],
    );
  }, []);

  const selectLocationDirect = useCallback((locationId, lotId) => {
    setSelectedLocationId(String(locationId));

    setExpandedLots((previous) => {
      const key = String(lotId);

      return previous.includes(key) ? previous : [...previous, key];
    });
  }, []);

  const selectLocation = (locationId, lotId) => {
    if (saving || costingLoading) return;
    if (String(locationId) === selectedLocationId) return;
    if (isDirty) {
      Modal.confirm({
        title: "Discard unsaved costing changes?",
        content:
          "Save your changes before switching locations, or discard them.",
        okText: "Discard changes",
        okButtonProps: { danger: true },
        onOk: () => selectLocationDirect(locationId, lotId),
      });
      return;
    }
    selectLocationDirect(locationId, lotId);
  };

  const navigateLocation = (direction) => {
    const next = allLocations[selectedIndex + direction];

    if (!next) return;

    selectLocation(next.id, next.lotId);
  };

  // --------------------------------------------------
  // 4. Refresh sidebar
  // --------------------------------------------------

  const reloadSidebar = async () => {
    if (!scenarioId) return;

    setLoading(true);
    setError("");

    try {
      const response = await loadScenarioLotLocations(scenarioId);

      const result = response?.data ?? response;

      if (!Array.isArray(result?.lots)) {
        throw new Error("Invalid lots and locations response.");
      }

      setData(result);

      const locationStillExists = result.lots.some((lot) =>
        (lot.locations ?? []).some(
          (location) => String(location.id) === selectedLocationId,
        ),
      );

      if (!locationStillExists) {
        const firstLot = result.lots.find((lot) => lot.locations?.length);

        setSelectedLocationId(
          firstLot ? String(firstLot.locations[0].id) : null,
        );

        setExpandedLots(firstLot ? [String(firstLot.id)] : []);
      }
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------------------
  // 5. Refresh selected location costing
  // --------------------------------------------------

  const reloadCosting = async () => {
    if (!selectedLocationId) return;

    const requestedId = selectedLocationId;

    setCostingLoading(true);
    setCostingError("");
    if (isDirty) {
      const confirmed = await new Promise((resolve) => {
        Modal.confirm({
          title: "Discard unsaved changes?",
          content: "Refreshing will discard your current edits.",
          okText: "Discard and refresh",
          okButtonProps: { danger: true },
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
      if (!confirmed) {
        setCostingLoading(false);
        return;
      }
    }

    try {
      const response = await loadScenarioLocationsCosting(requestedId);

      const result = response?.data ?? response;

      if (
        !Array.isArray(result?.milestones) ||
        String(result?.location?.id) !== requestedId
      ) {
        throw new Error("Invalid location costing response.");
      }

      setCostingData(result);
      setDraftMilestones(
        result.milestones.map((item) => ({
          ...item,
          isDraft: true,
          activities: (item.activities ?? []).map((activity) => ({
            ...activity,
            isDraft: true,
          })),
        })),
      );
      setIsDirty(false);
      setSaveError("");

      setExpandedMilestones(
        result.milestones
          .filter((item) => item.activities?.length > 0)
          .map((item) => String(item.id)),
      );
    } catch (err) {
      setCostingError(getError(err));
    } finally {
      setCostingLoading(false);
    }
  };

  // --------------------------------------------------
  // 6. Costing data
  // --------------------------------------------------

  const summary = data?.summary ?? {};

  const costingSummary = costingData?.summary ?? {};

  const milestones = useMemo(() => draftMilestones, [draftMilestones]);

  const configuredTemplateIds = useMemo(
    () => new Set(milestones.map((item) => String(item.template_id))),
    [milestones],
  );

  const availableTemplates = useMemo(
    () =>
      (templateData?.milestones ?? []).filter(
        (item) => !configuredTemplateIds.has(String(item.id)),
      ),
    [templateData, configuredTemplateIds],
  );

  const openAddMilestone = async () => {
    if (!categoryId) return;
    setAddModalOpen(true);
    setSelectedTemplateIds([]);
    setSelectedActivitiesByTemplate({});
    if (templateData?.project_category?.id === categoryId) return;
    setTemplateLoading(true);
    setTemplateError("");

    try {
      const response =
        await loadProjectCategoriesMilestoneActivities(categoryId);
      const result = response?.data ?? response;
      if (
        !Array.isArray(result?.milestones) ||
        String(result?.project_category?.id) !== String(categoryId)
      ) {
        throw new Error("Invalid project category milestone response.");
      }
      setTemplateData(result);
    } catch (err) {
      setTemplateError(getError(err));
    } finally {
      setTemplateLoading(false);
    }
  };

  const addSelectedMilestones = () => {
    const selected = availableTemplates.filter((item) =>
      selectedTemplateIds.includes(String(item.id)),
    );
    const nextDrafts = selected.map((template) => {
      const selectedActivityIds = new Set(
        selectedActivitiesByTemplate[String(template.id)] ?? [],
      );
      const milestoneRate = rateLookup.get(
        `milestone:${template.milestone_id}`,
      );
      return {
        id: `draft-${template.id}`,
        template_id: template.id,
        name: template.name,
        sequence: template.sequence,
        costing_method: template.costing_method,
        unit: template.unit,
        planned_quantity: "0.000",
        unit_rate: milestoneRate?.unit_rate ?? null,
        cost_rate_id: milestoneRate?.id ?? null,
        total_cost: "0.00",
        isDraft: true,
        activities: (template.activities ?? [])
          .filter(
            (activity) =>
              template.costing_method === "milestone" ||
              selectedActivityIds.has(String(activity.id)),
          )
          .map((activity) => {
            const activityRate = rateLookup.get(`activity:${activity.id}`);
            return {
              id: `draft-${template.id}-${activity.id}`,
              template_id: activity.id,
              name: activity.name,
              sequence: activity.sequence,
              unit: activity.unit,
              planned_quantity: "0.000",
              cost_rate_id: activityRate?.id ?? null,
              unit_rate: activityRate?.unit_rate ?? null,
              total_cost: "0.00",
              isDraft: true,
            };
          }),
      };
    });
    setDraftMilestones((previous) => [...previous, ...nextDrafts]);
    setIsDirty(true);
    setExpandedMilestones((previous) => [
      ...previous,
      ...nextDrafts
        .filter((item) => item.activities.length)
        .map((item) => item.id),
    ]);
    setAddModalOpen(false);
    setSelectedTemplateIds([]);
    setSelectedActivitiesByTemplate({});
    setActiveTab("milestones");
  };

  // The working milestones include both saved and newly added records.
  const removeDraftMilestone = (milestoneId) => {
    setIsDirty(true);
    setDraftMilestones((previous) =>
      previous.filter((milestone) => milestone.id !== milestoneId),
    );
    setExpandedMilestones((previous) =>
      previous.filter((id) => id !== milestoneId),
    );
  };

  const removeDraftActivity = (milestoneId, activityId) => {
    setIsDirty(true);
    setDraftMilestones((previous) =>
      previous.map((milestone) =>
        milestone.id !== milestoneId || milestone.costing_method !== "activity"
          ? milestone
          : {
              ...milestone,
              activities: milestone.activities.filter(
                (activity) => activity.id !== activityId,
              ),
            },
      ),
    );
  };

  const openActivityPicker = async (milestone) => {
    if (milestone.costing_method !== "activity") return;
    if (!templateData && categoryId) {
      setTemplateLoading(true);
      try {
        const response =
          await loadProjectCategoriesMilestoneActivities(categoryId);
        setTemplateData(response?.data ?? response);
      } catch (err) {
        message.error(getError(err));
        setTemplateLoading(false);
        return;
      }
      setTemplateLoading(false);
    }
    setActivityPickerMilestoneId(milestone.id);
    setActivityPickerSelection([]);
  };

  const activityPickerMilestone = draftMilestones.find(
    (milestone) => milestone.id === activityPickerMilestoneId,
  );
  const activityPickerTemplate = (templateData?.milestones ?? []).find(
    (template) =>
      String(template.id) === String(activityPickerMilestone?.template_id),
  );
  const availablePickerActivities = (
    activityPickerTemplate?.activities ?? []
  ).filter(
    (activity) =>
      !activityPickerMilestone?.activities.some(
        (configured) => String(configured.template_id) === String(activity.id),
      ),
  );

  const addActivitiesToDraft = () => {
    if (!activityPickerMilestone) return;
    setIsDirty(true);
    const additions = availablePickerActivities
      .filter((activity) =>
        activityPickerSelection.includes(String(activity.id)),
      )
      .map((activity) => {
        const rate = rateLookup.get(`activity:${activity.id}`);
        return {
          id: `draft-${activityPickerMilestone.template_id}-${activity.id}`,
          template_id: activity.id,
          name: activity.name,
          sequence: activity.sequence,
          unit: activity.unit,
          planned_quantity: "0.000",
          cost_rate_id: rate?.id ?? null,
          unit_rate: rate?.unit_rate ?? null,
          total_cost: "0.00",
          isDraft: true,
        };
      });
    setDraftMilestones((previous) =>
      previous.map((milestone) =>
        milestone.id === activityPickerMilestoneId
          ? {
              ...milestone,
              activities: [...milestone.activities, ...additions],
            }
          : milestone,
      ),
    );
    setActivityPickerMilestoneId(null);
    setActivityPickerSelection([]);
  };

  const updateDraftQuantity = (milestoneId, activityId, value) => {
    setIsDirty(true);
    const quantity = value == null ? "0" : String(value);
    setDraftMilestones((previous) =>
      previous.map((milestone) => {
        if (milestone.id !== milestoneId) return milestone;
        if (activityId) {
          return {
            ...milestone,
            activities: milestone.activities.map((activity) =>
              activity.id === activityId
                ? {
                    ...activity,
                    planned_quantity: quantity,
                    total_cost:
                      activity.unit_rate == null
                        ? null
                        : (
                            Number(quantity) * Number(activity.unit_rate)
                          ).toFixed(2),
                  }
                : activity,
            ),
          };
        }
        return {
          ...milestone,
          planned_quantity: quantity,
          total_cost:
            milestone.unit_rate == null
              ? null
              : (Number(quantity) * Number(milestone.unit_rate)).toFixed(2),
        };
      }),
    );
  };

  const displayMilestones = useMemo(
    () =>
      milestones.map((milestone) => {
        if (milestone.costing_method !== "activity") return milestone;
        const costs = (milestone.activities ?? []).map(
          (activity) => activity.total_cost,
        );
        return {
          ...milestone,
          total_cost: costs.some((cost) => cost == null)
            ? null
            : costs.reduce((sum, cost) => sum + Number(cost), 0).toFixed(2),
        };
      }),
    [milestones],
  );

  const activities = useMemo(
    () =>
      displayMilestones.flatMap((milestone) =>
        (milestone.activities ?? []).map((activity) => ({
          ...activity,
          milestoneId: milestone.id,
          milestoneName: milestone.name,
          milestoneSequence: milestone.sequence,
          parentCostingMethod: milestone.costing_method,
        })),
      ),
    [displayMilestones],
  );

  const totalEstimatedCost = displayMilestones
    .reduce((sum, item) => sum + Number(item.total_cost || 0), 0)
    .toFixed(2);

  const resolveRateId = (item, targetType, targetId) =>
    item.cost_rate_id ??
    item.cost_rate?.id ??
    item.cost_estimate?.cost_rate_id ??
    rateLookup.get(`${targetType}:${targetId}`)?.id ??
    null;

  const handleSaveAndContinue = async () => {
    if (!selectedLocationId || !costingData || saving || costingLoading) return;
    setSaveError("");

    if (!draftMilestones.length) {
      setSaveError("Add at least one milestone before saving.");
      showError("Error", "Add at least one milestone before saving.");
      return;
    }

    const payload = { milestones: [] };
    for (const milestone of draftMilestones) {
      const method = milestone.costing_method;
      if (
        !milestone.template_id ||
        !["milestone", "activity"].includes(method)
      ) {
        setSaveError(
          `Invalid milestone template or costing method: ${milestone.name}`,
        );
        showError(
          "Error",
          `Invalid milestone template or costing method: ${milestone.name}`,
        );
        return;
      }
      if (method === "milestone") {
        const template = (templateData?.milestones ?? []).find(
          (item) => String(item.id) === String(milestone.template_id),
        );
        const rateId = resolveRateId(
          milestone,
          "milestone",
          template?.milestone_id,
        );
        if (!rateId) {
          setSaveError(
            `Missing cost rate for ${milestone.name}. Refresh the catalog rates.`,
          );
          showError(
            "Error",
            `Missing cost rate for ${milestone.name}. Refresh the catalog rates.`,
          );
          return;
        }
        payload.milestones.push({
          template_id: milestone.template_id,
          planned_quantity: Number(milestone.planned_quantity ?? 0).toFixed(3),
          cost_rate_id: rateId,
          activities: [],
        });
      } else {
        if (!(milestone.activities ?? []).length) {
          setSaveError(`Select at least one activity for ${milestone.name}.`);
          showError(
            "Error",
            `Select at least one activity for ${milestone.name}.`,
          );
          return;
        }
        const items = [];
        for (const activity of milestone.activities) {
          const rateId = resolveRateId(
            activity,
            "activity",
            activity.template_id,
          );
          if (!rateId) {
            setSaveError(
              `Missing cost rate for ${activity.name}. Refresh the catalog rates.`,
            );
            showError(
              "Error",
              `Missing cost rate for ${activity.name}. Refresh the catalog rates.`,
            );
            return;
          }
          items.push({
            template_id: activity.template_id,
            planned_quantity: Number(activity.planned_quantity ?? 0).toFixed(3),
            cost_rate_id: rateId,
          });
        }
        payload.milestones.push({
          template_id: milestone.template_id,
          planned_quantity: "0.000",
          activities: items,
        });
      }
    }

    setSaving(true);
    showLoading({
      title: "Saving location cost",
      description: "Please wait while we save your location cost.",
    });
    try {
      const response = await createScenarioLocationsCosting(
        selectedLocationId,
        payload,
      );
      const result = response?.data ?? response;
      if (
        !result?.location?.id ||
        String(result.location.id) !== String(selectedLocationId)
      ) {
        throw new Error("Save response does not match the selected location.");
      }
      showSuccess(
        "Success",
        result.message || "Location costing saved successfully.",
      );
      setIsDirty(false);
      setData((previous) => {
        if (!previous) return previous;
        const lots = previous.lots.map((lot) => ({
          ...lot,
          locations: (lot.locations ?? []).map((loc) =>
            String(loc.id) === String(selectedLocationId)
              ? {
                  ...loc,
                  is_configured: result.location.is_configured,
                  estimated_cost: result.location.estimated_cost,
                }
              : loc,
          ),
        }));
        return {
          ...previous,
          lots,
          summary: {
            ...previous.summary,
            estimated_total_cost:
              result.scenario?.estimated_cost ??
              previous.summary?.estimated_total_cost,
            configured_locations: lots
              .flatMap((lot) => lot.locations ?? [])
              .filter((loc) => loc.is_configured).length,
          },
        };
      });

      const next = allLocations[selectedIndex + 1];
      if (next) {
        selectLocationDirect(next.id, next.lotId);
      } else {
        // Stay on the final location and show persisted server data.
        const fresh = await loadScenarioLocationsCosting(selectedLocationId);
        const updated = fresh?.data ?? fresh;
        if (Array.isArray(updated?.milestones)) {
          setCostingData(updated);
          setDraftMilestones(
            updated.milestones.map((item) => ({
              ...item,
              isDraft: true,
              activities: (item.activities ?? []).map((activity) => ({
                ...activity,
                isDraft: true,
              })),
            })),
          );
        }
        showInfo("Info", "All locations have been reached.");
      }
    } catch (err) {
      setSaveError(getError(err));
      showError("Error", getError(err));
    } finally {
      setSaving(false);
      hideLoading();
    }
  };

  const projectCategory =
    costingData?.project_category?.name ||
    data?.scenario?.project_category_name ||
    "—";

  // --------------------------------------------------
  // 7. Milestone table
  // --------------------------------------------------

  const milestoneColumns = useMemo(
    () => [
      {
        title: "#",
        dataIndex: "sequence",
        key: "sequence",
        width: 55,
        render: (value) => (
          <span className="rea-location-costing-modal__sequence">{value}</span>
        ),
      },
      {
        title: "Milestone / Activity",
        dataIndex: "name",
        key: "name",
        minWidth: 220,
        render: (name, record) => (
          <span className="rea-location-costing-modal__table-name">
            {toSmartTitleCase(name)}{" "}
            {record.isDraft && <Tag color="orange">Unsaved</Tag>}
          </span>
        ),
      },
      {
        title: "Costing Method",
        dataIndex: "costing_method",
        key: "costing_method",
        width: 145,
        render: (method) => (
          <Tag color={method === "activity" ? "blue" : "green"}>
            {getCostingMethodLabel(method)}
          </Tag>
        ),
      },
      {
        title: "Unit",
        dataIndex: "unit",
        key: "unit",
        width: 90,
        render: (unit) => unit || "—",
      },
      {
        title: "Planned Qty.",
        dataIndex: "planned_quantity",
        key: "planned_quantity",
        width: 125,
        align: "right",
        render: (value, record) => {
          if (record.costing_method === "activity") return "—";
          if (!record.isDraft) return formatNumber(value, 3);
          return (
            <InputNumber
              size="small"
              min={0}
              precision={3}
              style={{ width: 110 }}
              value={Number(value || 0)}
              onChange={(next) => updateDraftQuantity(record.id, null, next)}
            />
          );
        },
      },
      {
        title: `Unit Rate (${currency})`,
        dataIndex: "unit_rate",
        key: "unit_rate",
        width: 155,
        align: "right",
        render: (value, record) =>
          record.costing_method === "activity" ? (
            "—"
          ) : record.isDraft && value == null ? (
            <Tag color="warning">No rate</Tag>
          ) : (
            formatNumber(value, 2)
          ),
      },
      {
        title: `Total Cost (${currency})`,
        dataIndex: "total_cost",
        key: "total_cost",
        width: 170,
        align: "right",
        render: (value) => (
          <strong className="rea-location-costing-modal__table-amount">
            {formatNumber(value, 2)}
          </strong>
        ),
      },
      {
        title: "Actions",
        key: "actions",
        width: 90,
        render: (_, record) =>
          record.isDraft ? (
            <Tooltip title="Remove unsaved milestone">
              <Button
                size="small"
                danger
                type="text"
                icon={<DeleteOutlined />}
                onClick={() => removeDraftMilestone(record.id)}
              />
            </Tooltip>
          ) : (
            "—"
          ),
      },
    ],
    [currency, draftMilestones],
  );

  const activityColumns = useMemo(
    () => [
      {
        title: "Activity",
        dataIndex: "name",
        key: "name",
        minWidth: 200,
        render: (name) => (
          <span className="rea-location-costing-modal__table-name">
            {toSmartTitleCase(name)}
          </span>
        ),
      },
      {
        title: "Unit",
        dataIndex: "unit",
        key: "unit",
        width: 90,
        render: (unit) => unit || "—",
      },
      {
        title: "Planned Qty.",
        dataIndex: "planned_quantity",
        key: "planned_quantity",
        width: 125,
        align: "right",
        render: (value, record) =>
          record.isDraft && record.parentCostingMethod === "activity" ? (
            <InputNumber
              size="small"
              min={0}
              precision={3}
              style={{ width: 110 }}
              value={Number(value || 0)}
              onChange={(next) =>
                updateDraftQuantity(record.milestoneId, record.id, next)
              }
            />
          ) : record.parentCostingMethod === "milestone" ? (
            "—"
          ) : (
            formatNumber(value, 3)
          ),
      },
      {
        title: `Unit Rate (${currency})`,
        dataIndex: "unit_rate",
        key: "unit_rate",
        width: 155,
        align: "right",
        render: (value, record) =>
          record.parentCostingMethod === "milestone" ? (
            "—"
          ) : record.isDraft && value == null ? (
            <Tag color="warning">No rate</Tag>
          ) : (
            formatNumber(value, 2)
          ),
      },
      {
        title: `Total Cost (${currency})`,
        dataIndex: "total_cost",
        key: "total_cost",
        width: 170,
        align: "right",
        render: (value) => (
          <strong className="rea-location-costing-modal__table-amount">
            {formatNumber(value, 2)}
          </strong>
        ),
      },
      {
        title: "Actions",
        key: "actions",
        width: 85,
        render: (_, record) =>
          record.isDraft && record.parentCostingMethod === "activity" ? (
            <Tooltip title="Remove activity from draft">
              <Button
                size="small"
                danger
                type="text"
                icon={<DeleteOutlined />}
                onClick={() =>
                  removeDraftActivity(record.milestoneId, record.id)
                }
              />
            </Tooltip>
          ) : (
            "—"
          ),
      },
    ],
    [currency],
  );

  const allActivityColumns = useMemo(
    () => [
      {
        title: "#",
        key: "index",
        width: 55,
        render: (_, record, index) => index + 1,
      },
      {
        title: "Activity",
        dataIndex: "name",
        key: "name",
        minWidth: 180,
        render: (name) => (
          <span className="rea-location-costing-modal__table-name">
            {toSmartTitleCase(name)}
          </span>
        ),
      },
      {
        title: "Milestone",
        dataIndex: "milestoneName",
        key: "milestoneName",
        minWidth: 200,
        render: (name) => toSmartTitleCase(name),
      },
      {
        title: "Unit",
        dataIndex: "unit",
        key: "unit",
        width: 90,
        render: (unit) => unit || "—",
      },
      {
        title: "Planned Qty.",
        dataIndex: "planned_quantity",
        key: "planned_quantity",
        width: 120,
        align: "right",
        render: (value, record) =>
          record.isDraft && record.parentCostingMethod === "activity" ? (
            <InputNumber
              size="small"
              min={0}
              precision={3}
              style={{ width: 110 }}
              value={Number(value || 0)}
              onChange={(next) =>
                updateDraftQuantity(record.milestoneId, record.id, next)
              }
            />
          ) : record.parentCostingMethod === "milestone" ? (
            "—"
          ) : (
            formatNumber(value, 3)
          ),
      },
      {
        title: `Unit Rate (${currency})`,
        dataIndex: "unit_rate",
        key: "unit_rate",
        width: 150,
        align: "right",
        render: (value, record) =>
          record.parentCostingMethod === "milestone" ? (
            "—"
          ) : record.isDraft && value == null ? (
            <Tag color="warning">No rate</Tag>
          ) : (
            formatNumber(value, 2)
          ),
      },
      {
        title: `Total Cost (${currency})`,
        dataIndex: "total_cost",
        key: "total_cost",
        width: 170,
        align: "right",
        render: (value) => (
          <strong className="rea-location-costing-modal__table-amount">
            {formatNumber(value, 2)}
          </strong>
        ),
      },
      {
        title: "Actions",
        key: "actions",
        width: 85,
        render: (_, record) =>
          record.isDraft && record.parentCostingMethod === "activity" ? (
            <Tooltip title="Remove activity from draft">
              <Button
                size="small"
                danger
                type="text"
                icon={<DeleteOutlined />}
                onClick={() =>
                  removeDraftActivity(record.milestoneId, record.id)
                }
              />
            </Tooltip>
          ) : (
            "—"
          ),
      },
    ],
    [currency],
  );

  // --------------------------------------------------
  // 8. Render
  // --------------------------------------------------

  return (
    <Modal
      open={open}
      width={1500}
      centered
      destroyOnHidden
      mask={{ closable: false }}
      keyboard
      closable={false}
      className="rea-location-costing-modal"
      onCancel={onCancel}
      title={null}
      footer={null}
    >
      {/* Header */}
      <div className="rea-location-costing-modal__header">
        <div className="rea-location-costing-modal__header-content">
          <div className="rea-location-costing-modal__header-icon">
            <ClusterOutlined />
          </div>

          <div>
            <Title level={4}>Set Milestones & Costs</Title>

            <Text>
              Configure project milestones, activities and estimated costs for
              each location.
            </Text>
          </div>
        </div>

        <Button
          type="text"
          icon={<CloseOutlined />}
          onClick={onCancel}
          className="rea-location-costing-modal__close"
        />
      </div>

      {/* Main layout */}
      <div className="rea-location-costing-modal__layout">
        {/* Sidebar */}
        <aside className="rea-location-costing-modal__sidebar">
          <div className="rea-location-costing-modal__sidebar-top">
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Search lot or location..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <Tooltip title="Refresh lots and locations">
              <Button
                icon={<ReloadOutlined />}
                loading={loading}
                onClick={reloadSidebar}
              />
            </Tooltip>
          </div>

          {data && (
            <div className="rea-location-costing-modal__sidebar-summary">
              <span>{summary.total_lots ?? lots.length} Lots</span>

              <span className="rea-location-costing-modal__summary-dot" />

              <span>
                {summary.total_locations ?? allLocations.length} Locations
              </span>

              <span className="rea-location-costing-modal__summary-dot" />

              <span>{summary.configured_locations ?? 0} Configured</span>
            </div>
          )}

          <div className="rea-location-costing-modal__lot-list">
            {loading && !data ? (
              <div className="rea-location-costing-modal__loading">
                <Skeleton active paragraph={{ rows: 8 }} />
              </div>
            ) : error && !data ? (
              <div className="rea-location-costing-modal__sidebar-error">
                <Alert
                  type="error"
                  showIcon
                  description={error}
                  action={
                    <Button size="small" onClick={reloadSidebar}>
                      Retry
                    </Button>
                  }
                />
              </div>
            ) : filteredLots.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={search ? "No matching locations" : "No lots found"}
              />
            ) : (
              filteredLots.map((lot) => {
                const expanded =
                  Boolean(search.trim()) ||
                  expandedLots.includes(String(lot.id));

                return (
                  <div key={lot.id} className="rea-location-costing-modal__lot">
                    <button
                      type="button"
                      className="rea-location-costing-modal__lot-heading"
                      onClick={() => toggleLot(lot.id)}
                    >
                      <ClusterOutlined className="rea-location-costing-modal__lot-icon" />

                      <span className="rea-location-costing-modal__lot-info">
                        <strong>{toUpperCase(lot.code)}</strong>

                        <small>
                          {toSmartTitleCase(lot.name)} (
                          {lot.locations?.length ?? 0} locations)
                        </small>
                      </span>

                      {expanded ? <UpOutlined /> : <DownOutlined />}
                    </button>

                    {expanded && (
                      <div className="rea-location-costing-modal__locations">
                        {(lot.locations ?? []).map((location) => {
                          const active =
                            selectedLocationId === String(location.id);

                          return (
                            <button
                              type="button"
                              key={location.id}
                              className={[
                                "rea-location-costing-modal__location",
                                active && "is-active",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              onClick={() =>
                                selectLocation(location.id, lot.id)
                              }
                            >
                              <EnvironmentOutlined />

                              <span className="rea-location-costing-modal__location-name">
                                {toSmartTitleCase(location.name)}
                              </span>

                              {location.is_configured ? (
                                <Tooltip title="Milestones configured">
                                  <CheckCircleFilled className="rea-location-costing-modal__configured" />
                                </Tooltip>
                              ) : (
                                <Tooltip title="Not configured">
                                  <span className="rea-location-costing-modal__unconfigured" />
                                </Tooltip>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {data && (
            <div className="rea-location-costing-modal__sidebar-footer">
              <span>Scenario estimated cost</span>

              <strong>
                {formatMoney(
                  summary.estimated_total_cost,
                  data?.scenario?.currency || "TZS",
                )}
              </strong>
            </div>
          )}
        </aside>

        {/* Main content */}
        <main className="rea-location-costing-modal__content">
          {loading && !data ? (
            <div className="rea-location-costing-modal__content-loading">
              <Spin size="large" />
            </div>
          ) : selectedLocation ? (
            <>
              {/* Location heading */}
              <div className="rea-location-costing-modal__location-header">
                <div className="rea-location-costing-modal__location-heading">
                  <div className="rea-location-costing-modal__location-icon">
                    <EnvironmentOutlined />
                  </div>

                  <div>
                    <Title level={4}>
                      {toSmartTitleCase(selectedLocation.name)}
                    </Title>

                    <Text type="secondary">
                      Lot: {toUpperCase(selectedLocation.lotCode)} —{" "}
                      {toSmartTitleCase(selectedLocation.lotName)}
                    </Text>
                  </div>
                </div>

                <div className="rea-location-costing-modal__location-actions">
                  <Tag color="green">
                    {toSmartTitleCase(selectedLocation.status)}
                  </Tag>

                  <Tooltip title="Refresh selected location costing">
                    <Button
                      size="small"
                      icon={<ReloadOutlined />}
                      loading={costingLoading}
                      onClick={reloadCosting}
                    />
                  </Tooltip>
                </div>
              </div>

              {/* Content tabs */}
              <div className="rea-location-costing-modal__tabs">
                <button
                  type="button"
                  className={[
                    "rea-location-costing-modal__tab",
                    activeTab === "milestones" && "is-active",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => setActiveTab("milestones")}
                >
                  <FlagOutlined />
                  Milestones & Costing <Badge count={milestones.length} />
                </button>

                <button
                  type="button"
                  className={[
                    "rea-location-costing-modal__tab",
                    activeTab === "activities" && "is-active",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => setActiveTab("activities")}
                >
                  <OrderedListOutlined />
                  Activities <Badge count={activities.length} />
                </button>
              </div>

              {/* Costing error */}
              {costingError && (
                <Alert
                  type="error"
                  showIcon
                  description={costingError}
                  className="rea-location-costing-modal__costing-error"
                  action={
                    <Button size="small" onClick={reloadCosting}>
                      Retry
                    </Button>
                  }
                />
              )}

              {rateLoading && (
                <Alert
                  type="info"
                  showIcon
                  title="Loading current category cost rates..."
                  style={{ marginBottom: 10, marginTop: 10 }}
                />
              )}
              {rateError && (
                <Alert
                  type="warning"
                  showIcon
                  title="Unable to load cost rates"
                  description={rateError}
                  style={{ marginBottom: 10, marginTop: 10 }}
                />
              )}

              {/* Costing content */}
              <div className="rea-location-costing-modal__costing-body">
                {costingLoading ? (
                  <div className="rea-location-costing-modal__costing-loading">
                    <Skeleton active paragraph={{ rows: 7 }} />
                  </div>
                ) : !costingData ? (
                  <div className="rea-location-costing-modal__costing-empty">
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        costingError
                          ? "Unable to load costing data"
                          : "No costing data available"
                      }
                    />
                  </div>
                ) : activeTab === "milestones" ? (
                  <>
                    <div className="rea-location-costing-modal__section-heading">
                      <div>
                        <Title level={5}>Location Milestones</Title>

                        <Text type="secondary">
                          Configured milestones, available templates and cost
                          estimates.
                        </Text>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                        }}
                      >
                        <Tag color="green">{milestones.length} Milestones</Tag>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={openAddMilestone}
                          disabled={
                            !categoryId ||
                            costingLoading ||
                            rateLoading ||
                            !rateData
                          }
                        >
                          Add Milestone
                        </Button>
                      </div>
                    </div>

                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      dataSource={milestones}
                      columns={milestoneColumns}
                      scroll={{
                        x: 1050,
                        y: 520,
                      }}
                      className="rea-location-costing-modal__table"
                      expandable={{
                        expandedRowKeys: expandedMilestones,

                        onExpandedRowsChange: (keys) =>
                          setExpandedMilestones(keys.map(String)),

                        rowExpandable: (record) =>
                          record.activities?.length > 0 ||
                          (record.isDraft &&
                            record.costing_method === "activity"),

                        expandedRowRender: (record) => (
                          <div className="rea-location-costing-modal__expanded-content">
                            <div className="rea-location-costing-modal__expanded-title">
                              <OrderedListOutlined />
                              Activities for {toSmartTitleCase(record.name)}
                              {record.isDraft &&
                                record.costing_method === "activity" && (
                                  <Button
                                    size="small"
                                    icon={<PlusOutlined />}
                                    style={{ marginLeft: "auto" }}
                                    onClick={() => openActivityPicker(record)}
                                  >
                                    Add Activity
                                  </Button>
                                )}
                            </div>

                            <Table
                              rowKey="id"
                              size="small"
                              pagination={false}
                              columns={activityColumns}
                              dataSource={(record.activities ?? []).map(
                                (activity) => ({
                                  ...activity,
                                  milestoneId: record.id,
                                  parentCostingMethod: record.costing_method,
                                }),
                              )}
                              scroll={{
                                x: 740,
                              }}
                              className="rea-location-costing-modal__nested-table"
                            />
                          </div>
                        ),
                      }}
                      locale={{
                        emptyText: (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="No milestones configured for this location."
                          />
                        ),
                      }}
                    />
                  </>
                ) : (
                  <>
                    <div className="rea-location-costing-modal__section-heading">
                      <div>
                        <Title level={5}>Location Activities</Title>

                        <Text type="secondary">
                          All configured activities grouped by their parent
                          milestones.
                        </Text>
                      </div>

                      <Tag color="blue">{activities.length} Activities</Tag>
                    </div>

                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      dataSource={activities}
                      columns={allActivityColumns}
                      scroll={{
                        x: 1100,
                        y: 520,
                      }}
                      className="rea-location-costing-modal__table"
                      locale={{
                        emptyText: (
                          <Empty
                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                            description="No activities configured for this location."
                          />
                        ),
                      }}
                    />
                  </>
                )}
              </div>

              {/* Location total */}
              <div className="rea-location-costing-modal__location-total">
                <span>
                  Estimated Cost ({toSmartTitleCase(selectedLocation.name)})
                </span>

                <strong>{formatMoney(totalEstimatedCost, currency)}</strong>
                {draftMilestones.some((m) =>
                  m.costing_method === "milestone"
                    ? m.cost_rate_id == null
                    : m.activities.length === 0 ||
                      m.activities.some((a) => a.cost_rate_id == null),
                ) && (
                  <Tag color="warning">
                    Some draft rates are missing; total is incomplete
                  </Tag>
                )}
              </div>
            </>
          ) : (
            <div className="rea-location-costing-modal__no-selection">
              <Empty description="Select a location to view milestones and costs" />
            </div>
          )}
        </main>
      </div>

      {/* Catalog milestone selection (local drafts until save API exists) */}
      <Modal
        open={addModalOpen}
        title="Add Location Milestones"
        onCancel={() => setAddModalOpen(false)}
        onOk={addSelectedMilestones}
        okText={`Add ${selectedTemplateIds.length} Milestone${selectedTemplateIds.length === 1 ? "" : "s"}`}
        okButtonProps={{
          disabled: selectedTemplateIds.length === 0 || !rateData,
        }}
        width={720}
        destroyOnHidden
      >
        <Text type="secondary">
          Select milestone templates from{" "}
          {toSmartTitleCase(
            templateData?.project_category?.name || projectCategory,
          )}
          . Rates are prefilled from the catalog when available. Enter planned
          quantities in the table to calculate costs. Click Save & Continue to
          persist changes and move to the next location.
        </Text>
        {templateLoading ? (
          <Skeleton active paragraph={{ rows: 5 }} style={{ marginTop: 20 }} />
        ) : templateError ? (
          <Alert
            style={{ marginTop: 16 }}
            type="error"
            showIcon
            title={templateError}
            action={
              <Button size="small" onClick={openAddMilestone}>
                Retry
              </Button>
            }
          />
        ) : availableTemplates.length === 0 ? (
          <Empty
            style={{ marginTop: 24 }}
            description="All available milestones have been added"
          />
        ) : (
          <div style={{ maxHeight: 430, overflowY: "auto", marginTop: 18 }}>
            {availableTemplates.map((template) => (
              <div
                key={template.id}
                style={{
                  padding: "14px 12px",
                  borderBottom: "1px solid #e8edf0",
                }}
              >
                <Checkbox
                  checked={selectedTemplateIds.includes(String(template.id))}
                  onChange={(event) =>
                    setSelectedTemplateIds((previous) =>
                      event.target.checked
                        ? [...previous, String(template.id)]
                        : previous.filter((id) => id !== String(template.id)),
                    )
                  }
                >
                  <strong>{toSmartTitleCase(template.name)}</strong>
                </Checkbox>
                <div
                  style={{
                    marginLeft: 24,
                    marginTop: 7,
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <Tag
                    color={
                      template.costing_method === "activity" ? "blue" : "green"
                    }
                  >
                    {getCostingMethodLabel(template.costing_method)}
                  </Tag>
                  {template.unit && <Tag>{template.unit}</Tag>}
                  <Tag>{template.activities?.length ?? 0} Activities</Tag>
                </div>
                {template.costing_method === "activity" &&
                  selectedTemplateIds.includes(String(template.id)) && (
                    <div
                      style={{
                        marginLeft: 24,
                        marginTop: 12,
                        padding: 10,
                        background: "#f8fafc",
                        borderRadius: 6,
                      }}
                    >
                      <Text
                        strong
                        style={{ display: "block", marginBottom: 8 }}
                      >
                        Choose activities for this location
                      </Text>
                      {(template.activities ?? []).length === 0 ? (
                        <Text type="warning">
                          No activities configured for this milestone.
                        </Text>
                      ) : (
                        <Checkbox.Group
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                          value={
                            selectedActivitiesByTemplate[String(template.id)] ??
                            []
                          }
                          onChange={(ids) =>
                            setSelectedActivitiesByTemplate((previous) => ({
                              ...previous,
                              [String(template.id)]: ids.map(String),
                            }))
                          }
                          options={template.activities.map((activity) => ({
                            label: `${toSmartTitleCase(activity.name)} (${activity.unit || "—"})`,
                            value: String(activity.id),
                          }))}
                        />
                      )}
                    </div>
                  )}
                {!!template.activities?.length &&
                  template.costing_method === "milestone" && (
                    <Text
                      type="secondary"
                      style={{
                        display: "block",
                        marginLeft: 24,
                        marginTop: 6,
                        fontSize: 12,
                      }}
                    >
                      {template.activities
                        .map((activity) => toSmartTitleCase(activity.name))
                        .join(" • ")}
                    </Text>
                  )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Add available activities to an unsaved activity-based milestone */}
      <Modal
        open={Boolean(activityPickerMilestoneId)}
        title={`Add Activities — ${toSmartTitleCase(activityPickerMilestone?.name || "")}`}
        onCancel={() => setActivityPickerMilestoneId(null)}
        onOk={addActivitiesToDraft}
        okText="Add Selected Activities"
        okButtonProps={{ disabled: activityPickerSelection.length === 0 }}
        destroyOnHidden
      >
        <Text type="secondary">
          Select only activities required for this location. Rates will be
          populated automatically where available.
        </Text>
        {availablePickerActivities.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="All catalog activities are already assigned"
          />
        ) : (
          <Checkbox.Group
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              marginTop: 18,
            }}
            value={activityPickerSelection}
            onChange={(ids) => setActivityPickerSelection(ids.map(String))}
            options={availablePickerActivities.map((activity) => ({
              value: String(activity.id),
              label: `${toSmartTitleCase(activity.name)} (${activity.unit || "—"})`,
            }))}
          />
        )}
      </Modal>

      {/* Footer */}
      <div className="rea-location-costing-modal__footer">
        <div className="rea-location-costing-modal__navigation">
          <Button
            icon={<ArrowLeftOutlined />}
            disabled={saving || costingLoading || selectedIndex <= 0}
            onClick={() => navigateLocation(-1)}
          >
            Previous Location
          </Button>

          <Button
            icon={<ArrowRightOutlined />}
            iconPlacement="end"
            disabled={
              selectedIndex < 0 || selectedIndex >= allLocations.length - 1
            }
            onClick={() => navigateLocation(1)}
          >
            Next Location
          </Button>
        </div>

        <div className="rea-location-costing-modal__footer-actions">
          <Button onClick={onCancel}>Close</Button>

          <Button
            type="primary"
            loading={saving}
            disabled={
              !selectedLocationId ||
              !costingData ||
              costingLoading ||
              rateLoading ||
              templateLoading
            }
            onClick={handleSaveAndContinue}
          >
            Save & Continue
          </Button>
        </div>
      </div>
    </Modal>
  );
};
