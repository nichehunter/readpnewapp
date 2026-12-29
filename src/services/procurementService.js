import api from "./api";

// ==========================================================================================
// Dashaboard Views
// Views for Dashaboard model
// ===========================================================================================
export async function loadProcurementDashboard({
  dateFrom,
  dateTo,
  projectId,
  contractorId,
  currency,
} = {}) {
  const params = new URLSearchParams();

  if (dateFrom !== null && dateFrom !== undefined)
    params.append("date_from", dateFrom);
  if (dateTo !== null && dateTo !== undefined) params.append("date_to", dateTo);
  if (projectId !== null && projectId !== undefined) {
    params.append("project_id", projectId);
  }
  if (contractorId !== null && contractorId !== undefined) {
    params.append("contractor_id", contractorId);
  }
  if (currency !== null && currency !== undefined) {
    params.append("currency", currency);
  }
  const response = await api.get(`/procurement/dashboard?${params.toString()}`);
  return response.data;
}

// ==========================================================================================
// Contractor Views
// Views for Contractor model
// ===========================================================================================
export async function loadContractors({
  limit,
  offset,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/procurement/contractor/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadContractorAll() {
  const response = await api.get(`/procurement/contractor/all`);
  return response.data;
}

export async function loadContractorDetail(id) {
  const response = await api.get(`/procurement/contractor/detail/${id}`);
  return response.data;
}

export async function loadContractorShortDetail(id) {
  const response = await api.get(`/procurement/contractor/short/${id}`);
  return response.data;
}

export async function loadContractorSummary(id) {
  const response = await api.get(`/procurement/contractor/summary/${id}`);
  return response.data;
}

export async function createContractor(data) {
  const response = await api.post("/procurement/contractor/create", data);
  return response.data;
}

export async function updateContractor(id, data) {
  const response = await api.patch(
    `/procurement/contractor/detail/${id}`,
    data,
  );
  return response.data;
}

// ==========================================================================================
// Contractor Views
// Views for Contractor model
// ===========================================================================================
export async function loadContractorBank({
  limit,
  offset,
  contractorId,
  isActive,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);

  if (offset !== null && offset !== undefined) params.append("offset", offset);

  if (contractorId !== null && contractorId !== undefined)
    params.append("contractor__id", contractorId);

  if (isActive !== null && isActive !== undefined)
    params.append("is_active", isActive);

  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);

  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(
    `/procurement/contractor-bank/list?${params.toString()}`,
  );

  return response.data;
}

export async function loadContractorBankAll() {
  const response = await api.get(`/procurement/contractor-bank/all`);
  return response.data;
}

export async function loadContractorBankDetail(id) {
  const response = await api.get(`/procurement/contractor-bank/detail/${id}`);
  return response.data;
}

export async function createContractorBank(data) {
  const response = await api.post("/procurement/contractor-bank/create", data);
  return response.data;
}

export async function updateContractorBank(id, data) {
  const response = await api.patch(
    `/procurement/contractor-bank/detail/${id}`,
    data,
  );
  return response.data;
}

// ==========================================================================================
// Contract Views
// Views for Contract model
// ===========================================================================================
export async function loadContracts({
  limit,
  offset,
  contractorId,
  managerId,
  lotId,
  projectId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (contractorId !== null && contractorId !== undefined)
    params.append("contractor__id", contractorId);
  if (managerId !== null && managerId !== undefined)
    params.append("contract_manager__id", managerId);
  if (lotId !== null && lotId !== undefined) params.append("lot__id", lotId);
  if (projectId !== null && projectId !== undefined)
    params.append("lot__scenario__project__id", projectId);
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/procurement/contract/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadContractAll() {
  const response = await api.get(`/procurement/contract/all`);
  return response.data;
}

export async function loadContractDetail(id) {
  const response = await api.get(`/procurement/contract/detail/${id}`);
  return response.data;
}

export async function loadContractShortDetail(id) {
  const response = await api.get(`/procurement/contract/short/${id}`);
  return response.data;
}

export async function loadContractSummary(id) {
  const response = await api.get(`/procurement/contract/summary/${id}`);
  return response.data;
}

export async function createContract(data) {
  const response = await api.post("/procurement/contract/create", data);
  return response.data;
}

export async function updateContract(id, data) {
  const response = await api.patch(`/procurement/contract/detail/${id}`, data);
  return response.data;
}

export async function updateContractStatus(id, data) {
  const response = await api.patch(`/procurement/contract/status/${id}`, data);
  return response.data;
}

// ==========================================================================================
// Contract Security Views
// Views for Contract Security model
// ===========================================================================================
export async function loadContractSecurities({
  limit,
  offset,
  contractId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (contractId !== null && contractId !== undefined) {
    params.append("contract__id", contractId);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/procurement/contract-security/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadContractSecurityAll() {
  const response = await api.get(`/procurement/contract-security/all`);
  return response.data;
}

export async function loadContractSecurityDetail(id) {
  const response = await api.get(`/procurement/contract-security/detail/${id}`);
  return response.data;
}

export async function loadContractSecurityShortDetail(id) {
  const response = await api.get(`/procurement/contract-security/short/${id}`);
  return response.data;
}

export async function createContractSecurity(data) {
  const response = await api.post(
    "/procurement/contract-security/create",
    data,
  );
  return response.data;
}

export async function updateContractSecurity(id, data) {
  const response = await api.patch(
    `/procurement/contract-security/detail/${id}`,
    data,
  );
  return response.data;
}

export async function updateContractSecurityStatus(id, data) {
  const response = await api.patch(
    `/procurement/contract-security/status/${id}`,
    data,
  );
  return response.data;
}

// ==========================================================================================
// Contract Document Views
// Views for Contract Document model
// ===========================================================================================
export async function loadContractDocuments({
  limit,
  offset,
  contractId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (contractId !== null && contractId !== undefined) {
    params.append("contract__id", contractId);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/procurement/contract-document/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadContractDocumentAll() {
  const response = await api.get(`/procurement/contract-document/all`);
  return response.data;
}

export async function loadContractDocumentDetail(id) {
  const response = await api.get(`/procurement/contract-document/detail/${id}`);
  return response.data;
}

export async function loadContractDocumentShortDetail(id) {
  const response = await api.get(`/procurement/contract-document/short/${id}`);
  return response.data;
}

export async function createContractDocument(data) {
  const response = await api.post(
    "/procurement/contract-document/create",
    data,
  );
  return response.data;
}

export async function updateContractDocument(id, data) {
  const response = await api.patch(
    `/procurement/contract-document/detail/${id}`,
    data,
  );
  return response.data;
}

export async function updateContractDocumentStatus(id, data) {
  const response = await api.patch(
    `/procurement/contract-document/status/${id}`,
    data,
  );
  return response.data;
}

// ==========================================================================================
//BOQItemRegistry Views
// Views forBOQItemRegistry model
// ===========================================================================================
export async function loadBOQItemRegistry({
  limit,
  offset,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/procurement/boq-item-registry/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadBOQItemRegistryAll() {
  const response = await api.get(`/procurement/boq-item-registry/all`);
  return response.data;
}

export async function loadBOQItemRegistryDetail(id) {
  const response = await api.get(`/procurement/boq-item-registry/detail/${id}`);
  return response.data;
}

export async function loadBOQItemRegistryShortDetail(id) {
  const response = await api.get(`/procurement/boq-item-registry/short/${id}`);
  return response.data;
}

export async function createBOQItemRegistry(data) {
  const response = await api.post(
    "/procurement/boq-item-registry/create",
    data,
  );
  return response.data;
}

export async function updateBOQItemRegistry(id, data) {
  const response = await api.patch(
    `/procurement/boq-item-registry/detail/${id}`,
    data,
  );
  return response.data;
}

// ==========================================================================================
//BOQItemRegistry Views
// Views forBOQItemRegistry model
// ===========================================================================================
export async function loadBOQItemCategory({
  limit,
  offset,
  categoryId,
  itemId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  if (categoryId !== null && categoryId !== undefined)
    params.append("project_category__id", categoryId);
  if (itemId !== null && itemId !== undefined)
    params.append("item__id", itemId);
  const response = await api.get(
    `/procurement/boq-item-category/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadBOQItemCategoryAll({ itemId, categoryId } = {}) {
  const params = new URLSearchParams();
  if (itemId !== null && itemId !== undefined) params.append("item", itemId);
  if (categoryId !== null && categoryId !== undefined)
    params.append("project_category", categoryId);
  const response = await api.get(
    `/procurement/boq-item-category/all?${params.toString()}`,
  );
  return response.data;
}

export async function createBOQItemCategory(data) {
  const response = await api.post(
    "/procurement/boq-item-category/create",
    data,
  );
  return response.data;
}

// ==========================================================================================
//BOQItemRegistry Views
// Views forBOQItemRegistry model
// ===========================================================================================
export async function loadContractBOQ({
  limit,
  offset,
  contractId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  if (contractId !== null && contractId !== undefined)
    params.append("contract__id", contractId);
  const response = await api.get(
    `/procurement/contract-boq/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadContractBOQData(id) {
  const response = await api.get(`/procurement/contract-boq/data/${id}`);
  return response.data;
}

export async function loadContractBOQAvailableItems(params) {
  const response = await api.get("/procurement/contract-boq/available-items/", {
    params,
  });

  return response.data;
}

export async function generateContractBOQ(data) {
  const response = await api.post("/procurement/contract-boq/generate", data);
  return response.data;
}

export async function createContractBOQ(data) {
  const response = await api.post("/procurement/contract-boq/create", data);
  return response.data;
}

export async function updateContractBOQ(id, data) {
  const response = await api.patch(
    `/procurement/contract-boq/update/${id}`,
    data,
  );
  return response.data;
}

export async function updateContractBOQStatus(id, data) {
  const response = await api.post(
    `/procurement/contract-boq/status/${id}`,
    data,
  );
  return response.data;
}
