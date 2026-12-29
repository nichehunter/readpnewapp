import api from "./api";

//==========================================================================
//Scenarios functions
//==========================================================================

export async function loadScenarios({
  limit,
  offset,
  project,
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
  if (project !== null && project !== undefined)
    params.append("project__id", project);
  const response = await api.get(
    `/planning/scenario/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadScenarioAll({ project }) {
  const params = new URLSearchParams();
  if (project !== null && project !== undefined)
    params.append("project", project);

  const response = await api.get(`/planning/scenario/all?${params.toString()}`);
  return response.data;
}

export async function createScenario(data) {
  const response = await api.post("/planning/scenario/create", data);
  return response.data;
}

export async function approveScenario(id) {
  const response = await api.post(`/planning/scenario/baseline/approve/${id}`);
  return response.data;
}

export async function updateScenario(id, data) {
  const response = await api.patch(`/planning/scenario/detail/${id}`, data);
  return response.data;
}

export async function loadScenarioDetail(id) {
  const response = await api.get(`/planning/scenario/detail/${id}`);
  return response.data;
}

export async function loadScenarioShortDetail(id) {
  const response = await api.get(`/planning/scenario/short/${id}`);
  return response.data;
}

export async function loadScenarioSummary(id) {
  const response = await api.get(`/planning/scenario/summary/${id}`);
  return response.data;
}

export async function loadScenarioCost(id) {
  const response = await api.get(`/planning/scenario/cost?scenario=${id}`);
  return response.data;
}

//==========================================================================
//Candidate area functions
//==========================================================================
export async function loadScenarioCandidateArea(id, params = {}) {
  const response = await api.get(`/planning/scenario/candidate/${id}`, {
    params,
  });

  return response.data;
}

export async function createScenarioCandidateArea(id, data) {
  const response = await api.post(
    `/planning/scenario/candidate/create/${id}`,
    data,
  );
  return response.data;
}

export async function changeScenarioCandidateAreaStatus(id, data) {
  const response = await api.patch(
    `/planning/scenario/candidate/change-status/${id}`,
    data,
  );
  return response.data;
}

//==========================================================================
//Lot functions
//==========================================================================

export async function loadLots({
  limit,
  offset,
  scenario,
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
  if (scenario !== null && scenario !== undefined)
    params.append("scenario__id", scenario);
  const response = await api.get(`/planning/lot/list?${params.toString()}`);
  return response.data;
}

export async function loadLotMilestones({ page, page_size, lot_id } = {}) {
  const params = new URLSearchParams();

  if (page !== null && page !== undefined) params.append("page", page);
  if (page_size !== null && page_size !== undefined)
    params.append("page_size", page_size);
  if (lot_id !== null && lot_id !== undefined) params.append("lot_id", lot_id);
  const response = await api.get(
    `/planning/lot/milestones/${lot_id}?${params.toString()}`,
  );
  return response.data;
}

export async function loadLotCostItem({ page, page_size, lot_id } = {}) {
  const params = new URLSearchParams();

  if (page !== null && page !== undefined) params.append("page", page);
  if (page_size !== null && page_size !== undefined)
    params.append("page_size", page_size);
  if (lot_id !== null && lot_id !== undefined) params.append("lot_id", lot_id);
  const response = await api.get(
    `/planning/lot/cost/${lot_id}?${params.toString()}`,
  );
  return response.data;
}

export async function loadLotLocations({
  page_size,
  project_id,
  lot_id,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (page_size !== null && page_size !== undefined)
    params.append("page_size", page_size);
  if (project_id !== null && project_id !== undefined)
    params.append("project_id", project_id);
  if (lot_id !== null && lot_id !== undefined) params.append("lot_id", lot_id);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/planning/lot/locations?${params.toString()}`,
  );
  return response.data;
}

export async function loadLotLocationsByUrl(url) {
  if (!url) return null;

  const baseURL = api.defaults.baseURL;

  const base = new URL(
    baseURL || "/",
    typeof window !== "undefined" ? window.location.origin : "http://localhost",
  );

  const target = new URL(url, base);

  const basePath = base.pathname.replace(/\/$/, "");
  const targetPath = target.pathname;

  if (
    basePath &&
    basePath !== "/" &&
    targetPath !== basePath &&
    !targetPath.startsWith(`${basePath}/`)
  ) {
    throw new Error("Invalid pagination URL");
  }

  const relativePath =
    basePath && basePath !== "/"
      ? targetPath.slice(basePath.length)
      : targetPath;

  const response = await api.get(`${relativePath || "/"}${target.search}`);

  return response.data;
}

export async function loadLotDetail(id) {
  const response = await api.get(`/planning/lot/detail/${id}`);
  return response.data;
}

export async function loadLotShortDetail(id) {
  const response = await api.get(`/planning/lot/short/${id}`);
  return response.data;
}

export async function loadLotUnallocated(id) {
  const response = await api.get(`/planning/lot/balance/${id}`);
  return response.data;
}

export async function loadLotAll(projectId) {
  const response = await api.get(`/planning/lot/all/${projectId}`);
  return response.data;
}

export async function loadLotSummary(id) {
  const response = await api.get(`/planning/lot/summary/${id}`);
  return response.data;
}

export async function generateProjectLots(id, data) {
  const response = await api.post(`/planning/lot/generate/${id}`, data);
  return response.data;
}

export async function createProjectLots(id, data) {
  const response = await api.post(`/planning/lot/create/${id}`, data);
  return response.data;
}

export async function updateProjectLot(id, data) {
  const response = await api.patch(`/planning/lot/detail/${id}`, data);
  return response.data;
}

export async function loadScenarioLotLocations(id) {
  const response = await api.get(`/planning/scenario/lots/locations/${id}`);
  return response.data;
}

//==========================================================================
//Milestone functions
//==========================================================================
export async function loadScenarioMilestonesActivities(id) {
  const response = await api.get(`/planning/scenario/milestones/${id}`);
  return response.data;
}

export async function loadScenarioLocationsCosting(id) {
  const response = await api.get(`/planning/scenario/locations/costing/${id}`);
  return response.data;
}

export async function createScenarioLocationsCosting(id, data) {
  const response = await api.post(
    `/planning/scenario/locations/costing/save/${id}`,
    data,
  );
  return response.data;
}
