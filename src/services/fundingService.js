import api from "./api";

// ==========================================================================================
// Sponsor Views
// Views for Sponsor model
// ===========================================================================================
export async function loadFundingDashboard({
  year,
  sponsorId,
  categoryId,
} = {}) {
  const params = new URLSearchParams();

  if (year !== null && year !== undefined) params.append("year", year);
  if (sponsorId !== null && sponsorId !== undefined) {
    params.append("sponsor", sponsorId);
  }
  if (categoryId !== null && categoryId !== undefined) {
    params.append("project_category", categoryId);
  }
  const response = await api.get(`/funding/dashboard?${params.toString()}`);
  return response.data;
}

// ==========================================================================================
// Sponsor Views
// Views for Sponsor model
// ===========================================================================================
export async function loadSponsors({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(`/funding/sponsor/list?${params.toString()}`);
  return response.data;
}

export async function loadSponsorAll() {
  const response = await api.get(`/funding/sponsor/all`);
  return response.data;
}

export async function loadSponsorDetail(id) {
  const response = await api.get(`/funding/sponsor/detail/${id}`);
  return response.data;
}

export async function loadSponsorShortDetail(id) {
  const response = await api.get(`/funding/sponsor/short/${id}`);
  return response.data;
}

export async function loadSponsorSummary(id) {
  const response = await api.get(`/funding/sponsor/summary/${id}`);
  return response.data;
}

export async function createSponsor(data) {
  const response = await api.post("/funding/sponsor/create", data);
  return response.data;
}

export async function updateSponsor(id, data) {
  const response = await api.patch(`/funding/sponsor/detail/${id}`, data);
  return response.data;
}

// ==========================================================================================
// Agreement Views
// Views for Agreement model
// ===========================================================================================
export async function loadAgreements({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/funding/agreement/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadAgreementAll({ status } = {}) {
  const params = new URLSearchParams();
  if (status !== null && status !== undefined) params.append("status", status);
  const response = await api.get(`/funding/agreement/all?${params.toString()}`);
  return response.data;
}

export async function loadAgreementDetail(id) {
  const response = await api.get(`/funding/agreement/detail/${id}`);
  return response.data;
}

export async function loadAgreementShortDetail(id) {
  const response = await api.get(`/funding/agreement/short/${id}`);
  return response.data;
}

export async function loadAgreementBalance(id, type) {
  const params = new URLSearchParams();
  if (type !== null && type !== undefined) params.append("type", type);
  const response = await api.get(
    `/funding/agreement/balance/${id}?${params.toString()}`,
  );
  return response.data;
}

export async function loadAgreementSummary(id) {
  const response = await api.get(`/funding/agreement/summary/${id}`);
  return response.data;
}

export async function createAgreement(data) {
  const response = await api.post("/funding/agreement/create", data);
  return response.data;
}

export async function updateAgreementStatus(id, data) {
  const response = await api.patch(`/funding/agreement/status/${id}`, data);
  return response.data;
}

export async function updateAgreement(id, data) {
  const response = await api.patch(`/funding/agreement/detail/${id}`, data);
  return response.data;
}

// ==========================================================================================
// Agreement Project Views
// Views for Agreement Project model
// ===========================================================================================
export async function loadAgreementProjects({
  limit,
  offset,
  agreementId,
  projectId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (agreementId !== null && agreementId !== undefined)
    params.append("agreement__id", agreementId);
  if (projectId !== null && projectId !== undefined)
    params.append("project__id", projectId);
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/funding/agreement/project/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadAgreementProjectAll({ status, agreementId } = {}) {
  const params = new URLSearchParams();
  if (status !== null && status !== undefined) params.append("status", status);
  if (agreementId !== null && agreementId !== undefined)
    params.append("agreement_id", agreementId);
  const response = await api.get(
    `/funding/agreement/project/all?${params.toString()}`,
  );
  return response.data;
}

export async function loadAgreementProjectBalance(id) {
  const response = await api.get(`/funding/agreement/project/balance/${id}`);
  return response.data;
}

export async function loadAgreementProjectDetail(id) {
  const response = await api.get(`/funding/agreement/project/detail/${id}`);
  return response.data;
}

export async function loadAgreementProjectShortDetail(id) {
  const response = await api.get(`/funding/agreement/project/short/${id}`);
  return response.data;
}

export async function loadAgreementProjectSummary(id) {
  const response = await api.get(`/funding/agreement/project/summary/${id}`);
  return response.data;
}

export async function createAgreementProject(data) {
  const response = await api.post("/funding/agreement/project/create", data);
  return response.data;
}

export async function updateAgreementProjectStatus(id, data) {
  const response = await api.patch(
    `/funding/agreement/project/status/${id}`,
    data,
  );
  return response.data;
}

export async function updateAgreementProject(id, data) {
  const response = await api.patch(
    `/funding/agreement/project/detail/${id}`,
    data,
  );
  return response.data;
}

// ==========================================================================================
// Disbursement Views
// Views for Disbursement model
// ===========================================================================================
export async function loadDisbursements({
  limit,
  offset,
  agreementId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (agreementId !== null && agreementId !== undefined)
    params.append("agreement__id", agreementId);
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/funding/disbursement/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadDisbursementAll({ status } = {}) {
  const params = new URLSearchParams();
  if (status !== null && status !== undefined) params.append("status", status);
  const response = await api.get(
    `/funding/disbursement/all?${params.toString()}`,
  );
  return response.data;
}

export async function loadDisbursementDetail(id) {
  const response = await api.get(`/funding/disbursement/detail/${id}`);
  return response.data;
}

export async function loadDisbursementShortDetail(id) {
  const response = await api.get(`/funding/disbursement/short/${id}`);
  return response.data;
}

export async function loadDisbursementBalance(id) {
  const response = await api.get(`/funding/disbursement/balance/${id}`);
  return response.data;
}

export async function loadDisbursementSummary(id) {
  const response = await api.get(`/funding/disbursement/summary/${id}`);
  return response.data;
}

export async function createDisbursement(data) {
  const response = await api.post("/funding/disbursement/create", data);
  return response.data;
}

export async function updateDisbursementStatus(id, data) {
  const response = await api.patch(`/funding/disbursement/status/${id}`, data);
  return response.data;
}

export async function updateDisbursement(id, data) {
  const response = await api.patch(`/funding/disbursement/detail/${id}`, data);
  return response.data;
}

// ==========================================================================================
// Allocation Views
// Views for Allocation model
// ===========================================================================================
export async function loadAllocations({
  limit,
  offset,
  agreementId,
  projectId,
  agreementProjectId,
  disbursementId,
  lotId,
  variationId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (agreementId !== null && agreementId !== undefined)
    params.append("agreement_project__agreement__id", agreementId);
  if (projectId !== null && projectId !== undefined)
    params.append("agreement_project__project__id", projectId);
  if (agreementProjectId !== null && agreementProjectId !== undefined)
    params.append("agreement_project__id", agreementProjectId);
  if (disbursementId !== null && disbursementId !== undefined)
    params.append("disbursement__id", disbursementId);
  if (lotId !== null && lotId !== undefined) params.append("lot__id", lotId);
  if (variationId !== null && variationId !== undefined)
    params.append("scope_variation__id", variationId);
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/funding/allocation/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadAllocationAll({ status } = {}) {
  const params = new URLSearchParams();
  if (status !== null && status !== undefined) params.append("status", status);
  const response = await api.get(
    `/funding/allocation/all?${params.toString()}`,
  );
  return response.data;
}

export async function loadAllocationDetail(id) {
  const response = await api.get(`/funding/allocation/detail/${id}`);
  return response.data;
}

export async function loadAllocationShortDetail(id) {
  const response = await api.get(`/funding/allocation/short/${id}`);
  return response.data;
}

export async function createAllocation(data) {
  const response = await api.post("/funding/allocation/create", data);
  return response.data;
}

export async function updateAllocationStatus(id, data) {
  const response = await api.patch(`/funding/allocation/status/${id}`, data);
  return response.data;
}

export async function updateAllocation(id, data) {
  const response = await api.patch(`/funding/allocation/detail/${id}`, data);
  return response.data;
}
