/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Tag, Modal, Select, Form, Alert } from "antd";
import DataTable from "@/components/common/DataTable";
import useNotification from "@/hooks/useNotification";

import {
  loadBOQItemCategory,
  loadBOQItemCategoryAll,
  createBOQItemCategory,
} from "@/services/procurementService";

import { loadProjectCategoryAll } from "@/services/catalogService";
import { toSmartTitleCase } from "@/utils/char";
import { useGlobalLoading } from "@/providers/LoadingProvider";

export const RegistryCategoryTab = ({ registryId }) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();

  const [form] = Form.useForm();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [total, setTotal] = useState(0);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Category data
  const [projectCategories, setProjectCategories] = useState([]);
  const [assignedCategories, setAssignedCategories] = useState([]);

  // Refresh table after saving
  const [refreshKey, setRefreshKey] = useState(0);

  const getApiError = (error) => {
    const responseData = error?.response?.data;

    if (typeof responseData === "string") {
      return responseData;
    }

    if (responseData?.error) {
      return responseData.error;
    }

    if (responseData?.detail) {
      return responseData.detail;
    }

    if (responseData?.message) {
      return responseData.message;
    }

    if (responseData && typeof responseData === "object") {
      const firstKey = Object.keys(responseData)[0];
      const firstError = responseData[firstKey];

      if (Array.isArray(firstError)) {
        return firstError[0];
      }

      if (typeof firstError === "string") {
        return firstError;
      }
    }

    return "Something went wrong. Please try again.";
  };

  // Load assigned project categories for the table
  const loadData = useCallback(
    async (signal) => {
      if (!registryId) return;

      setLoading(true);

      try {
        const response = await loadBOQItemCategory({
          limit: pageSize,
          offset: (page - 1) * pageSize,
          itemId: registryId,
          ordering: "project_category__name",
          search,
        });

        if (signal?.aborted) return;

        const result = response;

        const records = Array.isArray(result) ? result : result?.results || [];

        setData(records);

        setTotal(
          Array.isArray(result)
            ? result.length
            : (result?.count ?? records.length),
        );
      } catch (error) {
        if (signal?.aborted) return;

        showError("Error", getApiError(error));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [page, pageSize, search, registryId, refreshKey],
  );

  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(() => {
      loadData(controller.signal);
    }, 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadData]);

  // Open modal and load project categories
  const openModal = async () => {
    if (!registryId) return;

    // Form is already mounted because Modal uses forceRender.
    form.resetFields();

    setProjectCategories([]);
    setAssignedCategories([]);

    setModalOpen(true);
    setModalLoading(true);

    try {
      const [categoriesResponse, assignedResponse] = await Promise.all([
        loadProjectCategoryAll(),
        loadBOQItemCategoryAll({
          itemId: registryId,
        }),
      ]);

      const categories = Array.isArray(categoriesResponse)
        ? categoriesResponse
        : categoriesResponse?.results || [];

      const assigned = Array.isArray(assignedResponse)
        ? assignedResponse
        : assignedResponse?.results || [];

      setProjectCategories(categories);
      setAssignedCategories(assigned);
    } catch (error) {
      showError("Error", getApiError(error));

      setModalOpen(false);
    } finally {
      setModalLoading(false);
    }
  };

  // IDs of categories already assigned to this registry item
  const assignedCategoryIds = useMemo(() => {
    return new Set(
      assignedCategories
        .map((item) => {
          const category = item.project_category;

          if (category && typeof category === "object") {
            return String(category.id);
          }

          return String(
            item.project_category_id || item.project_category || "",
          );
        })
        .filter(Boolean),
    );
  }, [assignedCategories]);

  // Exclude categories already assigned
  const availableCategoryOptions = useMemo(() => {
    return projectCategories
      .filter((category) => !assignedCategoryIds.has(String(category.id)))
      .map((category) => ({
        value: String(category.id),
        label: toSmartTitleCase(category.name),
      }));
  }, [projectCategories, assignedCategoryIds]);

  // Save selected project categories
  const handleSave = async () => {
    if (saving || modalLoading || !registryId) return;

    showLoading({
      title: "Creating BOQ Item Category",
      description: "Please wait while we save your BOQ item category.",
    });

    try {
      const values = await form.validateFields();

      setSaving(true);

      const payload = {
        item: registryId,
        project_categories: values.project_categories,
        is_active: true,
      };

      await createBOQItemCategory(payload);

      showSuccess(
        "Project Categories Assigned",
        `${values.project_categories.length} project ${
          values.project_categories.length === 1
            ? "category has"
            : "categories have"
        } been assigned successfully.`,
      );

      setModalOpen(false);
      form.resetFields();

      setPage(1);
      setRefreshKey((previous) => previous + 1);
    } catch (error) {
      if (error?.errorFields) {
        return;
      }

      showError("Error", getApiError(error));
    } finally {
      setSaving(false);
      hideLoading();
    }
  };

  const handleCancel = () => {
    if (saving) return;

    setModalOpen(false);
    form.resetFields();
  };

  const columns = [
    {
      title: "#",
      key: "serial_number",
      width: 70,
      align: "center",
      render: (_, record, index) => (
        <span className="rea-dictionary__table-sn">
          {(page - 1) * pageSize + index + 1}
        </span>
      ),
    },
    {
      title: "Project Category",
      dataIndex: "project_category",
      key: "project_category",
      width: 250,
      ellipsis: true,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(typeof value === "object" ? value?.name : value)}
        </span>
      ),
    },
    {
      title: "Project Name",
      dataIndex: "project_name",
      key: "project_name",
      width: 250,
      ellipsis: true,
      render: (value) => (
        <span className="rea-dictionary__table-name">
          {toSmartTitleCase(value)}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "is_active",
      key: "is_active",
      width: 100,
      render: (value) => {
        const statusConfig = {
          true: { color: "success", label: "Active" },
          false: { color: "error", label: "Inactive" },
        };

        const status = statusConfig[value] || {
          color: "default",
          label: value || "Unknown",
        };

        return <Tag color={status.color}>{status.label}</Tag>;
      },
    },
  ];

  return (
    <>
      <DataTable
        title="BOQ Item Project Categories"
        description="Manage project categories assigned to this BOQ registry item."
        columns={columns}
        dataSource={data}
        rowKey="id"
        loading={loading}
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search project categories..."
        addLabel="Add Project Categories"
        onAdd={openModal}
        onRowClick={null}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        emptyText="No project categories assigned to this BOQ item."
      />

      {/* Assign Project Categories Modal */}
      <Modal
        title="Assign Project Categories"
        open={modalOpen}
        forceRender
        onCancel={handleCancel}
        onOk={handleSave}
        okText="Assign Categories"
        okButtonProps={{
          loading: saving,
          disabled: modalLoading || availableCategoryOptions.length === 0,
        }}
        cancelButtonProps={{
          disabled: saving,
        }}
        closable={!saving}
        mask={{
          closable: !saving,
        }}
        width={600}
      >
        <div style={{ paddingTop: 12 }}>
          <p style={{ marginBottom: 20, color: "#64748b" }}>
            Select one or more project categories to associate with this BOQ
            registry item. Already assigned categories are excluded from the
            list.
          </p>

          {!modalLoading && availableCategoryOptions.length === 0 && (
            <Alert
              type="info"
              showIcon
              title="No Available Project Categories"
              description="All project categories have already been assigned to this BOQ item."
              style={{ marginBottom: 20 }}
            />
          )}

          <Form form={form} layout="vertical" requiredMark>
            <Form.Item
              name="project_categories"
              label="Project Categories"
              rules={[
                {
                  required: true,
                  type: "array",
                  min: 1,
                  message: "Select at least one project category.",
                },
              ]}
            >
              <Select
                mode="multiple"
                size="large"
                showSearch
                allowClear
                optionFilterProp="label"
                placeholder="Select project categories"
                options={availableCategoryOptions}
                loading={modalLoading}
                disabled={
                  modalLoading ||
                  saving ||
                  availableCategoryOptions.length === 0
                }
                maxTagCount="responsive"
                style={{ width: "100%" }}
              />
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </>
  );
};
