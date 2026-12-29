/* eslint-disable react/display-name */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
} from "antd";
import {
  DownloadOutlined,
  UploadOutlined,
  PlusOutlined,
  DeleteOutlined,
  ShoppingCartOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import {
  loadMaterialStock,
  createMaterialPurchase,
} from "@/services/executionService";
import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";
import "@/styles/contractor/materialorderadd.scss";

const quantity = (value) => {
  const text = String(value ?? "").trim();
  if (!/^\d{1,15}(\.\d{1,3})?$/.test(text))
    throw new Error("Enter a valid quantity with up to three decimal places.");
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
};
const decimal = (value) =>
  `${value / 1000n}.${String(value % 1000n).padStart(3, "0")}`;
const code = (value) =>
  String(value ?? "")
    .trim()
    .toUpperCase();
const errorText = (error) => {
  const data = error?.response?.data;
  return typeof data === "string"
    ? data
    : data?.detail ||
        data?.message ||
        (data ? JSON.stringify(data) : error.message) ||
        "Unable to complete request.";
};
const remaining = (m) => {
  const balance =
    quantity(m.required_quantity) - quantity(m.purchased_quantity);
  return balance > 0n ? balance : 0n;
};
const blank = (key) => ({
  key,
  material_item: undefined,
  manufacturer: "",
  factory_location: "",
  production_lot_number: "",
  purchased_quantity: "",
  remarks: "",
});

export const MaterialOrderAddModal = ({
  open = false,
  contractId,
  onClose,
  onSuccess,
}) => {
  const { showSuccess, showError } = useNotification();
  const { showLoading, hideLoading } = useGlobalLoading();
  const [materials, setMaterials] = useState([]);
  const [rows, setRows] = useState([]);
  const [orderNumber, setOrderNumber] = useState("");
  const [supplier, setSupplier] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(dayjs());
  const [expectedDate, setExpectedDate] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);
  const sequence = useRef(0);
  const busy = useRef(false);
  const generation = useRef(0);
  const newKey = () => `row-${++sequence.current}`;

  useEffect(() => {
    if (!open || !contractId) return;
    let cancelled = false;
    generation.current += 1;
    setMaterials([]);
    setRows([]);
    setOrderNumber("");
    setSupplier("");
    setPurchaseDate(dayjs());
    setExpectedDate(null);
    setRemarks("");
    setReady(false);
    setError(null);
    setLoading(true);
    setImporting(false);
    const load = async () => {
      try {
        const all = [];
        const ids = new Set();
        let offset = 0;
        while (true) {
          const response = await loadMaterialStock({
            contractId,
            limit: 100,
            offset,
          });
          if (cancelled) return;
          if (!Array.isArray(response?.results))
            throw new Error("Invalid material stock response.");
          for (const item of response.results) {
            if (ids.has(String(item.id)))
              throw new Error(
                "Duplicate material returned. Please reopen the modal.",
              );
            ids.add(String(item.id));
            remaining(item);
            all.push(item);
          }
          offset += response.results.length;
          if (!response.next && offset >= Number(response.count ?? offset))
            break;
          if (!response.results.length)
            throw new Error("Unable to load the complete material stock.");
        }
        if (!cancelled) {
          setMaterials(all);
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) setError(errorText(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
      generation.current += 1;
    };
  }, [open, contractId]);

  const materialMap = new Map(materials.map((m) => [String(m.id), m]));
  const eligible = materials.filter((m) => remaining(m) > 0n);
  const locked = saving || importing;
  const update = (key, patch) =>
    setRows((previous) =>
      previous.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  const validateItems = (records) => {
    const totals = new Map();
    const lots = new Set();
    return records.map((row, index) => {
      const m = materialMap.get(String(row.material_item));
      if (!m)
        throw new Error(`Row ${index + 1}: select a registered material.`);
      const manufacturer = row.manufacturer.trim();
      const factory_location = row.factory_location.trim();
      const production_lot_number = row.production_lot_number.trim();
      if (!manufacturer || !factory_location || !production_lot_number)
        throw new Error(
          `Row ${index + 1}: manufacturer, factory location and production lot are required.`,
        );
      if (
        manufacturer.length > 255 ||
        factory_location.length > 255 ||
        production_lot_number.length > 100
      )
        throw new Error(`Row ${index + 1}: text exceeds allowed length.`);
      const lot = JSON.stringify([
        m.id,
        manufacturer.toLowerCase(),
        production_lot_number.toLowerCase(),
      ]);
      if (lots.has(lot))
        throw new Error(
          `Row ${index + 1}: duplicate material/manufacturer/production lot.`,
        );
      lots.add(lot);
      const qty = quantity(row.purchased_quantity);
      if (qty <= 0n)
        throw new Error(
          `Row ${index + 1}: purchased quantity must be positive.`,
        );
      const total = (totals.get(String(m.id)) || 0n) + qty;
      if (total > remaining(m))
        throw new Error(
          `${m.material_name}: total ordered quantity exceeds pending purchase quantity (${decimal(remaining(m))}).`,
        );
      totals.set(String(m.id), total);
      return {
        material_item: m.id,
        manufacturer,
        factory_location,
        production_lot_number,
        purchased_quantity: decimal(qty),
        remarks: row.remarks.trim(),
      };
    });
  };
  const downloadFormat = () => {
    try {
      const sheet = XLSX.utils.json_to_sheet(
        eligible.map((m) => ({
          "Material Code": code(m.material_code),
          "Material Name": m.material_name,
          Unit: m.unit,
          "Required Quantity": String(m.required_quantity),
          "Previously Purchased": String(m.purchased_quantity),
          "Pending Purchase": decimal(remaining(m)),
          Manufacturer: "",
          "Factory Location": "",
          "Production Lot Number": "",
          "Purchased Quantity": "",
          Remarks: "",
        })),
      );
      sheet["!cols"] = [18, 36, 10, 19, 22, 20, 28, 28, 24, 20, 30].map(
        (wch) => ({ wch }),
      );
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Purchase Items");
      XLSX.writeFile(book, "Material_Order_Format.xlsx");
    } catch (err) {
      showError("Download Failed", errorText(err));
    }
  };
  const importExcel = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || locked || busy.current || !ready) return;
    const token = generation.current;
    setImporting(true);
    try {
      const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
      if (token !== generation.current) return;
      const records = XLSX.utils.sheet_to_json(
        book.Sheets[book.SheetNames[0]],
        { defval: "", raw: false },
      );
      const byCode = new Map(materials.map((m) => [code(m.material_code), m]));
      const imported = [];
      for (const [index, record] of records.entries()) {
        const value = String(record["Purchased Quantity"] ?? "").trim();
        if (!value || /^0+(\.0+)?$/.test(value)) continue;
        const m = byCode.get(code(record["Material Code"]));
        if (!m)
          throw new Error(`Excel row ${index + 2}: unknown material code.`);
        imported.push({
          ...blank(newKey()),
          material_item: m.id,
          manufacturer: String(record.Manufacturer ?? ""),
          factory_location: String(record["Factory Location"] ?? ""),
          production_lot_number: String(record["Production Lot Number"] ?? ""),
          purchased_quantity: value,
          remarks: String(record.Remarks ?? ""),
        });
      }
      if (!imported.length) throw new Error("No purchased quantities found.");
      validateItems([...rows, ...imported]);
      setRows([...rows, ...imported]);
      showSuccess(
        "File Imported",
        `${imported.length} purchase items imported.`,
      );
    } catch (err) {
      if (token === generation.current)
        showError("Import Failed", errorText(err));
    } finally {
      if (token === generation.current) setImporting(false);
    }
  };
  const save = async () => {
    if (busy.current || locked || !ready) return;
    let payload;
    try {
      if (!orderNumber.trim() || !supplier.trim())
        throw new Error("Purchase order number and supplier are required.");
      if (!purchaseDate?.isValid() || purchaseDate.isAfter(dayjs(), "day"))
        throw new Error("Select a valid purchase date.");
      if (
        expectedDate &&
        (!expectedDate.isValid() || expectedDate.isBefore(purchaseDate, "day"))
      )
        throw new Error("Expected delivery cannot precede purchase date.");
      if (!rows.length) throw new Error("Add at least one purchase item.");
      payload = {
        purchase_order_number: orderNumber.trim(),
        supplier: supplier.trim(),
        purchase_date: purchaseDate.format("YYYY-MM-DD"),
        expected_delivery_date: expectedDate?.format("YYYY-MM-DD") ?? null,
        remarks: remarks.trim(),
        items: validateItems(rows),
      };
    } catch (err) {
      showError("Validation Error", errorText(err));
      return;
    }
    busy.current = true;
    setSaving(true);
    setError(null);
    showLoading({
      title: "Recording Material Order",
      description: "Saving purchased materials. Please wait...",
    });
    let response;
    try {
      response = await createMaterialPurchase(contractId, payload);
    } catch (err) {
      const message = errorText(err);
      setError(message);
      showError("Unable to Save Order", message);
      return;
    } finally {
      busy.current = false;
      setSaving(false);
      hideLoading();
    }
    showSuccess(
      "Material Order Created",
      response?.message || "Purchase order recorded successfully.",
    );
    onSuccess?.(response);
    onClose?.();
  };
  const textCell = (field, maxLength) => (_, row) => (
    <Input
      size="small"
      value={row[field]}
      maxLength={maxLength}
      disabled={locked}
      onChange={(e) => update(row.key, { [field]: e.target.value })}
    />
  );
  const columns = [
    { title: "#", width: 42, render: (_, __, index) => index + 1 },
    {
      title: "Material *",
      width: 280,
      render: (_, row) => (
        <Select
          size="small"
          showSearch
          optionFilterProp="label"
          placeholder="Select material"
          value={row.material_item}
          disabled={locked}
          options={eligible.map((m) => ({
            value: m.id,
            label: `${code(m.material_code)} — ${m.material_name}`,
          }))}
          onChange={(id) =>
            update(row.key, { material_item: id, purchased_quantity: "" })
          }
        />
      ),
    },
    {
      title: "Unit",
      width: 70,
      render: (_, row) =>
        materialMap.get(String(row.material_item))?.unit || "—",
    },
    {
      title: "Pending",
      width: 110,
      render: (_, row) => {
        const m = materialMap.get(String(row.material_item));
        return m ? <Tag>{decimal(remaining(m))}</Tag> : "—";
      },
    },
    {
      title: "Manufacturer *",
      width: 175,
      render: textCell("manufacturer", 255),
    },
    {
      title: "Factory Location *",
      width: 175,
      render: textCell("factory_location", 255),
    },
    {
      title: "Production Lot *",
      width: 150,
      render: textCell("production_lot_number", 100),
    },
    {
      title: "Purchased Qty *",
      width: 135,
      render: (_, row) => (
        <InputNumber
          size="small"
          stringMode
          min="0.001"
          precision={3}
          controls={false}
          value={row.purchased_quantity || null}
          disabled={locked || !row.material_item}
          onChange={(value) =>
            update(row.key, { purchased_quantity: value ?? "" })
          }
        />
      ),
    },
    { title: "Remarks", width: 180, render: textCell("remarks", undefined) },
    {
      title: "",
      width: 48,
      fixed: "right",
      render: (_, row) => (
        <Button
          type="text"
          size="small"
          danger
          icon={<DeleteOutlined />}
          aria-label="Remove item"
          disabled={locked}
          onClick={() =>
            setRows((previous) => previous.filter((r) => r.key !== row.key))
          }
        />
      ),
    },
  ];
  return (
    <Modal
      open={open}
      width="min(1600px, calc(100vw - 32px))"
      className="moa-modal"
      centered
      mask={{ closable: false }}
      destroyOnHidden
      closable={!locked}
      keyboard={!locked}
      onCancel={() => !locked && onClose?.()}
      title={
        <span className="moa-title">
          <ShoppingCartOutlined /> Add Material Order
        </span>
      }
      footer={
        <div className="moa-footer">
          <span>Recorded orders are ready for FAT requests.</span>
          <Space wrap>
            <Button disabled={locked} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="primary"
              loading={saving}
              disabled={!ready || !rows.length || importing}
              onClick={save}
            >
              Create Order
            </Button>
          </Space>
        </div>
      }
    >
      <div className="material-order-add">
        {error && <Alert type="error" showIcon title={error} />}
        <div className="moa-fields">
          <label>
            <span>Purchase Order Number *</span>
            <Input
              value={orderNumber}
              maxLength={100}
              disabled={locked}
              onChange={(e) => setOrderNumber(e.target.value)}
            />
          </label>
          <label>
            <span>Supplier *</span>
            <Input
              value={supplier}
              maxLength={255}
              disabled={locked}
              onChange={(e) => setSupplier(e.target.value)}
            />
          </label>
          <label>
            <span>Purchase Date *</span>
            <DatePicker
              value={purchaseDate}
              allowClear={false}
              format="DD MMM YYYY"
              disabled={locked}
              disabledDate={(date) => date.isAfter(dayjs(), "day")}
              onChange={(date) => {
                setPurchaseDate(date);
                if (expectedDate?.isBefore(date, "day")) setExpectedDate(null);
              }}
            />
          </label>
          <label>
            <span>Expected Delivery Date</span>
            <DatePicker
              value={expectedDate}
              format="DD MMM YYYY"
              disabled={locked}
              disabledDate={(date) => date.isBefore(purchaseDate, "day")}
              onChange={setExpectedDate}
            />
          </label>
          <label className="moa-remarks">
            <span>Remarks</span>
            <Input.TextArea
              rows={2}
              value={remarks}
              disabled={locked}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </label>
        </div>
        {ready && !eligible.length && (
          <Alert
            type="warning"
            showIcon
            title="No approved materials with pending purchase quantities."
          />
        )}
        <div className="moa-toolbar">
          <h3>
            Purchase Items <span>({rows.length})</span>
          </h3>
          <Space wrap size={6}>
            <Button
              icon={<DownloadOutlined />}
              disabled={!ready || !eligible.length || locked}
              onClick={downloadFormat}
            >
              Download Format
            </Button>
            <Button
              icon={<UploadOutlined />}
              loading={importing}
              disabled={!ready || !eligible.length || locked}
              onClick={() => fileRef.current?.click()}
            >
              Import Excel
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={!ready || !eligible.length || locked}
              onClick={() =>
                setRows((previous) => [...previous, blank(newKey())])
              }
            >
              Add Item
            </Button>
          </Space>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls"
            hidden
            onChange={importExcel}
          />
        </div>
        <Table
          size="small"
          rowKey="key"
          columns={columns}
          dataSource={rows}
          loading={loading}
          pagination={false}
          scroll={{ x: 1465, y: 320 }}
          locale={{
            emptyText: "Add a material manually or import the Excel format.",
          }}
        />
      </div>
    </Modal>
  );
};
