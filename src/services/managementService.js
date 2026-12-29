import api from "./api";

export async function loadDepartment({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/management/department/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadDepartmentAll() {
  const response = await api.get(`/management/department/all`);
  return response.data;
}

export async function createDepartment(data) {
  const response = await api.post("/management/department/create", data);
  return response.data;
}

export async function updateDepartment(id, data) {
  const response = await api.put(`/management/department/detail/${id}`, data);
  return response.data;
}

export async function loadDepartmentDetail(id) {
  const response = await api.get(`/management/department/detail/${id}`);
  return response.data;
}

//================================= organization ==========================================
export async function loadOrganization({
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
    `/management/organization/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadOrganizationAll() {
  const response = await api.get(`/management/organization/all`);
  return response.data;
}

export async function createOrganization(data) {
  const response = await api.post("/management/organization/create", data);
  return response.data;
}

export async function updateOrganization(id, data) {
  const response = await api.put(`/management/organization/detail/${id}`, data);
  return response.data;
}

export async function loadOrganizationDetail(id) {
  const response = await api.get(`/management/organization/detail/${id}`);
  return response.data;
}

//================================= permission ==========================================
export async function loadPermission({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(
    `/management/permission/list?${params.toString()}`,
  );
  return response.data;
}

export async function loadPermissionAll() {
  const response = await api.get(`/management/permission/all`);
  return response.data;
}

export async function createPermission(data) {
  const response = await api.post("/management/permission/create", data);
  return response.data;
}

export async function updatePermission(id, data) {
  const response = await api.put(`/management/permission/detail/${id}`, data);
  return response.data;
}

export async function loadPermissionDetail(id) {
  const response = await api.get(`/management/permission/detail/${id}`);
  return response.data;
}
