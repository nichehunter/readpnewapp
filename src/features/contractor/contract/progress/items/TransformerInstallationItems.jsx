"use client";

import { useState } from "react";

import {
  Alert,
  Button,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Table,
} from "antd";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";

import dayjs from "dayjs";

import { createItemKey, createPoint, formatQuantity } from "../utils";

export default function TransformerInstallationItems({
  workDate,
  items = [],
  onChange,
  disabled,
}) {
  const [form] = Form.useForm();
  const [error, setError] = useState("");

  const handleAdd = async () => {
    setError("");

    try {
      const values = await form.validateFields();

      const transformerNumber = values.transformer_number.trim();

      const serialNumber = values.serial_number?.trim() || null;

      if (
        items.some(
          (item) =>
            item.transformer_number.toLowerCase() ===
            transformerNumber.toLowerCase(),
        )
      ) {
        setError("Transformer number already added.");
        return;
      }

      if (
        serialNumber &&
        items.some(
          (item) =>
            item.serial_number?.toLowerCase() === serialNumber.toLowerCase(),
        )
      ) {
        setError("Transformer serial number already added.");
        return;
      }

      onChange((previous) => [
        ...previous,
        {
          _key: createItemKey(),
          transformer_number: transformerNumber,
          serial_number: serialNumber,
          capacity_kva: Number(values.capacity_kva).toFixed(3),
          feeder_name: values.feeder_name?.trim() || null,
          installation_point: createPoint(values.longitude, values.latitude),
          installed_at: values.installed_at.format("YYYY-MM-DD"),
          remarks: values.remarks?.trim() || null,
        },
      ]);

      form.resetFields();
    } catch (error) {
      if (!error.errorFields) {
        setError(error.message || "Unable to add transformer.");
      }
    }
  };

  const columns = [
    {
      title: "Transformer",
      dataIndex: "transformer_number",
      render: (value, record) => (
        <div className="wpm-table-item">
          <strong>{value}</strong>
          <span>{record.serial_number || "No serial number"}</span>
        </div>
      ),
    },
    {
      title: "Capacity",
      dataIndex: "capacity_kva",
      render: (value) => `${formatQuantity(value)} kVA`,
    },
    {
      title: "Feeder",
      dataIndex: "feeder_name",
      render: (value) => value || "—",
    },
    {
      title: "Installation Date",
      dataIndex: "installed_at",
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
          onClick={() =>
            onChange((previous) =>
              previous.filter((item) => item._key !== record._key),
            )
          }
        />
      ),
    },
  ];

  return (
    <div className="wpm-installation">
      <div className="wpm-section-heading">
        <h3>Transformer Installation</h3>
        <p>
          Register installed transformers, technical specifications and
          geographic locations.
        </p>
      </div>

      <div className="wpm-installation-form">
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          disabled={disabled}
          initialValues={{
            installed_at: dayjs(workDate),
          }}
        >
          <Row gutter={[16, 0]}>
            <Col xs={24} md={12}>
              <Form.Item
                name="transformer_number"
                label="Transformer Number"
                rules={[{ required: true, whitespace: true }, { max: 100 }]}
              >
                <Input placeholder="Enter transformer number" />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="serial_number"
                label="Serial Number"
                rules={[{ max: 100 }]}
              >
                <Input placeholder="Enter serial number" />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="capacity_kva"
                label="Capacity (kVA)"
                rules={[{ required: true }, { type: "number", min: 0.001 }]}
              >
                <InputNumber
                  min={0.001}
                  max={999999999.999}
                  precision={3}
                  style={{ width: "100%" }}
                  placeholder="Enter capacity"
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="feeder_name"
                label="Feeder Name"
                rules={[{ max: 255 }]}
              >
                <Input placeholder="Enter feeder name" />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="installed_at"
                label="Installation Date"
                rules={[{ required: true }]}
              >
                <DatePicker
                  format="DD MMM YYYY"
                  style={{ width: "100%" }}
                  disabledDate={(date) =>
                    date && date.isAfter(dayjs(workDate), "day")
                  }
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="latitude"
                label="Latitude"
                rules={[
                  { required: true },
                  { type: "number", min: -90, max: 90 },
                ]}
              >
                <InputNumber
                  min={-90}
                  max={90}
                  precision={7}
                  style={{ width: "100%" }}
                  placeholder="-6.7924000"
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="longitude"
                label="Longitude"
                rules={[
                  { required: true },
                  { type: "number", min: -180, max: 180 },
                ]}
              >
                <InputNumber
                  min={-180}
                  max={180}
                  precision={7}
                  style={{ width: "100%" }}
                  placeholder="39.2083000"
                />
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item name="remarks" label="Remarks">
                <Input.TextArea rows={2} placeholder="Optional remarks" />
              </Form.Item>
            </Col>
          </Row>

          <div className="wpm-installation-actions">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              Add Transformer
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
        <h3>Installed Transformers</h3>
        <span>{items.length} transformers</span>
      </div>

      <Table
        rowKey="_key"
        size="small"
        columns={columns}
        dataSource={items}
        pagination={{ pageSize: 5, hideOnSinglePage: true }}
        scroll={{ x: 650 }}
        locale={{ emptyText: "No transformers added yet." }}
      />
    </div>
  );
}
