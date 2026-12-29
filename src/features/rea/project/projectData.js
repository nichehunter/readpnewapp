export const projectDashboardData = {
  summary: {
    total_projects: 124,
    active_projects: 86,
    under_implementation: 15,
    completed_projects: 18,
    delayed_projects: 5,
  },

  lifecycle_stages: [
    { name: "Project Initiation", value: 12, color: "#16a34a" },
    { name: "Planning & GIS", value: 18, color: "#3b82f6" },
    { name: "Funding Approval", value: 14, color: "#facc15" },
    { name: "Implementation", value: 56, color: "#f97316" },
    { name: "Inspection & Closure", value: 24, color: "#8b5cf6" },
  ],

  budget: {
    approved: 428600000000,
    committed: 312750000000,
    disbursed: 198400000000,
    remaining: 114350000000,
    change_percentage: 12.4,
    trend: [
      { month: "Jan", amount: 250 },
      { month: "Feb", amount: 280 },
      { month: "Mar", amount: 310 },
      { month: "Apr", amount: 295 },
      { month: "May", amount: 350 },
      { month: "Jun", amount: 330 },
      { month: "Jul", amount: 390 },
      { month: "Aug", amount: 428.6 },
    ],
  },

  regions: [
    { name: "Kilimanjaro", projects: 14 },
    { name: "Mbeya", projects: 12 },
    { name: "Morogoro", projects: 10 },
    { name: "Kigoma", projects: 9 },
    { name: "Ruvuma", projects: 8 },
    { name: "Other Regions", projects: 71 },
  ],

  progress: {
    overall: 68,
    planned: 100,
    in_progress: 68,
    completed: 32,
  },

  project_status: [
    { name: "On Track", count: 86, color: "#16a34a" },
    { name: "At Risk", count: 15, color: "#f59e0b" },
    { name: "Delayed", count: 5, color: "#ef4444" },
    { name: "On Hold", count: 3, color: "#64748b" },
  ],

  recent_projects: [
    {
      id: "1",
      code: "REA-PRJ-0142",
      name: "Mwanga Rural Electrification",
      region: "Kilimanjaro",
      budget: 12800000000,
      progress: 85,
      status: "In Progress",
    },
    {
      id: "2",
      code: "REA-PRJ-0139",
      name: "Songea Distribution Upgrade",
      region: "Ruvuma",
      budget: 18500000000,
      progress: 72,
      status: "In Progress",
    },
    {
      id: "3",
      code: "REA-PRJ-0136",
      name: "Mbeya Phase II Electrification",
      region: "Mbeya",
      budget: 24000000000,
      progress: 100,
      status: "Completed",
    },
    {
      id: "4",
      code: "REA-PRJ-0134",
      name: "Kigoma Rural Electrification",
      region: "Kigoma",
      budget: 20750000000,
      progress: 60,
      status: "In Progress",
    },
    {
      id: "5",
      code: "REA-PRJ-0131",
      name: "Morogoro Grid Extension",
      region: "Morogoro",
      budget: 15600000000,
      progress: 48,
      status: "At Risk",
    },
  ],

  alerts: [
    {
      id: 1,
      type: "error",
      message: "5 projects are behind the planned timeline.",
    },
    {
      id: 2,
      type: "warning",
      message: "12 projects are awaiting inspection approval.",
    },
    {
      id: 3,
      type: "info",
      message: "3 projects require additional funding.",
    },
    {
      id: 4,
      type: "default",
      message: "8 contracts are nearing completion.",
    },
  ],
};
