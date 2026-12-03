import type { Hull } from "./shipyard";

/** Normalized design stations measured from stern (0) to bow (1), not print joints. */
export const USV_SECTIONS = [
  { id: "stern", name: "Stern · propulsion", from: 0, to: 0.28, offset: -1, equipment: "Twin electric pods · battery access · emergency stop" },
  { id: "mission", name: "Mission bay", from: 0.28, to: 0.72, offset: 0, equipment: "Removable payload cassette · solar lid · service rails" },
  { id: "bow", name: "Bow · navigation", from: 0.72, to: 1, offset: 1, equipment: "GNSS radome · lidar · forward camera · navigation lights" },
] as const;
export type UsvSection = typeof USV_SECTIONS[number];

export function usvSectionLengths(hull: Pick<Hull, "loa">) {
  return USV_SECTIONS.map((s) => ({ ...s, length: hull.loa * (s.to - s.from) }));
}