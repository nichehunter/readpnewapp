export const projectSummaryData = {
  project: {
    id: "REA-2025-0018",
    code: "REA-2025-0018",
    name: "Kijana Solar Mini-Grid Project",
    description:
      "Design, supply and installation of a 250 kW solar mini-grid to provide reliable electricity to Kijana village.",
    status: "In Execution",
    category: "Off-Grid Electrification",
    region: "Dodoma",
    district: "Kondoa",
    start_date: "2025-01-15",
    end_date: "2025-12-30",
    duration_days: 350,
    implementing_agency: "Rural Energy Agency (REA)",
    contractor: "SunPower Tanzania Ltd",
    beneficiaries: 6000,
  },

  metrics: {
    overall_progress: 62,
    completed_activities: 14,
    total_activities: 24,
    disbursed_amount: 1260000000,
    total_budget: 2000000000,
    target_households: 1200,
    connected_households: 740,
    installed_capacity: 250,
    capacity_unit: "kW",
  },

  phases: [
    { name: "Planning & Design", progress: 100 },
    { name: "Procurement", progress: 85 },
    { name: "Execution & Installation", progress: 48 },
    { name: "Testing & Commissioning", progress: 20 },
    { name: "Handover & Closure", progress: 0 },
  ],

  budget: [
    {
      name: "Disbursed",
      value: 1260000000,
      color: "#399d35",
    },
    {
      name: "Committed",
      value: 420000000,
      color: "#b6dfa0",
    },
    {
      name: "Balance",
      value: 320000000,
      color: "#dce2e8",
    },
  ],

  recent_activities: [
    {
      id: 1,
      date: "2025-06-20",
      activity: "Solar PV installation (Phase 1 - 100 kW)",
      status: "completed",
    },
    {
      id: 2,
      date: "2025-06-15",
      activity: "Distribution network construction (8 km)",
      status: "in_progress",
    },
    {
      id: 3,
      date: "2025-06-05",
      activity: "Delivery of solar equipment to site",
      status: "completed",
    },
    {
      id: 4,
      date: "2025-05-28",
      activity: "Site preparation and civil works",
      status: "in_progress",
    },
  ],
};
