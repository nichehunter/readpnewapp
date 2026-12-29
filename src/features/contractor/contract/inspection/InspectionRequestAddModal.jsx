"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  Modal,
  Select,
  Steps,
  Table,
  Tag,
  Space,
} from "antd";
import {
  AuditOutlined,
  SearchOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined,
  CheckOutlined,
  DeleteOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  loadInspectionEligableWorkProgress,
  createInspectionRequest,
} from "@/services/executionService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/contractor/inspectionrequestadd.scss";

const TYPES = [
  ["quantity", "Quantity Only"],
  ["pole", "Pole Erection"],
  ["transformer", "Transformer Installation"],
  ["line", "Stringing"],
  ["equipment", "Equipment Installation"],
  ["beneficiary", "Customer Connection"],
].map(([value, label]) => ({ value, label }));
const STATUSES = [
  { value: "recorded", label: "Recorded" },
  { value: "returned", label: "Returned" },
];
const eligible = (row) => ["recorded", "returned"].includes(row.status);
const formatDate = (value) =>
  value ? dayjs(value).format("DD MMM YYYY") : "—";
const errorMessage = (error) => {
  const data = error?.response?.data;
  if (typeof data === "string") return data;
  if (data && typeof data === "object")
    return Object.entries(data)
      .map(
        ([key, value]) =>
          `${key.replaceAll("_", " ")}: ${typeof value === "string" ? value : JSON.stringify(value)}`,
      )
      .join("\n");
  return error?.message || "Unable to complete the request.";
};

function InspectionForm({ contractId, onClose, onSuccess }) {
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();

  const [step, setStep] = useState(0);
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState();
  const [progressType, setProgressType] = useState();
  const [workDate, setWorkDate] = useState(null);
  const [preferredDate, setPreferredDate] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const chosen = Object.values(selected);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    if (!contractId) return;
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const data = await loadInspectionEligableWorkProgress({
          contractId,
          limit: pageSize,
          offset: (page - 1) * pageSize,
          ordering: "-work_date",
          search: query || undefined,
          status,
          progressType,
          workDate: workDate?.format("YYYY-MM-DD"),
        });
        if (!active) return;
        const list = Array.isArray(data) ? data : data.results || [];
        const count = Array.isArray(data)
          ? list.length
          : Number(data.count ?? list.length);
        if (page > Math.max(1, Math.ceil(count / pageSize))) {
          setPage(Math.max(1, Math.ceil(count / pageSize)));
          return;
        }
        setRows(
          (Array.isArray(data)
            ? list.slice((page - 1) * pageSize, page * pageSize)
            : list
          ).filter(eligible),
        );
        setTotal(count);
      } catch (error) {
        if (active) {
          setRows([]);
          setTotal(0);
          setLoadError(errorMessage(error));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [
    contractId,
    page,
    pageSize,
    query,
    status,
    progressType,
    workDate,
    refresh,
  ]);

  const remove = (id) =>
    setSelected((old) => {
      const next = { ...old };
      delete next[id];
      return next;
    });
  const columns = [
    {
      title: "Work",
      key: "work",
      width: 240,
      render: (_, row) => (
        <div className="ira-work">
          <strong>
            {row.progress_type_name ||
              TYPES.find((t) => t.value === row.progress_type)?.label ||
              row.progress_type}
          </strong>
          <small>{row.description || "No description"}</small>
        </div>
      ),
    },
    {
      title: "Location / Milestone",
      key: "location",
      width: 230,
      render: (_, row) => (
        <div className="ira-work">
          <strong>{row.location_name || "—"}</strong>
          <small>{row.milestone_name || "—"}</small>
          {row.activity_name && <small>{row.activity_name}</small>}
        </div>
      ),
    },
    {
      title: "Work Date",
      dataIndex: "work_date",
      width: 125,
      render: formatDate,
    },
    {
      title: "Quantity",
      dataIndex: "completed_quantity",
      align: "right",
      width: 105,
      render: (value) =>
        value == null
          ? "—"
          : Number(value).toLocaleString("en-US", { maximumFractionDigits: 3 }),
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 110,
      render: (value, row) => (
        <Tag color={value === "returned" ? "red" : "default"}>
          {row.status_name ||
            STATUSES.find((s) => s.value === value)?.label ||
            value}
        </Tag>
      ),
    },
  ];
  const submit = async () => {
    if (saving || !chosen.length || !contractId) return;
    if (preferredDate && preferredDate.isBefore(dayjs(), "day")) {
      setSubmitError("Preferred date cannot be in the past.");
      return;
    }
    setSaving(true);
    setSubmitError("");
    let result;

    try {
      showLoading({
        title: "Submitting inspection request",
        description:
          "Please wait while the selected works are submitted for inspection.",
      });

      result = await createInspectionRequest({
        contract: contractId,
        works: chosen.map((row) => row.id),
        preferred_date: preferredDate?.format("YYYY-MM-DD") || null,
        remarks: remarks.trim() || null,
      });
    } catch (error) {
      const message = errorMessage(error);

      setSubmitError(message);
      showError("Unable to submit inspection request", message);
      return;
    } finally {
      setSaving(false);
      hideLoading();
    }

    showSuccess(
      "Inspection request submitted",
      result?.message || "Inspection request submitted successfully.",
    );

    onSuccess?.(result);
    onClose?.();
  };

  return (
    <Modal
      open
      centered
      width={1200}
      className="inspection-request-add-modal"
      onCancel={() => !saving && onClose?.()}
      mask={{ closable: false }}
      keyboard={!saving}
      closable={!saving}
      footer={null}
      title={
        <div className="ira-heading">
          <span className="ira-icon">
            <AuditOutlined />
          </span>
          <div>
            <h2>Request Inspection</h2>
            <p>Submit completed works for physical inspection and approval.</p>
          </div>
        </div>
      }
    >
      <Steps
        current={step}
        size="small"
        items={[
          {
            title: "Select Works",
            content: "Choose eligible completed works",
          },
          {
            title: "Request Details",
            content: "Preferred date and remarks",
          },
        ]}
      />
      <div className="ira-body">
        {submitError && (
          <Alert
            type="error"
            showIcon
            title="Unable to submit inspection"
            description={submitError}
          />
        )}
        {step === 0 ? (
          <>
            <div className="ira-filters">
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Search eligible works..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select
                allowClear
                placeholder="All progress types"
                options={TYPES}
                value={progressType}
                onChange={(v) => {
                  setProgressType(v);
                  setPage(1);
                }}
              />
              <Select
                allowClear
                placeholder="All statuses"
                options={STATUSES}
                value={status}
                onChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
              />
              <DatePicker
                allowClear
                placeholder="Work date"
                format="DD MMM YYYY"
                value={workDate}
                onChange={(v) => {
                  setWorkDate(v);
                  setPage(1);
                }}
              />
              <Button
                icon={<ReloadOutlined />}
                onClick={() => setRefresh((v) => v + 1)}
                aria-label="Refresh works"
              />
            </div>
            <div className="ira-section">
              <strong>Available Works ({total})</strong>
              <Space>
                <span>{chosen.length} selected</span>
                <Button
                  type="link"
                  disabled={!chosen.length}
                  onClick={() => setSelected({})}
                >
                  Clear selection
                </Button>
              </Space>
            </div>
            {loadError && (
              <Alert
                type="error"
                showIcon
                title="Unable to load works"
                description={loadError}
                action={
                  <Button onClick={() => setRefresh((v) => v + 1)}>
                    Retry
                  </Button>
                }
              />
            )}
            <Table
              rowKey="id"
              size="middle"
              columns={columns}
              dataSource={rows}
              loading={loading}
              scroll={{ x: 850 }}
              rowSelection={{
                selectedRowKeys: Object.keys(selected),
                preserveSelectedRowKeys: true,
                getCheckboxProps: (row) => ({
                  disabled: !eligible(row) || loading,
                }),
                onChange: (keys) =>
                  setSelected((old) => {
                    const available = {
                      ...old,
                      ...Object.fromEntries(rows.map((row) => [row.id, row])),
                    };
                    return Object.fromEntries(
                      keys
                        .filter((key) => available[key])
                        .map((key) => [key, available[key]]),
                    );
                  }),
              }}
              pagination={{
                current: page,
                pageSize,
                total,
                showSizeChanger: true,
                pageSizeOptions: [8, 12, 20, 50],
                onChange: (p, size) => {
                  setPage(size !== pageSize ? 1 : p);
                  setPageSize(size);
                },
                showTotal: (n) => `${n} eligible works`,
              }}
            />
          </>
        ) : (
          <>
            <div className="ira-fields">
              <div>
                <label>
                  Preferred Inspection Date <small>(optional)</small>
                </label>
                <DatePicker
                  value={preferredDate}
                  onChange={setPreferredDate}
                  disabled={saving}
                  disabledDate={(d) => d && d.isBefore(dayjs(), "day")}
                  format="DD MMM YYYY"
                  placeholder="Select preferred date"
                />
                <small>
                  The inspecting officer will confirm the scheduled date.
                </small>
              </div>
              <div>
                <label>
                  Request Remarks <small>(optional)</small>
                </label>
                <Input.TextArea
                  rows={4}
                  value={remarks}
                  disabled={saving}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Provide additional information about the completed works..."
                />
              </div>
            </div>
            <div className="ira-section">
              <strong>Selected Works ({chosen.length})</strong>
              <Button type="link" disabled={saving} onClick={() => setStep(0)}>
                Change selection
              </Button>
            </div>
            <Table
              rowKey="id"
              size="small"
              dataSource={chosen}
              columns={[
                ...columns,
                {
                  title: "",
                  key: "remove",
                  width: 50,
                  render: (_, row) => (
                    <Button
                      type="text"
                      danger
                      disabled={saving}
                      icon={<DeleteOutlined />}
                      aria-label="Remove work"
                      onClick={() => remove(row.id)}
                    />
                  ),
                },
              ]}
              scroll={{ x: 900, y: 300 }}
              pagination={false}
            />
            <Alert
              type="warning"
              showIcon
              title="Selected works will be locked from editing after submission."
              description="The request will be submitted for acceptance and physical inspection."
            />
          </>
        )}
      </div>
      <div className="ira-footer">
        <div>
          <strong>{chosen.length} works</strong>
          <small>Selected for inspection</small>
        </div>
        <Space>
          <Button disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          {step === 1 && (
            <Button
              disabled={saving}
              icon={<ArrowLeftOutlined />}
              onClick={() => setStep(0)}
            >
              Back
            </Button>
          )}
          {step === 0 ? (
            <Button
              type="primary"
              disabled={!chosen.length}
              onClick={() => {
                setSubmitError("");
                setStep(1);
              }}
            >
              Continue <ArrowRightOutlined />
            </Button>
          ) : (
            <Button
              type="primary"
              loading={saving}
              disabled={!chosen.length}
              icon={<CheckOutlined />}
              onClick={submit}
            >
              Submit Inspection Request
            </Button>
          )}
        </Space>
      </div>
    </Modal>
  );
}

export const InspectionRequestAddModal = ({
  open,
  contractId,
  onClose,
  onSuccess,
}) => {
  if (!open || !contractId) return null;
  return (
    <InspectionForm
      key={contractId}
      contractId={contractId}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
};
