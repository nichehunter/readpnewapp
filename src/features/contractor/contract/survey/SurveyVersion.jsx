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
  InputNumber,
  Modal,
  Pagination,
  Skeleton,
  Table,
  Tag,
  Tooltip,
  Upload,
} from "antd";

import {
  AimOutlined,
  CalendarOutlined,
  CheckOutlined,
  ClockCircleOutlined,
  CloudUploadOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EnvironmentOutlined,
  EyeOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  BranchesOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SendOutlined,
} from "@ant-design/icons";

import { useFormik } from "formik";
import * as Yup from "yup";
import dayjs from "dayjs";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import {
  loadWorkSurveyVersion,
  loadWorkSurveyVersionData,
  createWorkSurveyVersion,
  updateWorkSurveyVersion,
} from "@/services/executionService";

import { loadContractWorkScopes } from "@/services/contractorService";

import { toSmartTitleCase, toUpperCase } from "@/utils/char";

import "@/styles/contractor/worksurveydetailmodal.scss";

const { TextArea } = Input;

const VERSION_PAGE_SIZE = 8;
const BLOCKING_STATUSES = ["draft", "submitted", "returned"];
const EDITABLE_STATUSES = ["draft", "returned"];

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const FILE_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpeg",
  "image/png": "png",
};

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

const getInitialValues = () => ({
  version_type: "addition",
  replaces_version: null,
  remarks: "",
  items: [],
  evidence: [],
});

const quantitySchema = Yup.string()
  .required("Enter surveyed quantity.")
  .matches(
    /^\d{1,15}(\.\d{1,3})?$/,
    "Enter a positive or zero quantity with up to 3 decimal places.",
  );

const validationSchema = Yup.object({
  version_type: Yup.string()
    .oneOf(["addition", "correction"])
    .required("Select version type."),

  replaces_version: Yup.mixed()
    .nullable()
    .when("version_type", {
      is: "correction",
      then: (schema) => schema.required("Select the version to correct."),
      otherwise: (schema) => schema.notRequired(),
    }),

  remarks: Yup.string().nullable(),

  items: Yup.array()
    .of(
      Yup.object({
        source_type: Yup.string().oneOf(["milestone", "activity"]).required(),

        source_id: Yup.mixed().required(),

        unit_snapshot: Yup.string().max(
          30,
          "Unit cannot exceed 30 characters.",
        ),

        surveyed_quantity: quantitySchema,

        description: Yup.string().nullable(),
      }),
    )
    .min(1, "At least one survey item is required.")
    .required(),

  evidence: Yup.array().of(
    Yup.object({
      filename: Yup.string().max(255).required(),

      file_type: Yup.string().oneOf(["pdf", "jpeg", "png"]).required(),

      document: Yup.string().required(),
    }),
  ),
});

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

const readFileAsBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);

    reader.onerror = () => {
      reject(new Error("Unable to read the selected file."));
    };

    reader.readAsDataURL(file);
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

  const [mode, setMode] = useState("view");

  const [refreshKey, setRefreshKey] = useState(0);

  const [detailRefreshKey, setDetailRefreshKey] = useState(0);

  const [scopeRefreshKey, setScopeRefreshKey] = useState(0);

  const [savingAction, setSavingAction] = useState(null);

  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const [preview, setPreview] = useState(null);

  const [previewOpen, setPreviewOpen] = useState(false);

  const isCreating = mode === "create";

  const [versionState, setVersionState] = useState(null);
  const [versionStateError, setVersionStateError] = useState(null);
  const stateReady =
    versionState?.surveyId === surveyId &&
    versionState?.refreshKey === refreshKey;
  const approvedVersion = stateReady ? versionState.approved : null;
  const blockingVersion = stateReady ? versionState.blocking : null;
  const isFirstVersion = stateReady && !versionState.latest;
  const canCreateVersion =
    stateReady &&
    !versionStateError &&
    !blockingVersion &&
    (isFirstVersion || !!approvedVersion);
  const isReturned = selectedVersion?.status === "returned";
  const isEditable =
    isCreating ||
    (mode === "view" && EDITABLE_STATUSES.includes(selectedVersion?.status));

  const formik = useFormik({
    initialValues: getInitialValues(),

    validationSchema,

    onSubmit: async (values, { setSubmitting }) => {
      if (!isEditable || !surveyId) {
        setSubmitting(false);
        return;
      }

      if (isCreating && !canCreateVersion) {
        showError("Error", "Another version cannot be created at this time.");
        setSubmitting(false);
        setSavingAction(null);
        return;
      }
      const targetStatus =
        savingAction === "submitted"
          ? "submitted"
          : isReturned
            ? "returned"
            : "draft";

      const payload = {
        ...(isCreating ? { survey: surveyId } : {}),

        status: targetStatus,

        remarks: values.remarks?.trim() || null,

        items: values.items.map((item) => ({
          location_milestone:
            item.source_type === "milestone" ? item.source_id : null,

          location_activity:
            item.source_type === "activity" ? item.source_id : null,

          surveyed_quantity: item.surveyed_quantity,

          unit_snapshot: item.unit_snapshot || "",

          description: item.description?.trim() || null,
        })),

        evidence: values.evidence.map((item) => ({
          filename: item.filename,

          file_type: item.file_type,

          document: item.document,
        })),
      };

      showLoading({
        title:
          targetStatus === "submitted"
            ? "Submitting Survey Version"
            : "Saving Survey Version",

        description: "Please wait while we save your survey measurements.",
      });

      try {
        const response = isCreating
          ? await createWorkSurveyVersion(payload)
          : await updateWorkSurveyVersion(selectedVersionId, payload);

        showSuccess(
          targetStatus === "submitted" ? "Version Submitted" : "Changes Saved",

          targetStatus === "submitted"
            ? "The survey version has been submitted successfully."
            : "The survey version has been saved successfully.",
        );

        setMode("view");

        setSelectedVersion(null);

        setSelectedVersionId(response?.id || selectedVersionId);

        setVersionPage(1);

        setRefreshKey((previous) => previous + 1);

        setDetailRefreshKey((previous) => previous + 1);

        onSuccess?.(response);
      } catch (error) {
        showError(
          "Error",
          getErrorMessage(error, "Unable to save survey version."),
        );
      } finally {
        hideLoading();

        setSubmitting(false);

        setSavingAction(null);
      }
    },
  });

  const { resetForm } = formik;

  const busy = formik.isSubmitting || uploadingEvidence;

  useEffect(() => {
    if (!open) return;

    setVersionState(null);
    setVersionStateError(null);
    setVersions([]);

    setVersionTotal(0);

    setVersionPage(1);

    setSelectedVersion(null);

    setSelectedVersionId(null);

    setScope(null);

    setScopeItems([]);

    setMode("view");

    setVersionError(null);

    setDetailError(null);

    setScopeError(null);

    resetForm({
      values: getInitialValues(),
    });
  }, [open, surveyId, resetForm]);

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
    if (!open || !selectedVersionId || mode === "create") {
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
  }, [open, selectedVersionId, mode, detailRefreshKey]);

  useEffect(() => {
    if (!selectedVersion || mode !== "view") {
      return;
    }

    resetForm({
      values: {
        version_type: selectedVersion.version_type || "addition",

        replaces_version: selectedVersion.replaces_version || null,

        remarks: selectedVersion.remarks || "",

        items: buildVersionItems(selectedVersion, scopeItems),

        evidence: selectedVersion.evidence || [],
      },
    });
  }, [selectedVersion, mode, scopeItems, resetForm]);

  useEffect(() => {
    return () => {
      if (preview?.isBlob && preview?.url) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [preview]);

  useEffect(() => {
    if (!open || !surveyId) return;
    let cancelled = false;
    setVersionState(null);
    setVersionStateError(null);
    const fetchState = async () => {
      try {
        let offset = 0;
        let latest = null;
        let approved = null;
        let blocking = null;
        while (true) {
          const response = await loadWorkSurveyVersion({
            surveyId,
            limit: VERSION_PAGE_SIZE,
            offset,
            ordering: "-version_number",
          });
          if (cancelled) return;
          const records = Array.isArray(response)
            ? response
            : response?.results;
          if (!Array.isArray(records))
            throw new Error("Invalid version response.");
          latest ||= records[0] || null;
          approved ||= records.find((v) => v.status === "approved") || null;
          blocking ||=
            records.find((v) => BLOCKING_STATUSES.includes(v.status)) || null;
          offset += records.length;
          if (
            Array.isArray(response) ||
            !records.length ||
            offset >= Number(response.count ?? offset)
          )
            break;
        }
        setVersionState({ surveyId, refreshKey, latest, approved, blocking });
      } catch (error) {
        if (!cancelled)
          setVersionStateError(
            getErrorMessage(error, "Unable to verify survey version status."),
          );
      }
    };
    fetchState();
    return () => {
      cancelled = true;
    };
  }, [open, surveyId, refreshKey]);

  const confirmDiscard = (callback) => {
    if (!formik.dirty || !isEditable) {
      callback();
      return;
    }

    modal.confirm({
      title: "Discard unsaved changes?",

      content: "Your unsaved survey measurements and evidence will be lost.",

      okText: "Discard",

      cancelText: "Continue Editing",

      okButtonProps: {
        danger: true,
      },

      onOk: callback,
    });
  };

  const handleSelectVersion = (version) => {
    if (busy) return;

    if (selectedVersionId === version.id && mode === "view") {
      return;
    }

    confirmDiscard(() => {
      setMode("view");

      setSelectedVersion(null);

      setSelectedVersionId(version.id);

      resetForm({
        values: getInitialValues(),
      });
    });
  };

  const handleAddVersion = () => {
    if (
      busy ||
      isCreating ||
      loadingScope ||
      loadingDetail ||
      !canCreateVersion
    )
      return;
    if (!scopeItems.length) {
      showError(
        "Error",
        "No work scope items are available for this location.",
      );
      return;
    }
    confirmDiscard(async () => {
      setLoadingDetail(true);
      try {
        let values = {
          ...getInitialValues(),
          items: scopeItems.map((item) => ({
            ...item,
            surveyed_quantity: "",
            description: "",
          })),
        };
        if (!isFirstVersion) {
          const response = await loadWorkSurveyVersionData(approvedVersion.id);
          if (response.status !== "approved")
            throw new Error("The previous version is no longer approved.");
          const previousItems = buildVersionItems(response, scopeItems);
          const previousMap = new Map(
            previousItems.map((item) => [item.key, item]),
          );
          values = {
            ...values,
            version_type: "correction",
            replaces_version: response.id,
            items: scopeItems.map((item) => ({
              ...item,
              surveyed_quantity:
                previousMap.get(item.key)?.surveyed_quantity ?? "",
              description: previousMap.get(item.key)?.description ?? "",
            })),
            evidence: (response.evidence || []).map(
              ({ filename, file_type, document }) => ({
                filename,
                file_type,
                document,
                client_id: crypto.randomUUID(),
              }),
            ),
          };
        }
        setDetailError(null);
        setMode("create");
        setSelectedVersion(null);
        setSelectedVersionId(null);
        resetForm({ values });
      } catch (error) {
        showError(
          "Error",
          getErrorMessage(error, "Unable to prepare survey version."),
        );
      } finally {
        setLoadingDetail(false);
      }
    });
  };

  const handleQuantityChange = (index, value) => {
    if (!isEditable || busy) return;

    formik.setFieldValue(
      `items[${index}].surveyed_quantity`,

      value === null || value === undefined ? "" : String(value),
    );
  };

  const handleUploadEvidence = async (file) => {
    if (!isEditable || busy) {
      return Upload.LIST_IGNORE;
    }

    const fileType = FILE_TYPES[file.type];

    if (!fileType) {
      showError("Invalid File", "Only PDF, JPEG and PNG files are allowed.");

      return Upload.LIST_IGNORE;
    }

    if (file.size > MAX_FILE_SIZE) {
      showError("File Too Large", "Evidence files cannot exceed 10 MB.");

      return Upload.LIST_IGNORE;
    }

    if (file.name.length > 255) {
      showError("Invalid Filename", "Filename cannot exceed 255 characters.");

      return Upload.LIST_IGNORE;
    }

    setUploadingEvidence(true);

    try {
      const document = await readFileAsBase64(file);

      const evidence = {
        client_id: crypto.randomUUID(),

        filename: file.name,

        file_type: fileType,

        document,

        size: file.size,
      };

      await formik.setFieldValue("evidence", (previous) => [
        ...previous,
        evidence,
      ]);
    } catch (error) {
      showError("Error", getErrorMessage(error, "Unable to upload evidence."));
    } finally {
      setUploadingEvidence(false);
    }

    return Upload.LIST_IGNORE;
  };

  const handleRemoveEvidence = (index) => {
    if (!isEditable || busy) return;

    formik.setFieldValue(
      "evidence",
      formik.values.evidence.filter((_, itemIndex) => itemIndex !== index),
    );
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

  const handleSave = async (status) => {
    if (
      !isEditable ||
      busy ||
      loadingDetail ||
      loadingScope ||
      (isCreating && !canCreateVersion)
    ) {
      return;
    }

    const errors = await formik.validateForm();

    if (Object.keys(errors).length) {
      await formik.setTouched({
        version_type: true,

        replaces_version: true,

        remarks: true,

        items: formik.values.items.map(() => ({
          surveyed_quantity: true,
        })),
      });

      showError(
        "Validation Error",
        "Please complete all required survey measurements.",
      );

      return;
    }

    const submit = () => {
      setSavingAction(status);
    };

    if (status === "submitted") {
      modal.confirm({
        title: isReturned
          ? "Resubmit Survey Version?"
          : "Submit Survey Version?",

        content:
          "Once submitted, this version cannot be edited unless it is returned.",

        okText: isReturned ? "Resubmit Version" : "Submit Version",

        cancelText: "Cancel",

        onOk: submit,
      });

      return;
    }

    submit();
  };

  useEffect(() => {
    if (savingAction) {
      formik.submitForm();
    }
    // Submit only when an explicit action is selected.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savingAction]);

  const handleClose = () => {
    if (busy) return;

    confirmDiscard(() => {
      handleClosePreview();

      resetForm({
        values: getInitialValues(),
      });

      onClose?.();
    });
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
      title: (
        <span className="work-survey-detail__quantity-heading">
          Surveyed Qty
          {isEditable && <span> *</span>}
        </span>
      ),

      key: "surveyed_quantity",

      width: 145,

      align: "right",

      render: (_, record, index) => {
        const error =
          formik.touched.items?.[index]?.surveyed_quantity &&
          formik.errors.items?.[index]?.surveyed_quantity;

        if (!isEditable) {
          return (
            <strong className="work-survey-detail__quantity-value">
              {formatQuantity(record.surveyed_quantity)}
            </strong>
          );
        }

        return (
          <div className="work-survey-detail__quantity-control">
            <InputNumber
              stringMode
              min={0}
              precision={3}
              controls={false}
              placeholder="0.000"
              autoComplete="off"
              disabled={busy || loadingDetail || loadingScope}
              value={
                record.surveyed_quantity === ""
                  ? null
                  : record.surveyed_quantity
              }
              onChange={(value) => handleQuantityChange(index, value)}
              onBlur={() =>
                formik.setFieldTouched(
                  `items[${index}].surveyed_quantity`,
                  true,
                )
              }
              status={error ? "error" : undefined}
              aria-label={`Surveyed quantity for ${record.name}`}
              style={{ width: "100%" }}
            />

            {error && (
              <small className="work-survey-detail__error">{error}</small>
            )}
          </div>
        );
      },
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
                Manage survey versions, measurements and supporting evidence.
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

            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAddVersion}
              disabled={
                busy ||
                isCreating ||
                !canCreateVersion ||
                loadingDetail ||
                loadingScope ||
                loadingVersions ||
                !!versionError ||
                !!scopeError ||
                !scopeItems.length
              }
              className="work-survey-detail__primary-button"
            >
              {isFirstVersion ? "Add Version" : "Create Correction"}
            </Button>
          </div>
          {(blockingVersion || versionStateError) && (
            <div className="work-survey-detail__alert">
              <Alert
                showIcon
                type={versionStateError ? "error" : "info"}
                title={
                  versionStateError ||
                  `Version ${blockingVersion.version_number} is ${getStatusLabel(blockingVersion.status)}. Another version cannot be created.`
                }
                action={
                  versionStateError ? (
                    <Button
                      size="small"
                      onClick={() => setRefreshKey((v) => v + 1)}
                    >
                      Retry
                    </Button>
                  ) : undefined
                }
              />
            </div>
          )}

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
                {isCreating && (
                  <div className="work-survey-detail__new-version">
                    <PlusOutlined />

                    <div>
                      <strong>New Version</strong>

                      <span>Not saved yet</span>
                    </div>

                    <Tag color="gold">Draft</Tag>
                  </div>
                )}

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
                ) : versions.length === 0 && !isCreating ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No versions yet"
                  />
                ) : (
                  versions.map((version) => (
                    <VersionCard
                      key={version.id}
                      version={version}
                      selected={!isCreating && selectedVersionId === version.id}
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
              {loadingDetail && !isCreating ? (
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
              ) : !selectedVersion && !isCreating ? (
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
                      ? "Create the first survey version to register measurements for this location."
                      : "Choose a version from the list to view its measurements and evidence."}
                  </p>

                  {versionTotal === 0 && (
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      loading={loadingScope}
                      disabled={
                        !canCreateVersion ||
                        loadingVersions ||
                        !!versionError ||
                        !!scopeError ||
                        !scopeItems.length
                      }
                      onClick={handleAddVersion}
                      className="work-survey-detail__primary-button"
                    >
                      Create First Version
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <section className="work-survey-detail__section">
                    <div className="work-survey-detail__version-heading">
                      <div>
                        <div className="work-survey-detail__version-title">
                          <h3>
                            {isCreating
                              ? "New Survey Version"
                              : `Version ${selectedVersion.version_number}`}
                          </h3>

                          <Tag
                            color={getStatusColor(
                              isCreating ? "draft" : selectedVersion.status,
                            )}
                          >
                            {isCreating
                              ? "Draft"
                              : getStatusLabel(selectedVersion.status)}
                          </Tag>
                        </div>

                        <p>
                          {getVersionTypeLabel(formik.values.version_type)}{" "}
                          survey batch
                        </p>
                      </div>

                      {!isEditable && (
                        <span className="work-survey-detail__readonly">
                          <LockOutlined />
                          Read Only
                        </span>
                      )}
                    </div>

                    {!isCreating && (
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
                    )}

                    {isCreating && (
                      <div className="work-survey-detail__form-grid">
                        <div className="work-survey-detail__form-item">
                          <label>Version Type</label>
                          <Input
                            readOnly
                            value={
                              formik.values.version_type === "correction"
                                ? "Correction of Approved Version"
                                : "Initial Survey"
                            }
                          />
                        </div>
                        {formik.values.version_type === "correction" && (
                          <div className="work-survey-detail__form-item">
                            <label>Replacing Version</label>
                            <Input
                              readOnly
                              value={`Version ${approvedVersion?.version_number ?? "—"}`}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="work-survey-detail__remarks">
                      {isEditable ? (
                        <div className="work-survey-detail__form-item">
                          <label>
                            Remarks
                            <small>(Optional)</small>
                          </label>

                          <TextArea
                            name="remarks"
                            rows={2}
                            autoComplete="off"
                            placeholder="Enter survey version remarks..."
                            value={formik.values.remarks}
                            onChange={formik.handleChange}
                            onBlur={formik.handleBlur}
                            disabled={busy}
                          />
                        </div>
                      ) : (
                        <div className="work-survey-detail__remarks-readonly">
                          <FileTextOutlined />

                          <div>
                            <strong>Remarks</strong>

                            <p>
                              {formik.values.remarks || "No remarks provided."}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="work-survey-detail__section">
                    <div className="work-survey-detail__section-heading">
                      <div>
                        <h4>
                          Survey Items
                          <span className="work-survey-detail__count">
                            {formik.values.items.length}
                          </span>
                        </h4>

                        <p>
                          {isEditable
                            ? "Enter the actual surveyed quantity for each work item."
                            : "Recorded measurements for this survey version."}
                        </p>
                      </div>
                    </div>

                    {isEditable && (
                      <div className="work-survey-detail__information">
                        <InfoCircleOutlined />

                        <span>
                          Enter measured quantities using the specified unit.
                          Survey quantities may differ from planned and BOQ
                          quantities.
                        </span>
                      </div>
                    )}

                    <Table
                      size="small"
                      rowKey="key"
                      columns={columns}
                      dataSource={formik.values.items}
                      loading={loadingScope || loadingDetail}
                      pagination={false}
                      scroll={{ x: 1080 }}
                      className="work-survey-detail__table"
                      locale={{
                        emptyText: "No survey items available.",
                      }}
                    />

                    {typeof formik.errors.items === "string" && (
                      <small className="work-survey-detail__error">
                        {formik.errors.items}
                      </small>
                    )}

                    {!isCreating && (
                      <div className="work-survey-detail__table-note">
                        <InfoCircleOutlined />

                        <span>
                          Reference quantities are loaded from the current
                          contract work scope. Surveyed quantities belong to
                          this version.
                        </span>
                      </div>
                    )}
                  </section>

                  <section className="work-survey-detail__section">
                    <div className="work-survey-detail__section-heading">
                      <div>
                        <h4>
                          Supporting Evidence
                          <span className="work-survey-detail__count">
                            {formik.values.evidence.length}
                          </span>
                        </h4>

                        <p>
                          Survey reports, photographs and supporting documents.
                        </p>
                      </div>

                      {isEditable && (
                        <Upload
                          accept=".pdf,.jpg,.jpeg,.png"
                          multiple={false}
                          showUploadList={false}
                          beforeUpload={handleUploadEvidence}
                          disabled={busy}
                        >
                          <Button
                            icon={<CloudUploadOutlined />}
                            loading={uploadingEvidence}
                            disabled={busy}
                            className="work-survey-detail__upload-button"
                          >
                            Add Evidence
                          </Button>
                        </Upload>
                      )}
                    </div>

                    {formik.values.evidence.length === 0 ? (
                      <div className="work-survey-detail__evidence-empty">
                        <CloudUploadOutlined />

                        <strong>No evidence attached</strong>

                        <span>
                          {isEditable
                            ? "Upload PDF, JPEG or PNG files up to 10 MB."
                            : "No supporting documents were attached to this version."}
                        </span>
                      </div>
                    ) : (
                      <div className="work-survey-detail__evidence-list">
                        {formik.values.evidence.map((evidence, index) => (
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

                              {isEditable && (
                                <Tooltip title="Remove">
                                  <Button
                                    type="text"
                                    danger
                                    disabled={busy}
                                    icon={<DeleteOutlined />}
                                    onClick={() => handleRemoveEvidence(index)}
                                  />
                                </Tooltip>
                              )}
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
              {isEditable ? (
                <>
                  <InfoCircleOutlined />

                  <span>
                    {formik.dirty
                      ? "You have unsaved changes."
                      : isReturned
                        ? "Update the returned version and resubmit."
                        : "Draft versions can be edited before submission."}
                  </span>
                </>
              ) : selectedVersion ? (
                <>
                  <LockOutlined />

                  <span>This survey version is read only.</span>
                </>
              ) : null}
            </div>

            <div className="work-survey-detail__footer-actions">
              <Button
                onClick={handleClose}
                disabled={busy}
                className="work-survey-detail__close-button"
              >
                Close
              </Button>

              {isEditable && (
                <>
                  <Button
                    icon={<SaveOutlined />}
                    loading={formik.isSubmitting && savingAction === "draft"}
                    disabled={
                      busy ||
                      loadingDetail ||
                      loadingScope ||
                      !!scopeError ||
                      !formik.values.items.length
                    }
                    onClick={() => handleSave("draft")}
                    className="work-survey-detail__draft-button"
                  >
                    {isReturned ? "Save Changes" : "Save Draft"}
                  </Button>

                  <Button
                    type="primary"
                    icon={<SendOutlined />}
                    loading={
                      formik.isSubmitting && savingAction === "submitted"
                    }
                    disabled={
                      busy ||
                      loadingDetail ||
                      loadingScope ||
                      !!scopeError ||
                      !formik.values.items.length
                    }
                    onClick={() => handleSave("submitted")}
                    className="work-survey-detail__primary-button"
                  >
                    {isReturned ? "Resubmit Version" : "Submit Version"}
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
