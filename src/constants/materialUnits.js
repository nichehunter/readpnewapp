export const MATERIAL_UNITS = [
  { value: "EA", label: "EA - Each" },
  { value: "PCS", label: "PCS - Pieces" },
  { value: "M", label: "M - Metre" },
  { value: "KM", label: "KM - Kilometre" },
  { value: "MM", label: "MM - Millimetre" },
  { value: "M2", label: "M² - Square Metre" },
  { value: "M3", label: "M³ - Cubic Metre" },
  { value: "KG", label: "KG - Kilogram" },
  { value: "G", label: "G - Gram" },
  { value: "TON", label: "TON - Tonne" },
  { value: "L", label: "L - Litre" },
  { value: "SET", label: "SET - Set" },
  { value: "LOT", label: "LOT - Lot" },
  { value: "PAIR", label: "PAIR - Pair" },
  { value: "ROLL", label: "ROLL - Roll" },
  { value: "COIL", label: "COIL - Coil" },
  { value: "DRUM", label: "DRUM - Drum" },
  { value: "BAG", label: "BAG - Bag" },
  { value: "BOX", label: "BOX - Box" },
  { value: "PACK", label: "PACK - Pack" },
  { value: "LENGTH", label: "LENGTH - Length" },
];

export const MATERIAL_UNIT_VALUES = new Set(
  MATERIAL_UNITS.map((item) => item.value),
);

const UNIT_ALIASES = {
  EACH: "EA",
  NO: "EA",
  NOS: "EA",
  NUMBER: "EA",
  NUMBERS: "EA",

  PC: "PCS",
  PIECE: "PCS",
  PIECES: "PCS",

  METRE: "M",
  METRES: "M",
  METER: "M",
  METERS: "M",

  KILOMETRE: "KM",
  KILOMETRES: "KM",
  KILOMETER: "KM",
  KILOMETERS: "KM",

  MILLIMETRE: "MM",
  MILLIMETER: "MM",

  "M²": "M2",
  SQM: "M2",
  "SQ M": "M2",
  "SQUARE METRE": "M2",
  "SQUARE METER": "M2",

  "M³": "M3",
  CBM: "M3",
  "CUBIC METRE": "M3",
  "CUBIC METER": "M3",

  KILOGRAM: "KG",
  KILOGRAMS: "KG",
  KGS: "KG",

  GRAM: "G",
  GRAMS: "G",

  TONNE: "TON",
  TONNES: "TON",
  TONS: "TON",
  MT: "TON",

  LITRE: "L",
  LITRES: "L",
  LITER: "L",
  LITERS: "L",
  LTR: "L",

  SETS: "SET",
  LOTS: "LOT",
  PAIRS: "PAIR",
  ROLLS: "ROLL",
  COILS: "COIL",
  DRUMS: "DRUM",
  BAGS: "BAG",
  BOXES: "BOX",
  PACKS: "PACK",
  LENGTHS: "LENGTH",
};

export const normalizeMaterialUnit = (value) => {
  const unit = String(value ?? "")
    .trim()
    .toUpperCase();

  return UNIT_ALIASES[unit] || unit;
};

export const isValidMaterialUnit = (value) => {
  return MATERIAL_UNIT_VALUES.has(normalizeMaterialUnit(value));
};
