import api from "./api";

// ==========================================================================================
// Contract Location Views
// Views for Contract Location model
// ===========================================================================================
export async function loadContractLocations({ contractId } = {}) {
  const response = await api.get(
    `/contractor/contract/locations/${contractId}`,
  );
  return response.data;
}
// ==========================================================================================
// Contract Work Scope Views
// Views for Contract Work Scope model
// ===========================================================================================
export async function loadContractWorkScopes({ contractId, locationId } = {}) {
  const response = await api.get(
    `/contractor/contract/work-scope/${contractId}/${locationId}`,
  );
  return response.data;
}

// ==========================================================================================
// Contract Location Milestone Views
// Views for Contract Location Milestone model
// ===========================================================================================
export async function loadContractLocationMilestones({
  contractId,
  locationId,
}) {
  const response = await api.get(
    `/contractor/contract/location-milestones/${contractId}/${locationId}`,
  );

  return response.data;
}

// ==========================================================================================
// Contract Location Milestone Activity Views
// Views for Contract Location Milestone Activity model
// ===========================================================================================
export async function loadContractLocationMilestoneActivities({
  contractId,
  locationId,
  milestoneId,
}) {
  const response = await api.get(
    `/contractor/contract/location-milestone-activities/${contractId}/${locationId}/${milestoneId}`,
  );

  return response.data;
}
