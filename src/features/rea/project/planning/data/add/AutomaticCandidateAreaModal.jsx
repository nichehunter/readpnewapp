"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  App,
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";

import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  EnvironmentOutlined,
  ReloadOutlined,
  RobotOutlined,
  SearchOutlined,
  InfoCircleOutlined,
  ApartmentOutlined,
  DatabaseOutlined,
  CloseCircleOutlined,
  TeamOutlined,
  AppstoreOutlined,
  FileDoneOutlined,
  FolderOpenOutlined,
  CheckOutlined,
  SettingOutlined,
  UnorderedListOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import {
  loadBoundaryCandidate,
  loadBoundaryCandidateAvailableAuto,
} from "@/services/boundaryService";

import {
  loadScenarioDetail,
  createScenarioCandidateArea,
} from "@/services/planningService";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/digital/project/automaticcandidatearea.scss";

const { Text, Title } = Typography;

const LEVELS = [
  { key: "region", label: "Region" },
  { key: "district", label: "District" },
  { key: "council", label: "Council" },
  { key: "constituency", label: "Constituency" },
  { key: "division", label: "Division" },
  { key: "ward", label: "Ward" },
  { key: "village", label: "Village / Street" },
  { key: "hamlet", label: "Hamlet" },
];

const TARGET_LEVEL_OPTIONS = LEVELS.map(({ key, label }) => ({
  value: key,
  label,
}));

const METHODS = [
  {
    value: "not_served",
    label: "Not Served Areas",
    description: "Areas without project category coverage.",
  },
  {
    value: "partial_served",
    label: "Partially Served Areas",
    description: "Areas with partial project category coverage.",
  },
  {
    value: "served",
    label: "Served Areas",
    description: "Areas that are fully served with project category.",
  },
  {
    value: "near_infrastructure",
    label: "Near Infrastructure",
    description: "Areas near infrastructure.",
  },
];

const STEP_ITEMS = [
  {
    title: "Selection Criteria",
    description: "Define geographic scope",
    icon: SettingOutlined,
  },
  {
    title: "Review & Refine",
    description: "Review candidate areas",
    icon: UnorderedListOutlined,
  },
  {
    title: "Confirm & Save",
    description: "Finalize your selection",
    icon: SafetyCertificateOutlined,
  },
];

const INITIAL_SCOPE = Object.fromEntries(LEVELS.map(({ key }) => [key, null]));
const EMPTY_BOUNDARIES = Object.fromEntries(LEVELS.map(({ key }) => [key, []]));

const extractBoundaries = (response) => {
  const payload = normalizePayload(response);
  const boundaries = payload?.boundaries ?? {};
  return Object.fromEntries(
    LEVELS.map(({ key }) => [
      key,
      (Array.isArray(boundaries[key]) ? boundaries[key] : []).map((item) => ({
        value: normalizeId(item.value ?? item.id),
        label: item.label ?? item.name,
      })),
    ]),
  );
};

const normalizePayload = (response) => response?.data ?? response;

const normalizeId = (value) =>
  value === null || value === undefined ? null : String(value);

const getErrorMessage = (error, fallback) => {
  const data = error?.response?.data;

  if (typeof data?.detail === "string") return data.detail;
  if (typeof data?.message === "string") return data.message;

  if (typeof data === "string") return data;

  if (data && typeof data === "object") {
    const first = Object.values(data)[0];

    if (typeof first === "string") return first;
    if (Array.isArray(first)) return first.join(", ");
  }

  return error?.message || fallback;
};

const getAreaId = (area) =>
  normalizeId(area?.administrative_unit_id ?? area?.id);

const getAreaName = (area) =>
  area?.name ??
  area?.administrative_unit?.name ??
  area?.location?.hamlet ??
  "Unnamed Area";

const getLocationDisplay = (area) => {
  if (area?.location_display) return area.location_display;

  const location = area?.location ?? {};

  return (
    [
      location.region,
      location.district,
      location.council,
      location.constituency,
      location.division,
      location.ward,
      location.village,
    ]
      .filter(Boolean)
      .join(" / ") || "—"
  );
};

const formatMoney = (value, currency = "TZS") => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  return `${currency} ${new Intl.NumberFormat("en-TZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
};

const titleCase = (value) => {
  if (!value) return "—";

  return String(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const getStatusColor = (value) => {
  const status = String(value || "").toLowerCase();

  if (status === "served") return "green";
  if (status === "not_served") return "red";
  if (status === "partial") return "orange";
  if (status === "assumed_not_served") return "default";
  if (status === "planned") return "gold";
  if (status === "in_progress") return "processing";

  return "default";
};

function AutomaticScenarioInformation({ scenario, loading, project }) {
  if (loading) {
    return (
      <div className="rea-auto-modal__scenario">
        <Skeleton active paragraph={{ rows: 2 }} />
      </div>
    );
  }

  const currency = scenario?.currency || "TZS";

  return (
    <div className="rea-auto-modal__scenario">
      <div className="rea-auto-modal__scenario-main">
        <div className="rea-auto-modal__scenario-icon">
          <ApartmentOutlined />
        </div>

        <div className="rea-auto-modal__scenario-title">
          <span>Planning Scenario</span>

          <strong>
            {scenario?.code?.toUpperCase() || "—"} — {scenario?.name || "—"}
          </strong>

          <small>
            <FolderOpenOutlined />
            Project: {toUpperCase(project?.code) || "—"} —{" "}
            {toSmartTitleCase(project?.name) || "—"}
          </small>
        </div>
      </div>

      <div className="rea-auto-modal__scenario-meta">
        <div>
          <span>Budget</span>
          <strong>
            {formatMoney(scenario?.budget_limit ?? scenario?.budget, currency)}
          </strong>
        </div>

        <div>
          <span>Currency</span>
          <strong>{currency}</strong>
        </div>

        <div>
          <span>Status</span>
          <Tag color={scenario?.status === "draft" ? "default" : "green"}>
            {scenario?.status_label || titleCase(scenario?.status)}
          </Tag>
        </div>
      </div>
    </div>
  );
}

export const AutomaticCandidateAreaModal = ({
  open = false,
  scenarioId,
  project,
  onCancel,
}) => {
  const { message } = App.useApp();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [form] = Form.useForm();

  const [scenario, setScenario] = useState(null);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [scenarioError, setScenarioError] = useState("");
  const [step, setStep] = useState(0);
  const [scope, setScope] = useState(INITIAL_SCOPE);
  const [targetLevel, setTargetLevel] = useState("hamlet");
  const targetLevelLabel =
    TARGET_LEVEL_OPTIONS.find((item) => item.value === targetLevel)?.label ??
    "Location";
  const targetIndex = LEVELS.findIndex(({ key }) => key === targetLevel);
  const visibleLevels = useMemo(
    () => LEVELS.slice(0, targetIndex),
    [targetIndex],
  );
  const [unitOptions, setUnitOptions] = useState(EMPTY_BOUNDARIES);
  const [loadingLevels, setLoadingLevels] = useState({});
  const [scopeLabels, setScopeLabels] = useState({});

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [responseData, setResponseData] = useState(null);
  const [requestCriteria, setRequestCriteria] = useState(null);
  const [generatedAreas, setGeneratedAreas] = useState([]);
  const [selectedAreaIds, setSelectedAreaIds] = useState([]);

  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const requestSequence = useRef(0);
  const generationSequence = useRef(0);
  const sessionSequence = useRef(0);

  const isBusy = generating || saving;

  useEffect(() => {
    if (!open) {
      sessionSequence.current += 1;
      generationSequence.current += 1;
      requestSequence.current += 1;
      return;
    }

    sessionSequence.current += 1;
    const session = sessionSequence.current;

    form.resetFields();
    setStep(0);
    setScope({ ...INITIAL_SCOPE });
    setTargetLevel("hamlet");
    setUnitOptions(EMPTY_BOUNDARIES);
    setLoadingLevels({});
    setScopeLabels({});
    setGenerating(false);
    setSaving(false);
    setResponseData(null);
    setRequestCriteria(null);
    setGeneratedAreas([]);
    setSelectedAreaIds([]);
    setSearch("");
    setError("");

    const loadRegions = async () => {
      setLoadingLevels((prev) => ({
        ...prev,
        region: true,
      }));

      try {
        const response = await loadBoundaryCandidate({
          target_level: "hamlet",
        });

        if (session !== sessionSequence.current) return;

        setUnitOptions(extractBoundaries(response));
      } catch (err) {
        if (session === sessionSequence.current) {
          message.error(getErrorMessage(err, "Unable to load regions."));
        }
      } finally {
        if (session === sessionSequence.current) {
          setLoadingLevels((prev) => ({
            ...prev,
            region: false,
          }));
        }
      }
    };

    loadRegions();
  }, [open, scenarioId, form, message]);

  useEffect(() => {
    if (!open || !scenarioId) return;
    let active = true;
    setScenario(null);
    setScenarioError("");
    setScenarioLoading(true);
    loadScenarioDetail(scenarioId)
      .then((response) => {
        if (!active) return;
        const payload = response?.data ?? response;
        setScenario(payload?.scenario ?? payload);
      })
      .catch(() => {
        if (active)
          setScenarioError("Unable to load planning scenario information.");
      })
      .finally(() => {
        if (active) setScenarioLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, scenarioId]);

  const changeTargetLevel = async (nextTargetLevel) => {
    const sequence = ++requestSequence.current;
    generationSequence.current += 1;
    const session = sessionSequence.current;
    setTargetLevel(nextTargetLevel);
    setScope({ ...INITIAL_SCOPE });
    setScopeLabels({});
    setUnitOptions({ ...EMPTY_BOUNDARIES });
    setResponseData(null);
    setRequestCriteria(null);
    setGeneratedAreas([]);
    setSelectedAreaIds([]);
    setSearch("");
    setError("");
    setLoadingLevels({ region: true });

    try {
      const response = await loadBoundaryCandidate({
        target_level: nextTargetLevel,
      });
      if (
        sequence !== requestSequence.current ||
        session !== sessionSequence.current
      )
        return;
      setUnitOptions(extractBoundaries(response));
    } catch (err) {
      if (
        sequence === requestSequence.current &&
        session === sessionSequence.current
      ) {
        message.error(
          getErrorMessage(err, "Unable to load administrative boundaries."),
        );
      }
    } finally {
      if (
        sequence === requestSequence.current &&
        session === sessionSequence.current
      ) {
        setLoadingLevels({});
      }
    }
  };

  const changeScope = async (levelKey, value) => {
    const position = LEVELS.findIndex((item) => item.key === levelKey);
    const selected = value ?? null;
    const nextScope = { ...scope, [levelKey]: selected };
    const nextLabels = { ...scopeLabels };
    const chosenOption = unitOptions[levelKey]?.find(
      (item) => item.value === selected,
    );
    nextLabels[levelKey] = chosenOption?.label ?? null;

    const nextOptions = { ...unitOptions };
    LEVELS.slice(position + 1).forEach(({ key }) => {
      nextScope[key] = null;
      nextLabels[key] = null;
      nextOptions[key] = [];
    });

    const sequence = ++requestSequence.current;
    generationSequence.current += 1;
    const session = sessionSequence.current;
    setScope(nextScope);
    setScopeLabels(nextLabels);
    setUnitOptions(nextOptions);
    setLoadingLevels({});
    setResponseData(null);
    setRequestCriteria(null);
    setGeneratedAreas([]);
    setSelectedAreaIds([]);
    setError("");

    // Clearing Region returns nationwide options; choosing any parent sends
    // the complete currently selected ancestry as query parameters.
    const nextLevel = visibleLevels[position + 1];
    if (selected && !nextLevel) return;
    const loadingKey = selected ? nextLevel.key : "region";
    setLoadingLevels({ [loadingKey]: true });

    try {
      const response = await loadBoundaryCandidate({
        target_level: targetLevel,
        regionId: nextScope.region,
        districtId: nextScope.district,
        councilId: nextScope.council,
        constituencyId: nextScope.constituency,
        divisionId: nextScope.division,
        wardId: nextScope.ward,
        villageId: nextScope.village,
      });
      if (
        sequence !== requestSequence.current ||
        session !== sessionSequence.current
      )
        return;
      const boundaries = extractBoundaries(response);
      // Keep ancestor options so their selected labels remain visible.
      // Replace only descendant options from the filtered API response.
      setUnitOptions((prev) => {
        const updated = { ...prev };
        visibleLevels.slice(position + 1).forEach(({ key }) => {
          updated[key] = boundaries[key] ?? [];
        });
        if (!selected && position === 0)
          updated.region = boundaries.region ?? [];
        return updated;
      });
    } catch (err) {
      if (
        sequence === requestSequence.current &&
        session === sessionSequence.current
      ) {
        message.error(
          getErrorMessage(err, "Unable to load administrative boundaries."),
        );
      }
    } finally {
      if (
        sequence === requestSequence.current &&
        session === sessionSequence.current
      ) {
        setLoadingLevels({});
      }
    }
  };

  const selectedUnitId = useMemo(() => {
    for (let i = visibleLevels.length - 1; i >= 0; i -= 1) {
      const id = scope[LEVELS[i].key];

      if (id) return id;
    }

    // null means all regions.
    return null;
  }, [scope, visibleLevels]);

  const geographicLabel = useMemo(() => {
    const labels = visibleLevels
      .filter(({ key }) => scope[key])
      .map(({ key }) => scopeLabels[key])
      .filter(Boolean);
    return labels.length ? labels.join(" / ") : "All Regions (Tanzania)";
  }, [scope, scopeLabels, visibleLevels]);

  const selectedSet = useMemo(
    () => new Set(selectedAreaIds),
    [selectedAreaIds],
  );

  const retainedAreas = useMemo(
    () => generatedAreas.filter((area) => selectedSet.has(getAreaId(area))),
    [generatedAreas, selectedSet],
  );

  const removedCount = generatedAreas.length - retainedAreas.length;

  const filteredAreas = useMemo(() => {
    const needle = search.trim().toLowerCase();

    if (!needle) return generatedAreas;

    return generatedAreas.filter((area) => {
      const values = [
        getAreaName(area),
        getLocationDisplay(area),
        area.coverage?.status,
        area.coverage?.status_label,
      ];

      return values.some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(needle),
      );
    });
  }, [generatedAreas, search]);

  const totalEligible =
    responseData?.statistics?.total_eligible ?? generatedAreas.length;

  const alreadyInScenario = responseData?.statistics?.already_in_scenario ?? 0;

  const handleGenerate = async () => {
    let sequence;
    const session = sessionSequence.current;

    try {
      const values = await form.validateFields();

      if (!scenarioId) {
        message.warning("Planning scenario is required.");
        return;
      }

      const criteria = {
        selection_method: values.selection_method,
        target_level: targetLevel,
        administrative_unit_id: selectedUnitId,
        maximum_areas: values.maximum_areas,
      };

      sequence = ++generationSequence.current;

      setGenerating(true);
      setError("");

      const response = await loadBoundaryCandidateAvailableAuto(
        scenarioId,
        criteria,
      );

      if (
        sequence !== generationSequence.current ||
        session !== sessionSequence.current
      ) {
        return;
      }

      const payload = normalizePayload(response);
      const rawAreas = payload?.candidate_areas;

      if (!Array.isArray(rawAreas)) {
        throw new Error("Invalid response: candidate_areas must be an array.");
      }

      const areas = rawAreas.map((area) => ({
        ...area,
        id: getAreaId(area),
        name: getAreaName(area),
      }));

      setResponseData(payload);
      setRequestCriteria(criteria);
      setGeneratedAreas(areas);
      setSelectedAreaIds(areas.map((area) => area.id).filter(Boolean));
      setSearch("");
      setStep(1);

      if (!areas.length) {
        message.info("No eligible areas found for the selected criteria.");
      }
    } catch (err) {
      if (!err?.errorFields) {
        setError(getErrorMessage(err, "Unable to generate candidate areas."));
      }
    } finally {
      if (
        sequence === generationSequence.current &&
        session === sessionSequence.current
      ) {
        setGenerating(false);
      }
    }
  };

  const handleSave = async () => {
    if (saving || !requestCriteria) return;

    if (!selectedAreaIds.length) {
      showError("Error", "Select at least one area.");
      return;
    }

    showLoading({
      title: "Creating Candidate Area",
      description: "Please wait while we save selected locations.",
    });

    setSaving(true);

    try {
      setError("");

      await createScenarioCandidateArea(scenarioId, {
        selection_method: "automatic",
        target_level: requestCriteria.target_level,
        ids: selectedAreaIds,
      });

      showSuccess(
        "Success",
        `${selectedAreaIds.length} candidate area location(s) submitted successfully.`,
      );

      onCancel?.();
    } catch (error) {
      const responseData = error?.response?.data;
      let errorMessage = "Unable to create candidate area. Please try again.";

      if (typeof responseData === "string") {
        errorMessage = responseData;
      } else if (responseData?.error) {
        errorMessage = responseData.error;
      } else if (responseData?.detail) {
        errorMessage = responseData.detail;
      } else if (responseData?.message) {
        errorMessage = responseData.message;
      } else if (typeof responseData === "object") {
        const firstKey = Object.keys(responseData)[0];
        const firstError = responseData[firstKey];
        if (Array.isArray(firstError)) {
          errorMessage = `${firstError[0]}`;
        }
      }
      showError("Error", errorMessage);
    } finally {
      hideLoading();
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (isBusy) return;

    sessionSequence.current += 1;
    generationSequence.current += 1;
    requestSequence.current += 1;

    onCancel?.();
  };

  const columns = [
    {
      title: `${targetLevelLabel} Name`,
      dataIndex: "name",
      key: "name",
      width: 180,
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: "Location",
      key: "location",
      ellipsis: true,
      render: (_, area) => (
        <span title={getLocationDisplay(area)}>{getLocationDisplay(area)}</span>
      ),
    },
    {
      title: "Coverage",
      key: "coverage",
      width: 150,
      render: (_, area) => {
        const status = area.coverage?.status ?? area.coverage_status;

        const label =
          area.coverage?.status_label ??
          area.coverage_status_label ??
          status ??
          "Unknown";

        const color =
          status === "not_served"
            ? "red"
            : status === "partial"
              ? "gold"
              : status === "served"
                ? "green"
                : "default";

        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: "Selection",
      key: "selection",
      width: 110,
      align: "center",
      render: (_, area) =>
        selectedSet.has(area.id) ? (
          <Tag color="green">Included</Tag>
        ) : (
          <Tag>Removed</Tag>
        ),
    },
  ];

  const footer = (
    <div className="rea-auto-modal__footer">
      <Button onClick={handleClose} disabled={isBusy}>
        Cancel
      </Button>

      <div className="rea-auto-modal__footer-actions">
        {step > 0 && (
          <Button
            icon={<ArrowLeftOutlined />}
            disabled={isBusy}
            onClick={() => {
              setError("");
              setStep(step - 1);
            }}
          >
            Back
          </Button>
        )}

        {step === 0 && (
          <Button
            type="primary"
            icon={<RobotOutlined />}
            loading={generating}
            onClick={handleGenerate}
          >
            Generate Candidates
          </Button>
        )}

        {step === 1 && (
          <Button
            type="primary"
            icon={<ArrowRightOutlined />}
            disabled={!retainedAreas.length}
            onClick={() => {
              setError("");
              setStep(2);
            }}
          >
            Continue ({retainedAreas.length})
          </Button>
        )}

        {step === 2 && (
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            loading={saving}
            disabled={!retainedAreas.length}
            onClick={handleSave}
          >
            Confirm & Save ({retainedAreas.length})
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      closable={!isBusy}
      mask={{ closable: false }}
      keyboard={!isBusy}
      footer={footer}
      width="min(96vw, 1600px)"
      centered
      styles={{ body: { minHeight: 0 } }}
      destroyOnHidden
      className="rea-auto-modal"
      title={
        <div className="rea-auto-modal__custom-header">
          <AutomaticScenarioInformation
            scenario={scenario}
            loading={scenarioLoading}
            project={project}
          />
        </div>
      }
    >
      {scenarioError && (
        <Alert
          type="error"
          showIcon
          title={scenarioError}
          className="rea-auto-modal__alert"
        />
      )}
      <div
        className="rea-auto-modal__stepper"
        aria-label="Candidate area selection progress"
      >
        {STEP_ITEMS.map((item, index) => {
          const completed = index < step;
          const active = index === step;
          const StepIcon = item.icon;

          return (
            <div
              key={item.title}
              className={[
                "rea-auto-modal__step",
                active && "is-active",
                completed && "is-completed",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-current={active ? "step" : undefined}
            >
              <div className="rea-auto-modal__step-icon">
                {completed ? <CheckOutlined /> : <StepIcon />}
              </div>
              <div className="rea-auto-modal__step-content">
                <span className="rea-auto-modal__step-number">
                  STEP {String(index + 1).padStart(2, "0")}
                </span>
                <span className="rea-auto-modal__step-title">{item.title}</span>
                <span className="rea-auto-modal__step-description">
                  {item.description}
                </span>
              </div>
              {index < STEP_ITEMS.length - 1 && (
                <div
                  className="rea-auto-modal__step-connector"
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>

      {error && (
        <Alert
          className="rea-auto-modal__alert"
          type="error"
          showIcon
          title={error}
          closable
          onClose={() => setError("")}
        />
      )}

      <div className="rea-auto-modal__body">
        {/* STEP 1: SELECTION CRITERIA */}
        <div style={{ display: step === 0 ? "block" : "none" }}>
          <Form
            form={form}
            layout="vertical"
            initialValues={{
              selection_method: "not_served",
              maximum_areas: 100,
            }}
          >
            <div className="rea-auto-modal__scope-layout">
              <section className="rea-auto-modal__scope-fields">
                <div className="rea-auto-modal__panel-heading">
                  <EnvironmentOutlined /> Administrative Boundaries
                </div>
                <div
                  className="rea-auto-modal__geo-field"
                  style={{ marginBottom: 16 }}
                >
                  <label>Target Administrative Level</label>
                  <Select
                    value={targetLevel}
                    options={TARGET_LEVEL_OPTIONS}
                    onChange={changeTargetLevel}
                    disabled={isBusy}
                    className="rea-auto-modal__select"
                    style={{ width: "100%" }}
                  />
                </div>
                {visibleLevels.length === 0 && (
                  <Text type="secondary">
                    All regions are eligible. No parent boundary filters are
                    required.
                  </Text>
                )}
                <div className="rea-auto-modal__geo-grid">
                  {visibleLevels.map(({ key, label }, index) => {
                    const parentKey = LEVELS[index - 1]?.key;
                    const disabled = index > 0 && !scope[parentKey];
                    return (
                      <div key={key} className="rea-auto-modal__geo-field">
                        <label>{label}</label>
                        <Select
                          value={scope[key]}
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          placeholder={
                            index === 0 ? "All Regions" : `Select ${label}`
                          }
                          disabled={disabled}
                          loading={!!loadingLevels[key]}
                          options={unitOptions[key] ?? []}
                          onChange={(value) => changeScope(key, value)}
                          className="rea-auto-modal__select"
                        />
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rea-auto-modal__scope-aside">
                <div className="rea-auto-modal__panel-heading">
                  <AppstoreOutlined /> Selection Information
                </div>
                <div className="rea-auto-modal__criteria-row">
                  <Form.Item
                    name="selection_method"
                    label="Selection Method"
                    rules={[
                      { required: true, message: "Please select a method." },
                    ]}
                  >
                    <Select
                      options={METHODS.map((method) => ({
                        value: method.value,
                        label: method.label,
                        title: method.description,
                      }))}
                    />
                  </Form.Item>
                  <Form.Item
                    name="maximum_areas"
                    label="Maximum Number of Areas"
                    rules={[
                      { required: true, message: "Enter a maximum number." },
                      {
                        type: "number",
                        min: 1,
                        max: 1000,
                        message: "Choose between 1 and 1000.",
                      },
                    ]}
                  >
                    <InputNumber
                      min={1}
                      max={1000}
                      precision={0}
                      className="rea-auto-modal__max-input"
                    />
                  </Form.Item>
                </div>
                <div className="rea-auto-modal__info-grid">
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--green">
                    <EnvironmentOutlined />
                    <div>
                      <span>Geographic Scope</span>
                      <strong className="rea-auto-modal__info-location">
                        {geographicLabel}
                      </strong>
                    </div>
                  </div>
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--blue">
                    <AppstoreOutlined />
                    <div>
                      <span>Maximum Areas</span>
                      <Form.Item
                        noStyle
                        shouldUpdate={(a, b) =>
                          a.maximum_areas !== b.maximum_areas
                        }
                      >
                        {({ getFieldValue }) => (
                          <strong>
                            {getFieldValue("maximum_areas") ?? 100}
                          </strong>
                        )}
                      </Form.Item>
                    </div>
                  </div>
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--gold">
                    <ApartmentOutlined />
                    <div>
                      <span>Regions</span>
                      <strong>{unitOptions.region?.length ?? 0}</strong>
                    </div>
                  </div>
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--purple">
                    <DatabaseOutlined />
                    <div>
                      <span>Candidate Areas</span>
                      <strong>
                        {responseData ? generatedAreas.length : "—"}
                      </strong>
                    </div>
                  </div>
                </div>
                <div className="rea-auto-modal__scope-tip">
                  <InfoCircleOutlined />
                  <span>
                    Candidate areas will be generated automatically based on the
                    selected method and administrative boundaries.
                  </span>
                </div>
              </section>
            </div>
          </Form>
        </div>

        {/* STEP 2: REVIEW & REFINE */}
        {step === 1 && (
          <div className="rea-auto-modal__review">
            <div className="rea-auto-modal__review-layout">
              <section className="rea-auto-modal__review-main">
                <div className="rea-auto-modal__section-head rea-auto-modal__section-head--inline">
                  <div>
                    <Title level={5}>Review Generated Candidate Areas</Title>
                    <Text type="secondary">
                      All generated {targetLevelLabel.toLowerCase()} areas are
                      included by default. Uncheck to remove unwanted areas.
                    </Text>
                  </div>
                  <Button
                    size="small"
                    icon={<ReloadOutlined />}
                    onClick={() => setStep(0)}
                  >
                    Edit Criteria
                  </Button>
                </div>
                <div className="rea-auto-modal__table-tools">
                  <Input
                    prefix={<SearchOutlined />}
                    placeholder={`Search ${targetLevelLabel.toLowerCase()} or location...`}
                    value={search}
                    allowClear
                    onChange={(event) => setSearch(event.target.value)}
                  />
                  <Space size={6}>
                    <Button
                      size="small"
                      onClick={() =>
                        setSelectedAreaIds(
                          generatedAreas.map((area) => area.id),
                        )
                      }
                    >
                      Include All
                    </Button>
                    <Button size="small" onClick={() => setSelectedAreaIds([])}>
                      Remove All
                    </Button>
                  </Space>
                </div>
                <Table
                  size="small"
                  rowKey="id"
                  className="rea-auto-modal__table"
                  columns={columns}
                  dataSource={filteredAreas}
                  rowSelection={{
                    selectedRowKeys: selectedAreaIds,
                    preserveSelectedRowKeys: true,
                    onChange: (keys) => {
                      const visibleIds = new Set(
                        filteredAreas.map((area) => String(area.id)),
                      );
                      setSelectedAreaIds((previous) => [
                        ...previous.filter((id) => !visibleIds.has(String(id))),
                        ...keys.map(String).filter((id) => visibleIds.has(id)),
                      ]);
                    },
                  }}
                  pagination={false}
                  scroll={{ x: 900, y: "calc(92dvh - 545px)" }}
                  locale={{
                    emptyText: <Empty description="No candidate areas found" />,
                  }}
                />
                <div className="rea-auto-modal__selected-caption">
                  Selected:{" "}
                  <strong>
                    {retainedAreas.length} of {generatedAreas.length}
                  </strong>
                </div>
              </section>
              <aside className="rea-auto-modal__review-aside">
                <div className="rea-auto-modal__panel-heading">
                  <AppstoreOutlined /> Generation Summary
                </div>
                <div className="rea-auto-modal__info-grid">
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--green">
                    <TeamOutlined />
                    <div>
                      <span>Total Eligible</span>
                      <strong>{totalEligible}</strong>
                    </div>
                  </div>
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--blue">
                    <AppstoreOutlined />
                    <div>
                      <span>Generated</span>
                      <strong>{generatedAreas.length}</strong>
                    </div>
                  </div>
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--green">
                    <CheckCircleOutlined />
                    <div>
                      <span>Selected</span>
                      <strong>{retainedAreas.length}</strong>
                    </div>
                  </div>
                  <div className="rea-auto-modal__info-card rea-auto-modal__info-card--red">
                    <CloseCircleOutlined />
                    <div>
                      <span>Removed</span>
                      <strong>{removedCount}</strong>
                    </div>
                  </div>
                </div>
                <div className="rea-auto-modal__scope-tip">
                  <InfoCircleOutlined />
                  <span>
                    These areas were generated based on your selected method and
                    administrative boundaries.
                  </span>
                </div>
                {alreadyInScenario > 0 && (
                  <Alert
                    type="info"
                    showIcon
                    className="rea-auto-modal__aside-alert mt-2"
                    title={`${alreadyInScenario} area(s) already exist in this scenario and were excluded.`}
                  />
                )}
              </aside>
            </div>
          </div>
        )}

        {/* STEP 3: CONFIRM & SAVE */}
        {step === 2 && (
          <>
            <div className="rea-auto-modal__confirm-layout">
              <div className="rea-auto-modal__confirm-intro">
                <div className="rea-auto-modal__confirm-icon">
                  <FileDoneOutlined />
                </div>
                <div>
                  <Title level={5}>Confirm Automatic Selection</Title>
                  <Text type="secondary">
                    Review the summary and save the selected areas as candidate
                    areas for this scenario.
                  </Text>
                </div>
              </div>
              <div className="rea-auto-modal__confirm-summary">
                <div>
                  <AppstoreOutlined />
                  <span>
                    Selection Method
                    <strong>
                      {responseData?.criteria?.selection_method_label ??
                        METHODS.find(
                          (item) =>
                            item.value === requestCriteria?.selection_method,
                        )?.label}
                    </strong>
                  </span>
                </div>
                <div>
                  <EnvironmentOutlined />
                  <span>
                    Target Coverage<strong>{geographicLabel}</strong>
                  </span>
                </div>
                <div>
                  <DatabaseOutlined />
                  <span>
                    Maximum Areas
                    <strong>{requestCriteria?.maximum_areas}</strong>
                  </span>
                </div>
                <div>
                  <TeamOutlined />
                  <span>
                    Areas to Save<strong>{retainedAreas.length}</strong>
                  </span>
                </div>
              </div>
            </div>
            <Alert
              type="info"
              showIcon
              className="rea-auto-modal__confirm-note"
              title="The selected areas will be saved with selection_method = automatic and status = candidate. They will not be marked as selected."
            />
            <div className="rea-auto-modal__confirm-meta">
              Generated: <strong>{generatedAreas.length}</strong> · Removed
              during review: <strong>{removedCount}</strong>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
