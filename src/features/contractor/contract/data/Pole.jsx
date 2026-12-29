/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  Alert,
  Button,
  Col,
  Dropdown,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Row,
  Select,
  Skeleton,
  Tag,
  Tooltip,
} from "antd";

import {
  PlusOutlined,
  SearchOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
  NodeIndexOutlined,
  ApartmentOutlined,
  LineOutlined,
  ClearOutlined,
  EditOutlined,
  EnvironmentOutlined,
  MoreOutlined,
} from "@ant-design/icons";

import { loadPoleLines, createPoleLine } from "@/services/executionService";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/contractor/contractsurvey.scss";
import "@/styles/contractor/poleline.scss";
import {
  PoleLineEditModal,
  PoleLineAddModal,
  PoleLineMapModal,
} from "@/features/contractor/contract/pole";

const PAGE_SIZE = 8;

const PHASE_OPTIONS = [
  { value: "single", label: "Single phase" },
  { value: "three", label: "Three phase" },
  { value: "other", label: "Other" },
];

const LINE_OPTIONS = [
  { value: "main", label: "Main line" },
  { value: "distribution", label: "Distribution line" },
  { value: "service", label: "Service line" },
  { value: "other", label: "Other" },
];

const VOLTAGE_OPTIONS = [
  { value: "mv", label: "Medium voltage" },
  { value: "lv", label: "Low voltage" },
  { value: "other", label: "Other" },
];

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "submitted", label: "Submitted" },
  { value: "under_review", label: "Under review" },
  { value: "approved", label: "Approved" },
  { value: "returned", label: "Returned" },
  { value: "rejected", label: "Rejected" },
  { value: "superseded", label: "Superseded" },
  { value: "cancelled", label: "Cancelled" },
];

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

const formatLength = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "—";
  }

  return number.toLocaleString("en-US", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
};

const formatNumber = (value) => {
  return Number(value ?? 0).toLocaleString("en-US");
};

const getErrorMessage = (error, fallback) => {
  const data = error?.response?.data;

  if (typeof data === "string") {
    return data;
  }

  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  if (data && typeof data === "object") {
    const messages = Object.entries(data).flatMap(([field, value]) => {
      if (Array.isArray(value)) {
        return value.map((message) =>
          field === "non_field_errors"
            ? String(message)
            : `${field.replaceAll("_", " ")}: ${message}`,
        );
      }

      if (typeof value === "string") {
        return [`${field.replaceAll("_", " ")}: ${value}`];
      }

      return [];
    });

    if (messages.length) {
      return messages.join("\n");
    }
  }

  return fallback;
};

const canEditLine = (item) => ["draft", "rejected"].includes(item?.status);

function PoleLineCard({ item, onAction }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const items = [
    ...(canEditLine(item)
      ? [{ key: "edit", label: "Edit Line", icon: <EditOutlined /> }]
      : []),
    { key: "poles", label: "View Poles", icon: <NodeIndexOutlined /> },
    { key: "map", label: "Show Map", icon: <EnvironmentOutlined /> },
  ];
  return (
    <Dropdown
      trigger={["click"]}
      open={menuOpen}
      onOpenChange={setMenuOpen}
      menu={{
        items,
        onClick: ({ key }) => {
          setMenuOpen(false);
          onAction(key, item);
        },
      }}
    >
      <article
        className="contract-survey__card pole-line-card contract-survey__card--clickable"
        role="button"
        tabIndex={0}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setMenuOpen((previous) => !previous);
          }
        }}
      >
        <div className="contract-survey__card-header">
          <div className="contract-survey__card-icon">
            <ThunderboltOutlined />
          </div>
          <div className="contract-survey__card-identity">
            <span
              className="contract-survey__card-reference"
              title={item.reference_number}
            >
              {item.reference_number}
            </span>
            <h3 title={item.name}>{item.name}</h3>
          </div>
          <MoreOutlined />
        </div>
        <div className="contract-survey__card-body">
          <div className="pole-line-metadata">
            <span>
              <ThunderboltOutlined /> {item.voltage_type_name || "—"}
            </span>
            <Tag color={STATUS_COLORS[item.status] || "default"}>
              {item.status_name || item.status}
            </Tag>
          </div>
          <div className="pole-line-attributes">
            <span>
              <ApartmentOutlined /> {item.phase_type_name || "—"}
            </span>
            <span>
              <NodeIndexOutlined /> {item.line_type_name || "—"}
            </span>
          </div>
        </div>
        <div className="contract-survey__card-footer">
          <div className="pole-line-statistics">
            <div>
              <span>
                <LineOutlined /> Length
              </span>
              <strong>
                {formatLength(item.surveyed_length)}{" "}
                {item.surveyed_length != null && (
                  <small>{item.length_unit || "km"}</small>
                )}
              </strong>
            </div>
            <div>
              <span>
                <ThunderboltOutlined /> Poles
              </span>
              <strong>{formatNumber(item.total_poles)}</strong>
            </div>
            <div>
              <span>
                <NodeIndexOutlined /> Sections
              </span>
              <strong>{formatNumber(item.total_sections)}</strong>
            </div>
          </div>
        </div>
      </article>
    </Dropdown>
  );
}

const PoleLineSkeleton = () => {
  return (
    <div className="contract-survey__card contract-survey__card--skeleton">
      <div className="contract-survey__skeleton-header">
        <Skeleton.Avatar active shape="square" size={36} />

        <div>
          <Skeleton.Input
            active
            size="small"
            style={{
              width: 120,
              height: 12,
            }}
          />

          <Skeleton.Input
            active
            size="small"
            style={{
              width: 150,
              height: 16,
            }}
          />
        </div>
      </div>

      <div className="contract-survey__skeleton-body">
        <Skeleton
          active
          title={false}
          paragraph={{
            rows: 2,
            width: ["50%", "100%"],
          }}
        />
      </div>

      <div className="contract-survey__skeleton-footer">
        <Skeleton.Input
          active
          size="small"
          style={{
            width: 90,
            height: 14,
          }}
        />

        <Skeleton.Input
          active
          size="small"
          style={{
            width: 85,
            height: 14,
          }}
        />
      </div>
    </div>
  );
};

export const ContractPoleLineTab = ({ contractId }) => {
  const [form] = Form.useForm();

  const { showLoading, hideLoading } = useGlobalLoading();

  const { showSuccess, showError } = useNotification();

  const [poleLines, setPoleLines] = useState([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState(undefined);

  const [voltageFilter, setVoltageFilter] = useState(undefined);

  const [phaseFilter, setPhaseFilter] = useState(undefined);

  const [lineFilter, setLineFilter] = useState(undefined);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);

  const [refreshKey, setRefreshKey] = useState(0);

  const [addOpen, setAddOpen] = useState(false);
  const [selectedLine, setSelectedLine] = useState(null);
  const [activeAction, setActiveAction] = useState(null);
  const isEditing = activeAction === "edit";

  const [saving, setSaving] = useState(false);

  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    setPage(1);
    setPoleLines([]);
    setTotal(0);
    setLoadError("");
    setAddOpen(false);
    setSelectedLine(null);
    setActiveAction(null);
  }, [contractId]);

  useEffect(() => {
    let active = true;

    if (!contractId) {
      setPoleLines([]);
      setTotal(0);
      setLoading(false);

      return;
    }

    const fetchPoleLines = async () => {
      setLoading(true);
      setLoadError("");

      try {
        const response = await loadPoleLines({
          contractId,
          limit: pageSize,
          offset: (page - 1) * pageSize,
          ordering: "-line_number",
          search: debouncedSearch || undefined,
          status: statusFilter,
          voltageType: voltageFilter,
          phaseType: phaseFilter,
          lineType: lineFilter,
        });

        if (!active) {
          return;
        }

        const records = Array.isArray(response)
          ? response
          : response?.results || [];
        const count = Array.isArray(response)
          ? records.length
          : Number(response?.count ?? records.length);
        const lastPage = Math.max(1, Math.ceil(count / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setPoleLines(
          Array.isArray(response)
            ? records.slice((page - 1) * pageSize, page * pageSize)
            : records,
        );
        setTotal(count);
      } catch (error) {
        if (!active) {
          return;
        }

        setPoleLines([]);
        setTotal(0);

        setLoadError(getErrorMessage(error, "Unable to load pole lines."));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchPoleLines();

    return () => {
      active = false;
    };
  }, [
    contractId,
    page,
    pageSize,
    debouncedSearch,
    statusFilter,
    voltageFilter,
    phaseFilter,
    lineFilter,
    refreshKey,
  ]);

  const handleRefresh = useCallback(() => {
    setRefreshKey((previous) => previous + 1);
  }, []);

  const handleClearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter(undefined);
    setVoltageFilter(undefined);
    setPhaseFilter(undefined);
    setLineFilter(undefined);
    setPage(1);
  };

  const handleCardAction = (action, item) => {
    if (action === "edit" && !canEditLine(item)) return;
    setSelectedLine(item);
    setActiveAction(action);
    setSubmitError("");
    if (action === "edit") {
      form.setFieldsValue({
        name: item.name,
        voltage_type: item.voltage_type,
        phase_type: item.phase_type,
        line_type: item.line_type,
      });
    }
  };

  const handleCloseAction = () => {
    setActiveAction(null);
    setSelectedLine(null);
  };

  const handleOpenAdd = () => {
    handleCloseAction();
    form.resetFields();
    setSubmitError("");
    setAddOpen(true);
  };

  const handleCloseAdd = () => {
    if (saving) {
      return;
    }

    setAddOpen(false);
    handleCloseAction();
    setSubmitError("");
    form.resetFields();
  };

  const handleSave = async (values) => {
    if (!contractId || saving) {
      return;
    }

    setSaving(true);
    setSubmitError("");

    showLoading({
      title: isEditing ? "Updating pole line" : "Creating pole line",
      description: "Please wait while saving pole line.",
    });

    try {
      const payload = {
        name: values.name.trim(),
        phase_type: values.phase_type,
        line_type: values.line_type,
        voltage_type: values.voltage_type,
      };
      const response = await createPoleLine({
        contract: contractId,
        ...payload,
      });

      showSuccess(
        isEditing ? "Pole line updated" : "Pole line created",
        response?.message ||
          (isEditing
            ? "Pole line updated successfully."
            : "Pole line created successfully."),
      );

      setAddOpen(false);
      handleCloseAction();
      form.resetFields();

      if (!isEditing) handleClearFilters();
      handleRefresh();
    } catch (error) {
      const message = getErrorMessage(
        error,
        isEditing
          ? "Unable to update pole line."
          : "Unable to create pole line.",
      );

      setSubmitError(message);

      showError(isEditing ? "Update failed" : "Creation failed", message);
    } finally {
      setSaving(false);
      hideLoading();
    }
  };

  const hasFilters = Boolean(
    search || statusFilter || voltageFilter || phaseFilter || lineFilter,
  );

  const firstItem = total > 0 ? (page - 1) * pageSize + 1 : 0;

  const lastItem = Math.min(page * pageSize, total);

  return (
    <>
      <div className="contract-survey contract-pole-line">
        <div className="contract-survey__header">
          <div className="contract-survey__header-identity">
            <div className="contract-survey__header-icon">
              <ThunderboltOutlined />
            </div>
            <div>
              <h2>Pole Lines</h2>
              <p>Manage pole lines within the contract.</p>
            </div>
          </div>
          <Tooltip title="Refresh pole lines">
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={handleRefresh}
              disabled={!contractId}
              className="contract-survey__refresh-button"
            >
              Refresh
            </Button>
          </Tooltip>
        </div>
        <div className="contract-survey__toolbar">
          <div className="contract-survey__search-wrapper">
            <Input
              allowClear
              value={search}
              prefix={<SearchOutlined />}
              placeholder="Search by reference or name..."
              onChange={(event) => setSearch(event.target.value)}
              className="contract-survey__search"
              aria-label="Search pole lines"
            />
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleOpenAdd}
            disabled={!contractId}
            className="contract-survey__add-button"
          >
            Add Pole Line
          </Button>
        </div>
        <div className="pole-line-filters">
          <Select
            allowClear
            value={voltageFilter}
            placeholder="All voltages"
            options={VOLTAGE_OPTIONS}
            onChange={(value) => {
              setVoltageFilter(value);
              setPage(1);
            }}
            className="pole-line-filter"
          />

          <Select
            allowClear
            value={phaseFilter}
            placeholder="All phases"
            options={PHASE_OPTIONS}
            onChange={(value) => {
              setPhaseFilter(value);
              setPage(1);
            }}
            className="pole-line-filter"
          />

          <Select
            allowClear
            value={lineFilter}
            placeholder="All line types"
            options={LINE_OPTIONS}
            onChange={(value) => {
              setLineFilter(value);
              setPage(1);
            }}
            className="pole-line-filter"
          />

          <Select
            allowClear
            value={statusFilter}
            placeholder="All statuses"
            options={STATUS_OPTIONS}
            onChange={(value) => {
              setStatusFilter(value);
              setPage(1);
            }}
            className="pole-line-filter"
          />

          {hasFilters && (
            <Button
              icon={<ClearOutlined />}
              onClick={handleClearFilters}
              className="contract-survey__refresh-button"
            >
              Clear filters
            </Button>
          )}
        </div>
        <div className="contract-survey__records-info">
          <div className="contract-survey__records-heading">
            <h3>Pole Lines</h3>
            {!loading && !loadError && (
              <span className="contract-survey__records-count">{total}</span>
            )}
          </div>
          <span className="contract-survey__records-caption">
            Pole line records per contract
          </span>
        </div>
        {!loading && loadError && (
          <Alert
            type="error"
            showIcon
            title="Unable to load pole lines"
            description={loadError}
            action={
              <Button size="small" onClick={handleRefresh}>
                Retry
              </Button>
            }
          />
        )}
        {loading && (
          <div className="contract-survey__grid">
            {Array.from({ length: Math.min(pageSize, 8) }).map((_, index) => (
              <PoleLineSkeleton key={index} />
            ))}
          </div>
        )}
        {!loading && !loadError && poleLines.length === 0 && (
          <div className="contract-survey__empty">
            <div className="contract-survey__empty-icon">
              {hasFilters ? <SearchOutlined /> : <ThunderboltOutlined />}
            </div>
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={false} />
            <h3>
              {hasFilters ? "No matching pole lines" : "No pole lines yet"}
            </h3>
            <p>
              {hasFilters
                ? "Try changing your search or filters."
                : "Create a pole line to get started."}
            </p>
            {hasFilters ? (
              <Button onClick={handleClearFilters}>Clear Filters</Button>
            ) : (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleOpenAdd}
                disabled={!contractId}
                className="contract-survey__add-button"
              >
                Add Pole Line
              </Button>
            )}
          </div>
        )}
        {!loading && !loadError && poleLines.length > 0 && (
          <>
            <div className="contract-survey__grid">
              {poleLines.map((item) => (
                <PoleLineCard
                  key={item.id}
                  item={item}
                  onAction={handleCardAction}
                />
              ))}
            </div>
            <div className="contract-survey__pagination">
              <div className="contract-survey__pagination-info">
                Showing <strong>{firstItem}</strong>
                {" – "}
                <strong>{lastItem}</strong>
                {" of "}
                <strong>{total}</strong>
                {" pole lines"}
              </div>

              <Pagination
                current={page}
                pageSize={pageSize}
                total={total}
                onChange={(nextPage, nextSize) => {
                  if (nextSize !== pageSize) {
                    setPageSize(nextSize);
                    setPage(1);
                  } else setPage(nextPage);
                }}
                showSizeChanger
                showQuickJumper={false}
                pageSizeOptions={["8", "12", "16", "24"]}
                hideOnSinglePage={false}
              />
            </div>
          </>
        )}
      </div>
      <Modal
        className="pole-line-add-modal"
        forceRender
        open={addOpen}
        title={isEditing ? "Edit Pole Line" : "Add Pole Line"}
        width={560}
        onCancel={handleCloseAdd}
        mask={{ closable: !saving }}
        keyboard={!saving}
        closable={!saving}
        footer={[
          <Button key="cancel" onClick={handleCloseAdd} disabled={saving}>
            Cancel
          </Button>,

          <Button
            key="save"
            type="primary"
            loading={saving}
            onClick={() => form.submit()}
          >
            {isEditing ? "Save Changes" : "Create Pole Line"}
          </Button>,
        ]}
      >
        <div className="pole-line-modal-description">
          {isEditing
            ? selectedLine?.reference_number
            : "Create a new pole line under the current contract."}
        </div>

        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          onFinish={handleSave}
          disabled={saving}
          className="pole-line-create-form"
        >
          <Form.Item
            name="name"
            label="Pole Line Name"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Enter pole line name.",
              },
              {
                max: 255,
                message: "Name cannot exceed 255 characters.",
              },
            ]}
          >
            <Input placeholder="Enter pole line name" maxLength={255} />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="voltage_type"
                label="Voltage Type"
                rules={[
                  {
                    required: true,
                    message: "Select voltage type.",
                  },
                ]}
              >
                <Select
                  placeholder="Select voltage type"
                  options={VOLTAGE_OPTIONS}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="phase_type"
                label="Phase Type"
                rules={[
                  {
                    required: true,
                    message: "Select phase type.",
                  },
                ]}
              >
                <Select
                  placeholder="Select phase type"
                  options={PHASE_OPTIONS}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="line_type"
            label="Line Type"
            rules={[
              {
                required: true,
                message: "Select line type.",
              },
            ]}
          >
            <Select placeholder="Select line type" options={LINE_OPTIONS} />
          </Form.Item>

          {submitError && (
            <div className="pole-line-form-error">{submitError}</div>
          )}

          <div className="pole-line-form-note">
            <ThunderboltOutlined />

            <span>
              {isEditing
                ? "Update the basic pole line information."
                : "The pole line will be created as a draft."}
            </span>
          </div>
        </Form>
      </Modal>
      {isEditing && selectedLine && (
        <PoleLineEditModal
          key={selectedLine.id}
          open
          contractId={contractId}
          lineId={selectedLine.id}
          onClose={handleCloseAction}
          onSuccess={() => {
            handleCloseAction();
            handleRefresh();
          }}
        />
      )}
      {activeAction === "poles" && selectedLine && (
        <PoleLineAddModal
          key={selectedLine.id}
          open
          contractId={contractId}
          lineId={selectedLine.id}
          onClose={handleCloseAction}
          onSuccess={() => {
            handleCloseAction();
            handleRefresh();
          }}
        />
      )}
      {activeAction === "map" && selectedLine && (
        <PoleLineMapModal
          key={`map-${selectedLine.id}`}
          open
          contractId={contractId}
          lineId={selectedLine.id}
          onClose={handleCloseAction}
          onSuccess={() => {
            handleCloseAction();
            handleRefresh();
          }}
        />
      )}
    </>
  );
};
