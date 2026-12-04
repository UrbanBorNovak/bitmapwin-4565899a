/** Fleet-wide concept bays. Equipment is not a structural or stability input. */
export const FLEET_SECTIONS = [
  { id: "stern", name: "Stern · propulsion", from: 0, to: 0.28, offset: -1 },
  { id: "mission", name: "Midship · mission bay", from: 0.28, to: 0.72, offset: 0 },
  { id: "bow", name: "Bow · navigation", from: 0.72, to: 1, offset: 1 },
] as const;
export type SectionId = typeof FLEET_SECTIONS[number]["id"];
export const EQUIPMENT = {
  none: { label: "Empty bay", sections: ["bow", "mission", "stern"] },
  radar: { label: "Radar / GNSS mast", sections: ["bow", "mission"] },
  sensors: { label: "Camera + lidar mast", sections: ["bow", "mission"] },
  crane: { label: "Deck crane", sections: ["mission", "stern"] },
  cargo: { label: "Cargo cassette", sections: ["mission"] },
  lab: { label: "Research lab cassette", sections: ["mission"] },
  solar: { label: "Solar array", sections: ["bow", "mission", "stern"] },
  winch: { label: "Tow / net winch", sections: ["mission", "stern"] },
  tender: { label: "Tender cradle", sections: ["bow", "stern"] },
  battery: { label: "Auxiliary battery enclosure", sections: ["mission", "stern"] },
  seating: { label: "Passenger seating", sections: ["bow", "mission", "stern"] },
} as const;
export type EquipmentId = keyof typeof EQUIPMENT;
export type ModuleBay = { roleOutfit: boolean; slots: [EquipmentId, EquipmentId] };
export type FleetModules = Record<SectionId, ModuleBay>;
/** System packages use their own station rather than occupying a user-selected bay. */
export function equipmentMount(section: SectionId, slot: number, placement: "bay" | "systems" = "bay") {
  const station = placement === "systems" ? (section === "bow" ? 0.94 : section === "mission" ? 0.64 : 0.24) : (section === "bow" ? 0.83 : section === "stern" ? 0.14 : 0.5);
  return { station, lateral: placement === "systems" ? 0 : (slot === 0 ? -1 : 1) * 0.7, lengthFraction: section === "mission" ? 0.13 : 0.07 };
}
const record = (v: unknown): Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function equipmentFits(id: EquipmentId, section: SectionId) {
  return (EQUIPMENT[id].sections as readonly string[]).includes(section);
}
export function normalizeModules(value: unknown): FleetModules {
  const v = record(value);
  const bay = (section: SectionId): ModuleBay => {
    const b = record(v[section]);
    const slots = Array.isArray(b["slots"]) ? b["slots"] : [];
    const pick = (i: number): EquipmentId => {
      const id = slots[i];
      return typeof id === "string" && Object.hasOwn(EQUIPMENT, id) && equipmentFits(id as EquipmentId, section) ? id as EquipmentId : "none";
    };
    return { roleOutfit: b["roleOutfit"] !== false, slots: [pick(0), pick(1)] };
  };
  return { stern: bay("stern"), mission: bay("mission"), bow: bay("bow") };
}
export function moduleHardware(value: unknown, prices: Record<string, number>) {
  const modules = normalizeModules(value);
  return FLEET_SECTIONS.flatMap((s) => modules[s.id].slots.flatMap((id, slot) => {
    if (id === "none") return [];
    const key = `bay-${s.id}-${slot === 0 ? "a" : "b"}-${id}`;
    const unitUsd = prices[key] ?? null;
    return [{ id: key, label: `${EQUIPMENT[id].label} · bay ${slot === 0 ? "A" : "B"}`, section: s.id, qty: 1, unitUsd, totalUsd: unitUsd }];
  }));
}