/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @next/next/no-img-element */
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Empty,
  Form,
  Input,
  Modal,
  Progress,
  Row,
  Select,
  Skeleton,
  Space,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Upload,
} from "antd";

import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FileDoneOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  UploadOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";
import useNotification from "@/hooks/useNotification";
import { useGlobalLoading } from "@/providers/LoadingProvider";

import {
  loadProjectClosureSummary,
  initiateProjectClosure,
  updateProjectClosure,
  loadProjectClosureAssessments,
  updateProjectClosureAssessment,
  loadProjectClosureDocuments,
  createProjectClosureDocument,
  loadProjectClosureDocumentDetail,
  deleteProjectClosureDocument,
} from "@/services/clouserService";

import "@/styles/digital/project/projectclosure.scss";

const { TextArea } = Input;

const STATUS_CONFIG = {
  draft: {
    label: "Draft",
    color: "default",
  },
  submitted: {
    label: "Submitted",
    color: "processing",
  },
  returned: {
    label: "Returned",
    color: "orange",
  },
  approved: {
    label: "Approved",
    color: "success",
  },
  rejected: {
    label: "Rejected",
    color: "error",
  },
  cancelled: {
    label: "Cancelled",
    color: "default",
  },
};

const RESULT_CONFIG = {
  pending: {
    label: "Pending",
    color: "orange",
    icon: <ClockCircleOutlined />,
  },
  passed: {
    label: "Passed",
    color: "success",
    icon: <CheckCircleOutlined />,
  },
  failed: {
    label: "Failed",
    color: "error",
    icon: <CloseCircleOutlined />,
  },
  not_applicable: {
    label: "Not Applicable",
    color: "default",
    icon: <InfoCircleOutlined />,
  },
};

const CATEGORY_OPTIONS = [
  { value: "planning", label: "Planning" },
  { value: "funding", label: "Funding" },
  { value: "procurement", label: "Procurement" },
  { value: "execution", label: "Execution" },
  { value: "quality", label: "Quality & Inspection" },
  { value: "finance", label: "Finance" },
  { value: "assets", label: "Assets" },
  { value: "handover", label: "Handover" },
  { value: "administration", label: "Administration" },
];

const DOCUMENT_TYPE_OPTIONS = [
  {
    value: "completion_certificate",
    label: "Completion Certificate",
  },
  {
    value: "handover_certificate",
    label: "Handover Certificate",
  },
  {
    value: "commissioning_certificate",
    label: "Commissioning Certificate",
  },
  {
    value: "final_account",
    label: "Final Account",
  },
  {
    value: "financial_clearance",
    label: "Financial Clearance",
  },
  {
    value: "as_built_drawing",
    label: "As-Built Drawing",
  },
  {
    value: "asset_register",
    label: "Asset Register",
  },
  {
    value: "defects_clearance",
    label: "Defects Clearance",
  },
  {
    value: "funding_clearance",
    label: "Funding Clearance",
  },
  {
    value: "final_report",
    label: "Final Completion Report",
  },
  {
    value: "other",
    label: "Other",
  },
];

const EMPTY_STATISTICS = {
  total: 0,
  passed: 0,
  failed: 0,
  pending: 0,
  not_applicable: 0,
  mandatory: 0,
  mandatory_passed: 0,
  mandatory_outstanding: 0,
  percentage: 0,
  mandatory_checks_passed: false,
};

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

const ALLOWED_DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png"];

function formatDate(value) {
  return value ? dayjs(value).format("DD MMM YYYY") : "—";
}

function formatDateTime(value) {
  return value ? dayjs(value).format("DD MMM YYYY, HH:mm") : "—";
}

function getErrorMessage(error, fallback) {
  const data = error?.response?.data;

  if (typeof data === "string") {
    return /<\/?(?:html|body|head|!doctype)\b/i.test(data) ? fallback : data;
  }

  if (typeof data?.error === "string") {
    return data.error;
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (data && typeof data === "object") {
    const errors = Object.values(data)
      .flat(Infinity)
      .filter((item) => typeof item === "string");

    if (errors.length) {
      return errors.join(" ");
    }
  }

  return fallback;
}

function normalizeList(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);

    reader.readAsDataURL(file);
  });
}

function documentToBlob(value) {
  if (!value || typeof value !== "string") {
    throw new Error("Document content is unavailable.");
  }

  const match = value.match(/^data:([^;,]+);base64,([\s\S]+)$/);

  const mimeType = match?.[1] || "application/pdf";
  const encoded = match?.[2] || value;

  if (!ALLOWED_DOCUMENT_TYPES.includes(mimeType)) {
    throw new Error("Unsupported document format.");
  }

  const decoded = atob(encoded.replace(/\s/g, ""));
  const bytes = new Uint8Array(decoded.length);

  for (let index = 0; index < decoded.length; index++) {
    bytes[index] = decoded.charCodeAt(index);
  }

  return new Blob([bytes], {
    type: mimeType,
  });
}

function StatusTag({ status }) {
  const config = STATUS_CONFIG[status] || {
    label: status || "Unknown",
    color: "default",
  };

  return (
    <Tag color={config.color} className="closure-status-tag">
      {config.label}
    </Tag>
  );
}

function ResultTag({ result }) {
  const config = RESULT_CONFIG[result] || {
    label: result || "Unknown",
    color: "default",
  };

  return (
    <Tag color={config.color} icon={config.icon} className="closure-status-tag">
      {config.label}
    </Tag>
  );
}

function SummaryCard({ title, value, description, icon, variant }) {
  return (
    <div className={`closure-summary-card ${variant || ""}`}>
      <div className="closure-summary-card-top">
        <span className="closure-summary-label">{title}</span>

        <span className="closure-summary-icon">{icon}</span>
      </div>

      <div className="closure-summary-value">{value}</div>

      <div className="closure-summary-description">{description}</div>
    </div>
  );
}

export const ProjectClosureTab = ({ projectId }) => {
  const { modal } = App.useApp();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [reportForm] = Form.useForm();
  const [assessmentForm] = Form.useForm();
  const [documentForm] = Form.useForm();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [initiating, setInitiating] = useState(false);
  const [savingReport, setSavingReport] = useState(false);

  const [summary, setSummary] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [documents, setDocuments] = useState([]);

  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("assessments");

  const [categoryFilter, setCategoryFilter] = useState();
  const [resultFilter, setResultFilter] = useState();
  const [methodFilter, setMethodFilter] = useState();
  const [search, setSearch] = useState("");

  const [assessmentModalOpen, setAssessmentModalOpen] = useState(false);

  const [selectedAssessment, setSelectedAssessment] = useState(null);

  const [savingAssessment, setSavingAssessment] = useState(false);

  const [documentModalOpen, setDocumentModalOpen] = useState(false);
  const [documentAssessmentId, setDocumentAssessmentId] = useState(null);

  const [savingDocument, setSavingDocument] = useState(false);

  const [documentFile, setDocumentFile] = useState(null);
  const [documentBase64, setDocumentBase64] = useState("");
  const [readingDocument, setReadingDocument] = useState(false);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewDocument, setPreviewDocument] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewMimeType, setPreviewMimeType] = useState(null);

  const [downloadingId, setDownloadingId] = useState(null);

  const project = summary?.project;
  const closure = summary?.closure;
  const closureId = closure?.id;

  const statistics = closure?.assessment_summary || EMPTY_STATISTICS;

  const isEditable = ["draft", "returned"].includes(closure?.status);

  const canInitiate = Boolean(summary?.can_initiate) && !closureId;

  const assessmentResult = Form.useWatch("result", assessmentForm);

  const selectedAssessmentHasEvidence = documents.some(
    (item) => item.assessment === selectedAssessment?.id,
  );

  const loadData = useCallback(async () => {
    if (!projectId) {
      setSummary(null);
      setAssessments([]);
      setDocuments([]);
      setLoading(false);
      return;
    }

    setError(null);

    try {
      const response = await loadProjectClosureSummary(projectId);

      setSummary(response);

      const currentClosureId = response?.closure?.id;

      if (!currentClosureId) {
        setAssessments([]);
        setDocuments([]);
        return;
      }

      const [assessmentResponse, documentResponse] = await Promise.all([
        loadProjectClosureAssessments(currentClosureId),
        loadProjectClosureDocuments(currentClosureId),
      ]);

      setAssessments(normalizeList(assessmentResponse));
      setDocuments(normalizeList(documentResponse));
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load project closure information."),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    setSummary(null);
    setAssessments([]);
    setDocuments([]);
    setActiveTab("assessments");

    loadData();
  }, [loadData]);

  useEffect(() => {
    if (loading || error || !projectId || !closureId) return;

    reportForm.setFieldsValue({
      completion_date: closure.completion_date
        ? dayjs(closure.completion_date)
        : null,
      summary: closure.summary || "",
      achievements: closure.achievements || "",
      challenges: closure.challenges || "",
      lessons_learned: closure.lessons_learned || "",
      recommendations: closure.recommendations || "",
      remarks: closure.remarks || "",
    });
  }, [closure, closureId, loading, error, projectId, reportForm]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const filteredAssessments = assessments.filter((item) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch =
      !keyword ||
      [
        item.requirement_name,
        item.requirement_code,
        item.requirement_description,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(keyword);

    const matchesCategory = !categoryFilter || item.category === categoryFilter;

    const matchesResult = !resultFilter || item.result === resultFilter;

    const matchesMethod =
      !methodFilter || item.verification_method === methodFilter;

    return matchesSearch && matchesCategory && matchesResult && matchesMethod;
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
  };

  const handleInitiate = () => {
    modal.confirm({
      title: "Initiate Project Closure",
      icon: <FileDoneOutlined />,
      content: (
        <div>
          <p>You are about to initiate the closure process for this project.</p>

          <p>
            The system will create a draft closure record and initialize all
            applicable clearance requirements.
          </p>

          <p>Initiating closure will not mark the project as completed.</p>
        </div>
      ),
      okText: "Initiate Closure",
      cancelText: "Cancel",
      width: 480,

      onOk: async () => {
        setInitiating(true);
        showLoading({
          title: "Initiating Project Closure",
          description: "Please wait while we initialize project closure.",
        });

        try {
          await initiateProjectClosure(projectId, {});

          showSuccess(
            "Project Closure Initiated",
            "Project closure initiated successfully.",
          );

          await loadData();
        } catch (err) {
          showError(
            "Error",
            getErrorMessage(err, "Unable to initiate project closure."),
          );

          throw err;
        } finally {
          hideLoading();
          setInitiating(false);
        }
      },
    });
  };

  const handleSaveReport = async (values) => {
    if (!closureId || !isEditable) return;

    setSavingReport(true);

    showLoading({
      title: "Saving Closure Report",

      description: "Please wait while we save the closure report.",
    });

    try {
      const payload = {
        completion_date: values.completion_date
          ? values.completion_date.format("YYYY-MM-DD")
          : null,

        summary: values.summary?.trim() || null,
        achievements: values.achievements?.trim() || null,
        challenges: values.challenges?.trim() || null,

        lessons_learned: values.lessons_learned?.trim() || null,

        recommendations: values.recommendations?.trim() || null,

        remarks: values.remarks?.trim() || null,
      };

      await updateProjectClosure(closureId, payload);

      showSuccess(
        "Closure Report Saved",
        "Project closure report saved successfully.",
      );

      await loadData();
    } catch (err) {
      showError(
        "Error",
        getErrorMessage(err, "Unable to save the closure report."),
      );
    } finally {
      hideLoading();
      setSavingReport(false);
    }
  };

  useEffect(() => {
    if (
      loading ||
      error ||
      !projectId ||
      !assessmentModalOpen ||
      !selectedAssessment
    )
      return;

    assessmentForm.resetFields();
    assessmentForm.setFieldsValue({
      result:
        selectedAssessment.result === "pending"
          ? undefined
          : selectedAssessment.result,
      remarks: selectedAssessment.remarks || "",
    });
  }, [
    loading,
    error,
    projectId,
    assessmentModalOpen,
    selectedAssessment,
    assessmentForm,
  ]);

  const openAssessmentModal = (record) => {
    setSelectedAssessment(record);
    setAssessmentModalOpen(true);
  };

  const closeAssessmentModal = () => {
    if (savingAssessment) return;

    setAssessmentModalOpen(false);
    setSelectedAssessment(null);
  };

  const handleSaveAssessment = async (values) => {
    if (!selectedAssessment?.id || !isEditable) return;

    setSavingAssessment(true);

    showLoading({
      title: "Saving Assessment",

      description: "Please wait while we update the closure assessment.",
    });

    try {
      await updateProjectClosureAssessment(selectedAssessment.id, {
        result: values.result,
        remarks: values.remarks?.trim() || null,
      });

      showSuccess("Assessment Updated", "Assessment updated successfully.");

      setAssessmentModalOpen(false);
      setSelectedAssessment(null);

      await loadData();
    } catch (err) {
      showError(
        "Error",
        getErrorMessage(err, "Unable to update the assessment."),
      );
    } finally {
      hideLoading();
      setSavingAssessment(false);
    }
  };

  useEffect(() => {
    if (loading || error || !projectId || !documentModalOpen) return;

    documentForm.resetFields();
    documentForm.setFieldsValue({
      assessment: documentAssessmentId || undefined,
      document_date: dayjs(),
    });
  }, [
    loading,
    error,
    projectId,
    documentModalOpen,
    documentAssessmentId,
    documentForm,
  ]);

  const openDocumentModal = (assessmentId = null) => {
    setDocumentAssessmentId(assessmentId);

    setDocumentFile(null);
    setDocumentBase64("");
    setDocumentModalOpen(true);
  };

  const closeDocumentModal = () => {
    if (savingDocument || readingDocument) return;

    setDocumentModalOpen(false);
    setDocumentFile(null);
    setDocumentBase64("");
  };

  const handleBeforeUpload = async (file) => {
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      showError("Error", "Only PDF, JPG and PNG documents are allowed.");

      return Upload.LIST_IGNORE;
    }

    if (file.size > MAX_DOCUMENT_SIZE) {
      showError("Error", "Document size must not exceed 10 MB.");

      return Upload.LIST_IGNORE;
    }

    setReadingDocument(true);

    try {
      const base64 = await fileToBase64(file);

      setDocumentFile(file);
      setDocumentBase64(base64);

      if (!documentForm.getFieldValue("title")) {
        documentForm.setFieldValue("title", file.name.replace(/\.[^.]+$/, ""));
      }
    } catch {
      showError("Error", "Unable to read the selected document.");
    } finally {
      setReadingDocument(false);
    }

    return false;
  };

  const handleSaveDocument = async (values) => {
    if (!closureId || !isEditable) return;

    if (!documentBase64) {
      showError("Error", "Please select a supporting document.");
      return;
    }

    setSavingDocument(true);

    showLoading({
      title: "Uploading Document",

      description: "Please wait while we upload the supporting document.",
    });

    try {
      const payload = {
        assessment: values.assessment || null,
        document_type: values.document_type,
        title: values.title.trim(),

        reference_number: values.reference_number?.trim() || null,

        document: documentBase64,

        document_date: values.document_date
          ? values.document_date.format("YYYY-MM-DD")
          : null,

        remarks: values.remarks?.trim() || null,
      };

      await createProjectClosureDocument(closureId, payload);

      showSuccess(
        "Document Uploaded",
        "Supporting document uploaded successfully.",
      );

      setDocumentModalOpen(false);
      setDocumentFile(null);
      setDocumentBase64("");

      await loadData();
    } catch (err) {
      showError(
        "Error",
        getErrorMessage(err, "Unable to upload the supporting document."),
      );
    } finally {
      hideLoading();
      setSavingDocument(false);
    }
  };

  const handleViewDocument = async (record) => {
    setPreviewDocument(record);
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewUrl(null);
    setPreviewMimeType(null);

    try {
      const response = await loadProjectClosureDocumentDetail(record.id);

      const blob = documentToBlob(response.document);
      const url = URL.createObjectURL(blob);

      setPreviewDocument(response);
      setPreviewMimeType(blob.type);
      setPreviewUrl(url);
    } catch (err) {
      showError(
        "Error",
        getErrorMessage(err, "Unable to open the supporting document."),
      );

      setPreviewOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    setPreviewOpen(false);
    setPreviewDocument(null);
    setPreviewUrl(null);
    setPreviewMimeType(null);
  };

  const handleDownloadDocument = async (record) => {
    setDownloadingId(record.id);
    showLoading({
      title: "Downloading Document",
      description: "Please wait while we prepare your document.",
    });

    try {
      const response = await loadProjectClosureDocumentDetail(record.id);

      const blob = documentToBlob(response.document);
      const url = URL.createObjectURL(blob);

      const extensions = {
        "application/pdf": "pdf",
        "image/jpeg": "jpg",
        "image/png": "png",
      };

      const extension = extensions[blob.type] || "pdf";

      const filename = (response.title || "closure-document").replace(
        /[<>:"/\\|?*]/g,
        "-",
      );

      const link = document.createElement("a");

      link.href = url;
      link.download = `${filename}.${extension}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    } catch (err) {
      showError(
        "Error",
        getErrorMessage(err, "Unable to download the document."),
      );
    } finally {
      hideLoading();
      setDownloadingId(null);
    }
  };

  const handleDeleteDocument = (record) => {
    modal.confirm({
      title: "Remove Supporting Document",
      icon: <DeleteOutlined />,

      content: (
        <div>
          <p>
            Are you sure you want to remove <strong>{record.title}</strong>?
          </p>

          <p>
            Removing the last supporting document may reset its associated
            assessment to pending.
          </p>
        </div>
      ),

      okText: "Remove",
      cancelText: "Cancel",

      okButtonProps: {
        danger: true,
      },

      onOk: async () => {
        showLoading({
          title: "Removing Document",
          description: "Please wait while we remove the supporting document.",
        });
        try {
          await deleteProjectClosureDocument(record.id);

          showSuccess(
            "Document Removed",
            "Supporting document removed successfully.",
          );

          await loadData();
        } catch (err) {
          showError(
            "Error",
            getErrorMessage(err, "Unable to remove the document."),
          );

          throw err;
        } finally {
          hideLoading();
        }
      },
    });
  };

  const assessmentColumns = [
    {
      title: "Requirement",
      dataIndex: "requirement_name",
      key: "requirement_name",
      width: 320,

      render: (_, record) => (
        <div className="closure-requirement">
          <div className="closure-requirement-name">
            {record.requirement_name}
          </div>

          {record.requirement_description && (
            <div className="closure-requirement-description">
              {record.requirement_description}
            </div>
          )}

          <Space size={4} wrap>
            {record.is_mandatory && <Tag color="red">Mandatory</Tag>}

            {record.requires_evidence && <Tag>Evidence Required</Tag>}
          </Space>
        </div>
      ),
    },
    {
      title: "Category",
      dataIndex: "category_name",
      key: "category",
      width: 150,

      render: (_, record) =>
        record.category_name ||
        CATEGORY_OPTIONS.find((item) => item.value === record.category)
          ?.label ||
        record.category,
    },
    {
      title: "Verification",
      dataIndex: "verification_method",
      key: "verification_method",
      width: 120,

      render: (value) => (
        <Tag color={value === "automatic" ? "blue" : "purple"}>
          {value === "automatic" ? "Automatic" : "Manual"}
        </Tag>
      ),
    },
    {
      title: "Result",
      dataIndex: "result",
      key: "result",
      width: 140,

      render: (value) => <ResultTag result={value} />,
    },
    {
      title: "Verified By",
      dataIndex: "checked_by_name",
      key: "checked_by_name",
      width: 160,

      render: (_, record) => (
        <div>
          <div>{record.checked_by_name || "—"}</div>

          {record.checked_at && (
            <div className="closure-muted-text">
              {formatDateTime(record.checked_at)}
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      width: 180,
      ellipsis: true,

      render: (value) => (
        <Tooltip title={value}>
          <span>{value || "—"}</span>
        </Tooltip>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 95,
      align: "center",
      fixed: "right",

      render: (_, record) => (
        <Space size={2}>
          {isEditable && record.verification_method === "manual" && (
            <Tooltip title="Verify requirement">
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => openAssessmentModal(record)}
              />
            </Tooltip>
          )}

          {isEditable && record.requires_evidence && (
            <Tooltip title="Upload supporting evidence">
              <Button
                type="text"
                size="small"
                icon={<UploadOutlined />}
                onClick={() => openDocumentModal(record.id)}
              />
            </Tooltip>
          )}

          {!isEditable && (
            <Tooltip title="Read-only assessment">
              <InfoCircleOutlined />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  const documentColumns = [
    {
      title: "Document",
      dataIndex: "title",
      key: "title",
      width: 260,

      render: (_, record) => (
        <div className="closure-document-name">
          <div className="closure-document-icon">
            <FileTextOutlined />
          </div>

          <div>
            <div className="closure-document-title">{record.title}</div>

            <div className="closure-muted-text">
              {record.reference_number || "No reference"}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "Document Type",
      dataIndex: "document_type_name",
      key: "document_type",
      width: 190,

      render: (_, record) =>
        record.document_type_name ||
        DOCUMENT_TYPE_OPTIONS.find(
          (item) => item.value === record.document_type,
        )?.label ||
        record.document_type,
    },
    {
      title: "Assessment",
      dataIndex: "assessment_name",
      key: "assessment_name",
      width: 200,

      render: (value) => value || "General document",
    },
    {
      title: "Document Date",
      dataIndex: "document_date",
      key: "document_date",
      width: 135,

      render: formatDate,
    },
    {
      title: "Uploaded By",
      dataIndex: "created_by_name",
      key: "created_by_name",
      width: 170,

      render: (_, record) => (
        <div>
          <div>{record.created_by_name || "—"}</div>

          <div className="closure-muted-text">
            {formatDateTime(record.created_at)}
          </div>
        </div>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 115,
      fixed: "right",
      align: "center",

      render: (_, record) => (
        <Space size={2}>
          <Tooltip title="View document">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleViewDocument(record)}
            />
          </Tooltip>

          <Tooltip title="Download document">
            <Button
              type="text"
              size="small"
              icon={<DownloadOutlined />}
              loading={downloadingId === record.id}
              onClick={() => handleDownloadDocument(record)}
            />
          </Tooltip>

          {isEditable && (
            <Tooltip title="Remove document">
              <Button
                danger
                type="text"
                size="small"
                icon={<DeleteOutlined />}
                onClick={() => handleDeleteDocument(record)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  const renderAssessments = () => (
    <div className="closure-tab-content">
      <div className="closure-section-header">
        <div>
          <h3>Closure Assessments</h3>

          <p>
            Review all applicable technical, financial, contractual and
            administrative requirements.
          </p>
        </div>

        <span className="closure-record-count">
          {assessments.length} requirements
        </span>
      </div>

      <div className="closure-filter-bar">
        <Input.Search
          placeholder="Search requirements..."
          allowClear
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="closure-search"
        />

        <Select
          placeholder="All categories"
          allowClear
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={CATEGORY_OPTIONS}
          className="closure-filter-select"
        />

        <Select
          placeholder="All results"
          allowClear
          value={resultFilter}
          onChange={setResultFilter}
          options={Object.entries(RESULT_CONFIG).map(([value, config]) => ({
            value,
            label: config.label,
          }))}
          className="closure-filter-select"
        />

        <Select
          placeholder="Verification method"
          allowClear
          value={methodFilter}
          onChange={setMethodFilter}
          options={[
            {
              value: "automatic",
              label: "Automatic",
            },
            {
              value: "manual",
              label: "Manual",
            },
          ]}
          className="closure-filter-select"
        />
      </div>

      <Table
        rowKey="id"
        size="small"
        columns={assessmentColumns}
        dataSource={filteredAssessments}
        scroll={{ x: 1250 }}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          showTotal: (total) => `${total} requirements`,
        }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No closure assessments found"
            />
          ),
        }}
      />
    </div>
  );

  const renderReport = () => (
    <div className="closure-tab-content">
      <div className="closure-section-header">
        <div>
          <h3>Project Closure Report</h3>

          <p>
            Record the final project completion information, achievements and
            lessons learned.
          </p>
        </div>
      </div>

      <Form
        form={reportForm}
        layout="vertical"
        disabled={!isEditable}
        onFinish={handleSaveReport}
        requiredMark={false}
      >
        <Row gutter={[20, 0]}>
          <Col xs={24} md={12} lg={8}>
            <Form.Item
              name="completion_date"
              label="Actual Completion Date"
              extra="The date physical project implementation was completed."
            >
              <DatePicker
                format="DD MMM YYYY"
                placeholder="Select completion date"
                style={{ width: "100%" }}
                disabledDate={(current) =>
                  Boolean(
                    current &&
                    (current.isAfter(dayjs(), "day") ||
                      (project?.actual_start_date &&
                        current.isBefore(
                          dayjs(project.actual_start_date),
                          "day",
                        ))),
                  )
                }
              />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item name="summary" label="Project Completion Summary">
              <TextArea
                rows={4}
                placeholder="Provide a summary of the completed project..."
              />
            </Form.Item>
          </Col>

          <Col xs={24} lg={12}>
            <Form.Item name="achievements" label="Key Achievements">
              <TextArea
                rows={4}
                placeholder="Describe the major project achievements..."
              />
            </Form.Item>
          </Col>

          <Col xs={24} lg={12}>
            <Form.Item name="challenges" label="Challenges Encountered">
              <TextArea
                rows={4}
                placeholder="Describe challenges experienced during implementation..."
              />
            </Form.Item>
          </Col>

          <Col xs={24} lg={12}>
            <Form.Item name="lessons_learned" label="Lessons Learned">
              <TextArea
                rows={4}
                placeholder="Describe lessons learned from the project..."
              />
            </Form.Item>
          </Col>

          <Col xs={24} lg={12}>
            <Form.Item name="recommendations" label="Recommendations">
              <TextArea
                rows={4}
                placeholder="Provide recommendations for future projects..."
              />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item name="remarks" label="Additional Remarks">
              <TextArea
                rows={3}
                placeholder="Enter additional remarks, if any..."
              />
            </Form.Item>
          </Col>
        </Row>

        {isEditable && (
          <div className="closure-form-footer">
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              loading={savingReport}
            >
              Save Closure Report
            </Button>
          </div>
        )}
      </Form>
    </div>
  );

  const renderDocuments = () => (
    <div className="closure-tab-content">
      <div className="closure-section-header">
        <div>
          <h3>Supporting Documents</h3>

          <p>
            Manage certificates, clearance reports and supporting evidence for
            project closure.
          </p>
        </div>

        {isEditable && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openDocumentModal()}
          >
            Add Document
          </Button>
        )}
      </div>

      <Table
        rowKey="id"
        size="small"
        columns={documentColumns}
        dataSource={documents}
        scroll={{ x: 1100 }}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showTotal: (total) => `${total} documents`,
        }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No supporting documents uploaded"
            />
          ),
        }}
      />
    </div>
  );

  const renderOverview = () => (
    <div className="closure-tab-content">
      <div className="closure-section-header">
        <div>
          <h3>Closure Information</h3>

          <p>General project closure information and workflow details.</p>
        </div>
      </div>

      <Descriptions
        bordered
        size="small"
        column={{
          xs: 1,
          sm: 1,
          md: 2,
          lg: 2,
          xl: 3,
        }}
        items={[
          {
            key: "project",
            label: "Project",
            children: project?.name || "—",
          },
          {
            key: "project_code",
            label: "Project Code",
            children: project?.code || "—",
          },
          {
            key: "reference",
            label: "Closure Reference",
            children: closure?.reference_number || "—",
          },
          {
            key: "status",
            label: "Closure Status",
            children: <StatusTag status={closure?.status} />,
          },
          {
            key: "completion_date",
            label: "Completion Date",
            children: formatDate(closure?.completion_date),
          },
          {
            key: "closure_date",
            label: "Closure Date",
            children: formatDate(closure?.closure_date),
          },
          {
            key: "created_at",
            label: "Initiated At",
            children: formatDateTime(closure?.created_at),
          },
          {
            key: "submitted_by",
            label: "Submitted By",
            children: closure?.submitted_by_name || "—",
          },
          {
            key: "submitted_at",
            label: "Submitted At",
            children: formatDateTime(closure?.submitted_at),
          },
          {
            key: "approved_by",
            label: "Approved By",
            children: closure?.approved_by_name || "—",
          },
          {
            key: "approved_at",
            label: "Approved At",
            children: formatDateTime(closure?.approved_at),
          },
          {
            key: "updated_at",
            label: "Last Updated",
            children: formatDateTime(closure?.updated_at),
          },
        ]}
      />

      <div className="closure-category-section">
        <h3>Clearance by Category</h3>

        <Row gutter={[12, 12]}>
          {CATEGORY_OPTIONS.map((category) => {
            const items = assessments.filter(
              (item) => item.category === category.value,
            );

            if (!items.length) return null;

            const passed = items.filter(
              (item) => item.result === "passed",
            ).length;

            const failed = items.filter(
              (item) => item.result === "failed",
            ).length;

            const pending = items.filter(
              (item) => item.result === "pending",
            ).length;

            const applicable = items.filter(
              (item) => item.result !== "not_applicable",
            ).length;

            const percentage = applicable
              ? Math.round((passed / applicable) * 100)
              : 0;

            return (
              <Col xs={24} sm={12} xl={8} key={category.value}>
                <div className="closure-category-card">
                  <div className="closure-category-title">
                    <span>{category.label}</span>

                    <span>
                      {passed}/{applicable}
                    </span>
                  </div>

                  <Progress
                    percent={percentage}
                    size="small"
                    strokeColor="#7bb73d"
                    status={failed ? "exception" : "normal"}
                  />

                  <div className="closure-category-footer">
                    <span className="passed-text">{passed} passed</span>

                    <span className="pending-text">{pending} pending</span>

                    <span className="failed-text">{failed} failed</span>
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      </div>
    </div>
  );

  const tabItems = [
    {
      key: "overview",
      label: (
        <span>
          <InfoCircleOutlined /> Overview
        </span>
      ),
      children: renderOverview(),
    },
    {
      key: "assessments",
      label: (
        <span>
          <AuditOutlined /> Assessments
          <span className="closure-tab-count">{assessments.length}</span>
        </span>
      ),
      children: renderAssessments(),
    },
    {
      key: "report",
      label: (
        <span>
          <FileTextOutlined /> Closure Report
        </span>
      ),
      forceRender: true,
      children: renderReport(),
    },
    {
      key: "documents",
      label: (
        <span>
          <FolderOpenOutlined /> Documents
          <span className="closure-tab-count">{documents.length}</span>
        </span>
      ),
      children: renderDocuments(),
    },
  ];

  if (loading) {
    return (
      <div className="project-closure">
        <Card className="closure-main-card">
          <Skeleton active paragraph={{ rows: 7 }} />
        </Card>
      </div>
    );
  }

  if (!projectId) {
    return (
      <div className="project-closure">
        <Empty description="No project selected" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="project-closure">
        <Alert
          type="error"
          showIcon
          title="Unable to load project closure"
          description={error}
          action={
            <Button
              size="small"
              icon={<ReloadOutlined />}
              loading={refreshing}
              onClick={handleRefresh}
            >
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="project-closure">
      <div className="closure-page-header">
        <div className="closure-page-heading">
          <div className="closure-heading-icon">
            <FileDoneOutlined />
          </div>

          <div>
            <h2>Project Closure</h2>

            <p>
              Manage project completion, clearance requirements and supporting
              documentation.
            </p>
          </div>
        </div>

        <Tooltip title="Reload closure information">
          <Button
            icon={<ReloadOutlined />}
            loading={refreshing}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
        </Tooltip>
      </div>

      {!closureId ? (
        <Card className="closure-main-card">
          <div className="closure-empty-state">
            <div className="closure-empty-icon">
              <FolderOpenOutlined />
            </div>

            <h3>Project Closure Not Initiated</h3>

            <p>
              Initiate the project closure process to review all applicable
              technical, contractual, financial and administrative requirements.
            </p>

            <div className="closure-empty-project">
              <span>{project?.code}</span>
              <strong>{project?.name}</strong>
            </div>

            {canInitiate ? (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                loading={initiating}
                onClick={handleInitiate}
              >
                Initiate Project Closure
              </Button>
            ) : (
              <Alert
                type="info"
                showIcon
                title="Project closure is not available"
                description={
                  project?.status !== "active"
                    ? "Only active projects can initiate closure."
                    : project?.current_stage !== "closure"
                      ? "The project must reach the closure stage before initiating closure."
                      : "The backend has not enabled closure initiation for this project."
                }
                className="closure-empty-alert"
              />
            )}

            <span className="closure-empty-note">
              Initiating closure does not automatically complete or close the
              project.
            </span>
          </div>
        </Card>
      ) : (
        <>
          <Card className="closure-main-card closure-reference-card">
            <div className="closure-reference-header">
              <div>
                <span className="closure-muted-text">Closure Reference</span>

                <h3>{closure.reference_number}</h3>

                <span className="closure-muted-text">
                  Initiated on {formatDate(closure.created_at)}
                </span>
              </div>

              <StatusTag status={closure.status} />
            </div>

            {closure.status === "returned" && (
              <Alert
                type="warning"
                showIcon
                title="Closure returned for corrections"
                description={
                  closure.remarks ||
                  "Review and update the closure information."
                }
                className="closure-workflow-alert"
              />
            )}

            {closure.status === "submitted" && (
              <Alert
                type="info"
                showIcon
                title="Project closure is awaiting approval"
                className="closure-workflow-alert"
              />
            )}

            {closure.status === "approved" && (
              <Alert
                type="success"
                showIcon
                title="Project closure has been approved"
                description={`Closure date: ${formatDate(
                  closure.closure_date,
                )}`}
                className="closure-workflow-alert"
              />
            )}
          </Card>

          <Row gutter={[12, 12]} className="closure-statistics">
            <Col xs={12} lg={6}>
              <SummaryCard
                title="Requirements"
                value={statistics.total}
                description={`${statistics.mandatory} mandatory requirements`}
                icon={<AuditOutlined />}
                variant="total"
              />
            </Col>

            <Col xs={12} lg={6}>
              <SummaryCard
                title="Passed"
                value={statistics.passed}
                description="Requirements satisfied"
                icon={<CheckCircleOutlined />}
                variant="passed"
              />
            </Col>

            <Col xs={12} lg={6}>
              <SummaryCard
                title="Failed"
                value={statistics.failed}
                description="Requirements not satisfied"
                icon={<CloseCircleOutlined />}
                variant="failed"
              />
            </Col>

            <Col xs={12} lg={6}>
              <SummaryCard
                title="Pending"
                value={statistics.pending}
                description="Awaiting verification"
                icon={<ClockCircleOutlined />}
                variant="pending"
              />
            </Col>
          </Row>

          <Card className="closure-main-card closure-progress-card">
            <div className="closure-progress-heading">
              <div>
                <h3>Overall Clearance Progress</h3>

                <p>
                  {statistics.passed} requirements satisfied out of{" "}
                  {statistics.total - statistics.not_applicable} applicable
                  requirements.
                </p>
              </div>

              <span className="closure-progress-percentage">
                {Number(statistics.percentage || 0).toFixed(1)}%
              </span>
            </div>

            <Progress
              percent={Number(statistics.percentage || 0)}
              showInfo={false}
              strokeColor="#7bb73d"
              railColor="#edf0f2"
              size={{ height: 8 }}
            />

            <div className="closure-progress-footer">
              <span>
                Mandatory requirements:{" "}
                <strong>
                  {statistics.mandatory_passed}/{statistics.mandatory}
                </strong>
              </span>

              <span>
                Not applicable: <strong>{statistics.not_applicable}</strong>
              </span>
            </div>

            {!statistics.mandatory_checks_passed && (
              <Alert
                type="warning"
                showIcon
                title={`${statistics.mandatory_outstanding} mandatory requirements remain outstanding.`}
                className="closure-progress-alert"
              />
            )}

            {statistics.mandatory_checks_passed && (
              <Alert
                type="success"
                showIcon
                title="All recorded mandatory assessments have passed."
                description="Final clearance and approval are still required."
                className="closure-progress-alert"
              />
            )}
          </Card>

          <Card className="closure-main-card closure-content-card">
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={tabItems}
              animated={false}
            />
          </Card>
        </>
      )}

      {/* Manual Assessment Modal */}

      <Modal
        title="Verify Closure Requirement"
        open={assessmentModalOpen}
        onCancel={closeAssessmentModal}
        onOk={() => assessmentForm.submit()}
        okText="Save Assessment"
        cancelText="Cancel"
        confirmLoading={savingAssessment}
        width={600}
        mask={{ closeable: false }}
        forceRender
      >
        <Form
          form={assessmentForm}
          layout="vertical"
          onFinish={handleSaveAssessment}
          requiredMark={false}
        >
          {selectedAssessment && (
            <>
              <div className="closure-assessment-modal-info">
                <h4>{selectedAssessment.requirement_name}</h4>

                <p>{selectedAssessment.requirement_description}</p>

                <Space size={4} wrap>
                  <Tag>
                    {selectedAssessment.category_name ||
                      selectedAssessment.category}
                  </Tag>

                  {selectedAssessment.is_mandatory && (
                    <Tag color="red">Mandatory</Tag>
                  )}

                  {selectedAssessment.requires_evidence && (
                    <Tag color="blue">Evidence Required</Tag>
                  )}
                </Space>
              </div>

              {selectedAssessment.requires_evidence &&
                !selectedAssessmentHasEvidence && (
                  <Alert
                    type="warning"
                    showIcon
                    title="Supporting evidence is required before passing this assessment."
                    className="closure-modal-alert"
                  />
                )}

              <Form.Item
                name="result"
                label="Assessment Result"
                rules={[
                  {
                    required: true,
                    message: "Select an assessment result.",
                  },
                ]}
              >
                <Select
                  placeholder="Select assessment result"
                  options={[
                    {
                      value: "passed",
                      label: "Passed",
                      disabled:
                        selectedAssessment.requires_evidence &&
                        !selectedAssessmentHasEvidence,
                    },
                    {
                      value: "failed",
                      label: "Failed",
                    },
                    {
                      value: "not_applicable",
                      label: "Not Applicable",
                      disabled: selectedAssessment.is_mandatory,
                    },
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="remarks"
                label="Remarks"
                rules={[
                  {
                    required: ["failed", "not_applicable"].includes(
                      assessmentResult,
                    ),

                    whitespace: true,
                    message: "Please provide a reason.",
                  },
                ]}
              >
                <TextArea
                  rows={4}
                  placeholder="Enter verification remarks..."
                />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>

      {/* Supporting Document Modal */}

      <Modal
        title="Add Supporting Document"
        open={documentModalOpen}
        onCancel={closeDocumentModal}
        onOk={() => documentForm.submit()}
        okText="Upload Document"
        cancelText="Cancel"
        confirmLoading={savingDocument}
        okButtonProps={{
          disabled: readingDocument,
        }}
        width={680}
        mask={{ closeable: false }}
        forceRender
      >
        <Form
          form={documentForm}
          layout="vertical"
          onFinish={handleSaveDocument}
          requiredMark={false}
        >
          <Row gutter={[16, 0]}>
            <Col span={24}>
              <Form.Item
                name="assessment"
                label="Related Assessment"
                extra="Leave empty if this is a general closure document."
              >
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Select related assessment"
                  options={assessments.map((item) => ({
                    value: item.id,
                    label: item.requirement_name,
                  }))}
                />
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item
                name="document_type"
                label="Document Type"
                rules={[
                  {
                    required: true,
                    message: "Select document type.",
                  },
                ]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Select document type"
                  options={DOCUMENT_TYPE_OPTIONS}
                />
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item
                name="title"
                label="Document Title"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    message: "Enter document title.",
                  },
                ]}
              >
                <Input maxLength={255} placeholder="Enter document title" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item name="reference_number" label="Reference Number">
                <Input maxLength={100} placeholder="Document reference" />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item name="document_date" label="Document Date">
                <DatePicker
                  format="DD MMM YYYY"
                  style={{ width: "100%" }}
                  disabledDate={(current) =>
                    Boolean(current && current.isAfter(dayjs(), "day"))
                  }
                />
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item label="Supporting Document">
                <Upload.Dragger
                  accept=".pdf,.jpg,.jpeg,.png"
                  maxCount={1}
                  multiple={false}
                  beforeUpload={handleBeforeUpload}
                  disabled={readingDocument || savingDocument}
                  fileList={
                    documentFile
                      ? [
                          {
                            uid: documentFile.uid,
                            name: documentFile.name,
                            size: documentFile.size,
                            status: "done",
                          },
                        ]
                      : []
                  }
                  onRemove={() => {
                    setDocumentFile(null);
                    setDocumentBase64("");
                    return true;
                  }}
                >
                  <p className="ant-upload-drag-icon">
                    <UploadOutlined />
                  </p>

                  <p className="ant-upload-text">
                    Click or drag a document to upload
                  </p>

                  <p className="ant-upload-hint">
                    PDF, JPG or PNG. Maximum size: 10 MB.
                  </p>
                </Upload.Dragger>
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item name="remarks" label="Remarks">
                <TextArea rows={3} placeholder="Enter document remarks..." />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* Document Preview Modal */}

      <Modal
        title={previewDocument?.title || "Supporting Document"}
        open={previewOpen}
        onCancel={closePreview}
        width={950}
        destroyOnHidden
        footer={
          <Space>
            {previewDocument?.id && (
              <Button
                icon={<DownloadOutlined />}
                loading={downloadingId === previewDocument.id}
                onClick={() => handleDownloadDocument(previewDocument)}
              >
                Download
              </Button>
            )}

            <Button onClick={closePreview}>Close</Button>
          </Space>
        }
      >
        {previewLoading ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : previewUrl ? (
          <div className="closure-document-preview">
            {previewMimeType === "application/pdf" ? (
              <iframe
                src={previewUrl}
                title={previewDocument?.title || "Document"}
              />
            ) : (
              <img
                src={previewUrl}
                alt={previewDocument?.title || "Document"}
              />
            )}
          </div>
        ) : (
          <Empty description="Document preview unavailable" />
        )}
      </Modal>
    </div>
  );
};
