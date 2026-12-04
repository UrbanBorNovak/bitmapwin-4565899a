/** Client-only construction dossier PDF. Every figure is a preliminary estimate from the live hull, labelled as such. */
import type { jsPDF } from "jspdf";
import { hydrostatics, TYPE_LABEL, type Hull } from "./shipyard";
import { hullPlans, type Pt } from "./shipyard-plans";
import { gzCurve, powerAt, rollPeriod } from "./shipyard-performance";
import { EQUIPMENT, FLEET_SECTIONS, normalizeModules } from "./shipyard-modules";
import { AUTONOMY, estimateUsv, PROPULSION, PRINT_MATERIALS, systemsForHull, usvHardware } from "./shipyard-usv-config";
import { MISSION_PROFILES, SENSORS, UPLINKS, missionBudget, normalizeMission } from "./shipyard-mission";
import { kidSummary } from "./shipyard-simple";

const f = (v: number, d = 2) => v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const usd = (v: number | null) => (v === null ? "not priced" : `$${f(v, 2)}`);
const W = 297, H = 210, M = 14;

export async function shipyardPdf(input: Hull): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const hull = { ...input, modules: normalizeModules(input.modules) };
  const hs = hydrostatics(hull);
  const plans = hullPlans(hull);
  const st = gzCurve(hull, hs);
  const sys = systemsForHull(hull);
  const est = estimateUsv(sys, hull, hs.wetted, hs.waterplaneArea);
  const bom = usvHardware(sys, hull.modules);
  const mission = normalizeMission(hull.mission);
  const mb = missionBudget(mission);
  const date = new Date().toISOString().slice(0, 10);
  let page = 0;

  const frame = (title: string) => {
    if (page++) doc.addPage();
    doc.setDrawColor(40); doc.setLineWidth(0.4); doc.rect(8, 8, W - 16, H - 16);
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(20);
    doc.text(title, M, 18);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(90);
    doc.text(`${hull.name}  |  ${TYPE_LABEL[hull.type ?? "generic"]}  |  BW-VESSEL-1  |  ${date}  |  Sheet ${page} of 6`, W - M, 18, { align: "right" });
    doc.line(M, 21, W - M, 21);
    doc.setFontSize(7);
    doc.text("Preliminary design estimate from Ordinal Shipyard (bitmapwin.app). Not a certified design: a qualified naval architect must check structure, stability and approvals before anything is built.", M, H - 11);
    doc.setTextColor(20);
  };
  const table = (x: number, y: number, cols: number[], rows: string[][], size = 8) => {
    doc.setFontSize(size);
    rows.forEach((r, i) => {
      doc.setFont("helvetica", i === 0 ? "bold" : "normal");
      let cx = x;
      r.forEach((cell, j) => { doc.text(doc.splitTextToSize(cell, cols[j]! - 2)[0] ?? "", cx, y + i * (size * 0.5)); cx += cols[j]!; });
    });
    return y + rows.length * (size * 0.5);
  };
  /** Draws polylines fitted into a box at one shared scale; returns the scale (mm per metre). */
  const drawIn = (bx: number, by: number, bw: number, bh: number, w: number, h: number, lines: Pt[][], flipY = true) => {
    const s = Math.min(bw / w, bh / h);
    const X = (x: number) => bx + x * s, Y = (y: number) => flipY ? by + bh - y * s : by + y * s;
    for (const ln of lines) for (let i = 1; i < ln.length; i++) doc.line(X(ln[i - 1]![0]), Y(ln[i - 1]![1]), X(ln[i]![0]), Y(ln[i]![1]));
    return s;
  };
  const scaleBar = (x: number, y: number, s: number) => {
    const raw = 40 / s, mag = 10 ** Math.floor(Math.log10(raw)), m = [1, 2, 5, 10].map((k) => k * mag).filter((k) => k * s <= 45).pop() ?? mag;
    doc.setLineWidth(0.5); doc.line(x, y, x + m * s, y); doc.line(x, y - 1.2, x, y + 1.2); doc.line(x + m * s, y - 1.2, x + m * s, y + 1.2);
    doc.setFontSize(7); doc.text(`${f(m, m < 1 ? 1 : 0)} m`, x + m * s + 2, y + 1);
  };

  // 1 — cover
  frame("CONSTRUCTION DOSSIER");
  doc.setFont("helvetica", "bold"); doc.setFontSize(24); doc.text(hull.name, M, 40);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(`${TYPE_LABEL[hull.type ?? "generic"]}${hull.seed !== null ? `  |  seeded from block ${hull.seed.toLocaleString("en-US")}` : ""}`, M, 48);
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("In simple words", M, 62);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  let y = 69;
  for (const s of kidSummary(hull, hs)) { doc.text(doc.splitTextToSize(`- ${s.title}: ${s.text}`, 125), M, y); y += 11; }
  table(155, 62, [70, 45], [
    ["Principal dimensions", "Value"],
    ["Length overall (LOA)", `${f(hull.loa)} m`], ["Waterline length (LWL)", `${f(hs.lwl)} m`],
    ["Beam", `${f(hull.beam)} m`], ["Depth keel to deck", `${f(hull.depth)} m`], ["Design draft", `${f(hull.draft)} m`],
    ["Freeboard", `${f(hs.freeboard)} m`], ["Displacement", `${f(hs.displacement, 1)} t`], ["Displaced volume", `${f(hs.volume, 1)} m3`],
    ["Block coefficient Cb", f(hs.cb, 3)], ["Waterplane coefficient Cw", f(hs.cw, 3)], ["Wetted surface", `${f(hs.wetted, 1)} m2`],
    ["Keel form", hull.keel], ["Superstructure tiers / masts", `${hull.decks} / ${hull.masts}`],
  ], 9);
  doc.setFontSize(9);
  doc.text(doc.splitTextToSize("Contents: 1 Cover  2 Lines plan  3 Offset table  4 Stability & powering  5 Modular sections & systems  6 Bill of materials & mission package.", W - 2 * M), M, 170);

  // 2 — lines plan
  frame("LINES PLAN  (profile, half-breadth plan, body plan)");
  doc.setLineWidth(0.25);
  const deck: Pt[] = [[0, plans.depth], [plans.loa, plans.depth]];
  const wl: Pt[] = [[0, plans.draft], [plans.loa, plans.draft]];
  doc.setFontSize(8); doc.text("PROFILE (side view)", M, 28);
  const sP = drawIn(M, 31, 175, 55, plans.loa, plans.depth, [plans.profile, deck]);
  doc.setDrawColor(0, 120, 200); drawIn(M, 31, 175, 55, plans.loa, plans.depth, [wl]); doc.setDrawColor(40);
  for (const s of plans.sections) doc.line(M + s.x * sP, 31 + 55 - plans.depth * sP, M + s.x * sP, 31 + 55);
  doc.text("DWL", M + plans.loa * sP + 2, 31 + 55 - plans.draft * sP);
  doc.text("HALF-BREADTH PLAN (top view, one curve per waterline)", M, 96);
  const sH = drawIn(M, 99, 175, 60, plans.loa, plans.beam / 2, plans.waterlines.map((w) => w.pts));
  scaleBar(M, 170, Math.min(sP, sH));
  doc.text("BODY PLAN (aft stations left, forward right)", 200, 28);
  const bw = 80, cx = 200 + bw / 2, s = Math.min((bw / 2) / (plans.beam / 2), 120 / plans.depth);
  for (const sec of plans.sections) {
    const k = sec.aft ? -1 : 1;
    for (let i = 1; i < sec.pts.length; i++) doc.line(cx + k * sec.pts[i - 1]![0] * s, 155 - sec.pts[i - 1]![1] * s, cx + k * sec.pts[i]![0] * s, 155 - sec.pts[i]![1] * s);
  }
  doc.line(cx, 155, cx, 155 - plans.depth * s);
  doc.setDrawColor(0, 120, 200); doc.line(cx - bw / 2, 155 - plans.draft * s, cx + bw / 2, 155 - plans.draft * s); doc.setDrawColor(40);
  scaleBar(200, 170, s);
  doc.text("Stations every 10% of LOA; station 0 = stern. Draw to scale with the bars, or loft from the offset table.", M, 180);

  // 3 — offsets
  frame("TABLE OF OFFSETS  (half-breadths in metres from centreline)");
  const st0 = plans.offsets.stationsM;
  const cw = (W - 2 * M - 26) / st0.length;
  table(M, 30, [26, ...st0.map(() => cw)], [
    ["Height above keel", ...st0.map((_, i) => `Stn ${i}`)],
    ["(x from stern)", ...st0.map((x) => `${f(x, 2)} m`)],
    ...plans.offsets.rows.slice().reverse().map((r) => [`${f(r.z, 3)} m`, ...r.y.map((v) => f(v, 3))]),
  ], 8);
  doc.setFontSize(8);
  doc.text(doc.splitTextToSize("Use: mark each station along the keel, then measure each half-breadth out from the centreline at its height to set out frames, bulkheads or CNC/3D-printed section templates. Mirror for the other side. Values come from the same lines Vessel.js integrates for the hydrostatics on sheet 1.", W - 2 * M), M, 172);

  // 4 — stability & powering
  frame("STABILITY & POWERING  (preliminary estimates)");
  table(M, 30, [50, 30], [
    ["Initial stability", ""], ["KB", `${f(hs.kb)} m`], ["BM", `${f(hs.bm)} m`], ["KG (assumed)", `${f(hs.kg)} m`], ["GM", `${f(hs.gm)} m`],
    ["Max GZ", `${f(st.maxGz)} m at ${st.maxGzDeg} deg`], ["Vanishing angle", `${st.vanishingDeg} deg`], ["Deck-edge immersion", `${f(st.deckEdgeDeg, 1)} deg`],
    ["Roll period (approx.)", (() => { const r = rollPeriod(hull, hs); return r === null ? "n/a" : `${f(r, 1)} s`; })()],
  ]);
  table(M, 85, [40, 28, 22, 18], [["IMO 2008 IS general criterion", "Estimate", "Limit", "Result"],
    ...st.criteria.map((c) => [c.label, `${f(c.value, 3)} ${c.unit.replace("°", "deg")}`, `${c.limit} ${c.unit.replace("°", "deg")}`, c.pass ? "PASS" : "FAIL"])]);
  doc.setFontSize(8); doc.text("GZ curve (righting arm vs heel)", 130, 28);
  const gz = st.curve.map((p) => [p.deg, Math.max(0, p.gz)] as Pt);
  const gmax = Math.max(0.01, ...gz.map((p) => p[1]));
  doc.rect(130, 31, 150, 60);
  const sx = 150 / 90, sy = 60 / gmax;
  for (let i = 1; i < gz.length; i++) doc.line(130 + gz[i - 1]![0] * sx, 91 - gz[i - 1]![1] * sy, 130 + gz[i]![0] * sx, 91 - gz[i]![1] * sy);
  [0, 30, 60, 90].forEach((d) => doc.text(`${d}`, 130 + d * sx, 95));
  doc.text(`${f(gmax)} m`, 131, 34);
  const speeds = [2, 4, 6, 8, 10, 12, 15, 18, 22, 26, 30].filter((k) => powerAt(hull, hs, k).fn < 0.9);
  table(130, 104, [28, 24, 32, 32, 32], [["Speed (kn)", "Froude no.", "Resistance (kN)", "Effective (kW)", "Brake (kW)"],
    ...speeds.map((k) => { const p = powerAt(hull, hs, k); return [`${k}`, f(p.fn, 3), f(p.rt, 2), f(p.pe, 1), f(p.pb, 1)]; })]);
  doc.text(doc.splitTextToSize("Powering: ITTC-1957 friction + form factor + simplified wave term, 0.65 propulsive efficiency, calm water. GZ: wall-sided to deck edge, then an estimated fade.", 150), 130, 175);

  // 5 — modular sections & systems
  frame("MODULAR SECTIONS & SYSTEMS");
  table(M, 30, [55, 30, 30, 90], [["Section", "From stern", "Length", "Equipment bays"],
    ...FLEET_SECTIONS.map((sec) => { const b = hull.modules[sec.id]; return [sec.name, `${f(sec.from * hull.loa)} m`, `${f((sec.to - sec.from) * hull.loa)} m`,
      `${b.slots.map((e) => EQUIPMENT[e].label).join(" + ")}${b.roleOutfit ? " + role outfit" : ""}`]; })]);
  table(M, 62, [55, 160], [["System", "Choice"],
    ["Propulsion", `${PROPULSION[sys.propulsion].label}: ${PROPULSION[sys.propulsion].note}`],
    ["Autonomy research", `${AUTONOMY[sys.autonomy].label}: ${AUTONOMY[sys.autonomy].note}`],
    ["Battery / motors", `${sys.batteryKwh} kWh, 2 x ${sys.motorKw} kW, ${sys.dutyPct}% duty, ${sys.hotelW} W hotel load`],
    ["Endurance (est.)", `${f(est.enduranceH, 1)} h at ${f(est.loadKw, 2)} kW average load`],
    ["Print material", `${PRINT_MATERIALS[sys.material].label}, ${sys.wallMm} mm wall, ${sys.allowancePct}% allowance`],
    ["Printed shell (est.)", `${f(est.massKg, 1)} kg over ${f(est.surface, 1)} m2, about ${f(est.hours, 0)} printer hours`],
  ]);
  doc.setFontSize(8);
  doc.text(doc.splitTextToSize("Joints between sections are concept cuts at the stations above: bulkhead design, sealing, fasteners and alignment need engineering. Equipment does not change the hydrostatics shown.", W - 2 * M), M, 110);

  // 6 — BOM & mission
  frame("BILL OF MATERIALS & MISSION PACKAGE");
  y = table(M, 30, [22, 90, 14, 28, 28], [["Section", "Part", "Qty", "Unit", "Total"],
    ...bom.map((r) => [r.section, r.label, `${r.qty}`, usd(r.unitUsd), usd(r.totalUsd)]),
    ["all", "Printed material", "1", "", usd(est.materialUsd)], ["all", "Print machine time", "1", "", usd(est.machineUsd)],
    ["", "Known subtotal", "", "", usd(est.knownUsd)], ["", `Unpriced lines: ${est.missing}`, "", "", ""]], 7);
  const sensors = Object.keys(mission.sensors) as (keyof typeof SENSORS)[];
  const uplinks = Object.keys(mission.uplinks) as (keyof typeof UPLINKS)[];
  table(200, 30, [45, 40], [["Mission", MISSION_PROFILES[mission.profile].label],
    ["Payload capacity", mission.payloadCapacityKg === null ? "not set" : `${f(mission.payloadCapacityKg, 1)} kg`],
    ["Package mass (entered)", `${f(mb.massKg, 1)} kg${mb.massMissing ? ` (+${mb.massMissing} blank)` : ""}`],
    ["Power draw (entered)", `${f(mb.powerW, 0)} W${mb.powerMissing ? ` (+${mb.powerMissing} blank)` : ""}`],
    ["Data per day", `${f(mb.dailyMB, 1)} MB`],
    ["Sensors", sensors.length ? `${sensors.length} selected` : "none"], ["Uplinks", uplinks.length ? `${uplinks.length} selected` : "none"]], 7);
  let yy = 70; doc.setFontSize(7);
  for (const id of [...sensors.map((s) => SENSORS[s].label), ...uplinks.map((u) => UPLINKS[u].label)]) { if (yy > 185) break; doc.text(`- ${id}`, 200, yy); yy += 4; }
  doc.text("Prices are only those you entered. Excludes labour, shipping, tax, tooling, coatings and approvals.", M, Math.min(y + 6, 188));

  return doc.output("blob");
}
