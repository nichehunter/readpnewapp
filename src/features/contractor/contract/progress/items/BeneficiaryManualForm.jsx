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
  Segmented,
  Select,
} from "antd";

import { UserAddOutlined, AimOutlined } from "@ant-design/icons";

import dayjs from "dayjs";

import { loadDictionaryItemAll } from "@/services/dictionaryService";

import { createItemKey, createPoint, getErrorMessage } from "../utils";

const DICTIONARY_CHOICES = {
  gender: ["male", "female", "other"],

  idType: [
    "nida",
    "driving_licence",
    "voter_id",
    "passport",
    "birth_certificate",
  ],

  owner: [
    "government",
    "local_government",
    "council",
    "ngo",
    "private_company",
    "other",
  ],

  connectionType: ["single", "three", "other"],
};

const CODE_ALIASES = {
  single_phase: "single",
  three_phase: "three",
  driving_license: "driving_licence",
  national_id: "nida",
  national_identification: "nida",
};

const normalizeCode = (value) => {
  const code = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  return CODE_ALIASES[code] || code;
};

const loadChoiceOptions = async (dictionaryId, allowed) => {
  if (!dictionaryId) {
    return allowed.map((value) => ({
      value,
      label: value
        .replaceAll("_", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()),
    }));
  }

  const response = await loadDictionaryItemAll({
    dictionary: dictionaryId,
  });

  const records = Array.isArray(response)
    ? response
    : response?.results || response?.data || [];

  return records
    .filter((item) => item.is_active !== false)
    .map((item) => ({
      value: normalizeCode(item.code || item.name),
      label: item.name,
    }))
    .filter((item) => allowed.includes(item.value));
};

const optionalText = (value) => value?.trim() || null;

const formatDate = (value) => (value ? value.format("YYYY-MM-DD") : null);

export default function BeneficiaryManualForm({
  contractId,
  locationId,
  workDate,
  lookups,
  onAdd,
  disabled,
}) {
  const [form] = Form.useForm();

  const [entityType, setEntityType] = useState("individual");

  const [options, setOptions] = useState({
    gender: [],
    idType: [],
    owner: [],
    connectionType: [],
    boundaries: [],
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [locationAccuracy, setLocationAccuracy] = useState(null);

  const dictionaryIds = lookups?.dictionaryIds;

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    Promise.all([
      loadChoiceOptions(dictionaryIds?.gender, DICTIONARY_CHOICES.gender),

      loadChoiceOptions(dictionaryIds?.idType, DICTIONARY_CHOICES.idType),

      loadChoiceOptions(dictionaryIds?.owner, DICTIONARY_CHOICES.owner),

      loadChoiceOptions(
        dictionaryIds?.connectionType,
        DICTIONARY_CHOICES.connectionType,
      ),

      Promise.resolve().then(() =>
        lookups?.boundaries
          ? lookups.boundaries({
              contractId,
              locationId,
            })
          : [],
      ),
    ])
      .then(([gender, idType, owner, connectionType, boundaries]) => {
        if (active) {
          setOptions({
            gender,
            idType,
            owner,
            connectionType,
            boundaries,
          });
        }
      })
      .catch((error) => {
        if (active) {
          setError(
            getErrorMessage(error, "Unable to load beneficiary options."),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dictionaryIds, lookups, contractId, locationId]);

  const handleEntityChange = (value) => {
    setEntityType(value);
    setError("");
    setLocationError("");
    setLocationAccuracy(null);

    form.resetFields();
  };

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
      setLocationError(
        "Geolocation is not supported by your browser. Please enter coordinates manually.",
      );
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
              "Location permission denied. Allow location access in your browser or enter coordinates manually.",
            );
            break;

          case 2:
            setLocationError(
              "Current location is unavailable. Enable location services or enter coordinates manually.",
            );
            break;

          case 3:
            setLocationError(
              "Location request timed out. Please try again or enter coordinates manually.",
            );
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
    if (locating || disabled) return;

    setError("");

    try {
      const values = await form.validateFields();

      const entityData = {
        name: values.name.trim(),
        phone_number: optionalText(values.phone_number),
        email: optionalText(values.email),
        boundary: values.boundary ?? null,
      };

      if (entityType === "individual") {
        Object.assign(entityData, {
          gender: values.gender,
          dob: formatDate(values.dob),
          idtype: values.idtype || null,
          idnumber: optionalText(values.idnumber),
          street: optionalText(values.street),
        });
      }

      if (entityType === "company") {
        Object.assign(entityData, {
          doe: formatDate(values.doe),
          regnumber: optionalText(values.regnumber),
          address: optionalText(values.street),
        });
      }

      if (entityType === "institution") {
        Object.assign(entityData, {
          doe: formatDate(values.doe),
          owner: values.owner,
          address: optionalText(values.street),
        });
      }

      const record = {
        _key: createItemKey(),

        [`${entityType}_data`]: entityData,

        connection_type: values.connection_type,
        date: formatDate(values.date),
        serial_number: values.serial_number.trim(),

        point: createPoint(values.longitude, values.latitude),
      };

      const added = onAdd(record);

      if (added !== false) {
        form.resetFields();
        setLocationError("");
        setLocationAccuracy(null);
      }
    } catch (error) {
      if (!error.errorFields) {
        setError(error.message || "Unable to register beneficiary.");
      }
    }
  };

  return (
    <div className="wpm-installation-form">
      <div className="wpm-section-heading">
        <h3>Beneficiary Information</h3>
        <p>Select the entity receiving the connection.</p>
      </div>

      <Segmented
        block
        disabled={disabled || locating}
        value={entityType}
        onChange={handleEntityChange}
        options={[
          {
            label: "Individual",
            value: "individual",
          },
          {
            label: "Company",
            value: "company",
          },
          {
            label: "Public Institution",
            value: "institution",
          },
        ]}
        className="wpm-entity-selector"
      />

      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={disabled}
        preserve={false}
        initialValues={{
          date: dayjs(workDate),
        }}
      >
        <Row gutter={[16, 0]}>
          <Col span={24}>
            <Form.Item
              name="name"
              label={
                entityType === "individual"
                  ? "Full Name"
                  : entityType === "company"
                    ? "Company Name"
                    : "Institution Name"
              }
              rules={[
                {
                  required: true,
                  whitespace: true,
                },
                {
                  max: 150,
                },
              ]}
            >
              <Input placeholder="Enter beneficiary name" />
            </Form.Item>
          </Col>

          {entityType === "individual" && (
            <>
              <Col xs={24} md={12}>
                <Form.Item
                  name="gender"
                  label="Gender"
                  rules={[{ required: true }]}
                >
                  <Select
                    loading={loading}
                    options={options.gender}
                    placeholder="Select gender"
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={12}>
                <Form.Item name="dob" label="Date of Birth">
                  <DatePicker
                    format="DD MMM YYYY"
                    style={{ width: "100%" }}
                    disabledDate={(date) =>
                      date && date.isAfter(dayjs(), "day")
                    }
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={12}>
                <Form.Item
                  name="idtype"
                  label="Identification Type"
                  dependencies={["idnumber"]}
                  rules={[
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (getFieldValue("idnumber")?.trim() && !value) {
                          return Promise.reject(
                            new Error("Select identification type."),
                          );
                        }

                        return Promise.resolve();
                      },
                    }),
                  ]}
                >
                  <Select
                    allowClear
                    loading={loading}
                    options={options.idType}
                    placeholder="Select identification type"
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={12}>
                <Form.Item
                  name="idnumber"
                  label="Identification Number"
                  dependencies={["idtype"]}
                  rules={[
                    {
                      max: 150,
                    },
                    ({ getFieldValue }) => ({
                      validator(_, value) {
                        if (getFieldValue("idtype") && !value?.trim()) {
                          return Promise.reject(
                            new Error("Enter identification number."),
                          );
                        }

                        return Promise.resolve();
                      },
                    }),
                  ]}
                >
                  <Input placeholder="Enter identification number" />
                </Form.Item>
              </Col>
            </>
          )}

          {entityType !== "individual" && (
            <Col xs={24} md={12}>
              <Form.Item name="doe" label="Date of Establishment">
                <DatePicker
                  format="DD MMM YYYY"
                  style={{ width: "100%" }}
                  disabledDate={(date) => date && date.isAfter(dayjs(), "day")}
                />
              </Form.Item>
            </Col>
          )}

          {entityType === "company" && (
            <Col xs={24} md={12}>
              <Form.Item
                name="regnumber"
                label="Registration Number"
                rules={[{ max: 150 }]}
              >
                <Input placeholder="Enter registration number" />
              </Form.Item>
            </Col>
          )}

          {entityType === "institution" && (
            <Col xs={24} md={12}>
              <Form.Item
                name="owner"
                label="Institution Owner"
                rules={[{ required: true }]}
              >
                <Select
                  loading={loading}
                  options={options.owner}
                  placeholder="Select institution owner"
                />
              </Form.Item>
            </Col>
          )}

          <Col xs={24} md={12}>
            <Form.Item
              name="phone_number"
              label="Phone Number"
              rules={[{ max: 20 }]}
            >
              <Input placeholder="+255" />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item
              name="email"
              label="Email Address"
              rules={[
                {
                  type: "email",
                },
                {
                  max: 150,
                },
              ]}
            >
              <Input placeholder="Enter email address" />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item name="boundary" label="Administrative Area">
              <Select
                allowClear
                showSearch
                loading={loading}
                optionFilterProp="label"
                options={options.boundaries}
                placeholder="Select administrative area"
              />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item name="street" label="Street" rules={[{ max: 50 }]}>
              <Input maxLength={50} placeholder="Enter street name" />
            </Form.Item>
          </Col>
        </Row>

        <div className="wpm-form-divider" />

        <div className="wpm-section-heading">
          <h3>Connection Information</h3>

          <p>
            Record meter information and the geographic location of the
            completed connection.
          </p>
        </div>

        <Row gutter={[16, 0]}>
          <Col xs={24} md={8}>
            <Form.Item
              name="connection_type"
              label="Connection Type"
              rules={[{ required: true }]}
            >
              <Select
                loading={loading}
                options={options.connectionType}
                placeholder="Select connection type"
              />
            </Form.Item>
          </Col>

          <Col xs={24} md={8}>
            <Form.Item
              name="serial_number"
              label="Meter Serial Number"
              rules={[
                {
                  required: true,
                  whitespace: true,
                },
                {
                  max: 100,
                },
              ]}
            >
              <Input placeholder="Enter meter number" />
            </Form.Item>
          </Col>

          <Col xs={24} md={8}>
            <Form.Item
              name="date"
              label="Connection Date"
              rules={[{ required: true }]}
            >
              <DatePicker
                format="DD MMM YYYY"
                style={{ width: "100%" }}
                disabledDate={(date) =>
                  date &&
                  (date.isAfter(dayjs(workDate), "day") ||
                    date.isAfter(dayjs(), "day"))
                }
              />
            </Form.Item>
          </Col>

          <Col span={24}>
            <div className="wpm-location-heading">
              <div>
                <h4>Connection Location</h4>

                <p>Enter coordinates manually or use your current location.</p>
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
                  required: true,
                  message: "Enter latitude.",
                },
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
                style={{ width: "100%" }}
                placeholder="-6.7924000"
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
                  required: true,
                  message: "Enter longitude.",
                },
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
                style={{ width: "100%" }}
                placeholder="39.2083000"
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
                    : `Estimated accuracy: ${locationAccuracy} metres. Please verify the coordinates before adding the beneficiary.`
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
        </Row>

        {error && (
          <Alert type="error" showIcon title={error} className="wpm-error" />
        )}

        <div className="wpm-installation-actions">
          <Button
            type="primary"
            icon={<UserAddOutlined />}
            disabled={disabled || locating}
            onClick={handleAdd}
          >
            Add Beneficiary
          </Button>
        </div>
      </Form>
    </div>
  );
}
