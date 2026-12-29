import api from "./api";

// ==========================================================================================
// Project Closure Views
// Views for Project Closure model
// ===========================================================================================

export async function loadProjectClosures({ projectId, status } = {}) {
  const params = {
    project: projectId,
    status,
  };

  const response = await api.get("/closure/projects/", { params });

  return response.data;
}

export async function loadProjectClosureSummary(projectId) {
  const response = await api.get(`/closure/projects/${projectId}/summary/`);

  return response.data;
}

export async function initiateProjectClosure(projectId, data = {}) {
  const response = await api.post(
    `/closure/projects/${projectId}/initiate/`,
    data,
  );

  return response.data;
}

export async function loadProjectClosureDetail(id) {
  const response = await api.get(`/closure/project/${id}/`);

  return response.data;
}

export async function updateProjectClosure(id, data) {
  const response = await api.patch(`/closure/project/${id}/`, data);

  return response.data;
}

// ==========================================================================================
// Project Closure Assessment Views
// Views for Closure Assessment model
// ===========================================================================================

export async function loadProjectClosureAssessments(
  closureId,
  { category, result, verificationMethod } = {},
) {
  const params = {
    category,
    result,
    verification_method: verificationMethod,
  };

  const response = await api.get(`/closure/project/${closureId}/assessments/`, {
    params,
  });

  return response.data;
}

export async function loadProjectClosureAssessmentDetail(id) {
  const response = await api.get(`/closure/project/assessment/${id}/`);

  return response.data;
}

export async function updateProjectClosureAssessment(id, data) {
  const response = await api.patch(`/closure/project/assessment/${id}/`, data);

  return response.data;
}

// ==========================================================================================
// Project Closure Document Views
// Views for Closure Document model
// ===========================================================================================

export async function loadProjectClosureDocuments(closureId) {
  const response = await api.get(`/closure/project/${closureId}/documents/`);

  return response.data;
}

export async function createProjectClosureDocument(closureId, data) {
  const response = await api.post(
    `/closure/project/${closureId}/documents/`,
    data,
  );

  return response.data;
}

export async function loadProjectClosureDocumentDetail(id) {
  const response = await api.get(`/closure/project/document/${id}/`);

  return response.data;
}

export async function deleteProjectClosureDocument(id) {
  const response = await api.delete(`/closure/project/document/${id}/`);

  return response.data;
}
