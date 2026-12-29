/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

import {
  Alert,
  Button,
  Col,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Table,
} from "antd";

import { DeleteOutlined, InboxOutlined, PlusOutlined } from "@ant-design/icons";

import { loadMaterialAll } from "@/services/executionService";

import { createItemKey, formatQuantity } from "./utils";

export default function WorkProgressMaterialUsage({
  contractId,
  items,
  onChange,
}) {
  const [materials, setMaterials] = useState([]);
  const [materialId, setMaterialId] = useState(undefined);
  const [quantity, setQuantity] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    setMaterials([]);
    setMaterialId(undefined);
    setQuantity(null);
    setError("");
    setLoading(Boolean(contractId));

    if (!contractId) return;

    loadMaterialAll({ contractId })
      .then((data) => {
        if (!active) return;

        setMaterials(
          (data.results || []).map((item) => ({
            ...item,
            value: item.id,
            label: `${item.material_code} - ${item.material_name}`,
          })),
        );
      })
      .catch(() => {
        if (active) {
          setMaterials([]);
          setError("Unable to load contract materials.");
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [contractId]);

  const selectedMaterial = materials.find(
    (item) => String(item.value) === String(materialId),
  );

  const handleAdd = () => {
    setError("");

    if (!selectedMaterial) {
      setError("Select a material.");
      return;
    }

    if (!quantity || quantity <= 0) {
      setError("Enter a positive quantity.");
      return;
    }

    if (
      selectedMaterial.available_quantity != null &&
      Number(quantity) > Number(selectedMaterial.available_quantity)
    ) {
      setError("Quantity exceeds available material stock.");
      return;
    }

    if (
      items.some((item) => String(item.material_item) === String(materialId))
    ) {
      setError("This material has already been added.");
      return;
    }

    onChange((previous) => [
      ...previous,
      {
        _key: createItemKey(),
        material_item: materialId,
        quantity_used: Number(quantity).toFixed(3),
        remarks: remarks.trim() || null,
      },
    ]);

    setMaterialId(undefined);
    setQuantity(null);
    setRemarks("");
  };

  const columns = [
    {
      title: "Material",
      dataIndex: "material_item",
      render: (value) =>
        materials.find((item) => String(item.value) === String(value))?.label ||
        `Material #${value}`,
    },
    {
      title: "Quantity Used",
      dataIndex: "quantity_used",
      render: formatQuantity,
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
    <div className="wpm-materials">
      <div className="wpm-section-heading">
        <h3>
          <InboxOutlined /> Material Usage
          <small>Optional</small>
        </h3>

        <p>Record materials consumed during this work.</p>
      </div>

      <Row gutter={[12, 0]} align="bottom">
        <Col xs={24} md={10}>
          <Form.Item label="Material">
            <Select
              showSearch
              allowClear
              optionFilterProp="label"
              value={materialId}
              loading={loading}
              placeholder="Select material"
              options={materials.map((item) => ({
                ...item,
                disabled: items.some(
                  (record) =>
                    String(record.material_item) === String(item.value),
                ),
              }))}
              onChange={(value) => {
                setMaterialId(value);
                setQuantity(null);
              }}
            />
          </Form.Item>
        </Col>

        <Col xs={24} md={5}>
          <Form.Item label="Quantity Used">
            <InputNumber
              min={0.001}
              precision={3}
              value={quantity}
              onChange={setQuantity}
              style={{ width: "100%" }}
            />
          </Form.Item>
        </Col>

        <Col xs={18} md={6}>
          <Form.Item label="Remarks">
            <Input
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
              placeholder="Optional"
            />
          </Form.Item>
        </Col>

        <Col xs={6} md={3}>
          <Form.Item>
            <Button block icon={<PlusOutlined />} onClick={handleAdd}>
              Add
            </Button>
          </Form.Item>
        </Col>
      </Row>

      {selectedMaterial?.available_quantity != null && (
        <p className="wpm-stock-info">
          Available stock:{" "}
          <strong>
            {formatQuantity(selectedMaterial.available_quantity)}{" "}
            {selectedMaterial.unit || ""}
          </strong>
        </p>
      )}

      {error && (
        <Alert
          type="error"
          showIcon
          description={error}
          className="wpm-error"
        />
      )}

      {items.length > 0 && (
        <Table
          rowKey="_key"
          size="small"
          columns={columns}
          dataSource={items}
          pagination={false}
          scroll={{ x: 450 }}
        />
      )}
    </div>
  );
}
