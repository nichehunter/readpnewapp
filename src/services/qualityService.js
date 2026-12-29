import api from "./api";

// ==========================================================================================
// Inspection Checklist
// ==========================================================================================

export async function loadInspectionChecklist(id) {
  const response = await api.get(`/quality/inspection/checklist/list/${id}`);

  return response.data;
}

export async function saveInspectionChecklist(id, data) {
  const response = await api.post(
    `/quality/inspection/checklist/save/${id}`,
    data,
  );

  return response.data;
}

// ==========================================================================================
// Inspection Quality Tests
// ==========================================================================================

export async function loadInspectionQualityTests(id) {
  const response = await api.get(`/quality/inspection/test/list/${id}`);

  return response.data;
}

export async function saveInspectionQualityTest(id, data) {
  const response = await api.post(`/quality/inspection/test/save/${id}`, data);

  return response.data;
}
// ==========================================================================================
// Inspection Defect Tests
// ==========================================================================================
export async function loadInspectionDefects(id) {
  const response = await api.get(`/quality/inspection/defect/list/${id}`);

  return response.data;
}

export async function saveInspectionDefect(id, data) {
  const response = await api.post(
    `/quality/inspection/defect/save/${id}`,
    data,
  );

  return response.data;
}

// ==========================================================================================
// Inspection Corrective Actions
// ==========================================================================================
export async function loadInspectionCorrectiveActions(id) {
  const response = await api.get(`/quality/inspection/correction/list/${id}`);

  return response.data;
}

export async function saveInspectionCorrectiveAction(id, data) {
  const response = await api.post(
    `/quality/inspection/correction/save/${id}`,
    data,
  );

  return response.data;
}

export async function closeInspectionDefect(id, data) {
  const response = await api.post(
    `/quality/inspection/defect/close/${id}`,
    data,
  );

  return response.data;
}

export async function reopenInspectionDefect(id, data) {
  const response = await api.post(
    `/quality/inspection/defect/reopen/${id}`,
    data,
  );

  return response.data;
}

// ==========================================================================================
// Inspection Evidence
// ==========================================================================================
export async function loadInspectionEvidence(id, params = {}) {
  const response = await api.get(`/quality/inspection/evidence/list/${id}`, {
    params,
  });

  return response.data;
}

export async function saveInspectionEvidence(id, data) {
  const response = await api.post(
    `/quality/inspection/evidence/save/${id}`,
    data,
  );

  return response.data;
}

export async function loadInspectionEvidenceDetail(id) {
  const response = await api.get(`/quality/inspection/evidence/detail/${id}`);

  return response.data;
}

// ==========================================================================================
// Inspection Outcome
// ==========================================================================================
export async function saveInspectionWorkResult(id, data) {
  const response = await api.post(
    `/quality/inspection/work/result/${id}`,
    data,
  );

  return response.data;
}

export async function saveInspectionWorkDecision(id, data) {
  const response = await api.post(
    `/quality/inspection/work/decision/${id}`,
    data,
  );

  return response.data;
}

export async function approveInspectionWork(id, data) {
  const response = await api.post(
    `/quality/inspection/work/approve/${id}`,
    data,
  );

  return response.data;
}

export async function returnInspectionWork(id, data) {
  const response = await api.post(
    `/quality/inspection/work/return/${id}`,
    data,
  );

  return response.data;
}

export async function completeInspectionRequest(id, data) {
  const response = await api.post(
    `/quality/inspection/request/complete/${id}`,
    data,
  );

  return response.data;
}
