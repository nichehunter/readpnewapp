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

import { AimOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";

import dayjs from "dayjs";

import { loadAvailablePoles } from "@/services/executionService";

import { createItemKey, createPoint, getErrorMessage } from "../utils";

export default function PoleInstallationItems({
  contractId,
  locationId,
  workDate,
  items = [],
  onChange,
  disabled,
}) {
  const [form] = Form.useForm();

  const [poles, setPoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locationAccuracy, setLocationAccuracy] = useState(null);

  useEffect(() => {
    let active = true;

    setPoles([]);
    setError("");
    setLoadError("");
    setLoading(Boolean(contractId && locationId));

    form.setFieldValue("pole", undefined);

    if (!contractId || !locationId) return;

    loadAvailablePoles({
      contractId,
      locationId,
    })
      .then((response) => {
        if (!active) return;

        const records = Array.isArray(response)
          ? response
          : response?.results || [];

        setPoles(
          records
            .filter((pole) => pole.id != null && !pole.is_installed)
            .map((pole) => ({
              ...pole,
              value: pole.id,
              label: pole.line_name
                ? `${pole.pole_number} - ${pole.line_name}`
                : pole.pole_number,
            })),
        );
      })
      .catch((error) => {
        if (!active) return;

        setPoles([]);

        setLoadError(getErrorMessage(error, "Unable to load available poles."));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [contractId, locationId, form]);

  const usedPoleIds = new Set(items.map((item) => String(item.pole)));

  const availablePoles = poles.filter(
    (pole) => !pole.is_installed && !usedPoleIds.has(String(pole.value)),
  );

  const handleCurrentLocation = () => {
    if (locating || disabled) return;

    setLocationError("");
    setLocationAccuracy(null);

    if (!window.isSecureContext) {
      setLocationError(
        "Current location requires a secure HTTPS connection. Please enter coordinates manually.",
      );
      return;
    }

    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;

        form.setFields([
          {
            name: "latitude",
            value: Number(latitude.toFixed(7)),
            errors: [],
          },
          {
            name: "longitude",
            value: Number(longitude.toFixed(7)),
            errors: [],
          },
        ]);

        setLocationAccuracy(
          Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        );

        setLocationError("");
        setLocating(false);
      },

      (error) => {
        setLocating(false);
        setLocationAccuracy(null);

        switch (error.code) {
          case 1:
            setLocationError(
              "Location permission denied. Allow location access or enter coordinates manually.",
            );
            break;

          case 2:
            setLocationError(
              "Current location is unavailable. Enable location services or enter coordinates manually.",
            );
            break;

          case 3:
            setLocationError("Location request timed out. Please try again.");
            break;

          default:
            setLocationError("Unable to retrieve your current location.");
        }
      },

      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      },
    );
  };

  const handleManualLocationChange = () => {
    setLocationAccuracy(null);
    setLocationError("");
  };

  const handleAdd = async () => {
    if (
      disabled ||
      locating ||
      loading ||
      loadError ||
      !contractId ||
      !locationId
    ) {
      return;
    }

    setError("");

    try {
      const values = await form.validateFields();

      if (items.some((item) => String(item.pole) === String(values.pole))) {
        setError("This pole has already been added.");
        return;
      }

      const selectedPole = availablePoles.find(
        (pole) => String(pole.value) === String(values.pole),
      );

      if (!selectedPole) {
        setError("The selected pole is no longer available for erection.");
        return;
      }

      const hasLongitude = values.longitude != null;
      const hasLatitude = values.latitude != null;

      if (hasLongitude !== hasLatitude) {
        setError("Provide both latitude and longitude.");
        return;
      }

      const newItem = {
        _key: createItemKey(),
        pole: selectedPole.value,
        installed_at: values.installed_at.format("YYYY-MM-DD"),
        actual_point: createPoint(values.longitude, values.latitude),
        remarks: values.remarks?.trim() || null,
      };

      onChange((previous) => {
        const alreadyAdded = previous.some(
          (item) => String(item.pole) === String(newItem.pole),
        );

        if (alreadyAdded) {
          return previous;
        }

        return [...previous, newItem];
      });

      form.resetFields();

      setLocationError("");
      setLocationAccuracy(null);
    } catch (error) {
      if (!error.errorFields) {
        setError(error.message || "Unable to add pole.");
      }
    }
  };

  const handleRemove = (record) => {
    if (disabled) return;

    onChange((previous) =>
      previous.filter((item) => item._key !== record._key),
    );

    setError("");
  };

  const columns = [
    {
      title: "Pole",
      dataIndex: "pole",
      render: (value) =>
        poles.find((item) => String(item.value) === String(value))?.label ||
        value,
    },
    {
      title: "Erection Date",
      dataIndex: "installed_at",
      render: (value) => (value ? dayjs(value).format("DD MMM YYYY") : "—"),
    },
    {
      title: "Coordinates",
      dataIndex: "actual_point",
      render: (point) =>
        point
          ? `${point.coordinates[1]}, ${point.coordinates[0]}`
          : "Not provided",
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
          onClick={() => handleRemove(record)}
        />
      ),
    },
  ];

  return (
    <div className="wpm-installation">
      <div className="wpm-section-heading">
        <h3>Pole Erection</h3>

        <p>
          Select available scheduled poles and record their actual erection
          information.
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
            <Col xs={24} md={16}>
              <Form.Item
                name="pole"
                label="Available Pole"
                extra={
                  !loading && !loadError && contractId && locationId
                    ? `${availablePoles.length} ${
                        availablePoles.length === 1 ? "pole" : "poles"
                      } available for erection`
                    : undefined
                }
                rules={[
                  {
                    required: true,
                    message: "Select an available pole.",
                  },
                ]}
              >
                <Select
                  showSearch
                  allowClear
                  loading={loading}
                  disabled={
                    disabled ||
                    loading ||
                    Boolean(loadError) ||
                    !contractId ||
                    !locationId ||
                    availablePoles.length === 0
                  }
                  optionFilterProp="label"
                  placeholder="Select available pole"
                  notFoundContent={
                    loading
                      ? "Loading available poles..."
                      : loadError
                        ? "Unable to load poles"
                        : "No available poles"
                  }
                  options={availablePoles}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="installed_at"
                label="Erection Date"
                rules={[
                  {
                    required: true,
                    message: "Select erection date.",
                  },
                  {
                    validator: (_, value) => {
                      if (!value) {
                        return Promise.resolve();
                      }

                      if (value.isAfter(dayjs(), "day")) {
                        return Promise.reject(
                          new Error("Erection date cannot be in the future."),
                        );
                      }

                      if (workDate && value.isAfter(dayjs(workDate), "day")) {
                        return Promise.reject(
                          new Error(
                            "Erection date cannot be after the work date.",
                          ),
                        );
                      }

                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <DatePicker
                  format="DD MMM YYYY"
                  style={{ width: "100%" }}
                  disabledDate={(date) =>
                    Boolean(
                      date &&
                      (date.isAfter(dayjs(), "day") ||
                        (workDate && date.isAfter(dayjs(workDate), "day"))),
                    )
                  }
                />
              </Form.Item>
            </Col>

            {loadError && (
              <Col span={24}>
                <Alert
                  type="error"
                  showIcon
                  title="Unable to load available poles"
                  description={loadError}
                  className="wpm-error"
                />
              </Col>
            )}

            {!loading &&
              !loadError &&
              contractId &&
              locationId &&
              availablePoles.length === 0 && (
                <Col span={24}>
                  <Alert
                    type="info"
                    showIcon
                    title={
                      poles.length === 0
                        ? "No available poles"
                        : "All available poles have been added"
                    }
                    description={
                      poles.length === 0
                        ? "There are no unused scheduled poles for erection in the selected location."
                        : "All available poles have been added to the current work progress."
                    }
                    className="wpm-error"
                  />
                </Col>
              )}

            <Col span={24}>
              <div className="wpm-location-heading">
                <div>
                  <h4>Pole Location</h4>

                  <p>
                    Enter actual coordinates manually or use your current
                    location.
                  </p>
                </div>

                <Button
                  htmlType="button"
                  icon={<AimOutlined />}
                  loading={locating}
                  disabled={disabled || locating}
                  onClick={handleCurrentLocation}
                  className="wpm-current-location"
                >
                  {locating ? "Detecting Location..." : "Use Current Location"}
                </Button>
              </div>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="latitude"
                label="Latitude"
                rules={[
                  {
                    type: "number",
                    min: -90,
                    max: 90,
                    message: "Latitude must be between -90 and 90.",
                  },
                ]}
              >
                <InputNumber
                  min={-90}
                  max={90}
                  precision={7}
                  disabled={disabled || locating}
                  placeholder="-6.7924000"
                  style={{ width: "100%" }}
                  onChange={handleManualLocationChange}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="longitude"
                label="Longitude"
                rules={[
                  {
                    type: "number",
                    min: -180,
                    max: 180,
                    message: "Longitude must be between -180 and 180.",
                  },
                ]}
              >
                <InputNumber
                  min={-180}
                  max={180}
                  precision={7}
                  disabled={disabled || locating}
                  placeholder="39.2083000"
                  style={{ width: "100%" }}
                  onChange={handleManualLocationChange}
                />
              </Form.Item>
            </Col>

            {locationAccuracy !== null && !locationError && (
              <Col span={24}>
                <Alert
                  type={locationAccuracy <= 50 ? "success" : "warning"}
                  showIcon
                  title="Current location detected."
                  description={
                    locationAccuracy <= 50
                      ? `Estimated accuracy: ${locationAccuracy} metres.`
                      : `Estimated accuracy: ${locationAccuracy} metres. Please verify the coordinates before adding the pole.`
                  }
                  className="wpm-location-feedback"
                />
              </Col>
            )}

            {locationError && (
              <Col span={24}>
                <Alert
                  type="warning"
                  showIcon
                  title={locationError}
                  className="wpm-location-feedback"
                />
              </Col>
            )}

            <Col span={24}>
              <Form.Item name="remarks" label="Remarks">
                <Input.TextArea
                  rows={2}
                  placeholder="Optional erection remarks"
                />
              </Form.Item>
            </Col>
          </Row>

          <div className="wpm-installation-actions">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={
                disabled ||
                locating ||
                loading ||
                Boolean(loadError) ||
                !contractId ||
                !locationId ||
                availablePoles.length === 0
              }
              onClick={handleAdd}
            >
              Add Pole
            </Button>
          </div>
        </Form>
      </div>

      {error && (
        <Alert type="error" showIcon title={error} className="wpm-error" />
      )}

      <div className="wpm-items-heading">
        <h3>Erected Poles</h3>

        <span>
          {items.length} {items.length === 1 ? "pole" : "poles"}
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
          emptyText: "No erected poles added yet.",
        }}
      />
    </div>
  );
}
