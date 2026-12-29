import api from "./api";

export async function loadProjects({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(`/projects/list?${params.toString()}`);
  return response.data;
}

export async function loadProjectAll({ status, stage } = {}) {
  const params = new URLSearchParams();
  if (status !== null && status !== undefined) params.append("status", status);
  if (stage !== null && stage !== undefined)
    params.append("current_stage", stage);

  const response = await api.get(`/projects/all?${params.toString()}`);
  return response.data;
}

export async function createProject(data) {
  const response = await api.post("/projects/create", data);
  return response.data;
}

export async function updateProject(id, data) {
  const response = await api.patch(`/projects/detail/${id}`, data);
  return response.data;
}

export async function loadProjectDetail(id) {
  const response = await api.get(`/projects/detail/${id}`);
  return response.data;
}

export async function loadProjectShort(id) {
  const response = await api.get(`/projects/short/${id}`);
  return response.data;
}

export async function loadProjectSummary(id) {
  const response = await api.get(`/projects/summary/${id}`);
  return response.data;
}

export async function loadProjectUnallocated(id) {
  const response = await api.get(`/projects/balance/${id}`);
  return response.data;
}

export async function loadProjectWorkflow(id) {
  const response = await api.get(`/projects/workflow/${id}`);
  return response.data;
}

export async function completeProjectWorkflow(id, data) {
  const response = await api.post(`/projects/workflow/complete/${id}`, data);
  return response.data;
}

export async function returnProjectWorkflow(id, data) {
  const response = await api.post(`/projects/workflow/return/${id}`, data);
  return response.data;
}

export async function skipProjectWorkflow(id, data) {
  const response = await api.post(`/projects/workflow/skip/${id}`, data);
  return response.data;
}

export async function loadProjectWorkflowHistory() {
  const response = await api.get(`/projects/workflow/all`);
  return response.data;
}
