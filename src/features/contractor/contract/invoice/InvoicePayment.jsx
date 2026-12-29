/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/rules-of-hooks */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Col,
  DatePicker,
  Descriptions,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Steps,
  Table,
  Tag,
  Typography,
} from "antd";

import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BankOutlined,
  CheckCircleOutlined,
  FileDoneOutlined,
  WalletOutlined,
} from "@ant-design/icons";

import dayjs from "dayjs";

import { completeInvoicePayment } from "@/services/financeService";
import { loadContractorBank } from "@/services/procurementService";

import { useGlobalLoading } from "@/providers/LoadingProvider";
import useNotification from "@/hooks/useNotification";

import "@/styles/contractor/invoicepayment.scss";

const { Text, Title } = Typography;

const PAYMENT_METHODS = [
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "eft", label: "Electronic Funds Transfer (EFT)" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

const PAYMENT_STEPS = [
  {
    title: "Funding",
    content: "Select allocations",
    icon: <WalletOutlined />,
  },
  {
    title: "Payment Items",
    content: "Select quantities",
    icon: <FileDoneOutlined />,
  },
  {
    title: "Payment",
    content: "Payment details",
    icon: <BankOutlined />,
  },
  {
    title: "Review",
    content: "Review and confirm",
    icon: <FileDoneOutlined />,
  },
];

const cents = (value) => {
  const raw = String(value ?? "");

  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    return 0n;
  }

  const [whole, fraction = ""] = raw.split(".");

  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
};

const decimal = (value) =>
  `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;

const formatAmount = (value) => {
  const [whole, fraction] = decimal(cents(value)).split(".");

  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction}`;
};

const quantityUnits = (value) => {
  const raw = String(value ?? "");
  if (!/^\d+(\.\d{1,3})?$/.test(raw)) return 0n;
  const [whole, fraction = ""] = raw.split(".");
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
};
const quantityDecimal = (value) =>
  `${value / 1000n}.${String(value % 1000n).padStart(3, "0")}`;
const prorate = (amount, quantity, remaining) =>
  remaining > 0n ? (amount * quantity + remaining / 2n) / remaining : 0n;

const minAmount = (a, b) => (a < b ? a : b);

const getErrorMessage = (error) => {
  const data = error?.response?.data;

  if (!data) {
    return error?.message || "Unable to record payment.";
  }

  if (typeof data === "string") {
    return data;
  }

  if (data.detail) {
    return String(data.detail);
  }

  if (data.message) {
    return String(data.message);
  }

  return Object.entries(data)
    .map(([key, value]) => {
      const message =
        typeof value === "object" ? JSON.stringify(value) : String(value);

      return `${key.replaceAll("_", " ")}: ${message}`;
    })
    .join("\n");
};

export const InvoicePaymentModal = ({
  invoice,
  taskId,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({});
  const [itemValues, setItemValues] = useState({});
  const [paymentDetails, setPaymentDetails] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submittingRef = useRef(false);

  const [form] = Form.useForm();
  const { showLoading, hideLoading } = useGlobalLoading();
  const { showSuccess, showError } = useNotification();

  const contractorId =
    invoice?.contractor_id ??
    invoice?.contractor?.id ??
    (typeof invoice?.contractor === "string" ? invoice.contractor : undefined);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [bankLoading, setBankLoading] = useState(true);
  const [bankError, setBankError] = useState("");
  const [bankRetry, setBankRetry] = useState(0);
  const [loadedContractor, setLoadedContractor] = useState(null);
  const selectedBankId = Form.useWatch("contractor_bank_account", form);
  const selectedBank =
    loadedContractor === contractorId && !bankLoading && !bankError
      ? bankAccounts.find((account) => account.id === selectedBankId)
      : undefined;

  useEffect(() => {
    let cancelled = false;
    setBankLoading(true);
    setBankError("");
    setBankAccounts([]);
    setLoadedContractor(null);
    form.setFieldsValue({
      contractor_bank_account: undefined,
      bank_name: "",
      account_name: "",
      account_number: "",
    });

    async function loadAccounts() {
      try {
        if (!contractorId)
          throw new Error("Contractor ID is missing from invoice details.");
        const accounts = [];
        let offset = 0;
        while (!cancelled) {
          const response = await loadContractorBank({
            contractorId,
            limit: 100,
            offset,
            isActive: true,
            ordering: "id",
          });
          const page = Array.isArray(response) ? response : response?.results;
          if (!Array.isArray(page))
            throw new Error("Invalid bank account list response.");
          accounts.push(...page);
          if (Array.isArray(response) || !response.next) break;
          if (!page.length) throw new Error("Invalid bank account pagination.");
          offset += page.length;
        }
        if (!cancelled) {
          setBankAccounts(
            accounts
              .filter((account) => account.is_active === true)
              .map((account) => ({
                ...account,
                bank_name:
                  account.bank_name ||
                  account.bank?.name ||
                  account.bank?.label ||
                  "",
              }))
              .filter(
                (account) =>
                  account.id && account.bank_name && account.account_number,
              ),
          );
          setLoadedContractor(contractorId);
        }
      } catch (error) {
        if (!cancelled) setBankError(getErrorMessage(error));
      } finally {
        if (!cancelled) setBankLoading(false);
      }
    }
    loadAccounts();
    return () => {
      cancelled = true;
    };
  }, [contractorId, bankRetry, form]);

  const chooseBank = (id) => {
    const account = bankAccounts.find((item) => item.id === id);
    form.setFieldsValue({
      bank_name: account?.bank_name || "",
      account_name: account?.account_name || "",
      account_number: account?.account_number || "",
    });
    setError("");
  };

  const funding = invoice?.funding;
  const currency = invoice?.currency || "TZS";

  const rows = funding?.allocations || [];

  const outstanding = cents(
    invoice?.outstanding_amount ?? funding?.required_amount,
  );

  const available = cents(funding?.available_amount);
  const maximum = cents(funding?.payable_amount);

  const selected = rows
    .filter((row) => cents(values[row.id]) > 0n)
    .map((row) => ({
      funding_allocation: row.id,
      amount: decimal(cents(values[row.id])),
    }));

  const total = selected.reduce((sum, row) => sum + cents(row.amount), 0n);

  const remaining = outstanding > total ? outstanding - total : 0n;

  const isPartial = total > 0n && remaining > 0n;

  const valid =
    funding?.can_proceed === true &&
    Boolean(taskId) &&
    total > 0n &&
    total <= maximum &&
    total <= outstanding &&
    rows.every((row) => {
      const value = values[row.id];

      if (value === undefined || value === "") {
        return true;
      }

      return (
        /^\d+(\.\d{1,2})?$/.test(String(value)) &&
        row.can_use &&
        cents(value) <= cents(row.available_amount)
      );
    });

  // The API must provide authoritative remaining item balances, including net cash.
  const invoiceItems = Array.isArray(invoice?.items)
    ? invoice.items.filter((item) => item.is_active !== false)
    : [];
  const itemDataReady =
    invoiceItems.length > 0 &&
    invoiceItems.every(
      (item) =>
        item.id &&
        /^\d+(\.\d{1,3})?$/.test(String(item.remaining_quantity ?? "")) &&
        /^\d+(\.\d{1,2})?$/.test(String(item.remaining_net_amount ?? "")) &&
        /^\d+(\.\d{1,2})?$/.test(String(item.remaining_gross_amount ?? "")) &&
        (quantityUnits(item.remaining_quantity) > 0n ||
          (cents(item.remaining_net_amount) === 0n &&
            cents(item.remaining_gross_amount) === 0n)),
    ) &&
    new Set(invoiceItems.map((item) => item.id)).size === invoiceItems.length &&
    invoiceItems.reduce(
      (sum, item) => sum + cents(item.remaining_net_amount),
      0n,
    ) === outstanding;
  const payableItems = invoiceItems.filter(
    (item) => quantityUnits(item.remaining_quantity) > 0n,
  );
  const itemSelections = payableItems.map((item) => {
    const max = quantityUnits(item.remaining_quantity);
    const raw = isPartial
      ? (itemValues[item.id] ?? "")
      : item.remaining_quantity;
    const qty = quantityUnits(raw);
    return {
      invoice_item: item.id,
      quantity: quantityDecimal(qty),
      gross_amount: decimal(
        prorate(cents(item.remaining_gross_amount), qty, max),
      ),
      amount: decimal(prorate(cents(item.remaining_net_amount), qty, max)),
      valid:
        (raw === "" || /^\d+(\.\d{1,3})?$/.test(String(raw))) && qty <= max,
    };
  });
  const selectedItems = itemSelections.filter(
    (item) => quantityUnits(item.quantity) > 0n,
  );
  const itemTotal = selectedItems.reduce(
    (sum, item) => sum + cents(item.amount),
    0n,
  );
  const itemsValid =
    itemDataReady &&
    selectedItems.length > 0 &&
    itemSelections.every((item) => item.valid) &&
    itemTotal === total;

  const money = (value) => `${currency} ${formatAmount(decimal(value))}`;

  const updateAmount = (id, value) => {
    setError("");

    setValues((previous) => ({
      ...previous,
      [id]: value === null ? "" : String(value),
    }));
  };

  const useMaximum = (row) => {
    const otherTotal = rows
      .filter((item) => item.id !== row.id)
      .reduce((sum, item) => sum + cents(values[item.id]), 0n);

    const remainingPayable = maximum > otherTotal ? maximum - otherTotal : 0n;

    const amount = minAmount(cents(row.available_amount), remainingPayable);

    updateAmount(row.id, decimal(amount));
  };

  const allocateMaximum = () => {
    let balance = maximum;
    const nextValues = {};

    for (const row of rows) {
      if (!row.can_use || balance <= 0n) {
        continue;
      }

      const amount = minAmount(cents(row.available_amount), balance);

      if (amount > 0n) {
        nextValues[row.id] = decimal(amount);
        balance -= amount;
      }
    }

    setValues(nextValues);
    setError("");
  };

  const clearAllocations = () => {
    setValues({});
    setError("");
  };

  const nextStep = async () => {
    setError("");

    if (step === 0) {
      if (!valid) {
        setError("Please select a valid payment amount.");
        return;
      }

      setStep(1);
      return;
    }

    if (step === 1) {
      if (!itemsValid) {
        setError(
          "Selected invoice items must reconcile with the funding amount.",
        );
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      try {
        const fields = await form.validateFields();

        if (!selectedBank) {
          setError("Select a valid active contractor bank account.");
          return;
        }
        setPaymentDetails(fields);
        setStep(3);
      } catch {
        // Ant Design displays field validation errors.
      }
    }
  };

  const previousStep = () => {
    setError("");
    setStep((current) => Math.max(current - 1, 0));
  };

  const submit = async () => {
    if (
      !valid ||
      !itemsValid ||
      !selectedBank ||
      busy ||
      submittingRef.current ||
      step !== 3
    ) {
      return;
    }

    submittingRef.current = true;
    setBusy(true);
    setError("");

    try {
      showLoading({
        title: "Recording payment",
        description:
          "Recording the confirmed payment and updating invoice funding balances.",
      });
      const { contractor_bank_account: accountId, ...details } = paymentDetails;
      if (accountId !== selectedBank.id)
        throw new Error("Please review the selected bank account again.");
      const response = await completeInvoicePayment(invoice.id, {
        ...details,
        bank_name: selectedBank.bank_name,
        account_name: selectedBank.account_name || "",
        account_number: selectedBank.account_number,
        payment_date: paymentDetails.payment_date?.format("YYYY-MM-DD"),
        task_id: taskId,
        amount: decimal(total),
        allocations: selected,
        payment_items: selectedItems.map(({ invoice_item, quantity }) => ({
          invoice_item,
          quantity,
        })),
      });

      const result = response?.data ?? response;
      showSuccess(
        "Payment recorded",
        result?.message || "Invoice payment recorded successfully.",
      );
    } catch (error) {
      const message = getErrorMessage(error);
      setError(message);
      showError("Payment recording failed", message);
      return;
    } finally {
      submittingRef.current = false;
      setBusy(false);
      hideLoading();
    }

    onSuccess?.();
  };

  const allocationColumns = [
    {
      title: "Funding allocation",
      key: "allocation",
      width: 240,
      render: (_, row) => (
        <div className="invoice-payment__allocation">
          <Text strong>{row.reference_number}</Text>

          {row.sponsor && (
            <Text type="secondary" className="small-text">
              {typeof row.sponsor === "string" ? row.sponsor : row.sponsor.name}
            </Text>
          )}

          <div>
            <Tag color={row.can_use ? "green" : "default"}>
              {row.can_use ? "Available" : "Unavailable"}
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: "Available amount",
      key: "available",
      width: 180,
      align: "right",
      render: (_, row) => (
        <Text strong>{formatAmount(row.available_amount)}</Text>
      ),
    },
    {
      title: "Payment amount",
      key: "payment",
      width: 250,
      render: (_, row) => {
        const amount = cents(values[row.id]);

        const otherTotal = total - amount;

        const remainingPayable =
          maximum > otherTotal ? maximum - otherTotal : 0n;

        const allowed = minAmount(
          cents(row.available_amount),
          remainingPayable,
        );

        const invalid = amount > allowed;

        return (
          <div className="invoice-payment__amount-input">
            <Space.Compact block>
              <InputNumber
                stringMode
                min="0"
                precision={2}
                controls={false}
                placeholder="0.00"
                value={values[row.id] || null}
                disabled={busy || !row.can_use}
                status={invalid ? "error" : undefined}
                style={{ width: "100%" }}
                formatter={(value) =>
                  String(value ?? "").replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                }
                parser={(value) => String(value ?? "").replace(/,/g, "")}
                onChange={(value) => updateAmount(row.id, value)}
              />

              <Button
                disabled={busy || !row.can_use || allowed <= 0n}
                onClick={() => useMaximum(row)}
              >
                Max
              </Button>
            </Space.Compact>

            {invalid && (
              <Text type="danger" className="small-text">
                Exceeds available payment amount.
              </Text>
            )}
          </div>
        );
      },
    },
  ];

  const reviewColumns = [
    {
      title: "Funding allocation",
      key: "reference",
      render: (_, item) => {
        const row = rows.find(
          (allocation) => allocation.id === item.funding_allocation,
        );

        return row?.reference_number || "—";
      },
    },
    {
      title: "Payment amount",
      dataIndex: "amount",
      align: "right",
      render: (value) => (
        <Text strong>
          {currency} {formatAmount(value)}
        </Text>
      ),
    },
  ];

  const renderSummary = () => (
    <div className="invoice-payment__summary">
      <div className="invoice-payment__summary-item">
        <Text type="secondary">Outstanding amount</Text>

        <div className="invoice-payment__summary-value">
          {money(outstanding)}
        </div>
      </div>

      <div className="invoice-payment__summary-item">
        <Text type="secondary">Available funding</Text>

        <div className="invoice-payment__summary-value">{money(available)}</div>
      </div>

      <div className="invoice-payment__summary-item">
        <Text type="secondary">Selected payment</Text>

        <div className="invoice-payment__summary-value selected">
          {money(total)}
        </div>
      </div>
    </div>
  );

  const renderFunding = () => (
    <div className="invoice-payment__step">
      <div className="invoice-payment__section-header">
        <div>
          <Title level={5}>Select funding allocations</Title>

          <Text type="secondary">
            Specify the amount to utilize from each allocation.
          </Text>
        </div>

        <Space wrap>
          <Button
            size="small"
            onClick={clearAllocations}
            disabled={busy || total === 0n}
          >
            Clear
          </Button>

          <Button
            size="small"
            type="primary"
            ghost
            onClick={allocateMaximum}
            disabled={busy || !funding?.can_proceed || maximum <= 0n}
          >
            Allocate maximum
          </Button>
        </Space>
      </div>

      {funding?.can_proceed !== true && (
        <Alert
          type="error"
          showIcon
          title={funding?.message || "No available funding for this invoice."}
        />
      )}

      {!taskId && (
        <Alert
          type="error"
          showIcon
          title="No valid payment task is available."
        />
      )}

      <Table
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={rows}
        columns={allocationColumns}
        scroll={{ x: 670 }}
        locale={{
          emptyText: "No funding allocations available.",
        }}
      />

      <div className="invoice-payment__totals">
        <div>
          <Text type="secondary">Maximum payable</Text>
          <Text strong>{money(maximum)}</Text>
        </div>

        <div>
          <Text type="secondary">Selected payment</Text>
          <Text strong className="selected">
            {money(total)}
          </Text>
        </div>

        <Divider />

        <div>
          <Text type="secondary">Outstanding after payment</Text>

          <Text strong>{money(remaining)}</Text>
        </div>
      </div>

      {total > maximum && (
        <Alert
          type="error"
          showIcon
          title="Selected payment exceeds the maximum payable amount."
        />
      )}

      {valid && isPartial && (
        <Alert
          type="warning"
          showIcon
          title="Partial payment"
          description={
            `${money(remaining)} will remain outstanding ` +
            "after this payment is recorded."
          }
        />
      )}

      {valid && !isPartial && (
        <Alert
          type="success"
          showIcon
          title="Full payment"
          description="This payment will settle the outstanding invoice balance."
        />
      )}
    </div>
  );

  const itemColumns = (review = false) => [
    {
      title: "Invoice item",
      key: "description",
      render: (_, item) => (
        <div>
          <Text strong>{item.description || "—"}</Text>
          <br />
          <Text type="secondary">{item.unit_snapshot || item.unit || ""}</Text>
        </div>
      ),
    },
    { title: "Remaining qty", dataIndex: "remaining_quantity", align: "right" },
    {
      title: "Pay qty",
      key: "quantity",
      width: 150,
      render: (_, item) => {
        const selection = itemSelections.find(
          (entry) => entry.invoice_item === item.id,
        );
        return review || !isPartial ? (
          selection?.quantity
        ) : (
          <Space.Compact block>
            <InputNumber
              stringMode
              min="0"
              max={String(item.remaining_quantity)}
              precision={3}
              controls={false}
              value={itemValues[item.id] || null}
              disabled={busy}
              status={selection?.valid ? undefined : "error"}
              onChange={(value) => {
                setError("");
                setItemValues((previous) => ({
                  ...previous,
                  [item.id]: value ?? "",
                }));
              }}
              style={{ width: "100%" }}
            />
            <Button
              disabled={busy}
              onClick={() => {
                setError("");
                setItemValues((previous) => ({
                  ...previous,
                  [item.id]: String(item.remaining_quantity),
                }));
              }}
            >
              Max
            </Button>
          </Space.Compact>
        );
      },
    },
    {
      title: "Gross value",
      key: "gross",
      align: "right",
      render: (_, item) =>
        formatAmount(
          itemSelections.find((entry) => entry.invoice_item === item.id)
            ?.gross_amount,
        ),
    },
    {
      title: "Net payment",
      key: "net",
      align: "right",
      render: (_, item) =>
        formatAmount(
          itemSelections.find((entry) => entry.invoice_item === item.id)
            ?.amount,
        ),
    },
  ];

  const renderPaymentItems = () => (
    <div className="invoice-payment__step">
      <div className="invoice-payment__section-header">
        <div>
          <Title level={5}>Select payment items</Title>
          <Text type="secondary">
            {isPartial
              ? "Choose quantities covered by this payment."
              : "All remaining quantities are automatically selected."}
          </Text>
        </div>
        {isPartial && (
          <Button
            size="small"
            disabled={busy}
            onClick={() => {
              setItemValues({});
              setError("");
            }}
          >
            Clear
          </Button>
        )}
      </div>
      {!itemDataReady ? (
        <Alert
          type="error"
          showIcon
          title="Invoice item balances are unavailable or do not reconcile."
          description="Refresh the invoice or reconcile its payment history before continuing."
        />
      ) : (
        <>
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={payableItems}
            columns={itemColumns()}
            scroll={{ x: 760 }}
          />
          <div className="invoice-payment__totals">
            <div>
              <Text type="secondary">Selected funding</Text>
              <Text strong>{money(total)}</Text>
            </div>
            <div>
              <Text type="secondary">Selected item payments</Text>
              <Text strong>{money(itemTotal)}</Text>
            </div>
          </div>
          {!itemsValid && (
            <Alert
              type="warning"
              showIcon
              title={
                itemTotal > total
                  ? `Reduce item payments by ${money(itemTotal - total)}`
                  : itemTotal < total
                    ? `Allocate another ${money(total - itemTotal)} to invoice items`
                    : "Check selected quantities."
              }
            />
          )}
        </>
      )}
    </div>
  );

  const renderPaymentDetails = () => (
    <div className="invoice-payment__step">
      <div className="invoice-payment__section-header">
        <div>
          <Title level={5}>Payment information</Title>

          <Text type="secondary">
            Enter the details of the confirmed payment.
          </Text>
        </div>
      </div>

      <Form
        form={form}
        layout="vertical"
        disabled={busy}
        requiredMark={false}
        initialValues={{
          payment_method: "bank_transfer",
          payment_date: dayjs(),
        }}
      >
        <Row gutter={[16, 0]}>
          <Col xs={24} md={12}>
            <Form.Item
              name="payment_method"
              label="Payment method"
              rules={[
                {
                  required: true,
                  message: "Select payment method.",
                },
              ]}
            >
              <Select
                placeholder="Select payment method"
                options={PAYMENT_METHODS}
              />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item
              name="payment_date"
              label="Payment date"
              rules={[
                {
                  required: true,
                  message: "Select payment date.",
                },
              ]}
            >
              <DatePicker
                format="DD MMM YYYY"
                style={{ width: "100%" }}
                disabledDate={(current) =>
                  current && current.isAfter(dayjs(), "day")
                }
              />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item
              name="transaction_reference"
              label="Transaction reference"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: "Enter transaction reference.",
                },
              ]}
            >
              <Input placeholder="Enter transaction reference" />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item name="voucher_number" label="Voucher number">
              <Input placeholder="Enter voucher number" />
            </Form.Item>
          </Col>
        </Row>

        <Divider />

        <div className="invoice-payment__section-header">
          <div>
            <Title level={5}>Bank information</Title>

            <Text type="secondary">
              Select an active registered contractor bank account.
            </Text>
          </div>
        </div>

        <Row gutter={[16, 0]}>
          <Col xs={24}>
            {bankError && (
              <Alert
                type="error"
                showIcon
                title={bankError}
                action={
                  <Button
                    size="small"
                    onClick={() => setBankRetry((value) => value + 1)}
                  >
                    Retry
                  </Button>
                }
              />
            )}
            {!bankLoading && !bankError && bankAccounts.length === 0 && (
              <Alert
                type="warning"
                showIcon
                title="No usable active contractor bank accounts found."
              />
            )}
            <Form.Item
              name="contractor_bank_account"
              label="Contractor bank account"
              rules={[
                {
                  required: true,
                  message: "Select a contractor bank account.",
                },
              ]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                allowClear
                loading={bankLoading}
                disabled={busy || bankLoading || Boolean(bankError)}
                placeholder="Select bank account"
                options={bankAccounts.map((account) => ({
                  value: account.id,
                  label: `${account.bank_name} — ${account.account_number}${account.account_name ? ` — ${account.account_name}` : ""}`,
                }))}
                onChange={chooseBank}
              />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="bank_name" label="Bank name">
              <Input readOnly placeholder="Automatically populated" />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item name="account_name" label="Account name">
              <Input readOnly placeholder="Automatically populated" />
            </Form.Item>
          </Col>

          <Col xs={24} md={12}>
            <Form.Item name="account_number" label="Account number">
              <Input readOnly placeholder="Automatically populated" />
            </Form.Item>
          </Col>

          <Col xs={24}>
            <Form.Item name="remarks" label="Remarks">
              <Input.TextArea
                rows={3}
                placeholder="Enter additional payment information"
                maxLength={4000}
                showCount
              />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </div>
  );

  const renderReview = () => (
    <div className="invoice-payment__step">
      <div className="invoice-payment__section-header">
        <div>
          <Title level={5}>Review payment</Title>

          <Text type="secondary">
            Verify all payment information before confirmation.
          </Text>
        </div>

        <Tag color={isPartial ? "orange" : "green"}>
          {isPartial ? "Partial Payment" : "Full Payment"}
        </Tag>
      </div>

      <div className="invoice-payment__review-amount">
        <Text type="secondary">Total amount to be recorded</Text>

        <Title level={2}>{money(total)}</Title>

        <Text type="secondary">
          Outstanding after payment: {money(remaining)}
        </Text>
      </div>

      <div className="invoice-payment__section-header">
        <Title level={5}>Funding utilization</Title>

        <Button
          type="link"
          size="small"
          disabled={busy}
          onClick={() => {
            setError("");
            setStep(0);
          }}
        >
          Edit
        </Button>
      </div>

      <Table
        size="small"
        rowKey="funding_allocation"
        pagination={false}
        dataSource={selected}
        columns={reviewColumns}
      />

      <div className="invoice-payment__section-header">
        <Title level={5}>Payment items</Title>
        <Button
          type="link"
          size="small"
          disabled={busy}
          onClick={() => {
            setError("");
            setStep(1);
          }}
        >
          Edit
        </Button>
      </div>
      <Table
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={payableItems.filter((item) =>
          selectedItems.some((entry) => entry.invoice_item === item.id),
        )}
        columns={itemColumns(true)}
        scroll={{ x: 760 }}
      />
      <div className="invoice-payment__section-header">
        <Title level={5}>Payment details</Title>

        <Button
          type="link"
          size="small"
          disabled={busy}
          onClick={() => {
            setError("");
            setStep(2);
          }}
        >
          Edit
        </Button>
      </div>

      <Descriptions
        bordered
        size="small"
        column={{ xs: 1, sm: 2 }}
        items={[
          {
            key: "method",
            label: "Payment method",
            children:
              PAYMENT_METHODS.find(
                (item) => item.value === paymentDetails.payment_method,
              )?.label || "—",
          },
          {
            key: "date",
            label: "Payment date",
            children: paymentDetails.payment_date?.format("DD MMM YYYY") || "—",
          },
          {
            key: "reference",
            label: "Transaction reference",
            children: paymentDetails.transaction_reference || "—",
          },
          {
            key: "voucher",
            label: "Voucher number",
            children: paymentDetails.voucher_number || "—",
          },
          {
            key: "bank",
            label: "Bank name",
            children: paymentDetails.bank_name || "—",
          },
          {
            key: "account",
            label: "Account name",
            children: paymentDetails.account_name || "—",
          },
          {
            key: "account-number",
            label: "Account number",
            span: "filled",
            children: paymentDetails.account_number || "—",
          },
          {
            key: "remarks",
            label: "Remarks",
            span: "filled",
            children: paymentDetails.remarks || "—",
          },
        ]}
      />

      <Alert
        type="warning"
        showIcon
        title="Confirm payment record"
        description="Confirm that this payment has already been completed externally. Recording this payment does not initiate a bank transfer."
      />
    </div>
  );

  return (
    <Modal
      open
      centered
      width={1100}
      title={
        <div className="invoice-payment__modal-title">
          <Title level={4}>Record Invoice Payment</Title>

          <Text type="secondary">
            {invoice?.reference_number || "Invoice payment"}
          </Text>
        </div>
      }
      onCancel={busy ? undefined : onClose}
      closable={!busy}
      keyboard={!busy}
      mask={{ closable: false }}
      footer={
        <div className="invoice-payment__footer">
          <div className="invoice-payment__footer-info">
            <Text type="secondary">
              Step {step + 1} of {PAYMENT_STEPS.length}
            </Text>
          </div>

          <Space wrap>
            <Button disabled={busy} onClick={onClose}>
              Cancel
            </Button>

            {step > 0 && (
              <Button
                icon={<ArrowLeftOutlined />}
                disabled={busy}
                onClick={previousStep}
              >
                Back
              </Button>
            )}

            {step < 3 ? (
              <Button
                type="primary"
                disabled={
                  busy ||
                  (step === 0 && !valid) ||
                  (step === 1 && !itemsValid) ||
                  (step === 2 && !selectedBank)
                }
                onClick={nextStep}
              >
                Continue <ArrowRightOutlined />
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                loading={busy}
                disabled={!valid || !itemsValid || !selectedBank}
                onClick={submit}
              >
                Confirm Payment
              </Button>
            )}
          </Space>
        </div>
      }
    >
      <div className="invoice-payment">
        <div className="invoice-payment__steps">
          <Steps current={step} size="small" items={PAYMENT_STEPS} />
        </div>

        {renderSummary()}

        <div className="invoice-payment__body">
          {step === 0 && renderFunding()}

          {/* Keep form mounted to preserve entered values. */}
          {step === 1 && renderPaymentItems()}
          <div hidden={step !== 2}>{renderPaymentDetails()}</div>

          {step === 3 && renderReview()}

          {error && (
            <Alert
              type="error"
              showIcon
              title="Unable to continue"
              description={
                <div style={{ whiteSpace: "pre-wrap" }}>{error}</div>
              }
            />
          )}
        </div>
      </div>
    </Modal>
  );
};
