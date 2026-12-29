import api from "./api";

export async function loadBoundarySummary({ boundaryId, categoryId } = {}) {
  const params = new URLSearchParams();
  if (categoryId !== null && categoryId !== undefined)
    params.append("project_category", categoryId);
  const response = await api.get(
    `/boundary/summary/${boundaryId}?${params.toString()}`,
  );
  return response.data;
}

export async function loadBoundaries({
  limit,
  offset,
  level,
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
  if (level !== null && level !== undefined) params.append("level__id", level);
  const response = await api.get(`/boundary/list?${params.toString()}`);
  return response.data;
}

export async function loadBoundaryAll({ level, parent }) {
  const params = new URLSearchParams();
  if (level !== null && level !== undefined) params.append("level", level);
  if (parent !== null && parent !== undefined) params.append("parent", parent);

  const response = await api.get(`/boundary/all?${params.toString()}`);
  return response.data;
}

export async function createBoundary(data) {
  const response = await api.post("/boundary/create", data);
  return response.data;
}

export async function updateBoundary(id, data) {
  const response = await api.patch(`/boundary/detail/${id}`, data);
  return response.data;
}

export async function loadBoundaryDetail(id) {
  const response = await api.get(`/boundary/detail/${id}`);
  return response.data;
}

export async function loadBoundaryShortDetail(id) {
  const response = await api.get(`/boundary/short/${id}`);
  return response.data;
}

export async function loadBoundaryLevelAll() {
  const response = await api.get(`/boundary/level/all`);
  return response.data;
}

export async function loadBoundaryCandidate({
  regionId,
  districtId,
  councilId,
  constituencyId,
  divisionId,
  wardId,
  villageId,
} = {}) {
  const params = new URLSearchParams();

  if (regionId !== null && regionId !== undefined)
    params.append("region", regionId);
  if (districtId !== null && districtId !== undefined)
    params.append("district", districtId);
  if (councilId !== null && councilId !== undefined)
    params.append("council", councilId);
  if (constituencyId !== null && constituencyId !== undefined)
    params.append("constituency", constituencyId);
  if (divisionId !== null && divisionId !== undefined)
    params.append("division", divisionId);
  if (wardId !== null && wardId !== undefined) params.append("ward", wardId);
  if (villageId !== null && villageId !== undefined)
    params.append("village", villageId);
  const response = await api.get(
    `/boundary/candidate/options?${params.toString()}`,
  );
  return response.data;
}

export async function loadBoundaryCandidateAvailable({
  scenarioId,
  page,
  pageSize,
  regionId,
  districtId,
  councilId,
  constituencyId,
  divisionId,
  wardId,
  villageId,
  search,
  coverageStatus,
  planningStatus,
  targetLevel,
} = {}) {
  const params = new URLSearchParams();

  const filters = {
    page,
    page_size: pageSize,
    region: regionId,
    district: districtId,
    council: councilId,
    constituency: constituencyId,
    division: divisionId,
    ward: wardId,
    village: villageId,
    search,
    coverage_status: coverageStatus,
    planning_status: planningStatus,
    target_level: targetLevel,
  };

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.append(key, String(value));
    }
  });

  const response = await api.get(
    `/boundary/candidate/available/${scenarioId}?${params.toString()}`,
  );

  return response.data;
}

export async function loadBoundaryCandidateAvailableAuto(id, data) {
  const response = await api.post(`/boundary/candidate/automatic/${id}`, data);
  return response.data;
}
