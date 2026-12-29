/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Form,
  Input,
  Modal,
  Progress,
  Select,
  Skeleton,
  Space,
  Tag,
  Timeline,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  ApartmentOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  FastForwardOutlined,
  HistoryOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  RollbackOutlined,
  UserOutlined,
  FlagOutlined,
  NumberOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadProjectWorkflow,
  completeProjectWorkflow,
  returnProjectWorkflow,
  skipProjectWorkflow,
} from "@/services/projectService";
import "@/styles/digital/project/projectworkflow.scss";
import { toSmartTitleCase, toUpperCase } from "@/utils/char";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

const { Text, Title, Paragraph } = Typography;

const STATUS_CONFIG = {
  completed: {
    label: "Completed",
    color: "success",
    icon: <CheckCircleFilled />,
  },
  in_progress: {
    label: "In Progress",
    color: "processing",
    icon: <ClockCircleOutlined />,
  },
  pending: {
    label: "Pending",
    color: "default",
    icon: <ClockCircleOutlined />,
  },
  skipped: {
    label: "Skipped",
    color: "warning",
    icon: <FastForwardOutlined />,
  },
  returned: { label: "Returned", color: "orange", icon: <RollbackOutlined /> },
  initiated: {
    label: "Initiated",
    color: "processing",
    icon: <FlagOutlined />,
  },
};

const ACTION_CONFIG = {
  complete: {
    title: "Complete Current Stage",
    description:
      "Confirm that the requirements for this stage have been completed.",
    actionLabel: "Complete",
  },
  return: {
    title: "Return to Previous Stage",
    description:
      "Move the project back to the previous stage for correction or additional work.",
    actionLabel: "Return",
  },
  skip: {
    title: "Skip Current Stage",
    description:
      "Mark the current stage as skipped and move the project to the next stage.",
    actionLabel: "Skip",
  },
};

const SKIP_REASONS = [
  {
    label: "Already completed outside the system",
    value: "completed_externally",
  },
  { label: "Not applicable to this project", value: "not_applicable" },
  { label: "Approved management exception", value: "management_exception" },
  { label: "Other", value: "other" },
];

const statusConfig = (value) => STATUS_CONFIG[value] || STATUS_CONFIG.pending;
const formatLabel = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (s) => s.toUpperCase());
const formatDate = (value, withTime = false) => {
  if (!value) return "—";
  const date = dayjs(value);
  return date.isValid()
    ? date.format(withTime ? "DD MMM YYYY, HH:mm" : "DD MMM YYYY")
    : "—";
};
const stageNumber = (stage) => String(stage?.sequence ?? "").padStart(2, "0");
const displayPerson = (person) => {
  const name = person?.name?.trim();
  return name && name.toLowerCase() !== "none none" ? name : "User not named";
};

function WorkflowStage({ stage, onSelect, selected }) {
  const config = statusConfig(stage.status);
  return (
    <button
      type="button"
      onClick={() => onSelect(stage)}
      aria-pressed={selected}
      className={[
        "rea-workflow-stage",
        `rea-workflow-stage--${stage.status || "pending"}`,
        stage.is_current && "rea-workflow-stage--current",
        selected && "rea-workflow-stage--selected",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="rea-workflow-stage__number">
        {stage.status === "completed" ? (
          <CheckCircleFilled />
        ) : (
          stageNumber(stage)
        )}
      </span>
      <span className="rea-workflow-stage__body">
        <span className="rea-workflow-stage__name">{stage.name}</span>
        <span className="rea-workflow-stage__status">{config.label}</span>
      </span>
      {stage.is_current && <span className="rea-workflow-stage__current-dot" />}
    </button>
  );
}

function StageDetails({ stage, history = [] }) {
  if (!stage)
    return (
      <div className="rea-workflow-panel">
        <Empty description="Select a workflow stage" />
      </div>
    );
  const config = statusConfig(stage.status);
  const stageEvents = history.filter((event) => event.stage?.id === stage.id);
  const initiatedEvent = [...stageEvents]
    .reverse()
    .find((event) => ["initiated", "entered"].includes(event.action));
  const latestEvent = stageEvents[0];

  return (
    <div className="rea-workflow-panel rea-workflow-current">
      <div className="rea-workflow-current__heading">
        <div>
          <Text className="rea-workflow-eyebrow">
            {stage.is_current ? "CURRENT WORKFLOW STAGE" : "STAGE DETAILS"}
          </Text>
          <Title level={4}>
            {stageNumber(stage)}. {stage.name}
          </Title>
        </div>
        <Tag
          color={config.color}
          icon={config.icon}
          className="rea-workflow-status-tag"
        >
          {config.label}
        </Tag>
      </div>
      <Paragraph className="rea-workflow-current__description">
        {stage.description || "No description provided."}
      </Paragraph>
      <div className="rea-workflow-detail-grid">
        <div className="rea-workflow-detail-grid__item">
          <Text type="secondary">
            <NumberOutlined /> Stage Number
          </Text>
          <strong>{stageNumber(stage)}</strong>
        </div>
        <div className="rea-workflow-detail-grid__item">
          <Text type="secondary">
            <InfoCircleOutlined /> Stage Code
          </Text>
          <strong>{stage.code || "—"}</strong>
        </div>
        <div className="rea-workflow-detail-grid__item">
          <Text type="secondary">
            <CalendarOutlined /> Initiated On
          </Text>
          <strong>{formatDate(initiatedEvent?.performed_at, true)}</strong>
        </div>
        <div className="rea-workflow-detail-grid__item">
          <Text type="secondary">
            <HistoryOutlined /> Recorded Events
          </Text>
          <strong>{stageEvents.length}</strong>
        </div>
      </div>
      <div className="rea-workflow-stage-events">
        <div className="rea-workflow-section-heading">
          <Title level={5}>Stage Activity History</Title>
          <Text type="secondary">
            {stageEvents.length} recorded{" "}
            {stageEvents.length === 1 ? "event" : "events"}
          </Text>
        </div>
        {stageEvents.length ? (
          <div className="rea-workflow-stage-events__list">
            {stageEvents.map((event) => (
              <div className="rea-workflow-stage-events__row" key={event.id}>
                <Tag color={statusConfig(event.action).color}>
                  {formatLabel(event.action)}
                </Tag>
                <span>{displayPerson(event.performed_by)}</span>
                <Text type="secondary">
                  {formatDate(event.performed_at, true)}
                </Text>
                {event.reason && <Paragraph>{event.reason}</Paragraph>}
              </div>
            ))}
          </div>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="No events recorded for this stage"
          />
        )}
      </div>
      {latestEvent?.reason && (
        <Alert
          type="info"
          showIcon
          title="Latest recorded reason"
          description={latestEvent.reason}
        />
      )}
    </div>
  );
}

function StageInformation({ stage, workflow }) {
  if (!stage) return null;
  const isCurrent = stage.is_current;
  return (
    <div className="rea-workflow-panel rea-workflow-info">
      <Title level={5}>
        <InfoCircleOutlined /> Stage Information
      </Title>
      <div className="rea-workflow-info__item">
        <span>Stage</span>
        <strong>
          {stageNumber(stage)} of {workflow?.stages?.length || 0}
        </strong>
      </div>
      {isCurrent && (
        <>
          <div className="rea-workflow-info__item">
            <span>Previous</span>
            <strong>{workflow.previous_stage?.name || "None"}</strong>
          </div>
          <div className="rea-workflow-info__item">
            <span>Next</span>
            <strong>{workflow.next_stage?.name || "None"}</strong>
          </div>
        </>
      )}
    </div>
  );
}

function WorkflowHistory({ history = [] }) {
  return (
    <div className="rea-workflow-panel rea-workflow-history">
      <div className="rea-workflow-section-heading">
        <div>
          <Title level={5}>
            <HistoryOutlined /> Workflow History
          </Title>
          <Text type="secondary">
            All recorded project-stage transitions, newest first.
          </Text>
        </div>
        <Tag>{history.length} events</Tag>
      </div>
      {!history.length ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No workflow history available"
        />
      ) : (
        <Timeline
          items={history.map((event) => ({
            key: event.id,
            color:
              event.action === "completed"
                ? "green"
                : event.action === "skipped"
                  ? "orange"
                  : "blue",
            content: (
              <div className="rea-workflow-history__event">
                <div className="rea-workflow-history__event-top">
                  <strong>{event.stage?.name || "Project Stage"}</strong>
                  <Tag color={statusConfig(event.action).color}>
                    {formatLabel(event.action)}
                  </Tag>
                </div>
                <div className="rea-workflow-history__meta">
                  <UserOutlined /> {displayPerson(event.performed_by)}{" "}
                  <span>·</span> <CalendarOutlined />{" "}
                  {formatDate(event.performed_at, true)}
                </div>
                {event.reason && <Paragraph>{event.reason}</Paragraph>}
              </div>
            ),
          }))}
        />
      )}
    </div>
  );
}

function WorkflowActionModal({
  open,
  action,
  currentStage,
  targetStage,
  submitting,
  onCancel,
  onConfirm,
}) {
  const [form] = Form.useForm();
  useEffect(() => {
    if (open) form.resetFields();
  }, [open, action, form]);
  if (!action) return null;
  const config = ACTION_CONFIG[action];
  const handleFinish = (values) => {
    const reason =
      action === "skip"
        ? values.reason === "other"
          ? values.details
          : [
              SKIP_REASONS.find((item) => item.value === values.reason)?.label,
              values.details,
            ]
              .filter(Boolean)
              .join(" — ")
        : values.reason;
    onConfirm({ reason: reason || "" });
  };
  return (
    <Modal
      open={open}
      title={
        <Space>
          {action === "skip" ? (
            <ExclamationCircleOutlined />
          ) : action === "return" ? (
            <RollbackOutlined />
          ) : (
            <CheckCircleOutlined />
          )}
          {config.title}
        </Space>
      }
      onCancel={onCancel}
      footer={null}
      destroyOnHidden
      width={490}
      centered
      className="rea-workflow-action-modal"
    >
      <Paragraph type="secondary">{config.description}</Paragraph>
      <div className="rea-workflow-action-modal__transition">
        <div>
          <Text type="secondary">Current Stage</Text>
          <strong>{currentStage?.name || "—"}</strong>
        </div>
        <ArrowRightOutlined />
        <div>
          <Text type="secondary">
            {action === "return" ? "Return To" : "Next Stage"}
          </Text>
          <strong>{targetStage?.name || "—"}</strong>
        </div>
      </div>
      {action === "skip" && (
        <Alert
          type="warning"
          showIcon
          title="This stage will be recorded as skipped."
          description="A reason is required and will be saved in the workflow history."
          className="rea-workflow-action-modal__alert"
        />
      )}
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        {action === "skip" && (
          <Form.Item
            name="reason"
            label="Reason for Skipping"
            rules={[{ required: true, message: "Please select a reason" }]}
          >
            <Select placeholder="Select reason" options={SKIP_REASONS} />
          </Form.Item>
        )}
        <Form.Item
          name={action === "skip" ? "details" : "reason"}
          label={action === "skip" ? "Additional Details" : "Reason / Remarks"}
          dependencies={action === "skip" ? ["reason"] : []}
          rules={
            action === "return"
              ? [
                  {
                    required: true,
                    whitespace: true,
                    message: "Please provide a reason",
                  },
                ]
              : action === "skip"
                ? [
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        return getFieldValue("reason") !== "other" ||
                          value?.trim()
                          ? Promise.resolve()
                          : Promise.reject(new Error("Please provide details"));
                      },
                    }),
                  ]
                : []
          }
        >
          <Input.TextArea
            rows={3}
            placeholder="Enter additional information..."
            maxLength={1000}
            showCount
          />
        </Form.Item>
        <div className="rea-workflow-action-modal__footer">
          <Button onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button
            htmlType="submit"
            type="primary"
            loading={submitting}
            danger={action === "return"}
          >
            Confirm {config.actionLabel}
          </Button>
        </div>
      </Form>
    </Modal>
  );
}

export const ProjectWorkflowTab = ({ projectId }) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [workflow, setWorkflow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedStageId, setSelectedStageId] = useState(null);
  const [action, setAction] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchWorkflow = useCallback(async () => {
    if (!projectId) {
      setLoading(false);
      setError(true);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const response = await loadProjectWorkflow(projectId);
      const data = response?.data ?? response;
      setWorkflow(data);
      setSelectedStageId((previous) => {
        const exists = data?.stages?.some(
          (stage) => String(stage.id) === String(previous),
        );
        return exists
          ? previous
          : data?.current_stage?.id ||
              data?.stages?.find((stage) => stage.is_current)?.id ||
              null;
      });
    } catch (err) {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const stages = useMemo(
    () => [...(workflow?.stages || [])].sort((a, b) => a.sequence - b.sequence),
    [workflow],
  );
  const currentStage = useMemo(
    () =>
      stages.find((stage) => stage.is_current) ||
      workflow?.current_stage ||
      null,
    [stages, workflow],
  );
  const selectedStage = useMemo(
    () =>
      stages.find((stage) => String(stage.id) === String(selectedStageId)) ||
      currentStage ||
      null,
    [stages, selectedStageId, currentStage],
  );
  const completedCount = stages.filter(
    (stage) => stage.status === "completed",
  ).length;
  const skippedCount = stages.filter(
    (stage) => stage.status === "skipped",
  ).length;
  const pendingCount = stages.filter(
    (stage) => stage.status === "pending",
  ).length;
  const completionPercent = stages.length
    ? Math.round((completedCount / stages.length) * 100)
    : 0;
  const actions = workflow?.available_actions || {};
  const history = useMemo(
    () =>
      [...(workflow?.history || [])].sort(
        (a, b) => new Date(b.performed_at) - new Date(a.performed_at),
      ),
    [workflow],
  );

  const handleAction = async (payload) => {
    if (!action || submitting) return;
    const handlers = {
      complete: completeProjectWorkflow,
      return: returnProjectWorkflow,
      skip: skipProjectWorkflow,
    };
    const handler = handlers[action];
    if (!handler) return;
    setSubmitting(true);
    try {
      await handler(projectId, payload);
      showSuccess(
        "Success",
        action === "complete"
          ? "Stage completed successfully"
          : action === "return"
            ? "Project returned to previous stage"
            : "Stage skipped successfully",
      );
      setAction(null);
      setSelectedStageId(null);
      await fetchWorkflow();
    } catch (err) {
      const detail = err?.response?.data;
      const fieldError =
        detail && typeof detail === "object"
          ? Object.values(detail).find((value) => Array.isArray(value))?.[0]
          : null;
      showError(
        "Error",
        typeof detail?.detail === "string"
          ? detail.detail
          : typeof detail?.message === "string"
            ? detail.message
            : fieldError || "Unable to update project workflow",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !workflow)
    return (
      <div className="rea-project-workflow">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  if (error && !workflow)
    return (
      <Alert
        type="error"
        showIcon
        title="Unable to load project workflow"
        action={
          <Button size="small" onClick={fetchWorkflow}>
            Retry
          </Button>
        }
      />
    );
  if (!workflow) return <Empty description="No workflow available" />;

  return (
    <div className="rea-project-workflow">
      <div className="rea-project-workflow__header">
        <div>
          <Text className="rea-workflow-eyebrow">
            <ApartmentOutlined /> PROJECT WORKFLOW
          </Text>
          <Title level={4}>
            {toSmartTitleCase(workflow.project?.name) || "Project Workflow"}
          </Title>
          <Space size={8} wrap>
            <Tag>{toUpperCase(workflow.project?.code) || "—"}</Tag>
            <Text type="secondary">
              Manage the project lifecycle and review recorded transitions.
            </Text>
          </Space>
        </div>
        <Tooltip title="Refresh workflow">
          <Button
            icon={<ReloadOutlined />}
            onClick={fetchWorkflow}
            loading={loading}
          >
            Refresh
          </Button>
        </Tooltip>
      </div>
      {error && (
        <Alert
          type="warning"
          showIcon
          title="Unable to refresh workflow. Showing previously loaded data."
          className="rea-project-workflow__error"
        />
      )}
      <div className="rea-workflow-overview">
        <div className="rea-workflow-overview__metric">
          <Text>Total Stages</Text>
          <strong>{stages.length}</strong>
          <span>Configured workflow</span>
        </div>
        <div className="rea-workflow-overview__metric">
          <Text>Completed</Text>
          <strong>{completedCount}</strong>
          <span>Finished stages</span>
        </div>
        <div className="rea-workflow-overview__metric">
          <Text>Current Stage</Text>
          <strong>{stageNumber(currentStage) || "—"}</strong>
          <span>{currentStage?.name || "Not assigned"}</span>
        </div>
        <div className="rea-workflow-overview__metric">
          <Text>Remaining / Skipped</Text>
          <strong>
            {pendingCount} <small>/ {skippedCount}</small>
          </strong>
          <span>Pending / skipped stages</span>
        </div>
      </div>
      <div className="rea-workflow-panel rea-workflow-journey">
        <div className="rea-workflow-section-heading">
          <div>
            <Title level={5}>Workflow Stages</Title>
            <Text type="secondary">
              Select any stage to review its details and history.
            </Text>
          </div>
          <Text type="secondary">
            {completedCount} of {stages.length} completed
          </Text>
        </div>
        <Progress
          percent={completionPercent}
          strokeColor="#7bb73d"
          railColor="#e7ece7"
          size="small"
          format={(value) => `${value}% stages completed`}
        />
        <div className="rea-project-workflow__timeline">
          {stages.map((stage) => (
            <WorkflowStage
              key={stage.id}
              stage={stage}
              selected={String(selectedStage?.id) === String(stage.id)}
              onSelect={(item) => setSelectedStageId(item.id)}
            />
          ))}
        </div>
      </div>
      <div className="rea-project-workflow__main">
        <div className="rea-project-workflow__primary">
          <StageDetails stage={selectedStage} history={history} />
        </div>
        <div className="rea-project-workflow__side">
          <div className="rea-workflow-panel rea-workflow-actions">
            <Title level={5}>Stage Actions</Title>
            <Text type="secondary">
              Actions apply to the current stage:{" "}
              <strong>{currentStage?.name || "—"}</strong>
            </Text>
            <Button
              type="primary"
              block
              icon={<CheckCircleOutlined />}
              disabled={!actions.can_complete}
              onClick={() => setAction("complete")}
            >
              Complete Stage
            </Button>
            <Button
              block
              icon={<RollbackOutlined />}
              disabled={!actions.can_return}
              onClick={() => setAction("return")}
            >
              Return to Previous Stage
            </Button>
            <Button
              block
              icon={<FastForwardOutlined />}
              disabled={!actions.can_skip}
              onClick={() => setAction("skip")}
              className="rea-workflow-actions__skip"
            >
              Skip Stage
            </Button>
          </div>
          <StageInformation stage={selectedStage} workflow={workflow} />
        </div>
      </div>
      <WorkflowHistory history={history} />
      <WorkflowActionModal
        open={Boolean(action)}
        action={action}
        currentStage={currentStage}
        targetStage={
          action === "return" ? workflow.previous_stage : workflow.next_stage
        }
        submitting={submitting}
        onCancel={() => {
          if (!submitting) setAction(null);
        }}
        onConfirm={handleAction}
      />
    </div>
  );
};
