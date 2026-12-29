import api from "./api";

// ==========================================================================================
// Work Survey Views
// Views for Work Survey model
// ===========================================================================================

export async function loadWorkSurvey({
  limit,
  offset,
  contractId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }

  if (contractId !== null && contractId !== undefined)
    params.append("contract__id", contractId);
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(`/execution/survey/list?${params.toString()}`);
  return response.data;
}

export async function loadWorkSurveyAll() {
  const response = await api.get(`/execution/survey/all`);
  return response.data;
}

export async function createWorkSurvey(data) {
  const response = await api.post("/execution/survey/create", data);
  return response.data;
}

export async function updateWorkSurvey(id, data) {
  const response = await api.patch(`/execution/survey/detail/${id}`, data);
  return response.data;
}

export async function loadWorkSurveyDetail(id) {
  const response = await api.get(`/execution/survey/detail/${id}`);
  return response.data;
}

export async function loadWorkSurveyShort(id) {
  const response = await api.get(`/execution/survey/short/${id}`);
  return response.data;
}

export async function loadWorkSurveyVersion({
  limit,
  offset,
  surveyId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }

  if (surveyId !== null && surveyId !== undefined)
    params.append("survey__id", surveyId);
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(
    `/execution/survey-version/list?${params.toString()}`,
  );

  return response.data;
}

export async function loadWorkSurveyVersionData(id) {
  const response = await api.get(`/execution/survey-version/data/${id}`);
  return response.data;
}

export async function createWorkSurveyVersion(data) {
  const response = await api.post("/execution/survey-version/create", data);
  return response.data;
}

export async function updateWorkSurveyVersion(id, data) {
  const response = await api.patch(
    `/execution/survey-version/update/${id}`,
    data,
  );

  return response.data;
}

export const approveWorkSurveyVersion = async (id) => {
  const response = await api.post(`/execution/survey-version/approve/${id}`);

  return response.data;
};

export const rejectWorkSurveyVersion = async (id, data) => {
  const response = await api.post(
    `/execution/survey-version/reject/${id}`,
    data,
  );

  return response.data;
};

// ==========================================================================================
// Implementation Schedule Views
// Views for Implementation Schedule model
// ===========================================================================================

export async function ScheduleScope({
  contractId,
  locationId,
  excludeScheduleId,
} = {}) {
  const params = new URLSearchParams();

  if (locationId !== null && locationId !== undefined) {
    params.append("location_id", locationId);
  }

  if (excludeScheduleId !== null && excludeScheduleId !== undefined) {
    params.append("exclude_schedule_id", excludeScheduleId);
  }

  const response = await api.get(
    `/execution/schedule/scope/${contractId}?${params.toString()}`,
  );

  return response.data;
}

export async function loadSchedules({
  limit,
  offset,
  contractId,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (limit !== null && limit !== undefined) params.append("limit", limit);
  if (offset !== null && offset !== undefined) {
    params.append("offset", offset);
  }

  if (contractId !== null && contractId !== undefined)
    params.append("contract__id", contractId);
  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);
  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(
    `/execution/schedule/list?${params.toString()}`,
  );

  return response.data;
}

export async function loadScheduleData(id) {
  const response = await api.get(`/execution/schedule/data/${id}`);
  return response.data;
}

export async function createSchedule(data) {
  const response = await api.post("/execution/schedule/create", data);
  return response.data;
}

export async function updateSchedule(id, data) {
  const response = await api.patch(`/execution/schedule/update/${id}`, data);
  return response.data;
}

export const approveSchedule = async (id) => {
  const response = await api.post(`/execution/schedule/approve/${id}`);

  return response.data;
};

export const rejectSchedule = async (id, data) => {
  const response = await api.post(`/execution/schedule/reject/${id}`, data);

  return response.data;
};

// ==========================================================================================
// Material Views
// Views for Material model
// ===========================================================================================

export async function loadMaterials({
  contractId,
  limit,
  offset,
  ordering,
  search,
} = {}) {
  const params = new URLSearchParams();

  if (contractId !== null && contractId !== undefined)
    params.append("contract__id", contractId);

  if (limit !== null && limit !== undefined) params.append("limit", limit);

  if (offset !== null && offset !== undefined) params.append("offset", offset);

  if (ordering !== null && ordering !== undefined)
    params.append("ordering", ordering);

  if (search !== null && search !== undefined) params.append("search", search);

  const response = await api.get(
    `/execution/material/list?${params.toString()}`,
  );

  return response.data;
}

export async function createMaterial(data) {
  const response = await api.post("/execution/material/create", data);

  return response.data;
}

export async function updateMaterial(id, data) {
  const response = await api.patch(`/execution/material/update/${id}`, data);

  return response.data;
}

export async function approveMaterial(id) {
  const response = await api.post(`/execution/material/approve/${id}`);

  return response.data;
}

export async function rejectMaterial(id, data) {
  const response = await api.post(`/execution/material/reject/${id}`, data);

  return response.data;
}

export async function loadMaterialAll({ contractId } = {}) {
  const response = await api.get(`/execution/material/all/${contractId}`);

  return response.data;
}

// ==========================================================================================
// Material Purchase Views
// Views for Material Purchase model
// ===========================================================================================

export async function loadMaterialPurchases({
  contractId,
  limit,
  offset,
  ordering,
  search,
  status,
} = {}) {
  const params = {
    limit,
    offset,
    ordering,
    search,
    status,
  };

  const response = await api.get(
    `/execution/material-delivery/${contractId}/purchase/list`,
    { params },
  );

  return response.data;
}

export async function loadMaterialPurchaseDetail(contractId, id) {
  const response = await api.get(
    `/execution/material-delivery/${contractId}/purchase/detail/${id}`,
  );

  return response.data;
}

export async function createMaterialPurchase(contractId, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/purchase/create`,
    data,
  );

  return response.data;
}

export const updateMaterialPurchase = async (contractId, purchaseId, data) => {
  const response = await api.post(
    `/execution/material-purchases/${contractId}/${purchaseId}/update`,
    data,
  );

  return response.data;
};

export async function cancelMaterialPurchase(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/purchase/cancel/${id}`,
    data,
  );

  return response.data;
}

// ==========================================================================================
// Material FAT Views
// Views for Factory Acceptance Test model
// ===========================================================================================

export async function loadMaterialFATs({
  contractId,
  limit,
  offset,
  ordering,
  search,
  status,
  result,
} = {}) {
  const params = {
    limit,
    offset,
    ordering,
    search,
    status,
    result,
  };

  const response = await api.get(
    `/execution/material-delivery/${contractId}/fat/list`,
    { params },
  );

  return response.data;
}

export async function loadMaterialFATDetail(contractId, id) {
  const response = await api.get(
    `/execution/material-delivery/${contractId}/fat/detail/${id}`,
  );

  return response.data;
}

export async function createMaterialFAT(contractId, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/create`,
    data,
  );

  return response.data;
}

export async function scheduleMaterialFAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/schedule/${id}`,
    data,
  );

  return response.data;
}

export async function startMaterialFAT(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/start/${id}`,
    data,
  );

  return response.data;
}

export async function completeMaterialFAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/complete/${id}`,
    data,
  );

  return response.data;
}

export async function approveMaterialFAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/approve/${id}`,
    data,
  );

  return response.data;
}

export async function rejectMaterialFAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/reject/${id}`,
    data,
  );

  return response.data;
}

export async function cancelMaterialFAT(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/cancel/${id}`,
    data,
  );

  return response.data;
}

export async function uploadMaterialFATEvidence(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/fat/evidence/${id}`,
    data,
  );

  return response.data;
}

// ==========================================================================================
// Material Delivery Views
// Views for Material Delivery Batch model
// ===========================================================================================

export async function loadMaterialDeliveries({
  contractId,
  limit,
  offset,
  ordering,
  search,
  status,
} = {}) {
  const params = {
    limit,
    offset,
    ordering,
    search,
    status,
  };

  const response = await api.get(
    `/execution/material-delivery/${contractId}/delivery/list`,
    { params },
  );

  return response.data;
}

export async function loadMaterialDeliveryDetail(contractId, id) {
  const response = await api.get(
    `/execution/material-delivery/${contractId}/delivery/detail/${id}`,
  );

  return response.data;
}

export async function createMaterialDelivery(contractId, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/delivery/create`,
    data,
  );

  return response.data;
}

export async function submitMaterialDelivery(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/delivery/submit/${id}`,
    data,
  );

  return response.data;
}

export async function cancelMaterialDelivery(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/delivery/cancel/${id}`,
    data,
  );

  return response.data;
}

export async function requestMaterialSAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/delivery/request-sat/${id}`,
    data,
  );

  return response.data;
}

// ==========================================================================================
// Material SAT Views
// Views for Site Acceptance Test model
// ===========================================================================================

export async function loadMaterialSATs({
  contractId,
  limit,
  offset,
  ordering,
  search,
  status,
  result,
} = {}) {
  const params = {
    limit,
    offset,
    ordering,
    search,
    status,
    result,
  };

  const response = await api.get(
    `/execution/material-delivery/${contractId}/sat/list`,
    { params },
  );

  return response.data;
}

export async function loadMaterialSATDetail(contractId, id) {
  const response = await api.get(
    `/execution/material-delivery/${contractId}/sat/detail/${id}`,
  );

  return response.data;
}

export async function scheduleMaterialSAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/sat/schedule/${id}`,
    data,
  );

  return response.data;
}

export async function startMaterialSAT(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/sat/start/${id}`,
    data,
  );

  return response.data;
}

export async function completeMaterialSAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/sat/complete/${id}`,
    data,
  );

  return response.data;
}

export async function approveMaterialSAT(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/sat/approve/${id}`,
    data,
  );

  return response.data;
}

export async function rejectMaterialSAT(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/sat/reject/${id}`,
    data,
  );

  return response.data;
}

export async function cancelMaterialSAT(contractId, id, data = {}) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/sat/cancel/${id}`,
    data,
  );

  return response.data;
}

export async function uploadMaterialSATEvidence(contractId, id, data) {
  const response = await api.post(
    `/execution/material-delivery/${contractId}/sat/evidence/${id}`,
    data,
  );

  return response.data;
}

// ==========================================================================================
// Material Stock Views
// Views for Material Stock and Availability
// ===========================================================================================

export async function loadMaterialStock({
  contractId,
  limit,
  offset,
  ordering,
  search,
} = {}) {
  const params = {
    limit,
    offset,
    ordering,
    search,
  };

  const response = await api.get(
    `/execution/material-delivery/${contractId}/stock/list`,
    { params },
  );

  return response.data;
}

export async function loadMaterialStockDetail(contractId, id) {
  const response = await api.get(
    `/execution/material-delivery/${contractId}/stock/detail/${id}`,
  );

  return response.data;
}

// ==========================================================================================
// Material Test Evidence Views
// Views for FAT and SAT Evidence
// ===========================================================================================

export async function loadMaterialTestEvidenceDetail(contractId, id) {
  const response = await api.get(
    `/execution/material-delivery/${contractId}/evidence/detail/${id}`,
  );

  return response.data;
}

// ==========================================================================================
// Pole Line Views
// Views for Pole Line model
// ===========================================================================================

export async function loadPoleLineDetail(id) {
  const response = await api.get(`/execution/pole-line/detail/${id}`);

  return response.data;
}

export async function loadPoleLineBoundary(contractId) {
  const response = await api.get(`/execution/pole-line/boundary/${contractId}`);

  return response.data;
}

export async function createPoleLine(data) {
  const response = await api.post("/execution/pole-line/create", data);

  return response.data;
}

export async function updatePoleLine(id, data) {
  const response = await api.patch(`/execution/pole-line/update/${id}`, data);

  return response.data;
}

export async function submitPoleLine(id) {
  const response = await api.post(`/execution/pole-line/submit/${id}`);

  return response.data;
}

export async function approvePoleLine(id, data = {}) {
  const response = await api.post(`/execution/pole-line/approve/${id}`, data);

  return response.data;
}

export async function rejectPoleLine(id, data) {
  const response = await api.post(`/execution/pole-line/reject/${id}`, data);

  return response.data;
}

export async function loadPoleLines({
  contractId,
  limit,
  offset,
  ordering,
  search,
  status,
  phaseType,
  lineType,
  voltageType,
} = {}) {
  const params = {
    contract__id: contractId,
    limit,
    offset,
    ordering,
    search,
    status,
    phase_type: phaseType,
    line_type: lineType,
    voltage_type: voltageType,
  };

  const response = await api.get("/execution/pole-line/list", { params });

  return response.data;
}

export async function createPoleLineItems(data) {
  const response = await api.post("/execution/pole-line/pole/create", data);

  return response.data;
}

export async function updatePoleLineItems(data) {
  const response = await api.patch("/execution/pole-line/pole/update", data);

  return response.data;
}

export async function loadPoleLineItems(lineId) {
  const response = await api.get(`/execution/pole-line/pole/list/${lineId}`);

  return response.data;
}

export async function loadPoleLineItemOptions() {
  const response = await api.get("/execution/pole-line/pole/options");

  return response.data;
}

export async function loadAvailablePoles({ contractId, locationId } = {}) {
  const response = await api.get(
    `/execution/pole/available/${contractId}/${locationId}`,
  );

  return response.data;
}

export async function loadAvailablePoleLines({
  contractId,
  locationId,
  voltageType,
  phaseType,
  lineType,
  search,
} = {}) {
  const params = {
    contract_id: contractId,
    location_id: locationId,
    voltage_type: voltageType,
    phase_type: phaseType,
    line_type: lineType,
    search,
  };

  const response = await api.get("/execution/pole-line/available", { params });

  return response.data;
}

// ==========================================================================================
// Progress Views
// Views for Progress model
// ===========================================================================================

export async function createWorkProgress(data) {
  const response = await api.post("/execution/work-progress/create", data);

  return response.data;
}

export async function updateWorkProgress(id, data) {
  const response = await api.patch(
    `/execution/work-progress/update/${id}`,
    data,
  );

  return response.data;
}

export async function loadWorkProgress({
  contractId,
  locationId,
  boqRowId,
  milestoneId,
  activityId,
  limit,
  offset,
  ordering,
  search,
  progressType,
  workDate,
  status,
} = {}) {
  const params = {
    contract__id: contractId,
    location__id: locationId,
    boq_row__id: boqRowId,
    location_milestone__id: milestoneId,
    location_activity__id: activityId,
    limit,
    offset,
    ordering,
    search,
    progress_type: progressType,
    work_date: workDate,
    status,
  };

  const response = await api.get("/execution/work-progress/list", { params });

  return response.data;
}

export async function loadWorkProgressDetail(id) {
  const response = await api.get(`/execution/work-progress/detail/${id}`);

  return response.data;
}

export async function loadWorkEvidenceDetail(id) {
  const response = await api.get(
    `/execution/work-progress/evidence/detail/${id}`,
  );

  return response.data;
}

export async function addWorkProgressItems(id, data) {
  const response = await api.post(
    `/execution/work-progress/items/add/${id}`,
    data,
  );

  return response.data;
}

export async function addWorkProgressEvidence(id, data) {
  const response = await api.post(
    `/execution/work-progress/evidence/add/${id}`,
    data,
  );

  return response.data;
}

export async function deleteWorkProgressEvidence(id) {
  const response = await api.delete(
    `/execution/work-progress/evidence/delete/${id}`,
  );

  return response.data;
}

// ==========================================================================================
// Inspection Views
// Views for Inspection model
// ===========================================================================================

export async function createInspectionRequest(data) {
  const response = await api.post("/execution/inspection/request/create", data);

  return response.data;
}

export async function updateInspectionRequest(id, data) {
  const response = await api.post(
    `/execution/inspection/request/update/${id}`,
    data,
  );

  return response.data;
}

export async function resubmitInspectionRequest(id, data = {}) {
  const response = await api.post(
    `/execution/inspection/request/resubmit/${id}`,
    data,
  );

  return response.data;
}

export async function loadInspectionRequests({
  contractId,
  limit,
  offset,
  ordering,
  search,
  preferredDate,
  scheduledDate,
  status,
} = {}) {
  const params = {
    contract__id: contractId,
    limit,
    offset,
    ordering,
    search,
    preferred_date: preferredDate,
    scheduled_date: scheduledDate,
    status,
  };

  const response = await api.get("/execution/inspection/request/list", {
    params,
  });

  return response.data;
}

export async function loadInspectionRequestDetail(id) {
  const response = await api.get(`/execution/inspection/request/detail/${id}`);

  return response.data;
}

export async function loadInspectionEligableWorkProgress({
  contractId,
  locationId,
  boqRowId,
  milestoneId,
  activityId,
  limit,
  offset,
  ordering,
  search,
  progressType,
  workDate,
  status,
} = {}) {
  const params = {
    location__id: locationId,
    boq_row__id: boqRowId,
    location_milestone__id: milestoneId,
    location_activity__id: activityId,
    limit,
    offset,
    ordering,
    search,
    progress_type: progressType,
    work_date: workDate,
    status,
  };

  const response = await api.get(
    `/execution/inspection/work/all/${contractId}`,
    {
      params,
    },
  );

  return response.data;
}

export async function loadInspectionWorkItems(
  id,
  {
    limit,
    offset,
    ordering,
    search,
    installedDate,
    connectionDate,
    connectionType,
    status,
    poleId,
    lineId,
    poleSizeId,
    equipmentTypeId,
    capacityKva,
    isActive,
  } = {},
) {
  const params = {
    limit,
    offset,
    ordering,
    search,
    installed_at: installedDate,
    date: connectionDate,
    connection_type: connectionType,
    status,
    pole__id: poleId,
    pole__line__id: lineId,
    line__id: lineId,
    pole__pole_size__id: poleSizeId,
    equipment_type__id: equipmentTypeId,
    capacity_kva: capacityKva,
    is_active: isActive,
  };

  const response = await api.get(
    `/execution/inspection/item/work-items/${id}`,
    { params },
  );

  return response.data;
}

export async function loadCMInspectionRequests({
  contractId,
  limit,
  offset,
  ordering,
  search,
  status,
  preferredDate,
  scheduledDate,
  requestedFrom,
  requestedTo,
  scheduledFrom,
  scheduledTo,
  requestedById,
} = {}) {
  const params = {
    contract__id: contractId,
    limit,
    offset,
    ordering,
    search,
    status,
    preferred_date: preferredDate,
    scheduled_date: scheduledDate,
    requested_from: requestedFrom,
    requested_to: requestedTo,
    scheduled_from: scheduledFrom,
    scheduled_to: scheduledTo,
    requested_by__id: requestedById,
  };

  const response = await api.get("/execution/inspection/cm/list", { params });

  return response.data;
}

export async function loadCMInspectionSummary() {
  const response = await api.get("/execution/inspection/cm/summary");

  return response.data;
}

export async function acceptInspectionRequest(id, data) {
  const response = await api.post(
    `/execution/inspection/request/accept/${id}`,
    data,
  );

  return response.data;
}

export async function returnInspectionRequest(id, data) {
  const response = await api.post(
    `/execution/inspection/request/return/${id}`,
    data,
  );

  return response.data;
}

export async function rescheduleInspectionRequest(id, data) {
  const response = await api.post(
    `/execution/inspection/request/reschedule/${id}`,
    data,
  );

  return response.data;
}

export async function startInspectionRequest(id, data = {}) {
  const response = await api.post(
    `/execution/inspection/request/start/${id}`,
    data,
  );

  return response.data;
}
