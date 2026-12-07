import * as THREE from "three";
import type { Hull } from "@/lib/shipyard";
import { mastLayout, pt, sheer, superLen, type Frame } from "./ship-frame";

/** Role-specific deck outfitting drawn on top of the shared hull (naval, merchant, fishing, cruise, yacht, jet ski). */
type P = { f: Frame; h: Hull; bp: boolean; omitPropulsion?: boolean };
const WIRE = <meshBasicMaterial color="#4fd8ff" wireframe />;
const mk = (bp: boolean) => (c: string, rough = 0.5, metal = 0.3, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  bp ? WIRE : <meshStandardMaterial color={c} roughness={rough} metalness={metal} {...extra} />;
const deckY = (f: Frame, u: number) => f.D + sheer(u, f.D);
const X = (f: Frame, u: number) => (u - 0.5) * f.L;
const half = (f: Frame, u: number) => (f.B / 2) * f.hb(u, 1);
const tierH = (f: Frame) => Math.max(2.6 * f.s, f.D * 0.16);

/** Cylinder from a to b. */
function Rod({ a, b, r, m }: { a: [number, number, number]; b: [number, number, number]; r: number; m: React.ReactNode }) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return <mesh position={va.add(vb).multiplyScalar(0.5)} quaternion={q}><cylinderGeometry args={[r, r, len, 8]} />{m}</mesh>;
}

/** CIWS stations moved clear of the bridge block and any mast step. */
function ciwsStations(f: Frame, h: Hull) {
  const masts = mastLayout(f, h).map((x) => x.u);
  const bridge = h.decks > 0 ? superLen(f, h) / f.L / 2 + 0.03 : 0;
  const busy = (u: number) => masts.some((m) => Math.abs(m - u) < 0.05) || (bridge > 0 && Math.abs(u - h.bridgeAt) < bridge);
  return [0.56, 0.22].map((u0) => {
    for (const d of [0, 0.04, -0.04, 0.08, -0.08, 0.12, -0.12, 0.16, -0.16]) {
      const u = u0 + d;
      if (u > 0.18 && u < 0.63 && !busy(u)) return u;
    }
    return null;
  }).filter((u): u is number => u !== null);
}

/** Big-deck naval hulls get a flight deck and island instead of a destroyer outfit. */
export const isCarrier = (h: Hull) => h.type === "naval" && h.loa >= 200 && h.beam >= 30;

function Carrier({ f, h, bp }: P) {
  const m = mk(bp);
  const t = tierH(f);
  const y = deckY(f, 0.5) + t * 0.5;
  const L = f.L * 1.02, W = f.B * 1.45, cx = f.L * 0.01;
  const iu = 0.42, iz = -(W / 2) * 0.82, ix = X(f, iu);
  const line = (x: number, z: number, l: number, w: number, rot = 0, c = "#f2f2ee") =>
    !bp && <mesh position={[x, y + t * 0.16, z]} rotation={[-Math.PI / 2, 0, rot]}><planeGeometry args={[l, w]} /><meshBasicMaterial color={c} /></mesh>;
  return (
    <>
      {/* Flight deck overhanging the hull, with hangar sponsons below */}
      <mesh position={[cx, y, 0]} castShadow><boxGeometry args={[L, t * 0.3, W]} />{m("#4b525a", 0.85, 0.2)}</mesh>
      <mesh position={[0, (y + deckY(f, 0.5)) / 2, 0]}><boxGeometry args={[f.L * 0.8, y - deckY(f, 0.5), f.B * 1.1]} />{m("#6b7684", 0.6, 0.3)}</mesh>
      {line(cx, 0, L * 0.96, W * 0.006)}
      {line(cx - L * 0.12, W * 0.08, L * 0.62, W * 0.008, 0.16, "#f2d23a")}
      {[0.2, -0.2].map((z, k) => line(cx + L * 0.32, z * W, L * 0.28, W * 0.01, 0, k ? "#9aa1a8" : "#9aa1a8"))}
      {Array.from({ length: 4 }, (_, i) => line(cx - L * 0.44, (i - 1.5) * W * 0.04, L * 0.06, W * 0.006))}
      {/* Deck-edge elevators */}
      {[0.3, 0.55].map((u) => <mesh key={u} position={[X(f, u), y + t * 0.155, (W / 2) * 0.9]}><boxGeometry args={[f.L * 0.07, t * 0.02, W * 0.12]} />{m("#3d434a", 0.9, 0.1)}</mesh>)}
      {/* Island: tiered bridge, stack and mast on the starboard edge */}
      <group position={[ix, y + t * 0.15, iz]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0, t * (i + 0.5), 0]} castShadow><boxGeometry args={[f.L * (0.12 - i * 0.015), t * 0.98, W * (0.09 - i * 0.008)]} />{m("#8a939e", 0.55, 0.3)}</mesh>
        ))}
        {!bp && <mesh position={[f.L * 0.04, t * 3.55, 0]}><boxGeometry args={[f.L * 0.05, t * 0.18, W * 0.075]} /><meshStandardMaterial color="#14202b" roughness={0.15} metalness={0.6} /></mesh>}
        <mesh position={[-f.L * 0.035, t * 4.4, 0]}><boxGeometry args={[f.L * 0.03, t * 0.8, W * 0.05]} />{m("#5a626c")}</mesh>
        <mesh position={[f.L * 0.01, t * 5.6, 0]}><cylinderGeometry args={[t * 0.08, t * 0.2, t * 3.2, 6]} />{m("#7d8794")}</mesh>
        <mesh position={[f.L * 0.01, t * 7.3, 0]}><sphereGeometry args={[t * 0.3, 14, 10]} />{m("#e9ecef", 0.4, 0.1)}</mesh>
        {[1, -1].map((s) => <mesh key={s} position={[f.L * 0.05, t * 2.6, s * W * 0.04]}><boxGeometry args={[t * 0.7, t * 0.7, t * 0.06]} />{m("#4a525c", 0.3, 0.6)}</mesh>)}
      </group>
      {/* Parked aircraft along the starboard row */}
      {Array.from({ length: 6 }, (_, i) => {
        const ax = X(f, 0.12 + i * 0.07), az = (W / 2) * 0.55, s = f.L * 0.022;
        return (
          <group key={i} position={[ax, y + t * 0.2, az]} rotation={[0, Math.PI * 0.8, 0]}>
            <mesh><boxGeometry args={[s * 1.6, s * 0.18, s * 0.22]} />{m("#9aa2ab", 0.5, 0.4)}</mesh>
            <mesh position={[-s * 0.2, 0, 0]}><boxGeometry args={[s * 0.6, s * 0.06, s * 1.3]} />{m("#9aa2ab", 0.5, 0.4)}</mesh>
            <mesh position={[-s * 0.7, s * 0.2, 0]}><boxGeometry args={[s * 0.25, s * 0.35, s * 0.04]} />{m("#7d8794", 0.5, 0.4)}</mesh>
          </group>
        );
      })}
    </>
  );
}

function Naval({ f, h, bp }: P) {
  const m = mk(bp);
  if (isCarrier(h)) return <Carrier f={f} h={h} bp={bp} />;
  const grey = "#7d8794", dark = "#3c434c";
  const t = tierH(f);
  const topY = deckY(f, h.bridgeAt) + h.decks * t;
  const gunU = 0.8, gy = deckY(f, gunU);
  const r = Math.max(half(f, gunU) * 0.38, 0.25);
  const vlsU = 0.7;
  const helo = h.loa > 80;
  return (
    <>
      {/* Main gun */}
      <group position={[X(f, gunU), gy, 0]}>
        <mesh position={[0, r * 0.35, 0]}><cylinderGeometry args={[r * 0.9, r, r * 0.7, 20]} />{m(grey, 0.45, 0.5)}</mesh>
        <mesh position={[r * 0.1, r * 0.85, 0]} scale={[1.2, 0.7, 0.9]}><sphereGeometry args={[r * 0.75, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />{m(grey, 0.45, 0.5)}</mesh>
        <mesh position={[r * 1.6, r * 0.9, 0]} rotation={[0, 0, Math.PI / 2 - 0.08]}><cylinderGeometry args={[r * 0.08, r * 0.11, r * 2.6, 10]} />{m(dark, 0.4, 0.7)}</mesh>
      </group>
      {/* Vertical launch cells */}
      {Array.from({ length: 12 }, (_, i) => {
        const w = half(f, vlsU) * 0.5;
        return <mesh key={i} position={[X(f, vlsU) + ((i % 6) - 2.5) * w * 0.34, deckY(f, vlsU) + 0.02, (Math.floor(i / 6) - 0.5) * w * 0.5]}><boxGeometry args={[w * 0.3, Math.max(0.06, f.s * 0.2), w * 0.4]} />{m(i % 3 ? dark : "#59616b", 0.6, 0.4)}</mesh>;
      })}
      {/* Mast: pole, yards, radome, phased-array faces on the bridge */}
      {h.decks > 0 && (
        <group position={[X(f, h.bridgeAt), topY, 0]}>
          <mesh position={[0, t * 1.6, 0]}><cylinderGeometry args={[t * 0.08, t * 0.22, t * 3.2, 6]} />{m(grey)}</mesh>
          {[1.4, 2.4].map((y, k) => <mesh key={k} position={[0, t * y, 0]}><boxGeometry args={[t * 0.08, t * 0.08, half(f, h.bridgeAt) * (1.1 - k * 0.3)]} />{m(dark)}</mesh>)}
          <mesh position={[0, t * 3.4, 0]}><sphereGeometry args={[t * 0.32, 16, 12]} />{m("#e9ecef", 0.4, 0.1)}</mesh>
          {[1, -1].map((s) => <mesh key={s} position={[t * 0.4, -t * 0.4, s * half(f, h.bridgeAt) * 0.6]} rotation={[0, s * 0.6, 0]}><boxGeometry args={[t * 0.06, t * 0.7, t * 0.7]} />{m("#4a525c", 0.3, 0.6)}</mesh>)}
        </group>
      )}
      {/* CIWS mounts */}
      {ciwsStations(f, h).map((u) => (
        <group key={u} position={[X(f, u), deckY(f, u), 0]}>
          <mesh position={[0, t * 0.04, 0]}><cylinderGeometry args={[t * 0.3, t * 0.32, t * 0.08, 16]} />{m(grey, 0.6, 0.4)}</mesh>
          <mesh position={[0, t * 0.25, 0]}><cylinderGeometry args={[t * 0.18, t * 0.22, t * 0.5, 12]} />{m("#dfe2e5", 0.4, 0.2)}</mesh>
          <mesh position={[0, t * 0.6, 0]}><sphereGeometry args={[t * 0.2, 12, 10]} />{m("#f1f2f3", 0.4, 0.2)}</mesh>
          <mesh position={[t * 0.35, t * 0.45, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[t * 0.03, t * 0.03, t * 0.5, 6]} />{m(dark)}</mesh>
        </group>
      ))}
      {/* Helicopter deck with markings */}
      {helo && (
        <group position={[X(f, 0.09), deckY(f, 0.09) + 0.03, 0]}>
          <mesh><boxGeometry args={[f.L * 0.14, 0.04, half(f, 0.09) * 1.8]} />{m("#4b535c", 0.9, 0.1)}</mesh>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[half(f, 0.09) * 0.5, half(f, 0.09) * 0.56, 32]} />{bp ? WIRE : <meshBasicMaterial color="#f2d23c" side={THREE.DoubleSide} />}</mesh>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[f.L * 0.13, half(f, 0.09) * 0.05]} />{bp ? WIRE : <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} />}</mesh>
        </group>
      )}
      {/* Hull number */}
      {!bp && [1, -1].map((s) => { const p = pt(f, 0.86, 0.78, s); return <mesh key={s} position={[p[0], p[1], p[2] + s * 0.02]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[f.D * 0.5, f.D * 0.22]} /><meshBasicMaterial color="#f3f4f5" side={THREE.DoubleSide} /></mesh>; })}
    </>
  );
}

function Merchant({ f, h, bp }: P) {
  const m = mk(bp);
  const cranes = h.loa > 60 ? [0.34, 0.62] : [0.5];
  return (
    <>
      {cranes.map((u, i) => {
        const y = deckY(f, u), hh = f.D * 0.9, s = i % 2 ? 1 : -1;
        const base: [number, number, number] = [X(f, u), y, s * half(f, u) * 0.7];
        const top: [number, number, number] = [X(f, u), y + hh, base[2]];
        const tip: [number, number, number] = [X(f, u) + f.L * 0.07, y + hh * 0.85, -s * half(f, u) * 0.3];
        return (
          <group key={u}>
            <Rod a={base} b={top} r={f.D * 0.04} m={m("#e0a53a", 0.5, 0.4)} />
            <mesh position={[top[0], top[1], top[2]]}><boxGeometry args={[f.D * 0.14, f.D * 0.12, f.D * 0.14]} />{m("#e0a53a", 0.5, 0.4)}</mesh>
            <Rod a={[base[0], y + hh * 0.25, base[2]]} b={tip} r={f.D * 0.02} m={m("#d6982f", 0.5, 0.4)} />
            <Rod a={top} b={tip} r={f.D * 0.006} m={m("#222")} />
            <Rod a={tip} b={[tip[0], y + hh * 0.3, tip[2]]} r={f.D * 0.004} m={m("#222")} />
          </group>
        );
      })}
      {/* Forecastle breakwater */}
      <mesh position={[X(f, 0.88), deckY(f, 0.88) + f.D * 0.06, 0]} rotation={[0, 0, 0.2]}><boxGeometry args={[f.D * 0.05, f.D * 0.12, half(f, 0.88) * 1.7]} />{m("#c9cdd1")}</mesh>
      {/* Draft marks */}
      {!bp && [0.02, 0.5, 0.97].flatMap((u) => [1, -1].map((s) => {
        const p = pt(f, u, 0.35, s);
        return <mesh key={`${u}${s}`} position={[p[0], p[1], p[2] + s * 0.02]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[f.D * 0.04, f.D * 0.5]} /><meshBasicMaterial color="#f5f5f5" side={THREE.DoubleSide} /></mesh>;
      }))}
    </>
  );
}

function Fishing({ f, h, bp }: P) {
  const m = mk(bp);
  const yS = deckY(f, 0.04), w = half(f, 0.04);
  const gh = Math.max(f.D * 0.8, 2.4 * f.s);
  const mastU = Math.min(0.9, h.bridgeAt - 0.08), my = deckY(f, mastU), mh = Math.max(f.D * 1.3, 4 * f.s);
  const r = Math.max(f.D * 0.025, 0.05);
  return (
    <>
      {/* Stern gallows (A-frame) */}
      {[1, -1].map((s) => <Rod key={s} a={[X(f, 0.03), yS, s * w * 0.8]} b={[X(f, 0.01), yS + gh, s * w * 0.6]} r={r} m={m("#f26b1d", 0.5, 0.4)} />)}
      <Rod a={[X(f, 0.01), yS + gh, w * 0.6]} b={[X(f, 0.01), yS + gh, -w * 0.6]} r={r} m={m("#f26b1d", 0.5, 0.4)} />
      {/* Stern ramp */}
      <mesh position={[X(f, 0.05), yS - f.D * 0.15, 0]} rotation={[0, 0, 0.5]}><boxGeometry args={[f.L * 0.06, 0.04, w * 0.7]} />{m("#4a4f55", 0.8)}</mesh>
      {/* Net drums */}
      {[0.13, 0.2].map((u) => (
        <group key={u} position={[X(f, u), deckY(f, u) + f.D * 0.12, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[f.D * 0.12, f.D * 0.12, half(f, u) * 1.2, 16]} />{m("#2f6e4a", 0.9, 0)}</mesh>
          {[1, -1].map((s) => <mesh key={s} position={[0, 0, s * half(f, u) * 0.62]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[f.D * 0.18, f.D * 0.18, 0.04, 16]} />{m("#c8ccd0")}</mesh>)}
        </group>
      ))}
      {/* Mast + outrigger booms */}
      <Rod a={[X(f, mastU), my, 0]} b={[X(f, mastU), my + mh, 0]} r={r * 1.2} m={m("#e8e8e4")} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Rod a={[X(f, mastU), my + mh * 0.2, s * half(f, mastU) * 0.3]} b={[X(f, mastU), my + mh * 0.75, s * (half(f, mastU) + f.B * 0.9)]} r={r * 0.7} m={m("#e8e8e4")} />
          <Rod a={[X(f, mastU), my + mh, 0]} b={[X(f, mastU), my + mh * 0.75, s * (half(f, mastU) + f.B * 0.9)]} r={r * 0.2} m={m("#222")} />
          <Rod a={[X(f, mastU), my + mh * 0.75, s * (half(f, mastU) + f.B * 0.9)]} b={[X(f, mastU), f.T * 0.8, s * (half(f, mastU) + f.B * 0.9)]} r={r * 0.15} m={m("#222")} />
        </group>
      ))}
      {/* Working floodlights */}
      {[0.35, 0.65].map((k) => <mesh key={k} position={[X(f, mastU), my + mh * k, 0]}><boxGeometry args={[r * 3, r * 2, r * 5]} />{bp ? WIRE : <meshStandardMaterial color="#fff6d0" emissive="#ffe9a0" emissiveIntensity={1.2} />}</mesh>)}
    </>
  );
}

function Cruise({ f, h, bp }: P) {
  const m = mk(bp);
  const t = tierH(f);
  const u0 = h.bridgeAt;
  const topY = deckY(f, u0) + h.decks * t;
  const len = f.L * 0.62;
  const w = half(f, u0) * 2 * (0.86 - Math.max(0, h.decks - 1) * 0.07);
  const cx = X(f, u0);
  return (
    <>
      {/* Balcony rows on every tier */}
      {!bp && Array.from({ length: h.decks }, (_, i) => [1, -1].map((s) => (
        <mesh key={`${i}${s}`} position={[cx, deckY(f, u0) + (i + 0.35) * t, s * (half(f, u0) * (0.86 - i * 0.07) + 0.01)]}>
          <boxGeometry args={[len * (1 - i * 0.12) * 0.96, t * 0.08, 0.02]} /><meshStandardMaterial color="#c9d4dc" metalness={0.6} roughness={0.2} />
        </mesh>
      )))}
      {/* Lido pool + sun deck */}
      <mesh position={[cx - len * 0.12, topY + 0.02, 0]}><boxGeometry args={[len * 0.18, 0.05, w * 0.4]} />{bp ? WIRE : <meshStandardMaterial color="#26c6e8" emissive="#0aa3c8" emissiveIntensity={0.35} roughness={0.05} />}</mesh>
      <mesh position={[cx + len * 0.12, topY + 0.02, 0]}><boxGeometry args={[len * 0.22, 0.04, w * 0.8]} />{m("#a7845a", 0.9, 0)}</mesh>
      {/* Water slide */}
      <mesh position={[cx - len * 0.3, topY + t * 0.6, w * 0.25]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[t * 0.6, t * 0.07, 8, 28, Math.PI * 1.6]} />{m("#f7931a", 0.4, 0.1)}</mesh>
      {/* Lifeboat rows along the promenade */}
      {[1, -1].flatMap((s) => Array.from({ length: 8 }, (_, i) => {
        const u = u0 - 0.24 + i * 0.065;
        return <mesh key={`${s}${i}`} position={[X(f, u), deckY(f, u) + t * 1.2, s * (half(f, u) * 0.9)]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]}><capsuleGeometry args={[t * 0.22, t * 0.9, 4, 8]} />{m("#f26b1d", 0.6, 0)}</mesh>;
      }))}
      {/* Glass atrium at the bridge front */}
      <mesh position={[cx + len * 0.46, topY - t * 0.5, 0]}><boxGeometry args={[t * 0.5, t * 0.9, w * 0.7]} />{bp ? WIRE : <meshStandardMaterial color="#1a3550" metalness={0.8} roughness={0.08} />}</mesh>
    </>
  );
}

function Yacht({ f, h, bp }: P) {
  const m = mk(bp);
  const t = tierH(f);
  const u0 = h.bridgeAt;
  const topY = deckY(f, u0) + h.decks * t;
  const w = half(f, u0);
  const cx = X(f, u0);
  return (
    <>
      {/* Modern faired targa arch: tapered pillars seated on the sundeck, flat equipment plate, radome on its base */}
      {(() => {
        const ax = cx - f.L * 0.05, ah = t * 0.9, rake = t * 0.25, pz = w * 0.55;
        return (
          <>
            {[1, -1].map((s) => (
              <mesh key={s} position={[ax - rake / 2, topY + ah / 2, s * pz]} rotation={[0, 0, Math.atan2(rake, ah)]}>
                <boxGeometry args={[f.L * 0.035, ah * 1.03, t * 0.12]} />{m("#e9eae6", 0.3, 0.3)}
              </mesh>
            ))}
            {[1, -1].map((s) => <mesh key={`pad${s}`} position={[ax, topY + 0.01, s * pz]}><boxGeometry args={[f.L * 0.05, 0.02, t * 0.2]} />{m("#cfd0cc")}</mesh>)}
            <mesh position={[ax - rake, topY + ah + t * 0.04, 0]}><boxGeometry args={[f.L * 0.06, t * 0.08, pz * 2 + t * 0.12]} />{m("#e9eae6", 0.3, 0.3)}</mesh>
            <mesh position={[ax - rake, topY + ah + t * 0.12, 0]}><cylinderGeometry args={[t * 0.13, t * 0.15, t * 0.08, 24]} />{m("#dcdcd8")}</mesh>
            <mesh position={[ax - rake, topY + ah + t * 0.16, 0]}><sphereGeometry args={[t * 0.13, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />{m("#f4f4f2", 0.4, 0.1)}</mesh>
            {/* Masthead light on a short whip, seated on the dome */}
            <mesh position={[ax - rake, topY + ah + t * 0.37, 0]}><cylinderGeometry args={[t * 0.015, t * 0.02, t * 0.16, 6]} />{m("#d8dadc")}</mesh>
            {!bp && <mesh position={[ax - rake, topY + ah + t * 0.48, 0]}><sphereGeometry args={[t * 0.035, 8, 8]} /><meshStandardMaterial color="#fff7dc" emissive="#fff7dc" emissiveIntensity={2} toneMapped={false} /></mesh>}
          </>
        );
      })()}
      {/* Tinted wraparound glazing */}
      {!bp && Array.from({ length: h.decks }, (_, i) => (
        <mesh key={i} position={[cx + f.L * 0.06, deckY(f, u0) + (i + 0.55) * t, 0]}>
          <boxGeometry args={[f.L * 0.34 * (1 - i * 0.12) * 0.7, t * 0.42, w * 2 * (0.86 - i * 0.07) * 1.02]} />
          <meshStandardMaterial color="#0b1620" metalness={0.9} roughness={0.05} />
        </mesh>
      ))}
      {/* Swim platform + loungers */}
      <mesh position={[X(f, 0) - f.L * 0.025, f.T * 1.3, 0]}><boxGeometry args={[f.L * 0.05, 0.05, half(f, 0.02) * 1.8]} />{m("#a7845a", 0.9, 0)}</mesh>
      {[-1, 0, 1].map((k) => <mesh key={k} position={[X(f, 0.12), deckY(f, 0.12) + 0.06, k * w * 0.45]}><boxGeometry args={[f.L * 0.05, 0.1, w * 0.3]} />{m("#f2f0ea", 0.9, 0)}</mesh>)}
      {/* Tender on the foredeck */}
      {h.loa > 25 && <mesh position={[X(f, 0.75), deckY(f, 0.75) + t * 0.25, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.5]}><capsuleGeometry args={[t * 0.25, t * 1.2, 4, 10]} />{m("#1f2a36", 0.5, 0.2)}</mesh>}
    </>
  );
}

/** Personal watercraft: saddle, handlebar pod, footwells, jet nozzle. */
function JetSki({ f, bp, omitPropulsion }: P) {
  const m = mk(bp);
  const y = (u: number) => deckY(f, u);
  return (
    <>
      <mesh position={[X(f, 0.38), y(0.38) + f.D * 0.22, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.75]}><capsuleGeometry args={[f.B * 0.2, f.L * 0.32, 6, 14]} />{m("#14171c", 0.8, 0)}</mesh>
      <mesh position={[X(f, 0.62), y(0.62) + f.D * 0.3, 0]} rotation={[0, 0, 0.5]}><boxGeometry args={[f.L * 0.16, f.D * 0.35, f.B * 0.55]} />{m("#f7931a", 0.35, 0.2)}</mesh>
      <mesh position={[X(f, 0.6), y(0.6) + f.D * 0.6, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[f.B * 0.025, f.B * 0.025, f.B * 0.85, 8]} />{m("#c0c4c8", 0.3, 0.8)}</mesh>
      {[1, -1].map((s) => <mesh key={s} position={[X(f, 0.6), y(0.6) + f.D * 0.6, s * f.B * 0.43]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[f.B * 0.04, f.B * 0.04, f.B * 0.14, 8]} />{m("#111", 0.9, 0)}</mesh>)}
      <mesh position={[X(f, 0.63), y(0.63) + f.D * 0.5, 0]}><boxGeometry args={[f.L * 0.05, f.D * 0.08, f.B * 0.25]} />{bp ? WIRE : <meshStandardMaterial color="#4fd8ff" emissive="#4fd8ff" emissiveIntensity={0.6} />}</mesh>
      {[1, -1].map((s) => <mesh key={s} position={[X(f, 0.35), y(0.35) + 0.02, s * f.B * 0.36]}><boxGeometry args={[f.L * 0.32, 0.03, f.B * 0.16]} />{m("#2a2f36", 0.9, 0)}</mesh>)}
      {!omitPropulsion && <mesh position={[X(f, 0) - f.L * 0.02, f.T * 0.9, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[f.D * 0.12, f.D * 0.16, f.L * 0.06, 14]} />{m("#3a3f46", 0.3, 0.8)}</mesh>}
      {[1, -1].map((s) => { const p = pt(f, 0.55, 0.55, s); return <mesh key={s} position={[p[0], p[1], p[2] + s * 0.01]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[f.L * 0.4, f.D * 0.12]} />{bp ? WIRE : <meshBasicMaterial color="#4fd8ff" side={THREE.DoubleSide} />}</mesh>; })}
    </>
  );
}

export function TypeKit(p: P) {
  switch (p.h.type) {
    case "naval": return <Naval {...p} />;
    case "merchant": return <Merchant {...p} />;
    case "fishing": return <Fishing {...p} />;
    case "cruise": return <Cruise {...p} />;
    case "yacht": return <Yacht {...p} />;
    case "pwc": return <JetSki {...p} />;
    default: return null;
  }
}
