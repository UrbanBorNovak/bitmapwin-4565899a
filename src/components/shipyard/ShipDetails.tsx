import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Hull } from "@/lib/shipyard";
import { deckhouseTier, pt, sheer, type Frame } from "./ship-frame";

/** Fine hull and deck detail shared by every role: plating seams, bilge keels, draft marks,
 *  load line, bow thruster, navigation lights, rotating radar, mooring gear and keel blocks. Look only. */
type P = { f: Frame; h: Hull; bp: boolean; dock: boolean };
const WIRE = <meshBasicMaterial color="#4fd8ff" wireframe />;
const deckY = (f: Frame, u: number) => f.D + sheer(u, f.D);

export function ShipDetails({ f, h, bp, dock }: P) {
  const pwc = h.type === "pwc";
  const sail = h.masts > 0;
  const tz = f.T / f.D;
  const k = Math.max(0.5 * f.s, f.D * 0.04); // detail size unit
  const m = (c: string, rough = 0.5, metal = 0.4) => (bp ? WIRE : <meshStandardMaterial color={c} roughness={rough} metalness={metal} />);
  const glow = (c: string) => (bp ? WIRE : <meshStandardMaterial color={c} emissive={c} emissiveIntensity={2.2} toneMapped={false} />);

  const seams = useMemo(() => {
    const seg: number[] = [];
    const out = (p: readonly [number, number, number]) => [p[0], p[1], p[2] * 1.004 + Math.sign(p[2]) * 0.004];
    for (const side of [1, -1]) {
      for (let s = 1; s < 7; s++) {
        const zr = s / 7;
        for (let i = 2; i < 46; i++) seg.push(...out(pt(f, i / 48, zr, side)), ...out(pt(f, (i + 1) / 48, zr, side)));
      }
      for (let i = 2; i < 47; i += 2) for (let j = 1; j < 10; j++)
        seg.push(...out(pt(f, i / 48, (j - 1) / 10 + 0.02, side)), ...out(pt(f, i / 48, j / 10, side)));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3)); return g;
  }, [f]);

  const radar = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (radar.current) radar.current.rotation.y += Math.min(dt, 0.05) * 2.4; });

  // Bulbous-bow body: one smooth teardrop profile revolved about the fore-aft axis, in unit
  // length/breadth/depth so the caller can scale it to the hull. Fat aft (fairs into the stem),
  // rounded nose forward, widest just aft of the stem plane.
  const bulbGeo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const N = 30;
    const a = 0.46, c = -0.12, R = 0.5;   // body ellipse: full aft, tapering forward
    const rn = 0.17, xc = 0.55 - rn;      // rounded nose
    const blend = (p: number, q: number) => 0.5 * (p + q + Math.hypot(p - q, 0.03));
    for (let i = 0; i <= N; i++) {
      const x = -0.58 + (i / N) * 1.13;
      const e = 1 - ((x - c) / a) ** 2;
      const g = 1 - ((x - xc) / rn) ** 2;
      pts.push(new THREE.Vector2(blend(e > 0 ? R * Math.sqrt(e) : 0, g > 0 ? rn * Math.sqrt(g) : 0), x));
    }
    const g = new THREE.LatheGeometry(pts, 32);
    g.rotateZ(-Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => bulbGeo.dispose(), [bulbGeo]);

  if (pwc) {
    return (
      <>
        <mesh position={[(0.86 - 0.5) * f.L, deckY(f, 0.86) + k * 0.4, f.B * 0.18]}><sphereGeometry args={[k * 0.18, 8, 8]} />{glow("#ff2a2a")}</mesh>
        <mesh position={[(0.86 - 0.5) * f.L, deckY(f, 0.86) + k * 0.4, -f.B * 0.18]}><sphereGeometry args={[k * 0.18, 8, 8]} />{glow("#22ff66")}</mesh>
      </>
    );
  }

  const tierH = Math.max(2.6 * f.s, f.D * 0.16);
  const bx = (h.bridgeAt - 0.5) * f.L;
  const bw = deckhouseTier(f, h, Math.max(0, h.decks - 1)).width / 2;
  const bridgeTop = deckY(f, h.bridgeAt) + Math.max(1, h.decks) * tierH;
  const draftUs = [0.035, 0.5, 0.955];
  const marks: [number, number, number, number][] = [];
  for (const u of draftUs) for (const side of [1, -1]) for (let j = 1; j <= 6; j++) {
    const zr = (tz * 1.25 * j) / 6;
    const p = pt(f, u, zr, side);
    if (u === 0.5 && j % 2) continue;
    marks.push([p[0], p[1], p[2] + side * 0.012, side]);
  }
  const plim = (side: number) => pt(f, 0.5, Math.min(0.95, tz + 0.08), side);
  const thr = (side: number) => pt(f, 0.9, tz * 0.45, side);
  const moor = [0.12, 0.24, 0.76, 0.88];

  return (
    <>
      {!bp && <lineSegments geometry={seams}><lineBasicMaterial color="#000000" transparent opacity={0.18} /></lineSegments>}

      {/* Bulbous bow: hydrodynamic teardrop projecting ahead of the forefoot, below the waterline.
          Width follows the hull's own breadth at the stem, so large hulls get a bulb that reads. */}
      {h.keel === "bulb" && (() => {
        const hullW = f.B * f.hb(1, tz * 0.42); // hull width at the stem, at bulb depth
        const bl = Math.max(f.L * 0.065, f.T * 1.25), bh = f.T * 0.45, bwid = Math.max(hullW, bh * 0.9);
        const stem = pt(f, 1, tz * 0.4, 1)[0];
        const anti = h.type === "naval" ? "#3a2a2a" : "#7c2622";
        return (
          <group name="bulbous-bow" position={[stem - bl * 0.05, f.T * 0.42, 0]}>
            <mesh geometry={bulbGeo} scale={[bl, bh, bwid]} castShadow>{m(anti, 0.55, 0.3)}</mesh>
          </group>
        );
      })()}

      {/* Bilge keels */}
      {[1, -1].map((side) => Array.from({ length: 10 }, (_, i) => {
        const u = 0.33 + i * 0.034;
        const p = pt(f, u, 0.1, side);
        return (
          <mesh key={`${side}${i}`} position={[p[0], p[1], p[2] + side * k * 0.12]} rotation={[side * 0.7, 0, 0]}>
            <boxGeometry args={[f.L * 0.036, k * 0.05, k * 0.45]} />{m("#4a1c19", 0.7, 0.3)}
          </mesh>
        );
      }))}

      {/* Draft marks + Plimsoll load line */}
      {marks.map(([x, y, z, side], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[k * 0.35, k * 0.12]} />{bp ? WIRE : <meshBasicMaterial color="#f4f1e8" side={THREE.DoubleSide} />}
        </mesh>
      ))}
      {!sail && f.L > 0 && [1, -1].map((side) => {
        const p = plim(side);
        return (
          <group key={side} position={[p[0], p[1], p[2] + side * 0.015]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
            <mesh><ringGeometry args={[k * 0.32, k * 0.4, 24]} />{bp ? WIRE : <meshBasicMaterial color="#f4f1e8" side={THREE.DoubleSide} />}</mesh>
            <mesh><planeGeometry args={[k * 1.1, k * 0.07]} />{bp ? WIRE : <meshBasicMaterial color="#f4f1e8" side={THREE.DoubleSide} />}</mesh>
            <mesh position={[k * 1.0, k * 0.1, 0]}><planeGeometry args={[k * 0.06, k * 0.7]} />{bp ? WIRE : <meshBasicMaterial color="#f4f1e8" side={THREE.DoubleSide} />}</mesh>
          </group>
        );
      })}

      {/* Bow thruster tunnel */}
      {!sail && h.loa > 25 && [1, -1].map((side) => {
        const p = thr(side);
        return (
          <group key={side} position={[p[0], p[1], p[2] + side * 0.01]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
            <mesh><circleGeometry args={[k * 0.42, 20]} />{bp ? WIRE : <meshStandardMaterial color="#0b0c0d" roughness={0.9} side={THREE.DoubleSide} />}</mesh>
            {[0, 1, 2].map((g) => <mesh key={g} position={[0, (g - 1) * k * 0.22, 0.004]}><planeGeometry args={[k * 0.8, k * 0.04]} />{m("#9a9da0")}</mesh>)}
          </group>
        );
      })}

      {/* Navigation lights: port red (-z), starboard green (+z), masthead and stern white */}
      {!sail && h.decks > 0 && (
        <>
          <mesh position={[bx + k * 0.3, bridgeTop - tierH * 0.4, -bw * 1.02]}><boxGeometry args={[k * 0.25, k * 0.25, k * 0.12]} />{glow("#ff2222")}</mesh>
          <mesh position={[bx + k * 0.3, bridgeTop - tierH * 0.4, bw * 1.02]}><boxGeometry args={[k * 0.25, k * 0.25, k * 0.12]} />{glow("#1dff6a")}</mesh>
          {h.type !== "yacht" && <mesh position={[bx - k * 0.6, bridgeTop + tierH * 1.9 + k * 0.16, 0]}><sphereGeometry args={[k * 0.16, 10, 10]} />{glow("#fff7dc")}</mesh>}
        </>
      )}
      <mesh position={[-f.L * 0.5 + k * 0.2, deckY(f, 0.01) + k * 0.6, 0]}><sphereGeometry args={[k * 0.13, 8, 8]} />{glow("#fff7dc")}</mesh>

      {/* Radar mast with rotating scanner */}
      {/* Yachts carry their radar on the targa arch (ShipTypeKit), never a second mast beside it */}
      {!sail && h.type !== "naval" && h.type !== "yacht" && h.decks > 0 && (
        <group position={[bx - k * 0.6, bridgeTop, 0]}>
          <mesh position={[0, k * 0.04, 0]}><cylinderGeometry args={[k * 0.22, k * 0.22, k * 0.08, 10]} />{m("#9a9da0")}</mesh>
          <mesh position={[0, tierH * 0.95, 0]}><cylinderGeometry args={[k * 0.05, k * 0.1, tierH * 1.9, 8]} />{m("#d8dadc", 0.4, 0.6)}</mesh>
          <mesh position={[0, tierH * 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[k * 0.04, k * 0.04, bw * 1.1, 6]} />{m("#d8dadc", 0.4, 0.6)}</mesh>
          <group ref={radar} position={[0, tierH * 1.28, 0]}>
            <mesh position={[0, -k * 0.1, 0]}><cylinderGeometry args={[k * 0.12, k * 0.14, k * 0.2, 10]} />{m("#2a2c30")}</mesh>
            <mesh><boxGeometry args={[k * 0.14, k * 0.1, Math.min(bw * 0.9, k * 3)]} />{m("#f1f1ee", 0.3, 0.2)}</mesh>
          </group>
          <mesh position={[0, tierH * 1.05, bw * 0.45]}><sphereGeometry args={[k * 0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />{m("#f6f6f2", 0.3, 0.1)}</mesh>
        </group>
      )}

      {/* Mooring stations: twin bollards and fairleads, windlass with chain to the hawse */}
      {moor.flatMap((u) => [1, -1].map((side) => {
        const p = pt(f, u, 1, side);
        const z = p[2] * 0.82;
        return (
          <group key={`${u}${side}`} position={[p[0], p[1], z]}>
            {[-1, 1].map((d) => <mesh key={d} position={[d * k * 0.22, k * 0.18, 0]}><cylinderGeometry args={[k * 0.09, k * 0.11, k * 0.36, 10]} />{m("#1d2023")}</mesh>)}
            <mesh position={[0, k * 0.05, 0]}><boxGeometry args={[k * 0.7, k * 0.08, k * 0.28]} />{m("#1d2023")}</mesh>
            <mesh position={[0, k * 0.15, (p[2] - z) * 0.9]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[k * 0.12, k * 0.04, 6, 12]} />{m("#2b2e31")}</mesh>
          </group>
        );
      }))}
      {!sail && h.loa > 25 && [1, -1].map((side) => {
        const u = 0.9;
        const z = side * (f.B / 2) * f.hb(u, 1) * 0.35;
        return (
          <group key={side} position={[(u - 0.5) * f.L, deckY(f, u), z]}>
            <mesh position={[0, k * 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[k * 0.3, k * 0.3, k * 0.22, 16]} />{m("#3d4a3f")}</mesh>
            <mesh position={[0, k * 0.35, side * k * 0.2]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[k * 0.36, k * 0.36, k * 0.05, 16]} />{m("#b1281e")}</mesh>
            <mesh position={[0, k * 0.12, 0]}><boxGeometry args={[k * 0.7, k * 0.24, k * 0.5]} />{m("#3d4a3f")}</mesh>
            {Array.from({ length: 7 }, (_, i) => (
              <mesh key={i} position={[k * (0.4 + i * 0.16), k * 0.08, side * k * 0.1 * i]} rotation={[0, 0, i % 2 ? Math.PI / 2 : 0]}>
                <torusGeometry args={[k * 0.06, k * 0.02, 4, 8]} />{m("#202226")}
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Mushroom ventilators on the forecastle and aft deck */}
      {!sail && [0.8, 0.83, 0.16, 0.2].flatMap((u, i) => [1, -1].map((side) => {
        const z = side * (f.B / 2) * f.hb(u, 1) * 0.55;
        return (
          <group key={`${i}${side}`} position={[(u - 0.5) * f.L, deckY(f, u), z]}>
            <mesh position={[0, k * 0.25, 0]}><cylinderGeometry args={[k * 0.07, k * 0.07, k * 0.5, 8]} />{m("#d9dcdf")}</mesh>
            <mesh position={[0, k * 0.52, 0]}><sphereGeometry args={[k * 0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />{m("#d9dcdf")}</mesh>
          </group>
        );
      }))}

      {/* Drydock keel and bilge blocks (only on the stand) */}
      {dock && Array.from({ length: 9 }, (_, i) => {
        const u = 0.12 + i * 0.095;
        const p = pt(f, u, 0, 1);
        const bh = k * 1.6;
        return (
          <group key={i} position={[p[0], p[1] - bh / 2, 0]}>
            <mesh><boxGeometry args={[k * 0.9, bh, k * 1.5]} />{m("#8d8a82", 0.95, 0)}</mesh>
            <mesh position={[0, bh / 2 - k * 0.08, 0]}><boxGeometry args={[k * 1.0, k * 0.16, k * 1.6]} />{m("#6b4a2b", 0.9, 0)}</mesh>
            {i % 2 === 0 && [1, -1].map((side) => {
              const q = pt(f, u, 0.12, side);
              const sh = q[1] - p[1] + bh;
              return <mesh key={side} position={[0, sh / 2 - bh / 2, q[2] * 0.92]}><boxGeometry args={[k * 0.5, sh, k * 0.5]} />{m("#8d8a82", 0.95, 0)}</mesh>;
            })}
          </group>
        );
      })}
    </>
  );
}
