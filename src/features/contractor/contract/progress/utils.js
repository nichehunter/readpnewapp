import {
  BarChartOutlined,
  NodeIndexOutlined,
  ThunderboltOutlined,
  ApartmentOutlined,
  ToolOutlined,
  TeamOutlined,
} from "@ant-design/icons";

export const PROGRESS_TYPES = {
  quantity: {
    label: "Quantity Only",
    description: "Record completed quantity.",
    icon: BarChartOutlined,
    color: "#64748b",
  },
  pole: {
    label: "Pole Erection",
    description: "Record installed scheduled poles.",
    icon: NodeIndexOutlined,
    color: "#6aa32f",
  },
  transformer: {
    label: "Transformer Installation",
    description: "Register installed transformers.",
    icon: ThunderboltOutlined,
    color: "#d97706",
  },
  line: {
    label: "Line Installation",
    description: "Record installed line lengths.",
    icon: ApartmentOutlined,
    color: "#0891b2",
  },
  equipment: {
    label: "Equipment Installation",
    description: "Register installed equipment.",
    icon: ToolOutlined,
    color: "#7c3aed",
  },
  beneficiary: {
    label: "Customer Connection",
    description: "Register connected beneficiaries.",
    icon: TeamOutlined,
    color: "#2563eb",
  },
};

export const calculateCompletedQuantity = (type, items) => {
  if (type === "line") {
    return (
      items.reduce(
        (total, item) =>
          total + Math.round(Number(item.installed_length || 0) * 1000),
        0,
      ) / 1000
    );
  }

  return items.length;
};

export const formatQuantity = (value) =>
  Number(value || 0).toLocaleString("en-US", {
    maximumFractionDigits: 3,
  });

export const createItemKey = () => crypto.randomUUID();

export const createPoint = (longitude, latitude) => {
  if (
    longitude === null ||
    longitude === undefined ||
    longitude === "" ||
    latitude === null ||
    latitude === undefined ||
    latitude === ""
  ) {
    return null;
  }

  const lng = Number(longitude);
  const lat = Number(latitude);

  if (
    !Number.isFinite(lng) ||
    !Number.isFinite(lat) ||
    lng < -180 ||
    lng > 180 ||
    lat < -90 ||
    lat > 90
  ) {
    throw new Error("Invalid geographic coordinates.");
  }

  return {
    type: "Point",
    coordinates: [lng, lat],
  };
};

export const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.split(",")[1]);
    };

    reader.onerror = () =>
      reject(new Error("Unable to read the selected file."));

    reader.readAsDataURL(file);
  });

export const getErrorMessage = (error, fallback = "Something went wrong.") => {
  const data = error?.response?.data;

  if (typeof data === "string") return data;

  if (typeof data?.message === "string") {
    return data.message;
  }

  if (typeof data?.detail === "string") {
    return data.detail;
  }

  const flatten = (value, path = "") => {
    if (Array.isArray(value)) {
      return value.flatMap((item, index) =>
        flatten(
          item,
          typeof item === "object" ? `${path}[${index + 1}]` : path,
        ),
      );
    }

    if (value && typeof value === "object") {
      return Object.entries(value).flatMap(([key, item]) =>
        flatten(item, path ? `${path}.${key}` : key),
      );
    }

    return [path ? `${path.replaceAll("_", " ")}: ${value}` : String(value)];
  };

  if (data && typeof data === "object") {
    const messages = flatten(data);

    if (messages.length) {
      return messages.join("\n");
    }
  }

  return error?.message || fallback;
};
