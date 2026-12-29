import api from "./api";

export async function loadUser({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(`/user/list?${params.toString()}`);
  return response.data;
}

export async function loadStaff({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);

  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(`/user/staff/list?${params.toString()}`);
  return response.data;
}

export async function loadUserAll({ userType, department, organization }) {
  const params = new URLSearchParams();
  if (userType !== null && userType !== undefined)
    params.append("user_type", userType);
  if (department !== null && department !== undefined)
    params.append("department", department);
  if (organization !== null && organization !== undefined)
    params.append("organization", organization);

  const response = await api.get(`/user/all?${params.toString()}`);
  return response.data;
}

export async function createUser(data) {
  const response = await api.post("/user/create", data);
  return response.data;
}

export async function updateUser(id, data) {
  const response = await api.put(`/user/detail/${id}`, data);
  return response.data;
}

export async function loadUserDetail(id) {
  const response = await api.get(`/user/detail/${id}`);
  return response.data;
}
