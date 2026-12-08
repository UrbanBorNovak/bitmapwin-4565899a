import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Grid, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { SafeCanvas } from "@/components/game/SafeCanvas";
import { hydrostatics, normalizeHull, type Hull } from "@/lib/shipyard";
import { seaPeriods } from "@/lib/shipyard-performance";
import { hullLines, STATIONS, WATERLINES } from "@/lib/shipyard-lines";
import { deckhouseTier, mastLayout, pt, railRuns, sailRig, sheer, superLen, tierHeight, type Frame } from "./ship-frame";
import { ShipLivery } from "./ShipLivery";
import { TypeKit, isCarrier } from "./ShipTypeKit";
import { ShipDetails } from "./ShipDetails";
import { USV_SECTIONS } from "@/lib/shipyard-usv";
import { UsvKit, usvPalette } from "./UsvKit";
import { systemsForHull } from "@/lib/shipyard-usv-config";
import { FLEET_SECTIONS, normalizeModules } from "@/lib/shipyard-modules";
import { BayEquipment, FleetPropulsion, SectionJoint } from "./ModularKit";
import { SectionOutfit } from "./SectionOutfit";

type Mode = "blueprint" | "solid" | "sea";
export const U = 30; // studio units for every LOA: big and small ships fill the frame
const NU = 96, NV = 40;

function paint(h: Hull) {
  const byType: Partial<Record<string, string>> = { naval: "#6b7684", fishing: "#1f5e45", cruise: "#f4f4f1", yacht: "#f1f2ee", pwc: "#f4f4f1", merchant: "#1f3a4f", sail: "#5b3b22" };
  const top = (h.type && byType[h.type]) || (h.masts > 0 ? "#5b3b22" : h.loa < 40 ? "#e9e6df" : h.cb > 0.7 ? "#1f3a4f" : "#2a2f36");
  const anti = h.type === "pwc" ? "#0e1a24" : h.type === "naval" ? "#3a2a2a" : "#7c2622";
  const boot = h.type === "pwc" || h.type === "yacht" ? "#f7931a" : h.type === "cruise" ? "#123a6b" : "#111214";
  return { anti: new THREE.Color(anti), boot: new THREE.Color(boot), top: new THREE.Color(top) };
}

function hullGeometry(f: Frame, h: Hull, from = 0, to = 1) {
  const c = paint(h);
  const boot = Math.max(0.35 * f.s, f.D * 0.035);
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const colorAt = (y: number) => (y < f.T ? c.anti : y < f.T + boot ? c.boot : c.top);
  const push = (p: readonly [number, number, number]) => {
    pos.push(p[0], p[1], p[2]);
    const k = colorAt(p[1]);
    col.push(k.r, k.g, k.b);
  };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) push(pt(f, from + (to - from) * i / NU, j / NV, side));
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const a = base + i * (NV + 1) + j, b = a + NV + 1;
        if (side === 1) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  // Transom: close the stern between port and starboard.
  if (from === 0) {
    const tb = pos.length / 3;
    for (let j = 0; j <= NV; j++) { push(pt(f, 0, j / NV, 1)); push(pt(f, 0, j / NV, -1)); }
    for (let j = 0; j < NV; j++) { const a = tb + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function deckGeometry(f: Frame, from = 0, to = 1) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const u = from + (to - from) * i / NU;
    const a = pt(f, u, 1, 1), b = pt(f, u, 1, -1);
    pos.push(a[0], a[1] - 0.002, a[2] * 0.985, b[0], b[1] - 0.002, b[2] * 0.985);
    if (i < NU) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lines plan: every station and waterline from the Vessel.js offset table, plus deck edge. */
function linesGeometry(f: Frame, d: number, from = 0, to = 1) {
  const seg: number[] = [], dwl: number[] = [];
  const line = (out: number[], pts: (readonly [number, number, number])[]) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (a && b) out.push(...a, ...b);
    }
  };
  for (const side of [1, -1]) {
    for (const u of STATIONS.filter((u) => u >= from && u <= to)) line(seg, Array.from({ length: NV + 1 }, (_, j) => pt(f, u, j / NV, side)));
    for (const zr of [...WATERLINES.filter((w) => w > 0), 1]) line(seg, Array.from({ length: NU + 1 }, (_, i) => pt(f, from + (to - from) * i / NU, zr, side)));
    line(dwl, Array.from({ length: NU + 1 }, (_, i) => pt(f, from + (to - from) * i / NU, d, side)));
  }
  const mk = (a: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); return g; };
  return { all: mk(seg), dwl: mk(dwl) };
}

/** First tier underside follows deck sheer; upper tiers rest directly on the tier below. */
function DeckhouseBlock({ f, h, tier, material }: { f: Frame; h: Hull; tier: number; material: React.ReactNode }) {
  const geometry = useMemo(() => {
    const { length, width } = deckhouseTier(f, h, tier);
    const th = tierHeight(f), p: number[] = [], indices: number[] = [];
    for (let n = 0; n <= 32; n++) {
      const x = -length / 2 + length * n / 32;
      const u = h.bridgeAt + x / f.L;
      const bottom = tier === 0 ? sheer(u, f.D) - sheer(h.bridgeAt, f.D) - th / 2 : -th / 2;
      p.push(x, bottom, -width / 2, x, bottom, width / 2, x, th / 2, -width / 2, x, th / 2, width / 2);
      if (n < 32) {
        const a = n * 4;
        for (const [j, k] of [[0, 1], [1, 3], [3, 2], [2, 0]]) {
          if (j === undefined || k === undefined) continue;
          indices.push(a+j, a+k, a+j+4, a+k, a+k+4, a+j+4);
        }
      }
    }
    indices.push(0, 2, 1, 1, 2, 3, 128, 129, 130, 129, 131, 130);
    // The perimeter is clockwise when seen from the bow; reverse for outward faces.
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1];
      if (a === undefined || b === undefined) continue;
      indices[i] = b; indices[i + 1] = a;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(indices); g.computeVertexNormals(); return g;
  }, [f, h, tier]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow>{material}</mesh>;
}

function Superstructure({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const sail = h.masts > 0;
  const naval = h.type === "naval";
  const deckY = (u: number) => f.D + sheer(u, f.D);
  if (isCarrier(h)) return null; // carriers draw their island in the naval kit
  const u0 = h.bridgeAt;
  const x = (u0 - 0.5) * f.L;
  const halfW = (f.B / 2) * f.hb(u0, 1);
  const tierH = tierHeight(f);
  const len = superLen(f, h);
  const white = bp ? undefined : naval ? "#8a939e" : "#e8e9e6";
  const mat = (c: string, rough = 0.55, metal = 0.1) => (bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color={c} roughness={rough} metalness={metal} />);
  const tiers = Array.from({ length: h.decks }, (_, i) => {
    const { width: w, length: l } = deckhouseTier(f, h, i);
    const y = deckY(u0) + (i + 0.5) * tierH;
    const top = i === h.decks - 1;
    return (
      <group key={i} position={[x, y, 0]}>
        <DeckhouseBlock f={f} h={h} tier={i} material={mat(white ?? "#fff")} />
        {!bp && (
          <mesh position={[0, tierH * 0.12, 0]}>
            <boxGeometry args={[l * (naval ? 0.3 : 1.004), tierH * (naval ? 0.14 : 0.26), w * 1.01]} />
            <meshStandardMaterial color="#14202b" roughness={0.15} metalness={0.6} />
          </mesh>
        )}
        {top && !sail && (
          <mesh position={[l * 0.1, tierH * 0.42, 0]}><boxGeometry args={[l * 0.5, tierH * 0.12, w * 1.02]} />{mat("#dfe0dc")}</mesh>
        )}
      </group>
    );
  });
  const topY = deckY(u0) + h.decks * tierH;
  const funnelX = x - len * 0.7 * (u0 < 0.3 ? -0.2 : 1);
  const funnelU = funnelX / f.L + 0.5;
  return (
    <>
      {tiers}
      {!sail && h.decks > 0 && h.type !== "yacht" && (
        <group position={[funnelX, deckY(funnelU), 0]}>
          <mesh position={[0, (h.decks + 1.2) * tierH * 0.5, 0]}>
            <cylinderGeometry args={[halfW * 0.22, halfW * 0.26, (h.decks + 1.2) * tierH, naval ? 6 : 20]} />{mat(naval ? "#7a838e" : "#2a2c30", 0.6, 0.3)}
          </mesh>
          <mesh position={[0, (h.decks + 1.2) * tierH + tierH * 0.175, 0]}>
            <cylinderGeometry args={[halfW * 0.225, halfW * 0.225, tierH * 0.35, 20]} />{mat(naval ? "#2a2c30" : "#f7931a", 0.5)}
          </mesh>
        </group>
      )}
      {!sail && !naval && h.type !== "yacht" && h.decks > 0 && (
        <mesh position={[x, topY + tierH * 1.1, 0]}><cylinderGeometry args={[f.s * 0.12, f.s * 0.18, tierH * 2.2, 8]} />{mat("#cfd2d4", 0.4, 0.6)}</mesh>
      )}
      {!sail && h.cb > 0.68 && f.L > 0 && h.loa > 90 &&
        Array.from({ length: 6 }, (_, i) => {
          const u = 0.22 + (i / 5) * 0.62;
          if (Math.abs(u - u0) < 0.1) return null;
          const w = (f.B / 2) * f.hb(u, 1) * 1.5;
          return <mesh key={i} position={[(u - 0.5) * f.L, deckY(u) + tierH * 0.15, 0]}><boxGeometry args={[f.L * 0.07, tierH * 0.3, w]} />{mat(i % 2 ? "#b8462e" : "#3a5f78", 0.7)}</mesh>;
        })}
    </>
  );
}

function Rig({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  if (h.masts === 0) return null;
  const deckY = (u: number) => f.D + sheer(u, f.D);
  const square = h.cb >= 0.5;
  const wood = (c = "#7a5532") => (bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color={c} roughness={0.8} />);
  const canvas = bp ? <meshBasicMaterial color="#4fd8ff" wireframe side={THREE.DoubleSide} /> : <meshStandardMaterial color="#efe6cf" roughness={0.9} side={THREE.DoubleSide} />;
  if (!sailRig(h)) {
    const steel = (c: string) => (bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color={c} roughness={0.45} metalness={0.6} />);
    const grey = h.type === "naval" ? "#7d8794" : "#d6d9dc";
    return (
      <>
        {mastLayout(f, h).map(({ u, mh }, i) => {
          const base = Math.max(0.12, mh * 0.035), w = (f.B / 2) * f.hb(u, 1);
          return (
            <group key={i} position={[(u - 0.5) * f.L, deckY(u), 0]}>
              {/* Deck plinth: the mast is stepped on it, never through the deck */}
              <mesh position={[0, base * 0.5, 0]}><boxGeometry args={[base * 4, base, base * 4]} />{steel("#4a5058")}</mesh>
              <mesh position={[0, base + mh * 0.5, 0]}><cylinderGeometry args={[base * 0.45, base * 1.1, mh, 8]} />{steel(grey)}</mesh>
              {/* Tripod legs to the plinth corners */}
              {[[1, 1], [1, -1], [-1, 0]].map(([dx, dz], k) => {
                const a = new THREE.Vector3((dx ?? 0) * base * 1.8, base, (dz ?? 0) * base * 1.8), b = new THREE.Vector3(0, base + mh * 0.45, 0);
                const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
                return <mesh key={k} position={a.clone().add(b).multiplyScalar(0.5)} quaternion={q}><cylinderGeometry args={[base * 0.25, base * 0.25, a.distanceTo(b), 6]} />{steel(grey)}</mesh>;
              })}
              {/* Signal yards, radar platform, antenna whip and masthead light */}
              {[0.62, 0.8].map((y, k) => <mesh key={k} position={[0, base + mh * y, 0]}><boxGeometry args={[base * 0.5, base * 0.5, Math.min(w * 1.4, mh * 0.5) * (1 - k * 0.3)]} />{steel("#3c434c")}</mesh>)}
              <mesh position={[0, base + mh * 0.7, 0]}><boxGeometry args={[base * 3, base * 0.3, base * 3]} />{steel("#3c434c")}</mesh>
              <mesh position={[base * 0.8, base + mh * 0.7 + base * 0.8, 0]}><boxGeometry args={[base * 0.4, base * 0.5, Math.min(w, mh * 0.3)]} />{steel("#f1f1ee")}</mesh>
              <mesh position={[0, base + mh * 1.08, 0]}><cylinderGeometry args={[base * 0.08, base * 0.12, mh * 0.16, 6]} />{steel("#2a2c30")}</mesh>
              {!bp && <mesh position={[0, base + mh * 1.17, 0]}><sphereGeometry args={[base * 0.35, 8, 8]} /><meshStandardMaterial color="#fff7dc" emissive="#fff7dc" emissiveIntensity={2} toneMapped={false} /></mesh>}
            </group>
          );
        })}
      </>
    );
  }
  return (
    <>
      {mastLayout(f, h).map(({ u, mh, r }, i) => {
        const yards = square ? [0.45, 0.68, 0.86] : [];
        return (
          <group key={i} position={[(u - 0.5) * f.L, deckY(u), 0]}>
            <mesh position={[0, r * 1.2, 0]}><boxGeometry args={[r * 5, r * 2.4, r * 5]} />{wood("#5e4126")}</mesh>
            <mesh position={[0, mh / 2, 0]}><cylinderGeometry args={[r * 0.6, r, mh, 10]} />{wood()}</mesh>
            {square
              ? yards.map((y, k) => {
                  const w = f.B * (1.25 - k * 0.25);
                  const sh = mh * (k === 0 ? 0.22 : 0.17);
                  return (
                    <group key={k} position={[0, mh * y, 0]}>
                      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.4, r * 0.4, w, 6]} />{wood()}</mesh>
                      <mesh position={[r * 2, -sh / 2, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[w * 0.95, sh, 6, 4]} />{canvas}</mesh>
                    </group>
                  );
                })
              : (
                <mesh position={[-mh * 0.18, mh * 0.5, 0]}>
                  <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(mh * 0.18, -mh * 0.42), new THREE.Vector2(-mh * 0.2, -mh * 0.42), new THREE.Vector2(mh * 0.17, mh * 0.45)])]} />
                  {canvas}
                </mesh>
              )}
          </group>
        );
      })}
      <mesh position={[f.L * 0.54, deckY(1) + f.D * 0.15, 0]} rotation={[0, 0, -1.25]}>
        <cylinderGeometry args={[f.L * 0.002, f.L * 0.004, f.L * 0.16, 8]} />{wood()}
      </mesh>
    </>
  );
}

function Appendages({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const steel = bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#7c2622" roughness={0.7} />;
  const bronze = bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#b08a3e" metalness={0.9} roughness={0.25} />;
  if (h.type === "pwc") return null;
  const rh = f.T * 0.75;
  return (
    <>
      <mesh position={[-f.L * 0.495, f.T * 0.5, 0]}><boxGeometry args={[f.L * 0.03, rh, f.L * 0.003 + 0.02]} />{steel}</mesh>
      {h.masts === 0 && (
        <group position={[-f.L * 0.46, f.T * 0.38, 0]} rotation={[0, 0, 0]}>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} rotation={[(k * Math.PI) / 2 + 0.3, 0, 0]} position={[0, 0, 0]}>
              <boxGeometry args={[f.T * 0.05, f.T * 0.32, f.T * 0.12]} />{bronze}
            </mesh>
          ))}
        </group>
      )}
    </>
  );
}

/** Deck outfitting: railings, bollards, anchors in hawse pipes, lifeboats on davits, cargo stacks. */
function Outfitting({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const deckY = (u: number) => f.D + sheer(u, f.D);
  const steel = (c: string) => (bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color={c} roughness={0.5} metalness={0.5} />);
  const railH = Math.max(1.1 * f.s, f.D * 0.04);
  const runs = useMemo(() => railRuns(f, h), [f, h]);
  const posts = useMemo(() => runs.flatMap(run => [1, -1].flatMap(side => run.map(u => {
    const p = pt(f, u, 1, side);
    return [p[0], p[1] + railH / 2, p[2] * 0.97] as [number, number, number];
  }))), [f, railH, runs]);
  const railLines = useMemo(() => {
    const seg: number[] = [];
    for (const run of runs) for (const side of [1, -1]) for (const k of [0.5, 1]) for (let i = 1; i < run.length; i++) {
      const u = run[i - 1], v = run[i];
      if (u === undefined || v === undefined) continue;
      const a = pt(f, u, 1, side), b = pt(f, v, 1, side);
      seg.push(a[0], a[1] + railH * k, a[2] * 0.97, b[0], b[1] + railH * k, b[2] * 0.97);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3)); return g;
  }, [f, railH, runs]);
  useEffect(() => () => railLines.dispose(), [railLines]);
  const sail = h.masts > 0;
  const boxy = !sail && h.cb > 0.68 && h.loa > 90 && (h.type ?? "generic") !== "cruise" && h.type !== "naval";
  const anchorU = 0.93;
  const ap = pt(f, anchorU, Math.min(0.95, f.T / f.D + 0.25), 1);
  const aSize = Math.max(0.6 * f.s, f.D * 0.05);
  const boats = !sail && h.decks > 0 && h.loa > 30 && h.type !== "yacht" && h.type !== "cruise";
  const bridgeX = (h.bridgeAt - 0.5) * f.L;
  const halfW = (f.B / 2) * f.hb(h.bridgeAt, 1);
  const boatLift = tierHeight(f) * 1.3;
  if (h.type === "pwc") return null;
  return (
    <>
      <lineSegments geometry={railLines}><lineBasicMaterial color={bp ? "#4fd8ff" : "#d9dcdf"} /></lineSegments>
      {!bp && posts.map((p, i) => (
        <mesh key={i} position={p}><cylinderGeometry args={[0.02, 0.02, railH, 4]} /><meshStandardMaterial color="#c9ccce" metalness={0.6} roughness={0.4} /></mesh>
      ))}
      {[1, -1].map((side) => (
        <group key={side} position={[ap[0] - aSize * 0.2, ap[1], side * (Math.abs(ap[2]) + 0.02)]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[aSize * 0.35, aSize * 0.09, 6, 16]} />{steel("#1a1c1f")}</mesh>
          <mesh position={[0, -aSize * 0.45, side * 0.01]}><boxGeometry args={[aSize * 0.16, aSize * 0.9, aSize * 0.1]} />{steel("#2b2d30")}</mesh>
          <mesh position={[0, -aSize * 0.9, side * 0.01]}><boxGeometry args={[aSize * 0.7, aSize * 0.18, aSize * 0.14]} />{steel("#2b2d30")}</mesh>
        </group>
      ))}
      {[0.08, 0.9].flatMap((u) => [1, -1].map((side) => {
        const p = pt(f, u, 1, side);
        return <mesh key={`${u}${side}`} position={[p[0], p[1] + aSize * 0.25, p[2] * 0.8]}><cylinderGeometry args={[aSize * 0.15, aSize * 0.18, aSize * 0.5, 10]} />{steel("#202326")}</mesh>;
      }))}
      {!sail && (
        <mesh position={[pt(f, 0.86, 1, 1)[0], deckY(0.86) + aSize * 0.3, 0]}>
          <cylinderGeometry args={[aSize * 0.4, aSize * 0.4, Math.min(f.B * 0.5, aSize * 3), 14]} />{steel("#3d4a3f")}
        </mesh>
      )}
      {boats && [1, -1].map((side) => (
        <group key={side} position={[bridgeX, deckY(h.bridgeAt) + boatLift, side * (halfW * 0.95)]}>
          <mesh rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]}><capsuleGeometry args={[aSize * 0.45, aSize * 2.2, 4, 10]} />
            {bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#f26b1d" roughness={0.6} />}</mesh>
          {[-1, 1].map((k) => { const top = aSize * 0.6, bot = -boatLift; return <mesh key={k} position={[k * aSize * 1.1, (top + bot) / 2, -side * Math.min(aSize * 0.3, halfW * 0.05)]}><boxGeometry args={[aSize * 0.12, top - bot, aSize * 0.12]} />{steel("#e5e5e2")}</mesh>; })}
        </group>
      ))}
      {boxy && <ContainerStacks f={f} h={h} bp={bp} />}
    </>
  );
}

const BOX_COLORS = ["#b8462e", "#2f5e8a", "#e0a53a", "#3d7a4f", "#7a3d6e", "#d9d6cf", "#1f4f5a"];
function ContainerStacks({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const boxes = useMemo(() => {
    const unit = Math.max(2.6 * f.s, 0.08);
    const len = unit * 2.3;
    const out: { p: [number, number, number]; c: string }[] = [];
    let seed = Math.round(h.loa * 7 + h.beam * 13);
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let u = 0.2; u < 0.84; u += len / f.L * 1.08) {
      if (Math.abs(u - h.bridgeAt) < 0.08) continue;
      const half = (f.B / 2) * f.hb(u, 1) * 0.92;
      const rows = Math.max(1, Math.floor((half * 2) / unit));
      const tiers = 1 + Math.floor(r() * Math.min(5, h.decks + 2));
      for (let j = 0; j < rows; j++) for (let k = 0; k < tiers; k++)
        out.push({ p: [(u - 0.5) * f.L, f.D + sheer(u, f.D) + unit * (k + 0.5), -half + unit * (j + 0.5)], c: BOX_COLORS[Math.floor(r() * BOX_COLORS.length)]! });
    }
    return { out, unit, len };
  }, [f, h.loa, h.beam, h.bridgeAt, h.decks]);
  const ready = useRef(false);
  useFrame(() => {
    const m = mesh.current; if (!m || ready.current) return;
    const o = new THREE.Object3D(); const c = new THREE.Color();
    boxes.out.forEach((b, i) => { o.position.set(...b.p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(b.c)); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; ready.current = true;
  });
  return (
    <instancedMesh key={boxes.out.length + boxes.unit} ref={(m) => { mesh.current = m; ready.current = false; }} args={[undefined, undefined, boxes.out.length]} castShadow>
      <boxGeometry args={[boxes.len * 0.96, boxes.unit * 0.96, boxes.unit * 0.96]} />
      {bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial roughness={0.7} metalness={0.3} />}
    </instancedMesh>
  );
}

/** Animated sea surface: sum of two travelling sine swells, displaced on the CPU. */
function Ocean() {
  const geo = useMemo(() => new THREE.PlaneGeometry(400, 400, 120, 120).rotateX(-Math.PI / 2), []);
  const base = useMemo(() => Float32Array.from(geo.attributes["position"]!.array as Float32Array), [geo]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a = geo.attributes["position"]!;
    const arr = a.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const x = base[i]!, z = base[i + 2]!;
      arr[i + 1] = swell(x, z, t);
    }
    a.needsUpdate = true; geo.computeVertexNormals();
  });
  return <mesh geometry={geo}><meshStandardMaterial color="#1b5670" roughness={0.15} metalness={0.25} transparent opacity={0.86} /></mesh>;
}
const swell = (x: number, z: number, t: number) => 0.35 * Math.sin(x * 0.12 + t * 0.9) + 0.18 * Math.sin((x * 0.6 + z) * 0.2 - t * 1.3) + 0.08 * Math.sin(z * 0.5 + t * 2.1);

export function Vessel({ hull, mode, exploded }: { hull: Hull; mode: Mode; exploded: boolean }) {
  const h = normalizeHull(hull);
  const key = [h.loa, h.beam, h.depth, h.draft, h.cb, h.keel, h.type].join("|");
  const c = useMemo(usvPalette, []);
  const modules = normalizeModules(h.modules);
  const systems = systemsForHull(h);
  const { f, sections } = useMemo(() => {
    const s = U / h.loa;
    const ln = hullLines(h);
    const f: Frame = { L: U, B: h.beam * s, D: h.depth * s, T: h.draft * s, s, hb: ln.halfBreadth };
    const sections = FLEET_SECTIONS.map((s) => ({ section: s, g: hullGeometry(f, h, s.from, s.to), deck: deckGeometry(f, s.from, s.to), lines: linesGeometry(f, h.draft / h.depth, s.from, s.to) }));
    return { f, sections };
  }, [key, h.masts, h.loa]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    for (const geometry of sections.flatMap((s) => [s.g, s.deck, s.lines.all, s.lines.dwl])) geometry.dispose();
  }, [sections]);
  const per = useMemo(() => seaPeriods(h, hydrostatics(h)), [key, h.kgRatio]); // eslint-disable-line react-hooks/exhaustive-deps
  const bob = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = bob.current; if (!g) return;
    if (mode === "blueprint") { g.rotation.set(0, 0, 0); g.position.y = -f.T; return; }
    const t = clock.elapsedTime;
    if (mode === "sea") {
      // Ship-scale motions from natural periods; swells sampled at bow/stern/sides for pitch and heave.
      const roll = per.roll ? Math.sin((2 * Math.PI * t) / per.roll) * 0.07 : 0.6;
      const fwd = swell(f.L * 0.4, 0, t), aft = swell(-f.L * 0.4, 0, t);
      g.position.y = -f.T + (fwd + aft) / 2 + Math.sin((2 * Math.PI * t) / per.heave) * 0.05;
      g.rotation.z = Math.atan2(fwd - aft, f.L * 0.8) * 0.7;
      g.rotation.x = roll;
      return;
    }
    g.position.y = -f.T;
    g.rotation.x = Math.sin(t * 0.55) * 0.012;
    g.rotation.z = Math.sin(t * 0.37) * 0.004;
  });
  const bp = mode === "blueprint";
  const deckColor = h.type === "naval" ? "#5d6670" : h.type === "pwc" ? "#1c1f24" : h.type === "cruise" || h.type === "yacht" || h.masts > 0 || h.loa < 40 ? "#a7845a" : "#4c5a52";
  return (
    <group ref={bob} position={[0, -f.T, 0]}>
      {sections.map((s) => <group key={s.section.id} name={`section-${s.section.id}`} position={[exploded && mode !== "sea" ? s.section.offset * f.L * 0.12 : 0, 0, 0]}>
        {bp ? <>
          <lineSegments geometry={s.lines.all}><lineBasicMaterial color={c.sensor} /></lineSegments>
          <lineSegments geometry={s.lines.dwl}><lineBasicMaterial color={c.joint} /></lineSegments>
        </> : <>
          <mesh geometry={s.g} castShadow><meshStandardMaterial vertexColors={h.type !== "usv"} {...(h.type === "usv" ? { color: c.shell } : {})} roughness={0.5} side={THREE.DoubleSide} /></mesh>
          <mesh geometry={s.deck}><meshStandardMaterial color={h.type === "usv" ? c.deck : deckColor} roughness={0.85} side={THREE.DoubleSide} /></mesh>
        </>}
        {exploded && mode !== "sea" && <SectionJoint f={f} section={s.section} bp={bp} />}
        {modules[s.section.id].roleOutfit && (h.type === "usv" ? <UsvKit f={f} section={USV_SECTIONS.find((u) => u.id === s.section.id) ?? USV_SECTIONS[0]} bp={bp} config={systems} jointsVisible={false} propulsionVisible={false} /> :
          <SectionOutfit low={(s.section.from - 0.5) * f.L - (s.section.from === 0 ? f.L * 0.1 : 0)} high={(s.section.to - 0.5) * f.L + (s.section.to === 1 ? f.L * 0.1 : 0)}>
            <Superstructure f={f} h={h} bp={bp} />
            <Rig f={f} h={h} bp={bp} />
            <Outfitting f={f} h={h} bp={bp} />
            <TypeKit f={f} h={h} bp={bp} omitPropulsion />
            <ShipDetails f={f} h={h} bp={bp} dock={mode === "solid"} />
          </SectionOutfit>)}
        {modules[s.section.id].slots.map((id, slot) => <BayEquipment key={`${slot}-${id}`} f={f} section={s.section.id} slot={slot} id={id} bp={bp} />)}
        {h.livery && <ShipLivery f={f} h={h} bp={bp} from={s.section.from} to={s.section.to} />}
        {s.section.id === "stern" && <FleetPropulsion f={f} bp={bp} config={systems} />}
        {(h.type !== "usv" || !modules[s.section.id].roleOutfit) && s.section.id === "bow" && systems.autonomy !== "waypoint" && <BayEquipment f={f} section="bow" slot={0} id="sensors" bp={bp} placement="systems" />}
        {(h.type !== "usv" || !modules[s.section.id].roleOutfit) && s.section.id === "mission" && systems.propulsion === "solar" && <BayEquipment f={f} section="mission" slot={0} id="solar" bp={bp} placement="systems" />}
      </group>)}
    </group>
  );
}

/** Fit a conservative section envelope at any aspect ratio without resizing SafeCanvas. */
function UsvFraming({ hull, separated }: { hull: Hull; separated: boolean }) {
  const { camera, size } = useThree();
  const original = useRef(camera.position.clone());
  useEffect(() => () => { camera.position.copy(original.current); camera.lookAt(0, 3, 0); }, [camera]);
  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera) || size.height <= 0 || size.width <= 0) return;
    const s = U / hull.loa;
    const upper = hull.masts > 0 ? hull.beam * s * 3.2 + hull.depth * s : hull.type === "usv" ? hull.depth * s + s * 1.1 : hull.depth * s + (hull.decks > 0 ? hull.decks + 4 : 0) * Math.max(2.6 * s, hull.depth * s * 0.16);
    const radius = Math.hypot(U / 2 + (separated ? U * 0.12 : 0) + hull.depth * s * 0.4, hull.beam * s * 1.5 / 2, Math.max(3, upper - 3)) + 2;
    const halfAngle = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, size.width / size.height));
    const target = new THREE.Vector3(0, 3, 0);
    const direction = camera.position.clone().sub(target).normalize();
    camera.position.copy(target).addScaledVector(direction, radius / Math.sin(halfAngle) * 1.08);
    camera.lookAt(target);
  }, [camera, size.width, size.height, hull.loa, hull.beam, hull.depth, hull.masts, hull.decks, separated]);
  return null;
}

export function ShipyardDrydock({ hull, mode, exploded = false }: { hull: Hull; mode: Mode; exploded?: boolean }) {
  const bp = mode === "blueprint";
  return (
    <SafeCanvas
      className="h-full w-full"
      camera={{ position: [30, 15, 30], fov: 40 }}
      dpr={[1, 1.75]}
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.85 }}
      fallback={<p className="font-mono text-xs text-muted-foreground">3D drydock needs WebGL. The specs and blueprint still work.</p>}
      onCreated={({ gl }) => gl.domElement.parentElement?.parentElement?.setAttribute("data-scene-ready", "true")}
    >
      <color attach="background" args={[bp ? "#061423" : "#9db4c4"]} />
      {!bp && <fog attach="fog" args={["#9db4c4", 160, 450]} />}
      <ambientLight intensity={bp ? 1 : 0.3} />
      {!bp && <hemisphereLight args={["#ffffff", "#3a5a6a", 0.5]} />}
      <directionalLight position={[25, 30, 12]} intensity={1.5} color="#fff4e2" />
      <directionalLight position={[-20, 10, -15]} intensity={0.45} color="#cfe6ff" />
      <directionalLight position={[0, -12, 20]} intensity={0.25} color="#ffffff" />
      {!bp && (
        <Environment resolution={64}>
          <Lightformer intensity={2} position={[0, 8, 0]} scale={[20, 20, 1]} rotation-x={Math.PI / 2} />
          <Lightformer intensity={1} color="#bfe0ff" position={[-10, 2, -2]} rotation-y={Math.PI / 2} scale={[30, 3, 1]} />
          <Lightformer intensity={0.8} color="#ffe2b8" position={[10, 2, 4]} rotation-y={-Math.PI / 2} scale={[30, 3, 1]} />
        </Environment>
      )}
      {bp ? (
        <Grid args={[80, 80]} position={[0, -0.01, 0]} cellColor="#0f3a5c" sectionColor="#2b7db0" sectionSize={5} cellSize={1} infiniteGrid fadeDistance={90} />
      ) : mode === "sea" ? (
        <Ocean />
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[400, 400]} />
          <meshStandardMaterial color="#1f5a6e" transparent opacity={0.42} roughness={0.08} metalness={0.2} depthWrite={false} />
        </mesh>
      )}
      <Vessel hull={hull} mode={mode} exploded={exploded} />
      <OrbitControls enablePan makeDefault maxPolarAngle={Math.PI * 0.62} minDistance={8} maxDistance={400} target={[0, 3, 0]} />
      <UsvFraming hull={hull} separated={exploded && mode !== "sea"} />
    </SafeCanvas>
  );
}

export default ShipyardDrydock;
