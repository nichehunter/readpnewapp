"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Empty,
  Form,
  InputNumber,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  ApartmentOutlined,
  ClusterOutlined,
  DollarOutlined,
  NumberOutlined,
  ReloadOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import {
  generateProjectLots,
  createProjectLots,
} from "@/services/planningService";
import api from "@/services/api";
import "@/styles/digital/project/lotgeneration.scss";
import { toSmartTitleCase } from "@/utils/char";

const { Text, Title } = Typography;

const LEVELS = [
  { value: "region", label: "Region" },
  { value: "district", label: "District" },
  { value: "council", label: "Council" },
  { value: "constituency", label: "Constituency" },
  { value: "division", label: "Division" },
  { value: "ward", label: "Ward" },
  { value: "village", label: "Village / Street" },
  { value: "hamlet", label: "Hamlet" },
];

const METHODS = [
  {
    value: "administrative",
    label: "Administrative Boundary",
    icon: <ApartmentOutlined />,
    description: "Group by administrative level.",
  },
  {
    value: "candidate_count",
    label: "Candidate Count",
    icon: <NumberOutlined />,
    description: "Limit candidates in each lot.",
  },
  {
    value: "budget",
    label: "Budget Limit",
    icon: <DollarOutlined />,
    description: "Set a maximum budget per lot.",
  },
];

const formatMoney = (value, currency = "TZS") => {
  if (value == null || value === "") {
    return "Not estimated";
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? `${currency} ${new Intl.NumberFormat("en-TZ", {
        maximumFractionDigits: 2,
      }).format(number)}`
    : "Not estimated";
};

const formatError = (value) => {
  if (value == null) return "";

  if (["string", "number", "boolean"].includes(typeof value)) {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(formatError).filter(Boolean).join(", ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => {
        const text = formatError(item);

        if (!text) return "";

        if (["detail", "error", "message", "non_field_errors"].includes(key)) {
          return text;
        }

        return `${key.replace(/_/g, " ")}: ${text}`;
      })
      .filter(Boolean)
      .join("; ");
  }

  return "";
};

const getError = (error) =>
  formatError(error?.response?.data) ||
  error?.message ||
  "Request failed. Please try again.";

const makePayload = (values) => {
  if (values.method === "administrative") {
    return {
      method: "administrative",
      target_level: values.target_level,
    };
  }

  if (values.method === "candidate_count") {
    return {
      method: "candidate_count",
      candidate_limit: values.candidate_limit,
    };
  }

  if (values.method === "budget") {
    return {
      method: "budget",
      budget_limit: String(values.budget_limit),
    };
  }

  throw new Error("Unsupported generation method.");
};

// Generate must not save to the database.
// Save endpoint must persist the reviewed proposal.
const saveUrl = (scenarioId) => `/planning/scenarios/${scenarioId}/lots/save/`;

export const LotGenerationModal = ({
  open = false,
  scenarioId,
  scenario,
  project,
  onCancel,
}) => {
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [proposal, setProposal] = useState(null);
  const [criteria, setCriteria] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [expandedRowKeys, setExpandedRowKeys] = useState([]);

  const requestVersion = useRef(0);
  const savingRef = useRef(false);

  const method = Form.useWatch("method", form) || "administrative";

  useEffect(() => {
    requestVersion.current += 1;

    if (open) {
      form.setFieldsValue({
        method: "administrative",
        target_level: "region",
        candidate_limit: 10,
        budget_limit: "500000000",
      });
    }

    setProposal(null);
    setCriteria(null);
    setError("");
    setExpandedRowKeys([]);
    setGenerating(false);
  }, [open, scenarioId, form]);

  const handleGenerate = async () => {
    if (!scenarioId) {
      setError("Scenario ID is required.");
      return;
    }

    let values;

    try {
      values = await form.validateFields();
    } catch {
      return;
    }

    const payload = makePayload(values);
    const version = ++requestVersion.current;

    setGenerating(true);
    setError("");
    setProposal(null);
    setCriteria(null);

    try {
      const response = await generateProjectLots(scenarioId, payload);

      if (version !== requestVersion.current) return;

      const data = response?.data ?? response;

      if (!data || !Array.isArray(data.lots) || !data.summary) {
        throw new Error("Invalid lot generation response.");
      }

      setCriteria(payload);
      setProposal(data);
      setExpandedRowKeys([]);
    } catch (err) {
      if (version === requestVersion.current) {
        showError("Error", getError(err));
        setError(getError(err));
      }
    } finally {
      if (version === requestVersion.current) {
        setGenerating(false);
      }
    }
  };

  const handleCriteriaChange = () => {
    requestVersion.current += 1;

    setProposal(null);
    setCriteria(null);
    setError("");
    setExpandedRowKeys([]);
    setGenerating(false);
  };

  const handleSave = async () => {
    if (
      !scenarioId ||
      !proposal?.lots?.length ||
      !criteria ||
      savingRef.current
    ) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError("");
    showLoading({
      title: "Saving Project Lots",
      description: "Please wait while we save the project lots.",
    });

    try {
      const payload = {
        method: criteria.method,
        lots: proposal.lots.map((lot) => ({
          sequence: lot.sequence,
          code: lot.code,
          name: lot.name,
          grouping_unit_id: lot.grouping_unit_id ?? null,
          estimated_cost: lot.estimated_cost ?? null,
          candidates: (lot.candidates ?? []).map((candidate) => ({
            id: candidate.id,
            name: candidate.name,
          })),
        })),
      };

      await createProjectLots(scenarioId, payload);

      showSuccess("Success", "Project lots generated successfully.");

      onCancel();
    } catch (err) {
      showError("Error", getError(err));
      setError(getError(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
      hideLoading();
    }
  };

  const currency = project?.currency || "TZS";

  const columns = [
    {
      title: "#",
      dataIndex: "sequence",
      width: 65,
      fixed: "left",
    },
    {
      title: "Proposed lot",
      dataIndex: "name",
      minWidth: 230,
      render: (value) => <Text strong>{toSmartTitleCase(value)}</Text>,
    },
    {
      title: "Candidates",
      dataIndex: "candidate_count",
      align: "center",
      width: 125,
    },
    {
      title: "Estimated cost",
      dataIndex: "estimated_cost",
      align: "right",
      width: 230,
      render: (value) => formatMoney(value, currency),
    },
  ];

  return (
    <>
      <Modal
        open={open}
        width={1400}
        centered
        destroyOnHidden
        mask={{ closable: false }}
        keyboard={!saving && !generating}
        closable={!saving && !generating}
        className="rea-lot-generation-modal"
        onCancel={() => {
          if (!saving && !generating) {
            onCancel?.();
          }
        }}
        title={
          <div className="rea-lot-generation-modal__heading">
            <div className="rea-lot-generation-modal__heading-icon">
              <ClusterOutlined />
            </div>

            <div>
              <Title level={4}>Generate Project Lots</Title>

              <Text type="secondary">
                Configure criteria, review generated lots, then save.
              </Text>
            </div>
          </div>
        }
        footer={
          <div className="rea-lot-generation-modal__footer">
            <Text
              type="secondary"
              className="rea-lot-generation-modal__footer-note"
            >
              {proposal
                ? "Generated lots have not been saved."
                : "Choose a method to generate proposed lots."}
            </Text>

            <Space size={12} wrap className="rea-lot-generation-modal__actions">
              <Button
                disabled={saving || generating}
                onClick={() => onCancel?.()}
              >
                Cancel
              </Button>

              {proposal ? (
                <>
                  <Button
                    icon={<ReloadOutlined />}
                    disabled={saving}
                    onClick={handleCriteriaChange}
                  >
                    Change Criteria
                  </Button>

                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    disabled={!proposal.lots.length}
                    onClick={handleSave}
                  >
                    Save Lots
                  </Button>
                </>
              ) : (
                <Button
                  type="primary"
                  icon={<ClusterOutlined />}
                  loading={generating}
                  onClick={handleGenerate}
                >
                  Generate Lots
                </Button>
              )}
            </Space>
          </div>
        }
      >
        <div className="rea-lot-generation-modal__body">
          {error && (
            <Alert
              type="error"
              showIcon
              title="Request failed"
              description={error}
              closable
              onClose={() => setError("")}
              className="rea-lot-generation-modal__error"
            />
          )}

          <Row gutter={[28, 24]}>
            <Col xs={24} lg={7}>
              <div className="rea-lot-generation-modal__settings">
                <div className="rea-lot-generation-modal__section-title">
                  Generation criteria
                </div>

                <Form
                  form={form}
                  layout="vertical"
                  requiredMark="optional"
                  disabled={Boolean(proposal) || generating || saving}
                >
                  <Form.Item
                    name="method"
                    label="Generation method"
                    rules={[{ required: true }]}
                  >
                    <Radio.Group className="rea-lot-generation-modal__methods">
                      {METHODS.map((item) => (
                        <Radio
                          key={item.value}
                          value={item.value}
                          className="rea-lot-generation-modal__method mb-2"
                        >
                          <span className="rea-lot-generation-modal__method-icon">
                            {item.icon}
                          </span>

                          <span className="rea-lot-generation-modal__method-text">
                            <strong>{item.label}</strong>

                            <small>{item.description}</small>
                          </span>
                        </Radio>
                      ))}
                    </Radio.Group>
                  </Form.Item>

                  {method === "administrative" && (
                    <Form.Item
                      name="target_level"
                      label="Administrative grouping level"
                      rules={[
                        {
                          required: true,
                          message: "Select a grouping level",
                        },
                      ]}
                    >
                      <Select
                        options={LEVELS}
                        showSearch
                        optionFilterProp="label"
                        placeholder="Select level"
                      />
                    </Form.Item>
                  )}

                  {method === "candidate_count" && (
                    <Form.Item
                      name="candidate_limit"
                      label="Maximum candidates per lot"
                      rules={[
                        {
                          required: true,
                          message: "Enter a candidate limit",
                        },
                      ]}
                    >
                      <InputNumber
                        min={1}
                        precision={0}
                        style={{ width: "100%" }}
                      />
                    </Form.Item>
                  )}

                  {method === "budget" && (
                    <Form.Item
                      name="budget_limit"
                      label="Maximum budget per lot (TZS)"
                      rules={[
                        {
                          required: true,
                          message: "Enter a budget limit",
                        },
                      ]}
                    >
                      <InputNumber
                        stringMode
                        min="0.01"
                        precision={2}
                        style={{ width: "100%" }}
                        placeholder="500000000"
                      />
                    </Form.Item>
                  )}
                </Form>
              </div>
            </Col>

            <Col xs={24} lg={17}>
              <div className="rea-lot-generation-modal__results">
                <div className="rea-lot-generation-modal__results-heading">
                  <div className="rea-lot-generation-modal__section-title">
                    Generated lots
                  </div>

                  {proposal && (
                    <Tag color="green">
                      {METHODS.find((item) => item.value === proposal.method)
                        ?.label || proposal.method}
                    </Tag>
                  )}
                </div>

                {generating ? (
                  <div className="rea-lot-generation-modal__empty">
                    <Text type="secondary">Generating proposed lots…</Text>
                  </div>
                ) : !proposal ? (
                  <div className="rea-lot-generation-modal__empty">
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="Choose criteria and click Generate Lots."
                    />
                  </div>
                ) : (
                  <>
                    <Row
                      gutter={[12, 12]}
                      className="rea-lot-generation-modal__stats"
                    >
                      <Col xs={12} sm={8}>
                        <div className="rea-lot-generation-modal__stat">
                          <Statistic
                            title="Candidates"
                            value={proposal.summary.total_candidates ?? 0}
                            prefix={<ApartmentOutlined />}
                          />
                        </div>
                      </Col>

                      <Col xs={12} sm={8}>
                        <div className="rea-lot-generation-modal__stat">
                          <Statistic
                            title="Generated lots"
                            value={
                              proposal.summary.total_lots ??
                              proposal.lots.length
                            }
                            prefix={<ClusterOutlined />}
                          />
                        </div>
                      </Col>
                      <Col xs={12} sm={8}>
                        <div className="rea-lot-generation-modal__stat">
                          <Statistic
                            title="Total Estimated Budget"
                            value={Number(scenario.budget_limit ?? 0)}
                            precision={2}
                            prefix="TZS"
                            formatter={(value) =>
                              new Intl.NumberFormat("en-TZ", {
                                maximumFractionDigits: 2,
                              }).format(Number(value))
                            }
                          />
                        </div>
                      </Col>
                    </Row>

                    <div className="rea-lot-generation-modal__table">
                      <Table
                        size="small"
                        rowKey={(record) => String(record.sequence)}
                        columns={columns}
                        dataSource={proposal.lots}
                        pagination={false}
                        scroll={{
                          x: 800,
                          y: 410,
                        }}
                        expandable={{
                          expandedRowKeys,
                          onExpandedRowsChange: (keys) => {
                            setExpandedRowKeys([...keys]);
                          },

                          rowExpandable: (record) =>
                            Array.isArray(record.candidates) &&
                            record.candidates.length > 0,

                          expandedRowRender: (record) => (
                            <div className="rea-lot-generation-modal__candidates">
                              <Text strong>
                                Candidate Areas ({record.candidates.length})
                              </Text>

                              <div className="rea-lot-generation-modal__candidate-list">
                                {record.candidates.map((candidate, index) => (
                                  <div
                                    key={candidate.id}
                                    className="rea-lot-generation-modal__candidate-item"
                                  >
                                    <span className="rea-lot-generation-modal__candidate-number">
                                      {index + 1}
                                    </span>

                                    <Text>
                                      {toSmartTitleCase(candidate.name)}
                                    </Text>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ),
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            </Col>
          </Row>
        </div>
      </Modal>
    </>
  );
};
