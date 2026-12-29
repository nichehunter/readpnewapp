import api from "./api";

export async function loadTask({
  limit,
  offset,
  officerId,
  approvalType,
  priority,
  status,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);

  if (offset !== null && offset !== undefined) params.append("offset", offset);

  if (officerId !== null && officerId !== undefined)
    params.append("assigned_to", officerId);

  if (approvalType) params.append("approval_type", approvalType);

  if (priority) params.append("priority", priority);

  if (status) params.append("status", status);

  if (ordering) params.append("ordering", ordering);

  if (search) params.append("search", search);

  const response = await api.get(`/approvals/task/list?${params.toString()}`);

  return response.data;
}

export async function loadPendingApprovalCount(officerId) {
  if (!officerId) return 0;

  const response = await loadTask({
    limit: 1,
    offset: 0,
    officerId,
    status: "pending",
  });

  return Number(response?.count ?? 0);
}

export async function loadApprovalTypes() {
  const response = await api.get("/approvals/type/list");

  return response.data;
}
