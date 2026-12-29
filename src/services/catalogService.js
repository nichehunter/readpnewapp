import api from "./api";

export async function loadProjectCategories({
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
    `/catalog/project-category/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadProjectCategoryAll() {
  const response = await api.get(`/catalog/project-category/all`);
  return response.data;
}

export async function createProjectCategory(data) {
  const response = await api.post("/catalog/project-category/create", data);
  return response.data;
}

export async function updateProjectCategory(id, data) {
  const response = await api.patch(
    `/catalog/project-category/detail/${id}`,
    data,
  );
  return response.data;
}

export async function loadProjectCategoryDetail(id) {
  const response = await api.get(`/catalog/project-category/detail/${id}`);
  return response.data;
}

export async function loadProjectCategoryMilestones({
  limit,
  offset,
  projectCategoryId,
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
  if (projectCategoryId !== null && projectCategoryId !== undefined)
    params.append("project_category__id", projectCategoryId);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/catalog/project-category/milestones/list?${params.toString()}`,
  );
  return response.data;
}

export async function createProjectCategoryMilestone(data) {
  const response = await api.post(
    "/catalog/project-category/milestones/create",
    data,
  );
  return response.data;
}

export async function loadProjectCategoriesMilestoneActivities(categoryId) {
  const response = await api.get(
    `/catalog/project-categories/milestones/${categoryId}`,
  );
  return response.data;
}

export async function loadProjectCategoryCostRates(categoryId, params = {}) {
  const response = await api.get(
    `/catalog/project-categories/cost-rates/${categoryId}?${new URLSearchParams(params).toString()}`,
  );
  return response.data;
}

// ==========================================================================================
// Milestone Functions
// ===========================================================================================
export async function loadMilestones({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/catalog/milestone/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadMilestoneAll() {
  const response = await api.get(`/catalog/milestone/all`);
  return response.data;
}

export async function createMilestone(data) {
  const response = await api.post("/catalog/milestone/create", data);
  return response.data;
}

export async function updateMilestone(id, data) {
  const response = await api.patch(`/catalog/milestone/detail/${id}`, data);
  return response.data;
}

export async function loadMilestoneDetail(id) {
  const response = await api.get(`/catalog/milestone/detail/${id}`);
  return response.data;
}

export async function loadMilestoneActivities({
  limit,
  offset,
  milestoneId,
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
  if (milestoneId !== null && milestoneId !== undefined)
    params.append("milestone__id", milestoneId);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/catalog/milestone/activities/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadMilestoneActivityAll(id) {
  const response = await api.get(`/catalog/milestone/activities/all/${id}`);
  return response.data;
}

export async function createMilestoneActivity(data) {
  const response = await api.post("/catalog/milestone/activities/create", data);
  return response.data;
}

export async function loadMilestoneActivityDetail(id) {
  const response = await api.get(`/catalog/milestone/activities/detail/${id}`);
  return response.data;
}

export async function updateMilestoneActivity(id, data) {
  const response = await api.patch(
    `/catalog/milestone/activities/detail/${id}`,
    data,
  );
  return response.data;
}

// ==========================================================================================
// Activity Functions
// ===========================================================================================
export async function loadActivities({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(`/catalog/activity/list?${params.toString()}`);
  return response.data;
}

export async function loadActivityAll() {
  const response = await api.get(`/catalog/activity/all`);
  return response.data;
}

export async function createActivity(data) {
  const response = await api.post("/catalog/activity/create", data);
  return response.data;
}

export async function updateActivity(id, data) {
  const response = await api.patch(`/catalog/activity/detail/${id}`, data);
  return response.data;
}

export async function loadActivityDetail(id) {
  const response = await api.get(`/catalog/activity/detail/${id}`);
  return response.data;
}

// ==========================================================================================
// Cost Rate Functions
// ===========================================================================================
export async function createCostRate(data) {
  const response = await api.post("/catalog/cost-rate/create", data);
  return response.data;
}

export async function loadMilestoneCostRate({
  limit,
  offset,
  milestoneId,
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
  if (milestoneId !== null && milestoneId !== undefined)
    params.append("milestone__id", milestoneId);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/catalog/cost-rate/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadActivityCostRate({
  limit,
  offset,
  milestoneId,
  milestoneActivityId,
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
  if (milestoneId !== null && milestoneId !== undefined)
    params.append("milestone_activity__milestone__id", milestoneId);
  if (milestoneActivityId !== null && milestoneActivityId !== undefined)
    params.append("milestone_activity__id", milestoneActivityId);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/catalog/cost-rate/list?${params.toString()}`,
  );
  return response.data;
}
