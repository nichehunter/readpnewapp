/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

import {
  App,
  Alert,
  Button,
  Empty,
  Image,
  Input,
  Modal,
  Pagination,
  Skeleton,
  Table,
  Tag,
  Tooltip,
} from "antd";

import {
  AimOutlined,
  CalendarOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  CloudUploadOutlined,
  DownloadOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  BranchesOutlined,
  LockOutlined,
  ReloadOutlined,
  CloseOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import {
  loadWorkSurveyVersion,
  loadWorkSurveyVersionData,
  approveWorkSurveyVersion,
  rejectWorkSurveyVersion,
} from "@/services/executionService";

import { loadContractWorkScopes } from "@/services/contractorService";

import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/worksurveydetailmodal.scss";

const { TextArea } = Input;

const VERSION_PAGE_SIZE = 8;
const FILE_MIME_TYPES = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
};

const formatText = (value) => {
  return value ? toSmartTitleCase(String(value)) : "—";
};

const formatReference = (value) => {
  return value ? toUpperCase(String(value)) : "—";
};

const formatDate = (value, includeTime = false) => {
  if (!value) return "—";

  const date = dayjs(value);

  return date.isValid()
    ? date.format(includeTime ? "DD MMM YYYY, HH:mm" : "DD MMM YYYY")
    : "—";
};

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString("en-US", {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      })
    : "—";
};

const getErrorMessage = (
  error,
  fallback = "Something went wrong. Please try again.",
) => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (data?.error) return String(data.error);

  if (data?.detail) return String(data.detail);

  if (data?.message) return String(data.message);

  if (data && typeof data === "object") {
    const messages = Object.values(data)
      .flat(Infinity)
      .map((value) =>
        typeof value === "object" ? JSON.stringify(value) : String(value),
      );

    if (messages.length) {
      return messages.join(" ");
    }
  }

  return error?.message || fallback;
};

const getStatusColor = (status) => {
  const colors = {
    draft: "gold",
    submitted: "blue",
    approved: "green",
    returned: "orange",
    superseded: "default",
    cancelled: "red",
  };

  return colors[status] || "default";
};

const getStatusLabel = (status) => {
  return formatText(String(status || "").replaceAll("_", " "));
};

const getVersionTypeLabel = (type) => {
  return type === "correction" ? "Correction" : "Addition";
};

const getItemKey = (type, id) => {
  return `${type}:${id}`;
};

const buildScopeItems = (scope) => {
  return (scope?.milestones || []).flatMap((milestone) =>
    (milestone.items || [])
      .filter((item) => ["milestone", "activity"].includes(item.source_type))
      .map((item) => ({
        key: getItemKey(item.source_type, item.id),

        source_id: item.id,

        source_type: item.source_type,

        milestone_name: milestone.name,

        name: item.name,

        unit_snapshot: item.unit || "",

        planned_quantity: item.planned_quantity,

        boq_quantity: item.boq_quantity,

        current_quantity: item.current_quantity,

        previous_surveyed_quantity: item.surveyed_quantity,

        completed_quantity: item.completed_quantity,

        surveyed_quantity: "",

        description: "",
      })),
  );
};

const buildVersionItems = (version, scopeItems) => {
  const scopeMap = new Map(scopeItems.map((item) => [item.key, item]));

  return (version?.items || []).map((item) => {
    const sourceType = item.activity_id ? "activity" : "milestone";

    const sourceId = item.activity_id || item.milestone_id;

    const key = getItemKey(sourceType, sourceId);

    const scopeItem = scopeMap.get(key);

    return {
      ...scopeItem,

      key,

      id: item.id,

      source_id: sourceId,

      source_type: sourceType,

      name:
        item.activity_name ||
        item.milestone_name ||
        scopeItem?.name ||
        "Unknown work item",

      milestone_name: scopeItem?.milestone_name || item.milestone_name,

      unit_snapshot: item.unit_snapshot || scopeItem?.unit_snapshot || "",

      surveyed_quantity:
        item.surveyed_quantity === null || item.surveyed_quantity === undefined
          ? ""
          : String(item.surveyed_quantity),

      description: item.description || "",

      item_uid: item.item_uid,
    };
  });
};

const getEvidenceBlob = (evidence) => {
  const document = evidence?.document;

  if (!document) {
    throw new Error("Document is unavailable.");
  }

  const mimeType =
    FILE_MIME_TYPES[evidence.file_type] || "application/octet-stream";

  const base64 = document.startsWith("data:")
    ? document.substring(document.indexOf(",") + 1)
    : document;

  const binary = atob(base64.replace(/\s/g, ""));

  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));

  return new Blob([bytes], {
    type: mimeType,
  });
};

const getEvidenceUrl = (evidence) => {
  const document = evidence?.document;

  if (!document) {
    throw new Error("Document is unavailable.");
  }

  if (/^https?:\/\//i.test(document)) {
    return {
      url: document,
      isBlob: false,
    };
  }

  return {
    url: URL.createObjectURL(getEvidenceBlob(evidence)),
    isBlob: true,
  };
};

const VersionCard = ({ version, selected, onSelect }) => {
  return (
    <button
      type="button"
      className={`work-survey-detail__version-card ${
        selected ? "work-survey-detail__version-card--selected" : ""
      }`}
      onClick={() => onSelect(version)}
    >
      <div className="work-survey-detail__version-card-top">
        <strong>Version {version.version_number}</strong>

        <Tag color={getStatusColor(version.status)}>
          {getStatusLabel(version.status)}
        </Tag>
      </div>

      <div className="work-survey-detail__version-type">
        {getVersionTypeLabel(version.version_type)}
      </div>

      <div className="work-survey-detail__version-date">
        <CalendarOutlined />

        <span>
          {formatDate(
            version.created_at || version.submitted_at || version.updated_at,
          )}
        </span>
      </div>
    </button>
  );
};

export const WorkSurveyDetailModal = ({
  open = false,
  survey,
  contractId,
  onClose,
  onSuccess,
}) => {
  const { showSuccess, showError } = useNotification();
  const { modal } = App.useApp();
  const { showLoading, hideLoading } = useGlobalLoading();

  const surveyId = survey?.id;

  const locationId =
    survey?.location_id || survey?.location?.id || survey?.location;

  const [versions, setVersions] = useState([]);

  const [versionTotal, setVersionTotal] = useState(0);

  const [versionPage, setVersionPage] = useState(1);

  const [loadingVersions, setLoadingVersions] = useState(false);

  const [loadingDetail, setLoadingDetail] = useState(false);

  const [loadingScope, setLoadingScope] = useState(false);

  const [versionError, setVersionError] = useState(null);

  const [detailError, setDetailError] = useState(null);

  const [scopeError, setScopeError] = useState(null);

  const [scope, setScope] = useState(null);

  const [scopeItems, setScopeItems] = useState([]);

  const [selectedVersionId, setSelectedVersionId] = useState(null);

  const [selectedVersion, setSelectedVersion] = useState(null);

  const [refreshKey, setRefreshKey] = useState(0);

  const [detailRefreshKey, setDetailRefreshKey] = useState(0);

  const [scopeRefreshKey, setScopeRefreshKey] = useState(0);

  const [reviewAction, setReviewAction] = useState(null);

  const [preview, setPreview] = useState(null);

  const [previewOpen, setPreviewOpen] = useState(false);

  const busy = reviewAction !== null;
  const items = buildVersionItems(selectedVersion, scopeItems);
  const evidenceItems = selectedVersion?.evidence || [];
  const canReview =
    open &&
    selectedVersion?.status === "submitted" &&
    String(selectedVersion.id) === String(selectedVersionId) &&
    !loadingDetail &&
    !loadingVersions &&
    !loadingScope &&
    !detailError &&
    !versionError &&
    !scopeError;

  useEffect(() => {
    if (!open) return;

    setVersions([]);

    setVersionTotal(0);

    setVersionPage(1);

    setSelectedVersion(null);

    setSelectedVersionId(null);

    setScope(null);

    setScopeItems([]);

    setVersionError(null);

    setDetailError(null);

    setScopeError(null);
  }, [open, surveyId]);

  useEffect(() => {
    if (!open || !contractId || !locationId) {
      return;
    }

    let cancelled = false;

    const fetchScope = async () => {
      setLoadingScope(true);

      setScopeError(null);

      try {
        const response = await loadContractWorkScopes({
          contractId,
          locationId,
        });

        if (cancelled) return;

        if (!Array.isArray(response?.milestones)) {
          throw new Error("Invalid contract work scope response.");
        }

        setScope(response);

        setScopeItems(buildScopeItems(response));
      } catch (error) {
        if (cancelled) return;

        setScopeError(
          getErrorMessage(error, "Unable to load contract work scope."),
        );
      } finally {
        if (!cancelled) {
          setLoadingScope(false);
        }
      }
    };

    fetchScope();

    return () => {
      cancelled = true;
    };
  }, [open, contractId, locationId, scopeRefreshKey]);

  useEffect(() => {
    if (!open || !surveyId) return;

    let cancelled = false;

    const fetchVersions = async () => {
      setLoadingVersions(true);

      setVersionError(null);

      try {
        const response = await loadWorkSurveyVersion({
          surveyId,

          limit: VERSION_PAGE_SIZE,

          offset: (versionPage - 1) * VERSION_PAGE_SIZE,

          ordering: "-version_number",
        });

        if (cancelled) return;

        const records = Array.isArray(response) ? response : response?.results;

        if (!Array.isArray(records)) {
          throw new Error("Invalid survey versions response.");
        }

        const count = Number(response?.count ?? records.length);

        setVersions(records);

        setVersionTotal(count);

        setSelectedVersionId((previous) => previous || records[0]?.id || null);
      } catch (error) {
        if (cancelled) return;

        setVersionError(
          getErrorMessage(error, "Unable to load survey versions."),
        );
      } finally {
        if (!cancelled) {
          setLoadingVersions(false);
        }
      }
    };

    fetchVersions();

    return () => {
      cancelled = true;
    };
  }, [open, surveyId, versionPage, refreshKey]);

  useEffect(() => {
    if (!open || !selectedVersionId) {
      return;
    }

    let cancelled = false;

    const fetchDetail = async () => {
      setLoadingDetail(true);

      setDetailError(null);

      setSelectedVersion(null);

      try {
        const response = await loadWorkSurveyVersionData(selectedVersionId);

        if (cancelled) return;

        setSelectedVersion(response);
      } catch (error) {
        if (cancelled) return;

        setDetailError(
          getErrorMessage(error, "Unable to load survey version details."),
        );
      } finally {
        if (!cancelled) {
          setLoadingDetail(false);
        }
      }
    };

    fetchDetail();

    return () => {
      cancelled = true;
    };
  }, [open, selectedVersionId, detailRefreshKey]);

  useEffect(() => {
    return () => {
      if (preview?.isBlob && preview?.url) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [preview]);

  const handleSelectVersion = (version) => {
    if (busy || selectedVersionId === version.id) return;
    setSelectedVersion(null);
    setSelectedVersionId(version.id);
  };

  const handlePreviewEvidence = (evidence) => {
    try {
      const result = getEvidenceUrl(evidence);

      setPreview({
        ...evidence,

        ...result,
      });

      setPreviewOpen(true);
    } catch (error) {
      showError("Error", "Unable to preview this document.");
    }
  };

  const handleClosePreview = () => {
    setPreviewOpen(false);

    setPreview(null);
  };

  const handleDownloadEvidence = (evidence) => {
    try {
      const { url, isBlob } = getEvidenceUrl(evidence);

      const anchor = window.document.createElement("a");

      anchor.href = url;

      anchor.download = evidence.filename;

      anchor.target = "_blank";

      anchor.rel = "noopener noreferrer";

      window.document.body.appendChild(anchor);

      anchor.click();

      anchor.remove();

      if (isBlob) {
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
      }
    } catch (error) {
      showError("Error", "Unable to download this document.");
    }
  };

  const handleReview = (action) => {
    if (!canReview || busy) return;
    const versionId = selectedVersionId;
    const approving = action === "approve";
    let reason = "";

    modal.confirm({
      title: approving ? "Approve Survey Version?" : "Reject Survey Version?",
      content: approving ? (
        "Approve the submitted measurements and supporting evidence?"
      ) : (
        <div>
          <p>Enter the reason for returning this version to the contractor.</p>
          <TextArea
            rows={4}
            placeholder="Rejection reason"
            onChange={(event) => {
              reason = event.target.value;
            }}
          />
        </div>
      ),
      okText: approving ? "Approve" : "Reject",
      cancelText: "Cancel",
      okButtonProps: { danger: !approving },
      onOk: async () => {
        if (!approving && !reason.trim()) {
          showError("Validation Error", "Enter a rejection reason.");
          throw new Error("Rejection reason is required.");
        }
        setReviewAction(action);
        showLoading({
          title: approving ? "Approving Survey" : "Rejecting Survey",
          description: "Please wait while we process your decision.",
        });
        try {
          const response = approving
            ? await approveWorkSurveyVersion(versionId)
            : await rejectWorkSurveyVersion(versionId, {
                reason: reason.trim(),
              });
          setSelectedVersion(null);
          setRefreshKey((previous) => previous + 1);
          setDetailRefreshKey((previous) => previous + 1);
          setScopeRefreshKey((previous) => previous + 1);
          showSuccess(
            approving ? "Version Approved" : "Version Returned",
            approving
              ? "Survey version approved successfully."
              : "Survey version returned to the contractor.",
          );
          onSuccess?.(response);
        } catch (error) {
          showError(
            "Error",
            getErrorMessage(error, "Unable to review survey version."),
          );
          throw error;
        } finally {
          hideLoading();
          setReviewAction(null);
        }
      },
    });
  };

  const handleClose = () => {
    if (busy) return;
    handleClosePreview();
    onClose?.();
  };

  const columns = [
    {
      title: "#",

      key: "index",

      width: 40,

      render: (_, record, index) => index + 1,
    },

    {
      title: "Work Item",

      key: "name",

      width: 210,

      render: (_, record) => (
        <div className="work-survey-detail__work-item">
          <strong>{formatText(record.name)}</strong>

          <div className="work-survey-detail__work-item-meta">
            <Tag
              color={record.source_type === "milestone" ? "green" : "purple"}
            >
              {formatText(record.source_type)}
            </Tag>

            {record.source_type === "activity" && record.milestone_name && (
              <span>{formatText(record.milestone_name)}</span>
            )}
          </div>
        </div>
      ),
    },

    {
      title: "Unit",

      dataIndex: "unit_snapshot",

      width: 90,

      render: (value) => value || "—",
    },

    {
      title: "Planned",

      dataIndex: "planned_quantity",

      align: "right",

      width: 95,

      render: formatQuantity,
    },

    {
      title: "BOQ",

      dataIndex: "boq_quantity",

      align: "right",

      width: 95,

      render: formatQuantity,
    },

    {
      title: "Current",

      dataIndex: "current_quantity",

      align: "right",

      width: 95,

      render: formatQuantity,
    },

    {
      title: "Prev. Surveyed",

      dataIndex: "previous_surveyed_quantity",

      align: "right",

      width: 115,

      render: formatQuantity,
    },

    {
      title: "Completed",

      dataIndex: "completed_quantity",

      align: "right",

      width: 100,

      render: formatQuantity,
    },

    {
      title: "Surveyed Qty",
      key: "surveyed_quantity",
      width: 145,
      align: "right",
      render: (_, record) => (
        <strong className="work-survey-detail__quantity-value">
          {formatQuantity(record.surveyed_quantity)}
        </strong>
      ),
    },
  ];

  return (
    <>
      <Modal
        open={open}
        width="96vw"
        centered
        footer={null}
        destroyOnHidden
        onCancel={handleClose}
        closable={!busy}
        keyboard={!busy}
        mask={{ closable: false }}
        rootClassName="work-survey-detail-modal"
        title={
          <div className="work-survey-detail__header">
            <div className="work-survey-detail__header-icon">
              <AimOutlined />
            </div>

            <div>
              <h3>Field Survey Details</h3>

              <p>
                Review survey versions, measurements and supporting evidence.
              </p>
            </div>
          </div>
        }
      >
        <div className="work-survey-detail">
          <hr className="work-survey-detail__divider" />

          <div className="work-survey-detail__summary">
            <div className="work-survey-detail__summary-main">
              <span className="work-survey-detail__reference">
                {formatReference(survey?.reference_number)}
              </span>

              <h3>{formatText(survey?.title || "Field Survey")}</h3>

              {survey?.description && <p>{survey.description}</p>}
            </div>

            <div className="work-survey-detail__summary-meta">
              <div className="work-survey-detail__meta-item">
                <EnvironmentOutlined />

                <div>
                  <span>Survey Location</span>

                  <strong>
                    {formatText(survey?.location_name || scope?.location?.name)}
                  </strong>
                </div>
              </div>

              <div className="work-survey-detail__meta-item">
                <CalendarOutlined />

                <div>
                  <span>Survey Date</span>

                  <strong>{formatDate(survey?.survey_date)}</strong>
                </div>
              </div>

              <div className="work-survey-detail__meta-item">
                <BranchesOutlined />

                <div>
                  <span>Versions</span>

                  <strong>{versionTotal}</strong>
                </div>
              </div>
            </div>
          </div>

          {scopeError && (
            <div className="work-survey-detail__alert">
              <Alert
                type="warning"
                showIcon
                title="Unable to load work scope"
                description={scopeError}
                action={
                  <Button
                    size="small"
                    onClick={() =>
                      setScopeRefreshKey((previous) => previous + 1)
                    }
                  >
                    Retry
                  </Button>
                }
              />
            </div>
          )}

          <div className="work-survey-detail__layout">
            <aside className="work-survey-detail__sidebar">
              <div className="work-survey-detail__sidebar-heading">
                <div>
                  <h4>Survey Versions</h4>

                  <span>{versionTotal} version(s)</span>
                </div>

                <Tooltip title="Refresh versions">
                  <Button
                    type="text"
                    size="small"
                    icon={<ReloadOutlined />}
                    loading={loadingVersions}
                    disabled={busy}
                    onClick={() => setRefreshKey((previous) => previous + 1)}
                  />
                </Tooltip>
              </div>

              <div className="work-survey-detail__version-list">
                {loadingVersions ? (
                  Array.from({
                    length: 3,
                  }).map((_, index) => (
                    <div
                      key={index}
                      className="work-survey-detail__version-skeleton"
                    >
                      <Skeleton
                        active
                        title={{
                          width: "60%",
                        }}
                        paragraph={{
                          rows: 2,
                        }}
                      />
                    </div>
                  ))
                ) : versionError ? (
                  <Alert type="error" showIcon title={versionError} />
                ) : versions.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No versions yet"
                  />
                ) : (
                  versions.map((version) => (
                    <VersionCard
                      key={version.id}
                      version={version}
                      selected={selectedVersionId === version.id}
                      onSelect={handleSelectVersion}
                    />
                  ))
                )}
              </div>

              {versionTotal > VERSION_PAGE_SIZE && (
                <div className="work-survey-detail__sidebar-pagination">
                  <Pagination
                    simple
                    size="small"
                    current={versionPage}
                    total={versionTotal}
                    pageSize={VERSION_PAGE_SIZE}
                    disabled={busy}
                    onChange={setVersionPage}
                  />
                </div>
              )}
            </aside>

            <main className="work-survey-detail__content">
              {loadingDetail ? (
                <div className="work-survey-detail__loading">
                  <Skeleton active paragraph={{ rows: 8 }} />
                </div>
              ) : detailError ? (
                <Alert
                  type="error"
                  showIcon
                  title="Unable to load version"
                  description={detailError}
                  action={
                    <Button
                      size="small"
                      onClick={() =>
                        setDetailRefreshKey((previous) => previous + 1)
                      }
                    >
                      Retry
                    </Button>
                  }
                />
              ) : !selectedVersion ? (
                <div className="work-survey-detail__empty">
                  <div className="work-survey-detail__empty-icon">
                    <BranchesOutlined />
                  </div>

                  <h3>
                    {versionTotal === 0
                      ? "No survey versions"
                      : "Select a survey version"}
                  </h3>

                  <p>
                    {versionTotal === 0
                      ? "No survey versions have been created by the contractor."
                      : "Choose a version from the list to view its measurements and evidence."}
                  </p>
                </div>
              ) : (
                <>
                  <section className="work-survey-detail__section">
                    <div className="work-survey-detail__version-heading">
                      <div>
                        <div className="work-survey-detail__version-title">
                          <h3>{`Version ${selectedVersion.version_number}`}</h3>

                          <Tag color={getStatusColor(selectedVersion.status)}>
                            {getStatusLabel(selectedVersion.status)}
                          </Tag>
                        </div>

                        <p>
                          {getVersionTypeLabel(selectedVersion.version_type)}{" "}
                          survey batch
                        </p>
                      </div>

                      <span className="work-survey-detail__readonly">
                        <LockOutlined /> Read Only
                      </span>
                    </div>

                    <div className="work-survey-detail__version-metadata">
                      <span>
                        <ClockCircleOutlined />
                        Submitted:{" "}
                        {formatDate(selectedVersion.submitted_at, true)}
                      </span>

                      <span>
                        <CheckOutlined />
                        Approved:{" "}
                        {formatDate(selectedVersion.approved_at, true)}
                      </span>
                    </div>

                    <div className="work-survey-detail__remarks">
                      <div className="work-survey-detail__remarks-readonly">
                        <FileTextOutlined />

                        <div>
                          <strong>Remarks</strong>

                          <p>
                            {selectedVersion.remarks || "No remarks provided."}
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="work-survey-detail__section">
                    <div className="work-survey-detail__section-heading">
                      <div>
                        <h4>
                          Survey Items
                          <span className="work-survey-detail__count">
                            {items.length}
                          </span>
                        </h4>

                        <p>Recorded measurements for this survey version.</p>
                      </div>
                    </div>

                    <Table
                      size="small"
                      rowKey="key"
                      columns={columns}
                      dataSource={items}
                      loading={loadingScope || loadingDetail}
                      pagination={false}
                      scroll={{ x: 1080 }}
                      className="work-survey-detail__table"
                      locale={{
                        emptyText: "No survey items available.",
                      }}
                    />

                    <div className="work-survey-detail__table-note">
                      <InfoCircleOutlined />

                      <span>
                        Reference quantities are loaded from the current
                        contract work scope. Surveyed quantities belong to this
                        version.
                      </span>
                    </div>
                  </section>

                  <section className="work-survey-detail__section">
                    <div className="work-survey-detail__section-heading">
                      <div>
                        <h4>
                          Supporting Evidence
                          <span className="work-survey-detail__count">
                            {evidenceItems.length}
                          </span>
                        </h4>

                        <p>
                          Survey reports, photographs and supporting documents.
                        </p>
                      </div>
                    </div>

                    {evidenceItems.length === 0 ? (
                      <div className="work-survey-detail__evidence-empty">
                        <CloudUploadOutlined />

                        <strong>No evidence attached</strong>

                        <span>
                          No supporting documents were attached to this version.
                        </span>
                      </div>
                    ) : (
                      <div className="work-survey-detail__evidence-list">
                        {evidenceItems.map((evidence, index) => (
                          <div
                            key={evidence.id || evidence.client_id || index}
                            className="work-survey-detail__evidence-item"
                          >
                            <div
                              className={`work-survey-detail__evidence-icon ${
                                evidence.file_type === "pdf"
                                  ? "work-survey-detail__evidence-icon--pdf"
                                  : ""
                              }`}
                            >
                              {evidence.file_type === "pdf" ? (
                                <FilePdfOutlined />
                              ) : (
                                <FileImageOutlined />
                              )}
                            </div>

                            <div className="work-survey-detail__evidence-info">
                              <strong title={evidence.filename}>
                                {evidence.filename}
                              </strong>

                              <span>
                                {evidence.file_type === "pdf"
                                  ? "PDF Document"
                                  : `${evidence.file_type.toUpperCase()} Image`}

                                {evidence.size
                                  ? ` • ${(evidence.size / 1024 / 1024).toFixed(
                                      2,
                                    )} MB`
                                  : ""}
                              </span>
                            </div>

                            <div className="work-survey-detail__evidence-actions">
                              <Tooltip title="Preview">
                                <Button
                                  type="text"
                                  icon={<EyeOutlined />}
                                  onClick={() =>
                                    handlePreviewEvidence(evidence)
                                  }
                                />
                              </Tooltip>

                              <Tooltip title="Download">
                                <Button
                                  type="text"
                                  icon={<DownloadOutlined />}
                                  onClick={() =>
                                    handleDownloadEvidence(evidence)
                                  }
                                />
                              </Tooltip>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}
            </main>
          </div>

          <div className="work-survey-detail__footer">
            <div className="work-survey-detail__footer-info">
              {selectedVersion && (
                <>
                  <InfoCircleOutlined />
                  <span>
                    {canReview
                      ? "This version is awaiting your decision."
                      : "This survey version is read only."}
                  </span>
                </>
              )}
            </div>

            <div className="work-survey-detail__footer-actions">
              <Button
                onClick={handleClose}
                disabled={busy}
                className="work-survey-detail__close-button"
              >
                Close
              </Button>

              {canReview && (
                <>
                  <Button
                    danger
                    icon={<CloseOutlined />}
                    loading={reviewAction === "reject"}
                    disabled={busy}
                    onClick={() => handleReview("reject")}
                  >
                    Reject
                  </Button>
                  <Button
                    type="primary"
                    icon={<CheckOutlined />}
                    loading={reviewAction === "approve"}
                    disabled={busy}
                    onClick={() => handleReview("approve")}
                    className="work-survey-detail__primary-button"
                  >
                    Approve
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={previewOpen}
        width={900}
        centered
        destroyOnHidden
        onCancel={handleClosePreview}
        title={preview?.filename || "Evidence Preview"}
        rootClassName="work-survey-evidence-preview"
        footer={<Button onClick={handleClosePreview}>Close</Button>}
      >
        {preview?.file_type === "pdf" ? (
          <iframe
            src={preview.url}
            title={preview.filename}
            className="work-survey-evidence-preview__pdf"
          />
        ) : preview ? (
          <div className="work-survey-evidence-preview__image">
            <Image src={preview.url} alt={preview.filename} />
          </div>
        ) : null}
      </Modal>
    </>
  );
};
