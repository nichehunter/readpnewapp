/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";

import {
  Alert,
  Button,
  Col,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Spin,
} from "antd";

import {
  loadPoleLineDetail,
  updatePoleLine,
} from "@/services/executionService";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/contractor/polelineedit.scss";

const options = (entries) =>
  entries.map(([value, label]) => ({ value, label }));

const PHASE = options([
  ["single", "Single phase"],
  ["three", "Three phase"],
  ["other", "Other"],
]);

const VOLTAGE = options([
  ["mv", "Medium voltage"],
  ["lv", "Low voltage"],
  ["other", "Other"],
]);

const LINE = options([
  ["main", "Main line"],
  ["distribution", "Distribution line"],
  ["service", "Service line"],
  ["other", "Other"],
]);

const message = (e, fallback) => {
  const d = e?.response?.data;

  return typeof d === "string"
    ? d
    : d?.detail || d?.message || (d ? JSON.stringify(d) : fallback);
};

export const PoleLineEditModal = ({
  open,
  contractId,
  lineId,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();

  useEffect(() => {
    if (!open || !lineId || !contractId) return;

    let active = true;

    setLoading(true);
    setError("");
    setDetail(null);

    form.resetFields();

    loadPoleLineDetail(lineId)
      .then((line) => {
        if (!active) return;

        if (String(line.contract) !== String(contractId)) {
          throw new Error("Contract mismatch.");
        }

        form.setFieldsValue({
          name: line.name,
          phase_type: line.phase_type,
          voltage_type: line.voltage_type,
          line_type: line.line_type,
        });

        setDetail(line);
      })
      .catch((e) => {
        if (active) {
          setError(message(e, e.message || "Unable to load pole line."));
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
  }, [open, lineId, contractId, form, retry]);

  const editable = ["draft", "rejected"].includes(detail?.status);

  const save = async (values) => {
    if (!editable || saving || loading) return;

    setSaving(true);
    setError("");

    showLoading({
      title: "Updating pole line",
      description: "Please wait while saving pole line.",
    });

    try {
      const payload = {
        name: values.name.trim(),
        phase_type: values.phase_type,
        voltage_type: values.voltage_type,
        line_type: values.line_type,
      };

      const response = await updatePoleLine(lineId, payload);

      showSuccess(
        "Pole line updated",
        response?.message || "Pole line updated successfully.",
      );

      onSuccess?.();
    } catch (e) {
      const msg = message(e, "Unable to update pole line.");

      setError(msg);
      showError("Update failed", msg);
    } finally {
      setSaving(false);
      hideLoading();
    }
  };

  return (
    <Modal
      forceRender
      open={open}
      width={560}
      className="pole-line-edit-modal"
      title={`Edit Pole Line${detail ? ` — ${detail.reference_number}` : ""}`}
      onCancel={() => {
        if (!saving) onClose?.();
      }}
      mask={{ closable: !saving }}
      keyboard={!saving}
      closable={!saving}
      footer={
        <>
          <Button disabled={saving} onClick={onClose}>
            Cancel
          </Button>

          <Button
            type="primary"
            loading={saving}
            disabled={loading || !editable}
            onClick={() => form.submit()}
          >
            Save Changes
          </Button>
        </>
      }
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          closable
          onClose={() => setError("")}
          action={
            !detail && (
              <Button size="small" onClick={() => setRetry((v) => v + 1)}>
                Retry
              </Button>
            )
          }
        />
      )}

      <Form
        form={form}
        layout="vertical"
        onFinish={save}
        disabled={saving || loading || !editable}
      >
        {loading ? (
          <div className="pole-edit-loading">
            <Spin />
          </div>
        ) : (
          detail && (
            <>
              {!editable && (
                <Alert
                  type="warning"
                  showIcon
                  title="This pole line is no longer editable."
                />
              )}

              <Form.Item
                name="name"
                label="Pole Line Name"
                rules={[
                  {
                    required: true,
                    whitespace: true,
                    max: 255,
                  },
                ]}
              >
                <Input maxLength={255} placeholder="Enter pole line name" />
              </Form.Item>

              <Row gutter={12}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="voltage_type"
                    label="Voltage Type"
                    rules={[{ required: true }]}
                  >
                    <Select
                      options={VOLTAGE}
                      placeholder="Select voltage type"
                    />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12}>
                  <Form.Item
                    name="phase_type"
                    label="Phase Type"
                    rules={[{ required: true }]}
                  >
                    <Select options={PHASE} placeholder="Select phase type" />
                  </Form.Item>
                </Col>

                <Col xs={24}>
                  <Form.Item
                    name="line_type"
                    label="Line Type"
                    rules={[{ required: true }]}
                  >
                    <Select options={LINE} placeholder="Select line type" />
                  </Form.Item>
                </Col>
              </Row>
            </>
          )
        )}
      </Form>
    </Modal>
  );
};
