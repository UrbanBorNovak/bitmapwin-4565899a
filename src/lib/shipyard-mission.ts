/** Mission & sensor package planning for BW-VESSEL-1. Research specification only: figures are user-entered, never datasheet claims. */
export const MISSION_PROFILES = {
  survey: { label: "Water-quality survey", note: "Transects sampling the water column along planned lines." },
  monitor: { label: "Station keeping monitor", note: "Holds a position and logs continuously; holding accuracy is unverified." },
  patrol: { label: "Protected-area patrol", note: "Observes and reports; detections still need human review." },
  mapping: { label: "Bathymetry & shoreline mapping", note: "Seabed and coastline capture; survey-grade accuracy needs calibration." },
} as const;
export const SENSORS = {
  ctd: { label: "CTD probe (conductivity, temperature, depth)", group: "water" },
  ph: { label: "pH / ORP probe", group: "water" },
  oxygen: { label: "Dissolved oxygen probe", group: "water" },
  turbidity: { label: "Turbidity / chlorophyll fluorometer", group: "water" },
  microplastic: { label: "Microplastic sampling net", group: "water" },
  sonar: { label: "Single-beam echo sounder", group: "seabed" },
  multibeam: { label: "Multibeam sonar", group: "seabed" },
  lidar: { label: "Lidar scanner", group: "perception" },
  camera: { label: "Camera array", group: "perception" },
  thermal: { label: "Thermal camera", group: "perception" },
  ais: { label: "AIS receiver", group: "perception" },
  weather: { label: "Weather station", group: "air" },
} as const;
export const UPLINKS = {
  lte: { label: "LTE / 5G modem", note: "Coastal coverage only." },
  radio: { label: "Long-range telemetry radio", note: "Line of sight to a shore station." },
  iridium: { label: "Iridium short-burst", note: "Global, very low bandwidth." },
  leo: { label: "LEO satellite broadband", note: "Global where licensed; power-hungry." },
} as const;
export type SensorId = keyof typeof SENSORS;
export type UplinkId = keyof typeof UPLINKS;
/** Each figure is null until the designer enters it from a real datasheet. */
export type Spec = { massKg: number | null; powerW: number | null; kbps: number | null };
export type MissionConfig = {
  profile: keyof typeof MISSION_PROFILES;
  sensors: Partial<Record<SensorId, Spec>>;
  uplinks: Partial<Record<UplinkId, Spec>>;
  payloadCapacityKg: number | null;
  logIntervalS: number;
};
export const DEFAULT_MISSION: MissionConfig = { profile: "survey", sensors: {}, uplinks: {}, payloadCapacityKg: null, logIntervalS: 60 };
const rec = (v: unknown): Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const pos = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null;
const spec = (v: unknown): Spec => { const s = rec(v); return { massKg: pos(s["massKg"], 1e6), powerW: pos(s["powerW"], 1e7), kbps: pos(s["kbps"], 1e7) }; };
function specs<K extends string>(v: unknown, allowed: Record<K, unknown>) {
  const out: Partial<Record<K, Spec>> = {};
  for (const [k, s] of Object.entries(rec(v))) if (Object.hasOwn(allowed, k)) out[k as K] = spec(s);
  return out;
}
export function normalizeMission(value: unknown): MissionConfig {
  const v = rec(value), interval = pos(v["logIntervalS"], 86400);
  return {
    profile: Object.hasOwn(MISSION_PROFILES, String(v["profile"])) ? v["profile"] as MissionConfig["profile"] : "survey",
    sensors: specs(v["sensors"], SENSORS), uplinks: specs(v["uplinks"], UPLINKS),
    payloadCapacityKg: pos(v["payloadCapacityKg"], 1e7),
    logIntervalS: interval !== null && interval >= 1 ? interval : 60,
  };
}
const sum = (list: Spec[], key: keyof Spec) => {
  const known = list.map((s) => s[key]).filter((x): x is number => x !== null);
  return { total: known.reduce((a, b) => a + b, 0), missing: list.length - known.length };
};
/** Totals cover only entered figures; `missing` counts the blanks so a partial total is never presented as complete. */
export function missionBudget(m: MissionConfig) {
  const sensors = Object.values(m.sensors) as Spec[], uplinks = Object.values(m.uplinks) as Spec[];
  const mass = sum([...sensors, ...uplinks], "massKg"), power = sum([...sensors, ...uplinks], "powerW");
  const data = sum(sensors, "kbps"), link = sum(uplinks, "kbps");
  const dailyMB = data.total * 86400 / 8 / 1000;
  return {
    massKg: mass.total, massMissing: mass.missing,
    powerW: power.total, powerMissing: power.missing,
    sensorKbps: data.total, sensorMissing: data.missing,
    uplinkKbps: link.total, uplinkMissing: link.missing,
    dailyMB,
    payloadMarginKg: m.payloadCapacityKg === null ? null : m.payloadCapacityKg - mass.total,
    linkFits: uplinks.length === 0 ? null : link.total >= data.total,
  };
}
