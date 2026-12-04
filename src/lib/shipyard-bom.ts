import { FLEET_SECTIONS, type FleetModules } from "./shipyard-modules";
import { estimateUsv, usvHardware, type UsvConfig } from "./shipyard-usv-config";

/** Export each independently priced item, including partially priced printing. */
export function vesselBomCsv(c: UsvConfig, hull: { loa: number; beam: number; depth: number; modules?: FleetModules }, wettedM2: number, deckM2: number) {
  const e = estimateUsv(c, hull, wettedM2, deckM2);
  const rows: (string | number | null)[][] = [
    ["Section", "Part", "Quantity", "Unit USD", "Total USD"],
    ...usvHardware(c, hull.modules).map((r) => [r.section, r.label, r.qty, r.unitUsd, r.totalUsd]),
    ...FLEET_SECTIONS.flatMap((s) => [
      [s.id, "Printed material planning estimate", 1, null, e.materialUsd === null ? null : e.materialUsd * (s.to - s.from)],
      [s.id, "Print machine time planning estimate", 1, null, e.machineUsd === null ? null : e.machineUsd * (s.to - s.from)],
    ]),
    ["", "Known subtotal USD", "", "", e.knownUsd],
    ["", "Unpriced lines", "", "", e.missing],
    ["", "Excludes retained archetype outfitting, labor, shipping, tax, tooling, coatings, unlisted payload, validation and integration", "", "", ""],
  ];
  const cell = (v: string | number | null) => {
    const text = v === null ? "" : String(v);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n");
}