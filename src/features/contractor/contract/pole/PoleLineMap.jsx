/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState, useRef } from "react";

import { Alert, Button, Modal, Space, Spin, Tag } from "antd";

import { SendOutlined } from "@ant-design/icons";

import dynamic from "next/dynamic";
import dayjs from "dayjs";

import { loadPoleLineItems, submitPoleLine } from "@/services/executionService";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/contractor/polelineadd.scss";

const PoleLineMap = dynamic(
  () => import("@/features/contractmanager/contracts/pole/PoleMap"),
  {
    ssr: false,
    loading: () => (
      <div className="pla-loading">
        <Spin />
      </div>
    ),
  },
);

const STATUS_COLORS = {
  draft: "default",
  submitted: "blue",
  under_review: "processing",
  approved: "green",
  returned: "orange",
  rejected: "red",
  superseded: "purple",
  cancelled: "default",
};

const empty = (value) =>
  value === null ||
  value === undefined ||
  (typeof value === "string" && !value.trim());

const errorMessage = (error, fallback) => {
  const data = error?.response?.data;

  return typeof data === "string"
    ? data
    : data?.detail ||
        data?.message ||
        (data ? JSON.stringify(data) : error?.message || fallback);
};

const validInstallationDate = (value) => {
  if (empty(value)) return false;

  const date = dayjs(value);

  return (
    date.isValid() &&
    date.format("YYYY-MM-DD") === value &&
    !date.isBefore(dayjs().startOf("day"), "day")
  );
};

const validCoordinates = (point) => {
  const coordinates = point?.coordinates;

  if (
    !Array.isArray(coordinates) ||
    coordinates.length < 2 ||
    empty(coordinates[0]) ||
    empty(coordinates[1])
  ) {
    return false;
  }

  const longitude = Number(coordinates[0]);
  const latitude = Number(coordinates[1]);

  return (
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    Math.abs(longitude) <= 180 &&
    Math.abs(latitude) <= 90
  );
};

const validStayCount = (value) => {
  if (empty(value)) return false;

  const count = Number(value);

  return Number.isInteger(count) && count >= 0;
};

export const PoleLineMapModal = ({
  open,
  contractId,
  lineId,
  onClose,
  onSuccess,
}) => {
  const [line, setLine] = useState(null);
  const [poles, setPoles] = useState([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [retry, setRetry] = useState(0);

  const pending = useRef(false);

  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();

  useEffect(() => {
    if (!open || !lineId) return;

    let active = true;

    setLoading(true);
    setError("");
    setSubmitError("");
    setConfirmOpen(false);
    setLine(null);
    setPoles([]);
    setTotal(0);

    const fetchPoleLine = async () => {
      try {
        const data = await loadPoleLineItems(lineId);

        if (!active) return;

        if (contractId && String(data.line.contract) !== String(contractId)) {
          throw new Error("Contract mismatch.");
        }

        setLine(data.line);
        setPoles(data.poles || []);

        setTotal(Number(data.total_poles ?? data.poles?.length ?? 0));
      } catch (error) {
        if (active) {
          setError(errorMessage(error, "Unable to load pole line."));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchPoleLine();

    return () => {
      active = false;
    };
  }, [open, contractId, lineId, retry]);

  const isSubmittable = ["draft", "rejected"].includes(line?.status);

  const canSubmitLine =
    isSubmittable && (line?.can_submit ?? line?.can_edit ?? true);

  const incompletePoles = poles.filter(
    (pole) =>
      empty(pole.pole) ||
      empty(pole.pole_size) ||
      !validCoordinates(pole.planned_point) ||
      !validStayCount(pole.stay_count) ||
      !validInstallationDate(pole.planned_installation_date),
  );

  const allPolesLoaded = poles.length === total;

  const canSubmit =
    canSubmitLine &&
    !loading &&
    !submitting &&
    allPolesLoaded &&
    total >= 2 &&
    incompletePoles.length === 0;

  const handleClose = () => {
    if (pending.current || confirmOpen) return;

    onClose?.();
  };

  const handleOpenConfirmation = () => {
    if (!canSubmit || pending.current) return;

    setSubmitError("");
    setConfirmOpen(true);
  };

  const handleCloseConfirmation = () => {
    if (pending.current) return;

    setConfirmOpen(false);
    setSubmitError("");
  };

  const handleSubmit = async () => {
    if (!canSubmit || pending.current) return;

    pending.current = true;

    setSubmitting(true);
    setSubmitError("");

    showLoading({
      title: "Submitting pole line",
      description: "Please wait while submitting the pole line for approval.",
    });

    try {
      const response = await submitPoleLine(lineId);

      setLine((previous) => ({
        ...previous,
        status: "submitted",
        status_name: "Submitted",
        can_edit: false,
        can_submit: false,
      }));

      setConfirmOpen(false);

      showSuccess(
        "Pole line submitted",
        response?.message || "Pole line submitted for approval successfully.",
      );

      onSuccess?.();
    } catch (error) {
      const message = errorMessage(error, "Unable to submit pole line.");

      setSubmitError(message);

      showError("Submission failed", message);
    } finally {
      pending.current = false;

      setSubmitting(false);
      hideLoading();
    }
  };

  return (
    <>
      <Modal
        open={open}
        width={1500}
        style={{ top: 20 }}
        className="pole-line-add-items-modal"
        title="Pole Line Map"
        onCancel={handleClose}
        mask={{
          closable: !submitting && !confirmOpen,
        }}
        keyboard={!submitting && !confirmOpen}
        closable={!submitting && !confirmOpen}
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
              <Button
                disabled={submitting || confirmOpen}
                onClick={handleClose}
              >
                Close
              </Button>

              {canSubmitLine && (
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  loading={submitting}
                  disabled={!canSubmit || confirmOpen}
                  onClick={handleOpenConfirmation}
                >
                  Submit for Approval
                </Button>
              )}
            </Space>
          </div>
        }
      >
        {error && (
          <Alert
            type="error"
            showIcon
            title={error}
            action={
              <Button
                size="small"
                disabled={loading}
                onClick={() => setRetry((previous) => previous + 1)}
              >
                Retry
              </Button>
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

                <Tag color={STATUS_COLORS[line.status] || "default"}>
                  {line.status_name || line.status}
                </Tag>
              </div>

              {canSubmitLine && (
                <div style={{ marginBottom: 12 }}>
                  {!allPolesLoaded ? (
                    <Alert
                      type="warning"
                      showIcon
                      title="Not all registered poles have been loaded."
                      description="Refresh the pole line before submitting."
                    />
                  ) : total < 2 ? (
                    <Alert
                      type="warning"
                      showIcon
                      title="At least two poles are required before submission."
                    />
                  ) : incompletePoles.length > 0 ? (
                    <Alert
                      type="warning"
                      showIcon
                      title={`${incompletePoles.length} pole(s) have incomplete or invalid information.`}
                      description="All poles must have a pole type, size, valid coordinates, stay count and a planned installation date of today or later."
                    />
                  ) : (
                    <Alert
                      type="success"
                      showIcon
                      title="Pole line is ready for submission."
                    />
                  )}
                </div>
              )}

              <PoleLineMap poles={poles} />
            </>
          )
        )}
      </Modal>

      <Modal
        open={confirmOpen}
        title="Submit Pole Line"
        centered
        width={480}
        onCancel={handleCloseConfirmation}
        onOk={handleSubmit}
        okText="Submit for Approval"
        cancelText="Cancel"
        confirmLoading={submitting}
        closable={!submitting}
        keyboard={!submitting}
        mask={{ closable: !submitting }}
        okButtonProps={{
          disabled: !canSubmit,
        }}
        cancelButtonProps={{
          disabled: submitting,
        }}
      >
        <p>Are you sure you want to submit this pole line for approval?</p>

        <div style={{ marginBottom: 16 }}>
          <strong>{line?.name}</strong>

          <div>{line?.reference_number}</div>

          <div>{total} registered poles</div>
        </div>

        <Alert
          type="warning"
          showIcon
          title="Pole line submission"
          description="You will no longer be able to modify this pole line or its poles while it is under review."
        />

        {submitError && (
          <Alert
            style={{ marginTop: 12 }}
            type="error"
            showIcon
            title={submitError}
          />
        )}
      </Modal>
    </>
  );
};

export default PoleLineMapModal;
