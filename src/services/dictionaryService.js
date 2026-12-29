import api from "./api";

export async function loadDictionary({ limit, offset, ordering, search } = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);
  const response = await api.get(`/dictionary/list?${params.toString()}`);
  return response.data;
}

export async function loadDictionaryAll() {
  const response = await api.get(`/dictionary/all`);
  return response.data;
}

export async function createDictionary(data) {
  const response = await api.post("/dictionary/create", data);
  return response.data;
}

export async function updateDictionary(id, data) {
  const response = await api.put(`/dictionary/detail/${id}`, data);
  return response.data;
}

export async function loadDictionaryDetail(id) {
  const response = await api.get(`/dictionary/detail/${id}`);
  return response.data;
}

//================================= dictionary item ==========================================
export async function loadDictionaryItem({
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
  const response = await api.get(`/dictionary/item/list?${params.toString()}`);
  return response.data;
}

export async function loadDictionaryItemAll({ dictionary, parent } = {}) {
  const params = new URLSearchParams();

  if (dictionary !== null && dictionary !== undefined)
    params.append("dictionary", dictionary);
  if (parent !== null && parent !== undefined) params.append("parent", parent);

  const response = await api.get(`/dictionary/item/all?${params.toString()}`);
  return response.data;
}

export async function createDictionaryItem(data) {
  const response = await api.post("/dictionary/item/create", data);
  return response.data;
}

export async function updateDictionaryItem(id, data) {
  const response = await api.put(`/dictionary/item/detail/${id}`, data);
  return response.data;
}

export async function loadDictionaryItemDetail(id) {
  const response = await api.get(`/dictionary/item/detail/${id}`);
  return response.data;
}
