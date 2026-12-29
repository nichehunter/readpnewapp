import api from "./api";

// ==========================================================================================
// Invoice Service
// ==========================================================================================

export async function loadAvailableInvoiceWorks({
  limit,
  offset,
  contractId,
  invoiceId,
  locationId,
  milestoneId,
  progressType,
  costingMethod,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);

  if (offset !== null && offset !== undefined) params.append("offset", offset);

  if (contractId !== null && contractId !== undefined)
    params.append("contract_id", contractId);

  if (invoiceId !== null && invoiceId !== undefined)
    params.append("invoice_id", invoiceId);

  if (locationId !== null && locationId !== undefined)
    params.append("location_id", locationId);

  if (milestoneId !== null && milestoneId !== undefined)
    params.append("milestone_id", milestoneId);

  if (progressType !== null && progressType !== undefined)
    params.append("progress_type", progressType);

  if (costingMethod !== null && costingMethod !== undefined)
    params.append("costing_method", costingMethod);

  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);

  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(
    `/finance/invoice/available-works?${params.toString()}`,
  );

  return response.data;
}

export async function loadAvailableInvoiceBOQItems({
  limit,
  offset,
  contractId,
  invoiceId,
  scheduleId,
  scheduleCategory,
  measurementMethod,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);

  if (offset !== null && offset !== undefined) params.append("offset", offset);

  if (contractId !== null && contractId !== undefined)
    params.append("contract_id", contractId);

  if (invoiceId !== null && invoiceId !== undefined)
    params.append("invoice_id", invoiceId);

  if (scheduleId !== null && scheduleId !== undefined)
    params.append("schedule_id", scheduleId);

  if (scheduleCategory !== null && scheduleCategory !== undefined)
    params.append("schedule_category", scheduleCategory);

  if (measurementMethod !== null && measurementMethod !== undefined)
    params.append("measurement_method", measurementMethod);

  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);

  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(
    `/finance/invoice/available-boq-items?${params.toString()}`,
  );

  return response.data;
}

export const previewInvoice = (data) => {
  return api.post(`/finance/invoice/preview`, data);
};

export const requestInvoice = (data) => {
  return api.post(`/finance/invoice/request`, data);
};

export const loadInvoices = ({
  contractId,
  status,
  currency,
  sourceType,
  scheduleCategory,
  invoiceDateFrom,
  invoiceDateTo,
  search,
  ordering = "-invoice_date",
  limit = 8,
  offset = 0,
} = {}) => {
  const params = new URLSearchParams();

  if (contractId !== null && contractId !== undefined)
    params.append("contract__id", contractId);

  if (status !== null && status !== undefined) params.append("status", status);

  if (currency !== null && currency !== undefined)
    params.append("currency", currency);

  if (sourceType !== null && sourceType !== undefined)
    params.append("source_type", sourceType);

  if (scheduleCategory !== null && scheduleCategory !== undefined)
    params.append("schedule_category", scheduleCategory);

  if (invoiceDateFrom !== null && invoiceDateFrom !== undefined)
    params.append("invoice_date_from", invoiceDateFrom);

  if (invoiceDateTo !== null && invoiceDateTo !== undefined)
    params.append("invoice_date_to", invoiceDateTo);

  if (search !== null && search !== undefined) params.append("search", search);

  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);

  if (limit !== null && limit !== undefined) params.append("limit", limit);

  if (offset !== null && offset !== undefined) params.append("offset", offset);

  return api.get(`/finance/invoice/list?${params.toString()}`);
};

export const loadInvoiceDetail = (invoiceId) => {
  return api.get(`/finance/invoice/detail/${invoiceId}`);
};

export const updateInvoice = (invoiceId, data) => {
  return api.post(`/finance/invoice/update/${invoiceId}`, data);
};

export const resubmitInvoice = (invoiceId) => {
  return api.post(`/finance/invoice/resubmit/${invoiceId}`);
};

export const cancelInvoice = (invoiceId, data) => {
  return api.post(`/finance/invoice/cancel/${invoiceId}`, data);
};

export const loadInvoiceDocument = (documentId) => {
  return api.get(`/finance/invoice/document/detail/${documentId}`);
};

export const approveInvoice = (invoiceId, data) => {
  return api.post(`/finance/invoice/approve/${invoiceId}`, data);
};

export const returnInvoice = (invoiceId, data) => {
  return api.post(`/finance/invoice/return/${invoiceId}`, data);
};

export const completeInvoicePayment = (invoiceId, data) => {
  return api.post(`/finance/invoice/payment/complete/${invoiceId}`, data);
};
