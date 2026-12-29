/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

import {
  Alert,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
} from "antd";

import { CheckCircleFilled } from "@ant-design/icons";

import dayjs from "dayjs";

import WorkProgressMaterialUsage from "./WorkProgressMaterialUsage";

import { PROGRESS_TYPES, formatQuantity } from "./utils";

import {
  loadContractLocations,
  loadContractWorkScopes,
  loadContractLocationMilestones,
  loadContractLocationMilestoneActivities,
} from "@/services/contractorService";

function getMilestoneVoltageType(milestone) {
  if (!milestone) return undefined;
  const voltage = String(milestone.voltage_type || "").toLowerCase();
  if (["mv", "lv", "other"].includes(voltage)) return voltage;
  const name = String(milestone.name || "").toLowerCase();
  const mv = /\bmv\b|medium[\s-]+voltage/.test(name);
  const lv = /\blv\b|low[\s-]+voltage/.test(name);
  return mv === lv ? undefined : mv ? "mv" : "lv";
}

export default function WorkProgressInformation({
  form,
  contractId,
  progressType,
  completedQuantity,
  materialUsage,
  onMaterialUsageChange,
  lookups,
}) {
  const locationId = Form.useWatch("location", form);
  const milestoneId = Form.useWatch("location_milestone", form);
  const activityId = Form.useWatch("location_activity", form);
  const isLineInstallation = progressType === "line";
  const [costingType, setCostingType] = useState(null);
  const requiresBOQ = isLineInstallation || costingType === "activity";

  useEffect(() => {
    form.setFieldValue("boq_row", undefined);
    if (isLineInstallation) form.setFieldValue("location_activity", undefined);
  }, [progressType, form]);

  const [locations, setLocations] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const selectedMilestone = milestones.find(
    (item) => String(item.id) === String(milestoneId),
  );
  const voltageType = getMilestoneVoltageType(selectedMilestone);

  useEffect(() => {
    form.setFieldValue("voltage_type", voltageType);
  }, [form, voltageType]);

  const [activities, setActivities] = useState([]);
  const [boqRows, setBoqRows] = useState([]);

  const [loading, setLoading] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;

    setLocations([]);
    setErrors((prev) => ({ ...prev, locations: "" }));
    setLoading((prev) => ({
      ...prev,
      locations: Boolean(contractId),
    }));

    if (!contractId) return;

    loadContractLocations({ contractId })
      .then((data) => {
        if (active) {
          setLocations(
            data.map((item) => ({
              ...item,
              value: item.id,
              label: item.name,
            })),
          );
        }
      })
      .catch(() => {
        if (active) {
          setLocations([]);
          setErrors((prev) => ({
            ...prev,
            locations: "Unable to load locations.",
          }));
        }
      })
      .finally(() => {
        if (active) {
          setLoading((prev) => ({
            ...prev,
            locations: false,
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [contractId]);

  useEffect(() => {
    let active = true;

    setMilestones([]);
    setErrors((prev) => ({ ...prev, milestones: "" }));
    setLoading((prev) => ({
      ...prev,
      milestones: Boolean(contractId && locationId),
    }));

    if (!contractId || !locationId) return;

    loadContractLocationMilestones({
      contractId,
      locationId,
    })
      .then((data) => {
        if (active) {
          setMilestones(
            data.map((item) => ({
              ...item,
              value: item.id,
              label: item.name,
            })),
          );
        }
      })
      .catch(() => {
        if (active) {
          setMilestones([]);
          setErrors((prev) => ({
            ...prev,
            milestones: "Unable to load milestones.",
          }));
        }
      })
      .finally(() => {
        if (active) {
          setLoading((prev) => ({
            ...prev,
            milestones: false,
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [contractId, locationId]);

  useEffect(() => {
    let active = true;

    setActivities([]);
    setErrors((prev) => ({ ...prev, activities: "" }));
    setLoading((prev) => ({
      ...prev,
      activities: Boolean(
        contractId && locationId && milestoneId && !isLineInstallation,
      ),
    }));

    if (!contractId || !locationId || !milestoneId || isLineInstallation)
      return;

    loadContractLocationMilestoneActivities({
      contractId,
      locationId,
      milestoneId,
    })
      .then((data) => {
        if (active) {
          setActivities(
            data.map((item) => ({
              ...item,
              value: item.id,
              label: item.name,
            })),
          );
        }
      })
      .catch(() => {
        if (active) {
          setActivities([]);
          setErrors((prev) => ({
            ...prev,
            activities: "Unable to load activities.",
          }));
        }
      })
      .finally(() => {
        if (active) {
          setLoading((prev) => ({
            ...prev,
            activities: false,
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [contractId, locationId, milestoneId, isLineInstallation]);

  useEffect(() => {
    let active = true;

    setBoqRows([]);
    setCostingType(null);
    setErrors((prev) => ({ ...prev, boq: "" }));
    setLoading((prev) => ({
      ...prev,
      boq: Boolean(contractId && locationId && milestoneId),
    }));

    if (!contractId || !locationId || !milestoneId) return;

    loadContractWorkScopes({
      contractId,
      locationId,
    })
      .then((data) => {
        if (!active) return;

        const milestone = (data?.milestones || []).find(
          (item) => String(item.id) === String(milestoneId),
        );

        if (!milestone) {
          setBoqRows([]);
          return;
        }

        setCostingType(milestone.costing_type);
        let workItem = null;

        if (milestone.costing_type === "milestone" && isLineInstallation) {
          workItem = (milestone.items || []).find(
            (item) =>
              item.source_type === "milestone" &&
              String(item.id) === String(milestoneId),
          );
        }

        if (
          milestone.costing_type === "activity" &&
          activityId &&
          !isLineInstallation
        ) {
          workItem = (milestone.items || []).find(
            (item) =>
              item.source_type === "activity" &&
              String(item.id) === String(activityId),
          );
        }

        const rows = workItem?.boq_rows || [];

        setBoqRows(
          rows.map((item) => ({
            ...item,
            value: item.id,
            label: item.item_number
              ? `${item.item_number} - ${item.description}`
              : item.description,
          })),
        );
      })
      .catch(() => {
        if (active) {
          setBoqRows([]);
          setErrors((prev) => ({
            ...prev,
            boq: "Unable to load BOQ items.",
          }));
        }
      })
      .finally(() => {
        if (active) {
          setLoading((prev) => ({
            ...prev,
            boq: false,
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [contractId, locationId, milestoneId, activityId, isLineInstallation]);

  useEffect(() => {
    if (costingType === "milestone" && !isLineInstallation)
      form.setFieldValue("boq_row", undefined);
  }, [costingType, isLineInstallation, form]);

  return (
    <div className="wpm-information">
      <Form.Item name="voltage_type" hidden>
        <Input />
      </Form.Item>
      <div className="wpm-section-heading">
        <h3>Progress Type</h3>
        <p>Select the type of completed work.</p>
      </div>

      <Form.Item
        name="progress_type"
        rules={[
          {
            required: true,
            message: "Select progress type.",
          },
        ]}
      >
        <ProgressTypeSelector />
      </Form.Item>

      <div className="wpm-section-heading">
        <h3>Work Scope</h3>
        <p>
          Select the location, milestone and activity associated with the
          completed work.
        </p>
      </div>

      {Object.values(errors).filter(Boolean).length > 0 && (
        <Alert
          type="error"
          showIcon
          description={Object.values(errors).filter(Boolean).join(" ")}
          className="wpm-error"
        />
      )}

      <Row gutter={[16, 0]}>
        <Col xs={24} md={8}>
          <Form.Item
            name="work_date"
            label="Work Date"
            rules={[
              {
                required: true,
                message: "Select work date.",
              },
            ]}
          >
            <DatePicker
              format="DD MMM YYYY"
              style={{ width: "100%" }}
              disabledDate={(date) => date && date.isAfter(dayjs(), "day")}
            />
          </Form.Item>
        </Col>

        <Col xs={24} md={16}>
          <Form.Item
            name="location"
            label="Location"
            rules={[
              {
                required: true,
                message: "Select location.",
              },
            ]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select contract location"
              options={locations}
              loading={loading.locations}
              onChange={() => {
                setMilestones([]);
                setActivities([]);
                setBoqRows([]);

                form.setFieldsValue({
                  location_milestone: undefined,
                  voltage_type: undefined,
                  location_activity: undefined,
                  boq_row: undefined,
                });
              }}
            />
          </Form.Item>
        </Col>

        <Col xs={24} md={12}>
          <Form.Item
            name="location_milestone"
            label="Milestone"
            rules={[
              {
                required: true,
                message: "Select milestone.",
              },
              {
                validator: (_, value) => {
                  if (!isLineInstallation || !value) return Promise.resolve();
                  const milestone = milestones.find(
                    (item) => String(item.id) === String(value),
                  );
                  return getMilestoneVoltageType(milestone)
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error(
                          "Select a milestone with a valid line voltage type.",
                        ),
                      );
                },
              },
            ]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select milestone"
              disabled={!locationId}
              loading={loading.milestones}
              options={milestones}
              onChange={() => {
                setActivities([]);
                setBoqRows([]);

                form.setFieldsValue({
                  location_activity: undefined,
                  boq_row: undefined,
                });
              }}
            />
          </Form.Item>
        </Col>

        {!isLineInstallation && (
          <Col xs={24} md={12}>
            <Form.Item name="location_activity" label="Activity">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Select activity (optional)"
                disabled={!milestoneId}
                loading={loading.activities}
                options={activities}
                onChange={() => {
                  setBoqRows([]);
                  form.setFieldValue("boq_row", undefined);
                }}
              />
            </Form.Item>
          </Col>
        )}
        <Col xs={24} md={16}>
          <Form.Item
            name="boq_row"
            label="BOQ Item"
            rules={[{ required: requiresBOQ, message: "Select BOQ item." }]}
          >
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={requiresBOQ ? "Select BOQ item" : "Not applicable"}
              disabled={!milestoneId || !requiresBOQ || loading.boq}
              loading={loading.boq}
              options={boqRows}
            />
          </Form.Item>
        </Col>

        <Col xs={24} md={8}>
          {progressType === "quantity" ? (
            <Form.Item
              name="completed_quantity"
              label="Completed Quantity"
              rules={[
                {
                  required: true,
                  message: "Enter completed quantity.",
                },
                {
                  type: "number",
                  min: 0.001,
                  message: "Quantity must be positive.",
                },
              ]}
            >
              <InputNumber
                min={0.001}
                precision={3}
                style={{ width: "100%" }}
                placeholder="Enter quantity"
              />
            </Form.Item>
          ) : (
            <Form.Item label="Completed Quantity">
              <Input
                disabled
                value={formatQuantity(completedQuantity)}
                suffix="Auto"
              />
            </Form.Item>
          )}
        </Col>

        <Col span={24}>
          <Form.Item name="description" label="Work Description">
            <Input.TextArea
              rows={3}
              placeholder="Describe the completed work..."
            />
          </Form.Item>
        </Col>
      </Row>

      <WorkProgressMaterialUsage
        contractId={contractId}
        items={materialUsage}
        onChange={onMaterialUsageChange}
      />
    </div>
  );
}

function ProgressTypeSelector({ value, onChange }) {
  return (
    <div className="wpm-type-grid">
      {Object.entries(PROGRESS_TYPES).map(([key, config]) => {
        const Icon = config.icon;
        const selected = value === key;

        return (
          <button
            key={key}
            type="button"
            aria-pressed={selected}
            className={`wpm-type-card ${
              selected ? "wpm-type-card--selected" : ""
            }`}
            style={{
              "--type-color": config.color,
            }}
            onClick={() => onChange?.(key)}
          >
            <div className="wpm-type-icon">
              <Icon />
            </div>

            <strong>
              {key === "line" ? "Line Installation" : config.label}
            </strong>
            <span>{config.description}</span>

            {selected && <CheckCircleFilled className="wpm-type-check" />}
          </button>
        );
      })}
    </div>
  );
}
