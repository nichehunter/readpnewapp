/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState, useRef } from "react";
import { Alert, Button, Input, Modal, Space, Spin, Table, Tag } from "antd";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import dynamic from "next/dynamic";
import {
  loadPoleLineItems,
  approvePoleLine,
  rejectPoleLine,
} from "@/services/executionService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/contractor/polelineadd.scss";

const PoleMap = dynamic(() => import("./PoleMap"), {
  ssr: false,
  loading: () => <Spin />,
});

const errorMessage = (e, fallback) => {
  const d = e?.response?.data;

  return typeof d === "string"
    ? d
    : d?.detail ||
        d?.message ||
        (d ? JSON.stringify(d) : e?.message || fallback);
};

export const PoleLineReviewModal = ({
  open,
  contractId,
  lineId,
  initialView = "poles",
  view = initialView,
  canReview = true,
  onClose,
  onSuccess,
}) => {
  const [line, setLine] = useState(null);
  const [existingPoles, setExistingPoles] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [decision, setDecision] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  const pending = useRef(false);

  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();

  useEffect(() => {
    if (!open || !lineId) return;

    let active = true;

    setLoading(true);
    setError("");
    setLine(null);
    setExistingPoles([]);
    setTotal(0);

    loadPoleLineItems(lineId)
      .then((data) => {
        if (!active) return;

        if (String(data.line.contract) !== String(contractId))
          throw new Error("Contract mismatch.");

        setLine(data.line);
        setExistingPoles(data.poles || []);
        setTotal(data.total_poles ?? data.poles?.length ?? 0);
      })
      .catch((e) => {
        if (active) {
          setError(errorMessage(e, "Unable to load pole line."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, lineId, contractId, retry]);

  const reviewable =
    canReview && ["submitted", "under_review"].includes(line?.status);

  const canApprove = reviewable && (line?.can_approve ?? true);

  const canReject = reviewable && (line?.can_reject ?? true);

  const closeDecision = () => {
    if (!pending.current) {
      setDecision(null);
      setRemarks("");
      setError("");
    }
  };

  const decide = async () => {
    if (
      pending.current ||
      loading ||
      !decision ||
      (decision === "approve" ? !canApprove : !canReject)
    ) {
      return;
    }

    if (decision === "reject" && !remarks.trim()) {
      return;
    }

    pending.current = true;

    setSaving(true);
    setError("");

    const approving = decision === "approve";

    showLoading({
      title: approving ? "Approving pole line" : "Rejecting pole line",
      description: "Please wait while saving your decision.",
    });

    try {
      const response = approving
        ? await approvePoleLine(lineId)
        : await rejectPoleLine(lineId, {
            reason: remarks.trim(),
          });

      setLine((previous) => ({
        ...previous,
        status: approving ? "approved" : "rejected",
        status_name: approving ? "Approved" : "Rejected",
      }));

      setDecision(null);
      setRemarks("");

      showSuccess(
        approving ? "Pole line approved" : "Pole line rejected",
        response?.message || "Decision saved successfully.",
      );

      onSuccess?.();
    } catch (e) {
      const msg = errorMessage(e, "Unable to save decision.");

      setError(msg);

      showError("Decision failed", msg);
    } finally {
      pending.current = false;

      setSaving(false);
      hideLoading();
    }
  };

  const display = (value) => value ?? "—";

  const coordinate = (record, index) => {
    const value = record.planned_point?.coordinates?.[index];

    return value == null ? "—" : Number(value).toFixed(7);
  };

  const existingColumns = [
    {
      title: "Pole No.",
      dataIndex: "pole_number",
      width: 90,
      fixed: "left",
    },
    {
      title: "Pole Type",
      dataIndex: "pole_name",
      width: 210,
    },
    {
      title: "Size",
      dataIndex: "pole_size_name",
      width: 90,
      render: display,
    },
    {
      title: "Latitude",
      width: 115,
      render: (_, r) => coordinate(r, 1),
    },
    {
      title: "Longitude",
      width: 115,
      render: (_, r) => coordinate(r, 0),
    },
    {
      title: "Chainage (m)",
      dataIndex: "chainage",
      width: 115,
      render: display,
    },
    {
      title: "Deflection (°)",
      dataIndex: "deflection_degrees",
      width: 115,
      render: display,
    },
    {
      title: "Stays",
      dataIndex: "stay_count",
      width: 65,
      render: display,
    },
    {
      title: "Location",
      dataIndex: "location_name",
      width: 150,
      render: display,
    },
    {
      title: "Installation Date",
      dataIndex: "planned_installation_date",
      width: 135,
      render: display,
    },
  ];

  return (
    <>
      <Modal
        open={open}
        width={1500}
        style={{ top: 20 }}
        className="pole-line-add-items-modal"
        title={view === "map" ? "Pole Line Map" : "Registered Poles"}
        onCancel={() => {
          if (!saving && !decision) onClose?.();
        }}
        mask={{
          closable: !saving && !decision,
        }}
        keyboard={!saving && !decision}
        closable={!saving && !decision}
        styles={{
          body: {
            maxHeight: "calc(100dvh - 160px)",
            overflowY: "auto",
          },
        }}
        footer={
          <div className="pla-footer">
            <span>{total} registered poles</span>

            <Space>
              <Button disabled={saving || !!decision} onClick={onClose}>
                Close
              </Button>

              {canReject && (
                <Button
                  danger
                  icon={<CloseOutlined />}
                  disabled={loading || saving || !!decision}
                  onClick={() => {
                    setError("");
                    setRemarks("");
                    setDecision("reject");
                  }}
                >
                  Reject
                </Button>
              )}

              {canApprove && (
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  disabled={loading || saving || !!decision}
                  onClick={() => {
                    setError("");
                    setRemarks("");
                    setDecision("approve");
                  }}
                >
                  Approve
                </Button>
              )}
            </Space>
          </div>
        }
      >
        {error && !decision && (
          <Alert
            type="error"
            showIcon
            title={error}
            action={
              !line && (
                <Button size="small" onClick={() => setRetry((v) => v + 1)}>
                  Retry
                </Button>
              )
            }
          />
        )}

        {loading ? (
          <div className="pla-loading">
            <Spin />
          </div>
        ) : (
          line && (
            <>
              <div className="pla-summary">
                <div>
                  <strong>{line.name}</strong>

                  <small>
                    {line.reference_number} · {total} registered poles
                  </small>
                </div>

                <Tag>{line.status_name || line.status}</Tag>
              </div>

              {view === "map" ? (
                <PoleMap poles={existingPoles} />
              ) : (
                <Table
                  size="small"
                  rowKey="id"
                  columns={existingColumns}
                  dataSource={existingPoles}
                  scroll={{ x: 1240 }}
                  pagination={{
                    pageSize: 10,
                    showSizeChanger: false,
                  }}
                />
              )}
            </>
          )
        )}
      </Modal>

      <Modal
        open={!!decision}
        centered
        width={480}
        title={
          decision === "approve" ? "Approve Pole Line" : "Reject Pole Line"
        }
        onCancel={closeDecision}
        onOk={decide}
        confirmLoading={saving}
        closable={!saving}
        keyboard={!saving}
        mask={{
          closable: !saving,
        }}
        okText={decision === "approve" ? "Approve" : "Reject"}
        cancelText="Cancel"
        okButtonProps={{
          danger: decision === "reject",
          disabled: decision === "reject" && !remarks.trim(),
        }}
        cancelButtonProps={{
          disabled: saving,
        }}
      >
        <p>
          {decision === "approve"
            ? "Are you sure you want to approve this pole line?"
            : "Are you sure you want to reject this pole line and return it to the contractor for correction?"}
        </p>

        {decision === "reject" && (
          <div style={{ marginBottom: 16 }}>
            <label>
              Rejection reason <span style={{ color: "#ff4d4f" }}>*</span>
            </label>

            <Input.TextArea
              rows={4}
              value={remarks}
              disabled={saving}
              placeholder="Enter the reason for rejecting this pole line..."
              onChange={(e) => setRemarks(e.target.value)}
              style={{ marginTop: 8 }}
            />
          </div>
        )}

        {error && (
          <Alert
            type="error"
            showIcon
            title={error}
            style={{ marginTop: 12 }}
          />
        )}
      </Modal>
    </>
  );
};

export const PoleLineListModal = (props) => (
  <PoleLineReviewModal {...props} view="poles" />
);

export const PoleLineMapModal = (props) => (
  <PoleLineReviewModal {...props} view="map" />
);
