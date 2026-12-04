/** Client-only research specification. No live hardware control or supplier quotes. */
import { moduleHardware, type FleetModules } from "./shipyard-modules";
export const PROPULSION = {
  shaft: { label: "Twin shafts + rudders", note: "Conventional electric shaft drive; shaft seals, alignment and rudder sizing need engineering." },
  pods: { label: "Twin electric pods", note: "Differential thrust; steering actuators require separate engineering." },
  waterjets: { label: "Twin waterjets", note: "Intakes, pump curves and debris protection need validation." },
  nozzles: { label: "Ducted electric thrusters", note: "Protected propellers; thrust and acoustic performance unverified." },
  solar: { label: "Solar-assisted electric pods", note: "Solar supplements the battery; continuous endurance is not guaranteed." },
} as const;
export const AUTONOMY = {
  waypoint: { label: "Supervised waypoint navigation", note: "GNSS / IMU autopilot with remote operator and emergency stop." },
  perception: { label: "Edge AI perception research", note: "Adds cameras, lidar and edge compute for obstacle detection experiments." },
  cooperative: { label: "Cooperative survey research", note: "Adds communications for coordinated missions; collision rules still require validation." },
} as const;
export const PRINT_MATERIALS = {
  asa: { label: "ASA", density: 1070 },
  petg: { label: "PETG", density: 1270 },
  petgcf: { label: "PETG-CF", density: 1300 },
} as const;
export type UsvConfig = {
  propulsion: keyof typeof PROPULSION;
  autonomy: keyof typeof AUTONOMY;
  material: keyof typeof PRINT_MATERIALS;
  wallMm: number; allowancePct: number; throughputKgH: number;
  materialUsdKg: number | null; machineUsdH: number | null;
  batteryKwh: number; motorKw: number; dutyPct: number; hotelW: number;
  prices: Record<string, number>;
};
export const DEFAULT_USV_CONFIG: UsvConfig = {
  propulsion: "pods", autonomy: "waypoint", material: "asa", wallMm: 6,
  allowancePct: 20, throughputKgH: 0.15, materialUsdKg: null, machineUsdH: null,
  batteryKwh: 5, motorKw: 2, dutyPct: 40, hotelW: 50, prices: {},
};
const record = (v: unknown): Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const numeric = (v: unknown, fallback: number, low: number, high: number) => typeof v === "number" && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : fallback;
const price = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, 1e9) : null;
export function normalizeUsvConfig(value: unknown): UsvConfig {
  const v = record(value), d = DEFAULT_USV_CONFIG;
  const prices: Record<string, number> = {};
  for (const [key, val] of Object.entries(record(v["prices"]))) {
    const p = price(val);
    if (/^[a-z-]{1,40}$/.test(key) && p !== null) prices[key] = p;
  }
  return {
    propulsion: Object.hasOwn(PROPULSION, String(v["propulsion"])) ? v["propulsion"] as UsvConfig["propulsion"] : d.propulsion,
    autonomy: Object.hasOwn(AUTONOMY, String(v["autonomy"])) ? v["autonomy"] as UsvConfig["autonomy"] : d.autonomy,
    material: Object.hasOwn(PRINT_MATERIALS, String(v["material"])) ? v["material"] as UsvConfig["material"] : d.material,
    wallMm: numeric(v["wallMm"], d.wallMm, 1, 50),
    allowancePct: numeric(v["allowancePct"], d.allowancePct, 0, 100),
    throughputKgH: numeric(v["throughputKgH"], d.throughputKgH, 0.01, 100),
    materialUsdKg: price(v["materialUsdKg"]), machineUsdH: price(v["machineUsdH"]),
    batteryKwh: numeric(v["batteryKwh"], d.batteryKwh, 0.1, 10000),
    motorKw: numeric(v["motorKw"], d.motorKw, 0.1, 10000),
    dutyPct: numeric(v["dutyPct"], d.dutyPct, 1, 100),
    hotelW: numeric(v["hotelW"], d.hotelW, 0, 100000), prices,
  };
}
/** Older blueprints retain their role-appropriate visual propulsion without inventing hardware ratings. */
export function systemsForHull(hull: { type?: string; usv?: UsvConfig }) {
  return normalizeUsvConfig(hull.usv ?? { propulsion: hull.type === "usv" ? "pods" : hull.type === "pwc" ? "waterjets" : "shaft" });
}
export function usvHardware(c: UsvConfig, modules?: FleetModules) {
  const rows = [
    { id: `motor-${c.propulsion}`, label: PROPULSION[c.propulsion].label, section: "stern", qty: 2 },
    { id: "esc", label: "Motor controller", section: "stern", qty: 2 },
    { id: "battery", label: `${c.batteryKwh} kWh battery + BMS`, section: "stern", qty: 1 },
    { id: "seals", label: "Joint seals + fasteners (set)", section: "mission", qty: 2 },
    { id: "enclosure", label: "Waterproof electrical enclosure", section: "mission", qty: 1 },
    { id: "autopilot", label: "Autopilot + IMU", section: "bow", qty: 1 },
    { id: "gnss", label: "GNSS receiver + antenna", section: "bow", qty: 1 },
    { id: "radio", label: "Operator telemetry radio", section: "bow", qty: 1 },
    { id: "estop", label: "Independent stop / power isolation", section: "stern", qty: 1 },
  ];
  if (c.propulsion === "solar") rows.push({ id: "solar", label: "Solar panel + charge controller (set)", section: "mission", qty: 1 });
  if (c.autonomy !== "waypoint") rows.push(
    { id: "compute", label: "Edge AI computer + cooling", section: "mission", qty: 1 },
    { id: "camera", label: "Marine camera", section: "bow", qty: 2 },
    { id: "lidar", label: "Lidar + sealed mount", section: "bow", qty: 1 },
  );
  if (c.autonomy === "cooperative") rows.push({ id: "mesh", label: "Cooperative telemetry radio", section: "mission", qty: 1 });
  return [...rows.map((r) => ({ ...r, unitUsd: c.prices[r.id] ?? null, totalUsd: c.prices[r.id] === undefined ? null : (c.prices[r.id] ?? 0) * r.qty })), ...moduleHardware(modules, c.prices)];
}
/** Surface allocation is a planning approximation, not closed print geometry or a slicer. */
export function estimateUsv(c: UsvConfig, hull: { loa: number; beam: number; depth: number; modules?: FleetModules }, wettedM2: number, deckM2: number) {
  const surface = wettedM2 + deckM2 + 2 * hull.loa * hull.depth * 0.15 + 4 * hull.beam * hull.depth * 0.6;
  const massKg = surface * c.wallMm / 1000 * PRINT_MATERIALS[c.material].density * (1 + c.allowancePct / 100);
  const hours = massKg / c.throughputKgH;
  const materialUsd = c.materialUsdKg === null ? null : massKg * c.materialUsdKg;
  const machineUsd = c.machineUsdH === null ? null : hours * c.machineUsdH;
  const rows = usvHardware(c, hull.modules);
  const hardwareUsd = rows.reduce((sum, r) => sum + (r.totalUsd ?? 0), 0);
  const missing = rows.filter((r) => r.totalUsd === null).length + Number(materialUsd === null) + Number(machineUsd === null);
  const loadKw = 2 * c.motorKw * c.dutyPct / 100 + c.hotelW / 1000;
  return { surface, massKg, hours, materialUsd, machineUsd, hardwareUsd, missing,
    knownUsd: hardwareUsd + (materialUsd ?? 0) + (machineUsd ?? 0),
    enduranceH: c.batteryKwh * 0.8 / loadKw, loadKw,
  };
}