/**
 * Homepage port of the Guardian V8 Advent engine (guardian-delegate-v8-three.ts): the same
 * December schedule by UTC day (snow → ground snow → trees → elf → gifts → reindeer → Dec 24 sleigh),
 * laid out on the hero's Slovenia-shaped land so nothing overlaps a build or leaves the border.
 */
import { insideSlovenia } from "./slovenia-outline";

export type AdventPut = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, glow: number) => void;

/** Width of the hero's Slovenia-shaped land, in plot steps. */
export const LAND_PITCHES = 6.2;
/** Spots inside the border (in plot steps from the land's middle; x east, z south). */
export const BUILD_PLOTS: readonly (readonly [number, number])[] = [[0.7, 0.35], [-1.3, 0.15], [0.9, -0.8]];
export const GUARDIAN_PLOTS: readonly (readonly [number, number])[] = [[-0.25, -0.15], [2, -1.1], [-2.45, -0.45]];
export const TREE_PLOTS: readonly (readonly [number, number])[] = [[-1.5, 1.2], [-0.25, 1.15]];
/** Clear ground around a tree and around a Guardian, as a radius in plot steps. */
export const TREE_CLEAR = 0.44;
export const GUARDIAN_CLEAR = 0.357;
const SNOW_PLOTS: readonly (readonly [number, number])[] = [...TREE_PLOTS, ...GUARDIAN_PLOTS];

/** Whether a point (in plot steps) lies on the hero land. */
export const onHeroLand = (x: number, z: number) => insideSlovenia(x / LAND_PITCHES, z / LAND_PITCHES);

/** UTC December day (1–31), 0 outside December; `?advent=DD` previews a day, as on the Guardians. */
export function adventDay(now: Date, search = ""): number {
  const q = Number(new URLSearchParams(search).get("advent") ?? 0);
  if (q > 0) return Math.min(31, Math.floor(q));
  return now.getUTCMonth() === 11 ? now.getUTCDate() : 0;
}

const hr = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const LIGHTS = ["#ff3b3b", "#ffd23f", "#3fe0d0", "#f7931a"] as const;
const WRAP = ["#d62828", "#2a9d8f", "#f7931a", "#7b2cbf", "#e9c46a"] as const;

function tree(put: AdventPut, x: number, z: number, t: number, s: number, k: number) {
  put(x, 1.2 * k, z, 0.8 * k, 2.4 * k, 0.8 * k, "#5b3a1e", 0);
  for (let j = 0; j < 4; j++) {
    const r = (4.2 - j) * k, y = (2.6 + j * 1.6) * k;
    put(x, y, z, r, 1.4 * k, r, j % 2 ? "#1f6b34" : "#17552a", 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + j, on = Math.sin(t * 3 + i + j * 2 + s) > 0;
      put(x + Math.sin(a) * r * 0.52, y, z + Math.cos(a) * r * 0.52, 0.32 * k, 0.32 * k, 0.32 * k, LIGHTS[(i + j) % 4] ?? "#ffd23f", on ? 2.2 : 0);
    }
  }
  put(x, 9.6 * k, z, 0.7 * k, 0.7 * k, 0.7 * k, "#ffd23f", 2 + Math.sin(t * 4));
}

function gift(put: AdventPut, x: number, z: number, i: number, k: number) {
  const s = (0.6 + hr(i) * 0.5) * k, c = WRAP[i % 5] ?? "#d62828";
  put(x, s / 2, z, s, s, s, c, 0.2);
  put(x, s / 2, z, s * 1.02, s * 1.02, 0.14 * k, "#fff6d5", 0.4);
  put(x, s / 2, z, 0.14 * k, s * 1.02, s * 1.02, "#fff6d5", 0.4);
}

function deer(put: AdventPut, x: number, y: number, z: number, a: number, t: number, nose: boolean) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const P = (f: number, u: number, r: number): [number, number, number] => [x + sa * f + ca * r, y + u, z + ca * f - sa * r];
  const b = P(0, 0, 0); put(b[0], b[1], b[2], 1, 0.8, 1, "#8a5a33", 0);
  const h = P(0.9, 0.7, 0); put(h[0], h[1], h[2], 0.6, 0.6, 0.6, "#8a5a33", 0);
  const n = P(1.25, 0.7, 0); put(n[0], n[1], n[2], 0.25, 0.25, 0.25, nose ? "#ff2020" : "#2b1a10", nose ? 2.5 : 0);
  for (const r of [-0.25, 0.25]) { const an = P(0.8, 1.25, r); put(an[0], an[1], an[2], 0.12, 0.5, 0.12, "#e8d8b0", 0); }
  const kk = Math.sin(t * 10) * 0.25;
  for (const f of [-0.4, 0.4]) for (const r of [-0.3, 0.3]) { const l = P(f + (f * r > 0 ? kk : -kk), -0.7, r); put(l[0], l[1], l[2], 0.18, 0.6, 0.18, "#5b3a1e", 0); }
}

/** Emits the day's holiday voxels. `pitch` = distance between plot centres, `plot` = plot width, `reach` = how far snow and the sky flight spread from the middle. */
export function adventVoxels(put: AdventPut, day: number, t: number, pitch: number, plot: number, reach = pitch * 1.5) {
  const d = day;
  if (!d) return;
  const k = plot / 8, K = 0.7 * k, ring = 2.9 * k, span = reach;
  const yard = pitch * 0.25; // snow stays in a square this far around each tree and Guardian
  const flakes = Math.min(180, 8 + d * 7);
  for (let i = 0; i < flakes; i++) {
    const fx = (hr(i) - 0.5) * span * 2.6, fz = (hr(i + 99) - 0.5) * span * 2.6, sp = 1.5 + hr(i + 7) * 2;
    const fy = 22 - ((t * sp + hr(i + 3) * 22) % 22);
    put(fx + Math.sin(t + i) * 0.6, fy, fz, 0.2, 0.2, 0.2, "#ffffff", 1.2);
  }
  if (d >= 4) {
    const cov = Math.min(120, (d - 3) * 6);
    for (let i = 0; i < cov; i++) {
      const p = SNOW_PLOTS[i % SNOW_PLOTS.length] ?? [0, 0];
      const sx = (0.5 + hr(i + 700) * 0.9) * k, sz = (0.5 + hr(i + 800) * 0.9) * k;
      put(p[0] * pitch + (hr(i + 500) * 2 - 1) * (yard - sx / 2), 0.04, p[1] * pitch + (hr(i + 600) * 2 - 1) * (yard - sz / 2), sx, 0.08 + d * 0.003, sz, "#eef6ff", 0.25);
    }
  }
  const t1 = TREE_PLOTS[0] ?? [-1, -1], t2 = TREE_PLOTS[1] ?? [1, 1];
  const x1 = t1[0] * pitch, z1 = t1[1] * pitch, x2 = t2[0] * pitch, z2 = t2[1] * pitch;
  if (d >= 8) tree(put, x1, z1, t, 0, K);
  if (d >= 12) tree(put, x2, z2, t, 3, K);
  if (d >= 15) {
    // the elf walks a ring around the second tree, inside its own plot
    const ea = t * 0.4, ex = x2 + Math.sin(ea) * ring, ez = z2 + Math.cos(ea) * ring, bob = Math.abs(Math.sin(t * 6)) * 0.2;
    put(ex, 0.6 + bob, ez, 0.5, 0.7, 0.36, "#2e8b3a", 0); put(ex, 1.2 + bob, ez, 0.4, 0.4, 0.4, "#f1c6a0", 0);
    put(ex, 1.55 + bob, ez, 0.36, 0.3, 0.36, "#d62828", 0); put(ex, 1.8 + bob, ez, 0.15, 0.25, 0.15, "#d62828", 0); put(ex, 1.98 + bob, ez, 0.12, 0.12, 0.12, "#ffffff", 1);
  }
  if (d >= 19) {
    // gifts ring the first tree, clear of its lowest tier
    const gn = Math.min(10, (d - 18) * 2);
    for (let i = 0; i < gn; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; gift(put, x1 + Math.sin(a) * ring, z1 + Math.cos(a) * ring, i, k); }
  }
  const R = span + 1.5;
  if (d >= 21 && d < 24) { const a = t * 0.35; deer(put, Math.sin(a) * R, 11, Math.cos(a) * R, a + Math.PI / 2, t, d >= 22); }
  if (d >= 24) {
    const a = t * 0.3, y = 11 + Math.sin(t) * 1.2;
    for (let j = 0; j < 6; j++) { const ak = a + 0.13 * (5 - j) + 0.13; deer(put, Math.sin(ak) * R, y, Math.cos(ak) * R, ak + Math.PI / 2, t, j === 5); }
    const sx = Math.sin(a) * R, sz = Math.cos(a) * R;
    put(sx, y - 0.4, sz, 2.4, 1, 1.6, "#b5121b", 0.3); put(sx, y - 1, sz, 2.8, 0.2, 1.8, "#ffd23f", 0.8);
    put(sx, y + 0.6, sz, 0.9, 1.1, 0.9, "#d62828", 0); put(sx, y + 1.35, sz, 0.6, 0.6, 0.6, "#f1c6a0", 0); put(sx, y + 1.1, sz, 0.7, 0.35, 0.7, "#ffffff", 0.6);
    put(sx, y + 1.8, sz, 0.55, 0.45, 0.55, "#d62828", 0);
  }
}
