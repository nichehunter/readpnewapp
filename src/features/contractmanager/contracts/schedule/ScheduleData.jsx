/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useState } from "react";
import { Alert, App, Button, Empty, Input, Modal, Skeleton, Tag } from "antd";
import {
  CalendarOutlined,
  ClockCircleOutlined,
  EnvironmentOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ScheduleOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadScheduleData,
  ScheduleScope,
  approveSchedule,
  rejectSchedule,
} from "@/services/executionService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import { toSmartTitleCase } from "@/utils/char";
import "@/styles/contractor/scheduledata.scss";

const COLORS = {
  draft: "default",
  returned: "warning",
  rejected: "error",
  submitted: "processing",
  approved: "success",
  cancelled: "default",
};
const text = (v) => (v ? toSmartTitleCase(String(v)) : "—");
const date = (v) =>
  v && dayjs(v).isValid() ? dayjs(v).format("DD MMM YYYY") : "—";
const duration = (a, b) =>
  a && b && dayjs(a).isValid() && dayjs(b).isValid()
    ? `${Math.max(0, dayjs(b).diff(dayjs(a), "day") + 1)} days`
    : "—";
const quantity = (v) =>
  v != null && Number.isFinite(Number(v))
    ? Number(v).toLocaleString("en-US", { maximumFractionDigits: 3 })
    : "—";
const errorText = (e) => {
  const data = e?.response?.data;
  if (typeof data === "string") return data;
  if (data?.detail || data?.message || data?.error)
    return String(data.detail || data.message || data.error);
  const collect = (v) =>
    v && typeof v === "object"
      ? Object.values(v).flatMap(collect)
      : v == null
        ? []
        : [String(v)];
  return collect(data).join("; ") || e?.message || "Something went wrong.";
};

export const ScheduleApprovalModal = ({
  open = false,
  contractId,
  schedule,
  scheduleId,
  onClose,
  canReview = true,
  onSuccess,
}) => {
  const { modal } = App.useApp();
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const id = scheduleId || schedule?.id;
  const [detail, setDetail] = useState(null);
  const [scope, setScope] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonTouched, setReasonTouched] = useState(false);
  const [error, setError] = useState(null);
  const [scopeError, setScopeError] = useState(null);
  const [search, setSearch] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    setRejectOpen(false);
    setReason("");
    setReasonTouched(false);
    if (!open) return;
    if (!id) {
      setLoading(false);
      setDetail(null);
      setError("Schedule ID is required.");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setDetail(null);
    setScope(null);
    setError(null);
    setScopeError(null);
    setSearch("");
    const load = async () => {
      try {
        const data = await loadScheduleData(id);
        if (cancelled) return;
        if (contractId && String(data.contract) !== String(contractId))
          throw new Error("Schedule does not belong to this contract.");
        setDetail(data);
        try {
          const result = await ScheduleScope({
            contractId: contractId || data.contract,
          });
          if (!cancelled) setScope(result);
        } catch (e) {
          if (!cancelled) setScopeError(errorText(e));
        }
      } catch (e) {
        if (!cancelled) setError(errorText(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [open, id, contractId, refresh]);

  const rows = useMemo(() => {
    const targets = new Map();
    for (const location of scope?.locations || []) {
      for (const milestone of location.milestones || []) {
        targets.set(`milestone:${milestone.id}`, {
          location: location.name,
          locationId: location.id,
          milestone: milestone.name,
          name: milestone.name,
          unit: milestone.unit,
        });
        for (const activity of milestone.activities || [])
          targets.set(`activity:${activity.id}`, {
            location: location.name,
            locationId: location.id,
            milestone: milestone.name,
            name: activity.name,
            unit: activity.unit,
          });
      }
    }
    return (detail?.items || [])
      .map((item) => {
        const key = item.location_activity
          ? `activity:${item.location_activity}`
          : `milestone:${item.location_milestone}`;
        const target = targets.get(key);
        return {
          ...item,
          location:
            item.location_name || target?.location || "Location unavailable",
          locationId: item.location_id || target?.locationId || "unknown",
          milestone:
            item.milestone_name || target?.milestone || "Milestone unavailable",
          name:
            item.activity_name ||
            item.target_name ||
            target?.name ||
            `${item.location_activity ? "Activity" : "Milestone"} #${item.location_activity || item.location_milestone}`,
          unit: item.unit || target?.unit,
        };
      })
      .sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
  }, [detail, scope]);
  const groups = useMemo(() => {
    const map = new Map();
    const q = search.trim().toLowerCase();
    for (const row of rows) {
      if (
        q &&
        !`${row.location} ${row.milestone} ${row.name}`
          .toLowerCase()
          .includes(q)
      )
        continue;
      const key = String(row.locationId);
      if (!map.has(key))
        map.set(key, {
          id: key,
          location: row.location,
          milestones: new Map(),
        });
      const group = map.get(key);
      if (!group.milestones.has(row.milestone))
        group.milestones.set(row.milestone, []);
      group.milestones.get(row.milestone).push(row);
    }
    return [...map.values()];
  }, [rows, search]);
  const reviewable = Boolean(
    canReview && detail?.status === "submitted" && !loading && !error,
  );

  const review = async (action, rejectionReason = "") => {
    if (!reviewable || saving) return;
    const approving = action === "approve";
    setSaving(action);
    showLoading({
      title: approving
        ? "Approving Implementation Schedule"
        : "Returning Implementation Schedule",
      description: "Please wait while your decision is recorded.",
    });
    let response;
    try {
      response = approving
        ? await approveSchedule(id)
        : await rejectSchedule(id, { reason: rejectionReason });
    } catch (e) {
      showError("Error", errorText(e));
      return;
    } finally {
      hideLoading();
      setSaving(null);
    }
    setDetail((previous) => ({
      ...previous,
      ...response,
      status: response?.status || (approving ? "approved" : "returned"),
      items: response?.items || previous.items,
    }));
    setRejectOpen(false);
    setReason("");
    setReasonTouched(false);
    showSuccess(
      approving ? "Schedule Approved" : "Schedule Returned",
      response?.message ||
        (approving
          ? "Implementation schedule approved successfully."
          : "Implementation schedule returned for correction."),
    );
    setRefresh((v) => v + 1);
    onSuccess?.(response);
  };

  const approve = () => {
    if (!reviewable || saving || !rows.length || scopeError) return;
    modal.confirm({
      title: "Approve implementation schedule?",
      content:
        "Confirm that the scheduled quantities and implementation dates have been reviewed and accepted.",
      okText: "Approve Schedule",
      cancelText: "Cancel",
      onOk: () => review("approve"),
    });
  };

  const reject = () => {
    setReasonTouched(true);
    if (!reason.trim() || !reviewable || saving) return;
    return review("reject", reason.trim());
  };
  return (
    <>
      <Modal
        open={open}
        centered
        width={1320}
        destroyOnHidden
        mask={{ closable: false }}
        keyboard={!saving && !rejectOpen}
        closable={!saving && !rejectOpen}
        onCancel={() => !saving && !rejectOpen && onClose?.()}
        className="schedule-detail-modal"
        title={
          <div className="sd-heading">
            <div className="sd-icon">
              <ScheduleOutlined />
            </div>
            <div>
              <h3>Implementation Schedule</h3>
              <span>
                {String(
                  detail?.reference_number || schedule?.reference_number || "",
                ).toUpperCase()}
              </span>
            </div>
            {detail && (
              <Tag color={COLORS[detail.status]}>{text(detail.status)}</Tag>
            )}
          </div>
        }
        footer={
          <div className="sd-footer">
            <Button disabled={Boolean(saving)} onClick={onClose}>
              Close
            </Button>
            {reviewable && (
              <>
                <Button
                  danger
                  icon={<CloseCircleOutlined />}
                  disabled={Boolean(saving)}
                  loading={saving === "reject"}
                  onClick={() => {
                    setReason("");
                    setReasonTouched(false);
                    setRejectOpen(true);
                  }}
                >
                  Reject Schedule
                </Button>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  loading={saving === "approve"}
                  disabled={Boolean(saving || scopeError || !rows.length)}
                  onClick={approve}
                >
                  Approve Schedule
                </Button>
              </>
            )}
          </div>
        }
      >
        {loading ? (
          <Skeleton active paragraph={{ rows: 12 }} />
        ) : error || !detail ? (
          <Alert
            type="error"
            showIcon
            title="Unable to load schedule"
            description={error || "Schedule information is missing."}
            action={
              <Button
                icon={<ReloadOutlined />}
                onClick={() => setRefresh((v) => v + 1)}
              >
                Retry
              </Button>
            }
          />
        ) : (
          <div className="sd-body">
            <div className="sd-intro">
              <h2>{text(detail.title || "Implementation Schedule")}</h2>
              <span>
                {text(scope?.contract?.title)} · Version{" "}
                {String(detail.version || 1).padStart(2, "0")}
              </span>
            </div>
            {detail.status === "submitted" && (
              <Alert
                type="info"
                showIcon
                title="Awaiting contract manager approval"
                description={
                  reviewable
                    ? "Review the scheduled work, quantities and dates before making a decision."
                    : "This schedule is pending review."
                }
              />
            )}
            {detail.status === "approved" && (
              <Alert
                type="success"
                showIcon
                title="Implementation schedule approved"
              />
            )}
            {["returned", "rejected"].includes(detail.status) && (
              <Alert
                type="warning"
                showIcon
                title="Returned for correction"
                description="The contractor must correct the schedule before resubmitting it for approval."
              />
            )}
            <div className="sd-metrics">
              {[
                [
                  "Start date",
                  date(detail.start_date),
                  <CalendarOutlined key="s" />,
                ],
                [
                  "End date",
                  date(detail.end_date),
                  <CalendarOutlined key="e" />,
                ],
                [
                  "Duration",
                  duration(detail.start_date, detail.end_date),
                  <ClockCircleOutlined key="d" />,
                ],
                ["Work entries", rows.length, <ScheduleOutlined key="w" />],
              ].map(([label, value, icon]) => (
                <div key={label}>
                  <span>
                    {icon} {label}
                  </span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            {(detail.submitted_at || detail.approved_at) && (
              <div className="sd-audit">
                {detail.submitted_at && (
                  <div>
                    <span>Submitted on</span>
                    <strong>{date(detail.submitted_at)}</strong>
                    {detail.submitted_by_name && (
                      <small>{detail.submitted_by_name}</small>
                    )}
                  </div>
                )}
                {detail.approved_at && (
                  <div>
                    <span>Approved on</span>
                    <strong>{date(detail.approved_at)}</strong>
                    {detail.approved_by_name && (
                      <small>{detail.approved_by_name}</small>
                    )}
                  </div>
                )}
              </div>
            )}
            {scopeError && (
              <Alert
                type="warning"
                showIcon
                title="Some work item names could not be loaded"
                description={scopeError}
                action={
                  <Button size="small" onClick={() => setRefresh((v) => v + 1)}>
                    Retry
                  </Button>
                }
              />
            )}
            <div className="sd-toolbar">
              <h3>
                Scheduled work items <span>({rows.length})</span>
              </h3>
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Search location or activity"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {!groups.length && (
              <Empty
                description={
                  search ? "No matching work items" : "No scheduled work items"
                }
              />
            )}
            {groups.map((group) => {
              const entries = [...group.milestones.entries()];
              const count = entries.reduce(
                (total, [, items]) => total + items.length,
                0,
              );
              return (
                <section className="sd-location" key={group.id}>
                  <header className="sd-location-header">
                    <div>
                      <EnvironmentOutlined /> {text(group.location)}
                    </div>
                    <span>
                      {count} {count === 1 ? "entry" : "entries"}
                    </span>
                  </header>
                  <div
                    className="sd-table-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label={`Scheduled work in ${group.location}`}
                  >
                    <table className="sd-table">
                      <colgroup>
                        <col style={{ width: "5%" }} />
                        <col style={{ width: "22%" }} />
                        <col style={{ width: "25%" }} />
                        <col style={{ width: "10%" }} />
                        <col style={{ width: "8%" }} />
                        <col style={{ width: "11%" }} />
                        <col style={{ width: "11%" }} />
                        <col style={{ width: "8%" }} />
                      </colgroup>

                      <thead>
                        <tr>
                          <th scope="col">#</th>
                          <th scope="col">Milestone</th>
                          <th scope="col">Activity</th>
                          <th scope="col" className="sd-number">
                            Quantity
                          </th>
                          <th scope="col">Unit</th>
                          <th scope="col">Start Date</th>
                          <th scope="col">End Date</th>
                          <th scope="col">Duration</th>
                        </tr>
                      </thead>

                      {entries.map(([name, items]) => (
                        <tbody key={name}>
                          {items.map((item, i) => (
                            <tr key={item.id || i}>
                              <td className="sd-index">
                                {item.sequence ?? "—"}
                              </td>

                              {i === 0 && (
                                <th
                                  scope="rowgroup"
                                  rowSpan={items.length}
                                  className="sd-milestone-cell"
                                >
                                  {text(name)}
                                </th>
                              )}

                              <td className="sd-activity-cell">
                                {item.location_activity ? (
                                  text(item.name)
                                ) : (
                                  <span className="sd-direct">
                                    Direct milestone
                                  </span>
                                )}
                              </td>

                              <td className="sd-number sd-quantity">
                                {quantity(item.planned_quantity)}
                              </td>

                              <td>{item.unit || "—"}</td>

                              <td className="sd-nowrap">
                                {date(item.planned_start_date)}
                              </td>

                              <td className="sd-nowrap">
                                {date(item.planned_end_date)}
                              </td>

                              <td className="sd-nowrap">
                                {duration(
                                  item.planned_start_date,
                                  item.planned_end_date,
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      ))}
                    </table>
                  </div>
                </section>
              );
            })}
            <div className="sd-remarks">
              <h4>Schedule remarks</h4>
              <p>{detail.remarks || "No remarks provided."}</p>
            </div>
          </div>
        )}
      </Modal>
      <Modal
        open={open && rejectOpen}
        centered
        width={520}
        title="Reject Implementation Schedule"
        destroyOnHidden
        mask={{ closable: false }}
        keyboard={!saving}
        closable={!saving}
        onCancel={() => !saving && setRejectOpen(false)}
        footer={[
          <Button
            key="cancel"
            disabled={Boolean(saving)}
            onClick={() => setRejectOpen(false)}
          >
            Cancel
          </Button>,
          <Button
            key="reject"
            type="primary"
            danger
            loading={saving === "reject"}
            disabled={Boolean(saving)}
            onClick={reject}
          >
            Return for Correction
          </Button>,
        ]}
      >
        <Alert
          type="warning"
          showIcon
          title="Return schedule to contractor"
          description="Explain what must be corrected before the schedule can be resubmitted."
        />
        <div style={{ marginTop: 16 }}>
          <label
            htmlFor="schedule-rejection-reason"
            style={{ display: "block", marginBottom: 8 }}
          >
            Rejection Reason *
          </label>
          <Input.TextArea
            id="schedule-rejection-reason"
            rows={5}
            value={reason}
            disabled={Boolean(saving)}
            placeholder="Enter the reason for rejecting this schedule..."
            status={reasonTouched && !reason.trim() ? "error" : undefined}
            onChange={(event) => setReason(event.target.value)}
          />
          {reasonTouched && !reason.trim() && (
            <div role="alert" style={{ color: "#ff4d4f", marginTop: 6 }}>
              Rejection reason is required.
            </div>
          )}
        </div>
      </Modal>
    </>
  );
};
