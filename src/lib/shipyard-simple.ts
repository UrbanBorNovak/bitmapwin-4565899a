/** Plain-language readings of the live estimates, for the Simple view and the dossier cover. */
import type { Hull, Hydrostatics } from "./shipyard";

const r = (v: number) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("en-US");

export function sizeLike(loa: number) {
  if (loa < 4) return `about as long as a car (${r(loa)} m)`;
  if (loa < 15) return `about as long as ${r(loa / 4.5)} cars in a row (${r(loa)} m)`;
  if (loa < 60) return `about as long as ${r(loa / 12)} buses in a row (${r(loa)} m)`;
  return `about as long as ${r(loa / 105)} football pitches (${r(loa)} m)`;
}
export function weightLike(t: number) {
  if (t < 1) return `about as heavy as ${r(t * 1000 / 70)} grown-ups (${r(t * 1000)} kg)`;
  if (t < 200) return `about as heavy as ${r(t / 5)} elephants (${r(t)} t)`;
  return `about as heavy as ${r(t / 150)} blue whales (${r(t)} t)`;
}
export function tipTest(hs: Hydrostatics) {
  if (hs.gm <= 0) return { tone: "bad" as const, text: "Too heavy on top. It would tip over. Lower the balance point or make it wider." };
  if (hs.gm < 0.15) return { tone: "warn" as const, text: "A bit wobbly. It stands back up slowly. Keep heavy things low." };
  if (hs.freeboard < hs.kb * 0.5) return { tone: "warn" as const, text: "Steady, but the deck sits very close to the water. Waves could splash in." };
  return { tone: "good" as const, text: "Steady. If a wave pushes it over, it stands back up like a rubber duck." };
}
export function kidSummary(h: Hull, hs: Hydrostatics) {
  return [
    { title: "How big", text: sizeLike(h.loa) },
    { title: "How heavy", text: weightLike(hs.displacement) },
    { title: "Does it float upright", text: tipTest(hs).text },
    { title: "How deep it sits", text: `The bottom goes ${r(h.draft)} m under the water, and the deck is ${r(hs.freeboard)} m above it.` },
  ];
}
/** One friendly sentence per slider. */
export const SLIDER_HELP: Record<string, string> = {
  loa: "How long the boat is, from back to front.",
  beam: "How wide the boat is at its fattest part.",
  depth: "How tall the hull is, from the very bottom to the deck.",
  draft: "How deep the bottom sinks into the water.",
  cb: "Shape: low = pointy like a dolphin, high = boxy like a brick.",
  kgRatio: "Balance point: lower is steadier, higher makes it wobbly.",
  decks: "How many floors the cabin on top has.",
  bridgeAt: "Where the cabin sits: back, middle or front.",
  masts: "Poles sticking up, for sails or antennas.",
};
