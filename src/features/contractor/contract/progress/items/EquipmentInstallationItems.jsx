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
  Table,
} from "antd";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";

import dayjs from "dayjs";

import { loadDictionaryItemAll } from "@/services/dictionaryService";

import {
  createItemKey,
  createPoint,
  formatQuantity,
  getErrorMessage,
} from "../utils";

export default function EquipmentInstallationItems({
  workDate,
  items = [],
  onChange,
  lookups,
  disabled,
}) {
  const [form] = Form.useForm();

  const [equipmentTypes, setEquipmentTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const dictionaryId = lookups?.dictionaryIds?.equipmentType;

  useEffect(() => {
    let active = true;

    if (!dictionaryId) {
      setError("Equipment type dictionary is not configured.");
      return;
    }

    setLoading(true);
    setError("");

    loadDictionaryItemAll({
      dictionary: dictionaryId,
    })
      .then((response) => {
        const records = Array.isArray(response)
          ? response
          : response?.results || response?.data || [];

        if (active) {
          setEquipmentTypes(
            records
              .filter((item) => item.is_active !== false)
              .map((item) => ({
                value: item.id,
                label: item.name,
              })),
          );
        }
      })
      .catch((error) => {
        if (active) {
          setError(getErrorMessage(error, "Unable to load equipment types."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dictionaryId]);

  const handleAdd = async () => {
    setError("");

    try {
      const values = await form.validateFields();

      const serialNumber = values.serial_number?.trim() || null;

      if (
        serialNumber &&
        items.some(
          (item) =>
            item.serial_number?.toLowerCase() === serialNumber.toLowerCase(),
        )
      ) {
        setError("Equipment serial number already added.");
        return;
      }

      if (values.capacity != null && !values.capacity_unit?.trim()) {
        setError("Enter the capacity unit.");
        return;
      }

      onChange((previous) => [
        ...previous,
        {
          _key: createItemKey(),
          equipment_type: values.equipment_type,
          serial_number: serialNumber,
          capacity:
            values.capacity != null ? Number(values.capacity).toFixed(3) : null,
          capacity_unit: values.capacity_unit?.trim() || "",
          installation_point: createPoint(values.longitude, values.latitude),
          installed_at: values.installed_at.format("YYYY-MM-DD"),
          remarks: values.remarks?.trim() || null,
        },
      ]);

      form.resetFields();
    } catch (error) {
      if (!error.errorFields) {
        setError(error.message || "Unable to add equipment.");
      }
    }
  };

  const columns = [
    {
      title: "Equipment",
      dataIndex: "equipment_type",
      render: (value, record) => (
        <div className="wpm-table-item">
          <strong>
            {equipmentTypes.find((item) => String(item.value) === String(value))
              ?.label || value}
          </strong>

          <span>{record.serial_number || "No serial number"}</span>
        </div>
      ),
    },
    {
      title: "Capacity",
      dataIndex: "capacity",
      render: (value, record) =>
        value != null
          ? `${formatQuantity(value)} ${record.capacity_unit}`
          : "—",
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
        <h3>Equipment Installation</h3>
        <p>Select an equipment type and register the completed installation.</p>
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
                name="equipment_type"
                label="Equipment Type"
                rules={[{ required: true }]}
              >
                <Select
                  showSearch
                  loading={loading}
                  optionFilterProp="label"
                  placeholder="Select equipment type"
                  options={equipmentTypes}
                />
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
              <Form.Item name="capacity" label="Capacity">
                <InputNumber
                  min={0}
                  precision={3}
                  style={{ width: "100%" }}
                  placeholder="Enter capacity"
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="capacity_unit"
                label="Capacity Unit"
                rules={[{ max: 30 }]}
              >
                <Input placeholder="kVA, kW, A, etc." />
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
                <Input.TextArea
                  rows={2}
                  placeholder="Optional installation remarks"
                />
              </Form.Item>
            </Col>
          </Row>

          <div className="wpm-installation-actions">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              Add Equipment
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
        <h3>Installed Equipment</h3>
        <span>{items.length} items</span>
      </div>

      <Table
        rowKey="_key"
        size="small"
        columns={columns}
        dataSource={items}
        pagination={{ pageSize: 5, hideOnSinglePage: true }}
        scroll={{ x: 550 }}
        locale={{ emptyText: "No equipment added yet." }}
      />
    </div>
  );
}
