export const planningDashboardData = {
  project: {
    id: "REA-2025-0018",
    name: "Kijana Solar Mini-Grid Project",
    region: "Dodoma",
    district: "Kondoa",
    category: "Off-Grid Electrification",
  },

  scenarios: [
    {
      id: "scenario-001",
      code: "S1",
      name: "Selected Baseline",
      method: "manual",
      status: "approved",
      is_baseline: true,
      version: "1.2",
      capacity_kw: 250,
      target_households: 1200,
      estimated_cost: 2000000000,
      lcoe: 618,
      mv_length_km: 1.8,
      lv_length_km: 6.2,
      generation_mwh_year: 438,
      battery_capacity_kwh: 540,
      settlements: 3,
    },
    {
      id: "scenario-002",
      code: "S2",
      name: "Optimised",
      method: "automatic",
      status: "draft",
      is_baseline: false,
      version: "1.0",
      capacity_kw: 200,
      target_households: 1000,
      estimated_cost: 1720000000,
      lcoe: 645,
      mv_length_km: 1.5,
      lv_length_km: 5.5,
      generation_mwh_year: 350,
      battery_capacity_kwh: 420,
      settlements: 2,
    },
    {
      id: "scenario-003",
      code: "S3",
      name: "Expanded",
      method: "manual",
      status: "draft",
      is_baseline: false,
      version: "1.0",
      capacity_kw: 300,
      target_households: 1500,
      estimated_cost: 2350000000,
      lcoe: 625,
      mv_length_km: 2.4,
      lv_length_km: 8.1,
      generation_mwh_year: 520,
      battery_capacity_kwh: 650,
      settlements: 4,
    },
  ],

  planning_progress: {
    percent: 85,
    activities: [
      {
        key: "demand",
        name: "Demand Assessment",
        completed: true,
      },
      {
        key: "survey",
        name: "Site Selection & Survey",
        completed: true,
      },
      {
        key: "network",
        name: "Network Design",
        completed: true,
      },
      {
        key: "sizing",
        name: "System Sizing",
        completed: true,
      },
      {
        key: "gis",
        name: "GIS Mapping",
        completed: false,
      },
      {
        key: "approval",
        name: "Planning Approval",
        completed: false,
      },
    ],
  },

  electricity_demand: [
    { name: "Households", demand: 960 },
    { name: "Institutions", demand: 120 },
    { name: "Businesses", demand: 180 },
    { name: "Productive Use", demand: 340 },
  ],

  // Example map features around a demonstration area.
  // Replace with actual GeoJSON from GeoDjango.
  gis: {
    center: [-4.9, 35.78],
    zoom: 12,

    project_boundary: {
      type: "Feature",
      properties: { name: "Project Boundary" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [35.73, -4.86],
            [35.8, -4.84],
            [35.85, -4.88],
            [35.84, -4.94],
            [35.78, -4.97],
            [35.72, -4.93],
            [35.73, -4.86],
          ],
        ],
      },
    },

    settlements: [
      {
        id: 1,
        name: "Kijana",
        latitude: -4.9,
        longitude: 35.78,
        households: 740,
      },
      {
        id: 2,
        name: "Mbalizi",
        latitude: -4.94,
        longitude: 35.76,
        households: 260,
      },
      {
        id: 3,
        name: "Nyanjari",
        latitude: -4.87,
        longitude: 35.82,
        households: 200,
      },
    ],

    power_site: {
      name: "Proposed Mini-Grid Site",
      latitude: -4.902,
      longitude: 35.784,
    },

    mv_lines: [
      [
        [-4.902, 35.784],
        [-4.915, 35.775],
        [-4.94, 35.76],
      ],
    ],

    lv_lines: [
      [
        [-4.902, 35.784],
        [-4.89, 35.797],
        [-4.87, 35.82],
      ],
      [
        [-4.902, 35.784],
        [-4.9, 35.76],
        [-4.92, 35.74],
      ],
    ],
  },

  outputs: [
    {
      key: "system",
      label: "System Design",
      value: "250 kW Solar PV + 540 kWh Battery",
    },
    {
      key: "network",
      label: "Distribution Network",
      value: "8.0 km (MV: 1.8 km, LV: 6.2 km)",
    },
    {
      key: "area",
      label: "Service Area",
      value: "3 settlements (Kijana, Mbalizi, Nyanjari)",
    },
  ],

  documents: [
    { id: 1, name: "Feasibility Study", url: null },
    { id: 2, name: "Network Design", url: null },
    { id: 3, name: "GIS Layers", url: null },
  ],
};
