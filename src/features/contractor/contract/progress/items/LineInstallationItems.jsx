/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

import {
  Alert,
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Table,
} from "antd";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";

import dayjs from "dayjs";

import { loadAvailablePoleLines } from "@/services/executionService";

import {
  createItemKey,
  formatQuantity,
  calculateCompletedQuantity,
  getErrorMessage,
} from "../utils";

export default function LineInstallationItems({
  contractId,
  voltageType,
  workDate,
  items = [],
  onChange,
  disabled,
}) {
  const [form] = Form.useForm();

  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const validVoltageType = ["mv", "lv", "other"].includes(voltageType);

  const lineId = Form.useWatch("line", form);

  const selectedLine = lines.find(
    (item) => String(item.value) === String(lineId),
  );

  const availableLines = lines.filter((line) => {
    if (line.voltage_type !== voltageType) return false;
    const alreadyAdded = items.some(
      (item) => String(item.line) === String(line.value),
    );

    if (alreadyAdded) return false;

    const surveyedLength = Number(line.surveyed_length);

    if (!Number.isFinite(surveyedLength) || surveyedLength <= 0) {
      return false;
    }

    if (!line.length_unit) return false;

    return true;
  });

  useEffect(() => {
    let active = true;

    setLines([]);
    form.setFieldsValue({ line: undefined, installed_length: undefined });
    setError("");
    setLoading(Boolean(contractId && validVoltageType));

    if (!contractId) return;
    if (!validVoltageType) {
      setError("Select a milestone with a valid line voltage type.");
      return;
    }

    Promise.resolve()
      .then(() =>
        loadAvailablePoleLines({
          contractId,
          voltageType,
        }),
      )
      .then((data) => {
        if (active) {
          setLines(
            (Array.isArray(data) ? data : data?.results || [])
              .filter((item) => item.voltage_type === voltageType)
              .map((item) => ({
                ...item,
                value: item.value ?? item.id,
                label: item.label ?? item.name ?? String(item.id),
              })),
          );
        }
      })
      .catch((error) => {
        if (active) {
          setError(
            getErrorMessage(error, "Unable to load available pole lines."),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [contractId, voltageType, validVoltageType, form]);

  const handleLineChange = (value) => {
    setError("");

    const line = lines.find((item) => String(item.value) === String(value));

    const surveyedLength = Number(line?.surveyed_length);

    form.setFieldValue(
      "installed_length",
      Number.isFinite(surveyedLength) && surveyedLength > 0
        ? surveyedLength
        : undefined,
    );
  };

  const handleAdd = async () => {
    if (disabled || loading || !validVoltageType) return;

    setError("");

    try {
      const values = await form.validateFields();

      const line = lines.find(
        (item) => String(item.value) === String(values.line),
      );

      if (!line) {
        setError("Select a valid pole line.");
        return;
      }

      if (line.voltage_type !== voltageType) {
        setError(
          "The selected pole line voltage does not match the milestone.",
        );
        return;
      }

      if (!line.length_unit) {
        setError("The selected line has no length unit.");
        return;
      }

      const length = Number(line.surveyed_length);

      if (!Number.isFinite(length) || length <= 0) {
        setError("The selected line has no valid surveyed length.");
        return;
      }

      const alreadyAdded = items.some(
        (item) => String(item.line) === String(values.line),
      );

      if (alreadyAdded) {
        setError("The selected line has already been added.");
        return;
      }

      const existingUnits = items.map(
        (item) =>
          lines.find((option) => String(option.value) === String(item.line))
            ?.length_unit,
      );

      if (existingUnits.some((unit) => unit !== line.length_unit)) {
        setError("All line installations must use the same length unit.");
        return;
      }

      if (!values.installed_at || !values.installed_at.isValid()) {
        setError("Select a valid installation date.");
        return;
      }

      if (
        values.installed_at.isAfter(dayjs(), "day") ||
        (workDate && values.installed_at.isAfter(dayjs(workDate), "day"))
      ) {
        setError(
          "Installation date cannot be later than the work date or today.",
        );
        return;
      }

      const newItem = {
        _key: createItemKey(),
        line: values.line,
        installed_length: length.toFixed(3),
        installed_geometry: null,
        installed_at: values.installed_at.format("YYYY-MM-DD"),
        remarks: values.remarks?.trim() || null,
      };

      onChange((previous) => {
        const exists = previous.some(
          (item) => String(item.line) === String(newItem.line),
        );

        if (exists) return previous;

        return [...previous, newItem];
      });

      form.resetFields();

      form.setFieldValue("installed_at", workDate ? dayjs(workDate) : dayjs());
    } catch (error) {
      if (!error.errorFields) {
        setError(error.message || "Unable to add line installation.");
      }
    }
  };

  const handleRemove = (key) => {
    if (disabled) return;

    onChange((previous) => previous.filter((item) => item._key !== key));

    setError("");
  };

  const columns = [
    {
      title: "Pole Line",
      dataIndex: "line",
      render: (value) =>
        lines.find((item) => String(item.value) === String(value))?.label ||
        value,
    },
    {
      title: "Installed Length",
      dataIndex: "installed_length",
      render: (value, record) => {
        const line = lines.find(
          (item) => String(item.value) === String(record.line),
        );

        return `${formatQuantity(value)} ${line?.length_unit || ""}`;
      },
    },
    {
      title: "Installation Date",
      dataIndex: "installed_at",
      render: (value) => (value ? dayjs(value).format("DD MMM YYYY") : "—"),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      render: (value) => value || "—",
    },
    {
      title: "",
      width: 45,
      render: (_, record) => (
        <Button
          type="text"
          danger
          disabled={disabled}
          icon={<DeleteOutlined />}
          aria-label="Remove line installation"
          onClick={() => handleRemove(record._key)}
        />
      ),
    },
  ];

  const totalLength = calculateCompletedQuantity("line", items);

  const totalUnit = lines.find(
    (line) => String(line.value) === String(items[0]?.line),
  )?.length_unit;

  return (
    <div className="wpm-installation">
      <div className="wpm-section-heading">
        <h3>Line Installation</h3>

        <p>
          Select available pole lines to record installation progress. The
          installed length is automatically determined from the surveyed line
          length.
        </p>
      </div>

      <div className="wpm-installation-form">
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          disabled={disabled}
          initialValues={{
            installed_at: workDate ? dayjs(workDate) : dayjs(),
          }}
        >
          <Row gutter={[16, 0]}>
            <Col span={24}>
              <Form.Item
                name="line"
                label="Pole Line"
                rules={[
                  {
                    required: true,
                    message: "Select a completed pole line.",
                  },
                ]}
              >
                <Select
                  showSearch
                  loading={loading}
                  optionFilterProp="label"
                  placeholder={
                    validVoltageType
                      ? `Select available ${voltageType.toUpperCase()} pole line`
                      : "Select a valid line milestone"
                  }
                  options={availableLines}
                  disabled={
                    disabled || loading || !contractId || !validVoltageType
                  }
                  onChange={handleLineChange}
                  notFoundContent={
                    loading
                      ? "Loading available pole lines..."
                      : "No available pole lines."
                  }
                />
              </Form.Item>
            </Col>

            {selectedLine && (
              <Col span={24}>
                <div className="wpm-line-information">
                  <div>
                    <span>Surveyed Length</span>

                    <strong>
                      {selectedLine.surveyed_length != null
                        ? formatQuantity(selectedLine.surveyed_length)
                        : "—"}{" "}
                      {selectedLine.length_unit}
                    </strong>
                  </div>

                  <div>
                    <span>Approved Poles</span>

                    <strong>
                      {selectedLine.approved_poles ?? "—"} /{" "}
                      {selectedLine.total_poles ?? "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Voltage Type</span>

                    <strong>
                      {selectedLine.voltage_type?.toUpperCase() || "—"}
                    </strong>
                  </div>
                </div>
              </Col>
            )}

            <Col xs={24} md={12}>
              <Form.Item
                label="Installed Length"
                extra="Automatically determined from the selected pole line."
              >
                <Space.Compact block>
                  <Form.Item
                    name="installed_length"
                    noStyle
                    rules={[
                      {
                        required: true,
                        message: "Installed length is required.",
                      },
                      {
                        type: "number",
                        min: 0.001,
                        message: "Installed length must be positive.",
                      },
                    ]}
                  >
                    <InputNumber
                      min={0.001}
                      precision={3}
                      disabled
                      controls={false}
                      style={{ width: "100%" }}
                      placeholder="Automatically calculated"
                    />
                  </Form.Item>

                  <Input
                    readOnly
                    disabled
                    value={selectedLine?.length_unit || "—"}
                    style={{
                      width: 65,
                      textAlign: "center",
                      flexShrink: 0,
                    }}
                  />
                </Space.Compact>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="installed_at"
                label="Installation Date"
                rules={[
                  {
                    required: true,
                    message: "Select installation date.",
                  },
                ]}
              >
                <DatePicker
                  format="DD MMM YYYY"
                  style={{ width: "100%" }}
                  disabledDate={(date) =>
                    date &&
                    (date.isAfter(dayjs(), "day") ||
                      (workDate && date.isAfter(dayjs(workDate), "day")))
                  }
                />
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item name="remarks" label="Remarks">
                <Input.TextArea
                  rows={2}
                  placeholder="Describe the completed line installation"
                />
              </Form.Item>
            </Col>
          </Row>

          <div className="wpm-installation-actions">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleAdd}
              disabled={disabled || loading || !lineId || !validVoltageType}
            >
              Add Line Installation
            </Button>
          </div>
        </Form>
      </div>

      {error && (
        <Alert
          type="error"
          showIcon
          description={error}
          className="wpm-error"
        />
      )}

      <div className="wpm-items-heading">
        <h3>Installed Lines</h3>

        <span>
          Total: {formatQuantity(totalLength)} {totalUnit || ""}
        </span>
      </div>

      <Table
        rowKey="_key"
        size="small"
        columns={columns}
        dataSource={items}
        pagination={{
          pageSize: 5,
          hideOnSinglePage: true,
        }}
        scroll={{ x: 650 }}
        locale={{
          emptyText: "No line installations added yet.",
        }}
      />

      {items.length > 0 && (
        <Alert
          type="info"
          showIcon
          description="For milestone-costed line installations, associated pole work payment coverage will be calculated automatically when work progress is saved."
          style={{ marginTop: 16 }}
        />
      )}
    </div>
  );
}
