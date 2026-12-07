import { useEffect, useState } from "react";
import * as THREE from "three";
import type { Hull } from "@/lib/shipyard";
import { effectivePlacement, liveryTextureUrl } from "@/lib/shipyard-livery";
import { deckhouseTier, mastLayout, pt, sheer, tierHeight, type Frame } from "./ship-frame";

/** Loads an image inscription live from ordinals.com; null until it arrives or when it isn't an image. */
function useInscriptionTexture(id: string) {
  const [tex, setTex] = useState<{ t: THREE.Texture; aspect: number } | null>(null);
  useEffect(() => {
    let live = true, loaded: THREE.Texture | null = null;
    setTex(null);
    const l = new THREE.TextureLoader(); l.setCrossOrigin("anonymous");
    l.load(liveryTextureUrl(id), (t) => {
      loaded = t;
      if (!live) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const img = t.image as { width?: number; height?: number } | undefined;
      const w = img?.width ?? 1, hh = img?.height ?? 1;
      // Pixel art stays crisp.
      if (Math.max(w, hh) <= 256) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
      setTex({ t, aspect: w / Math.max(1, hh) });
    }, undefined, () => { if (live) { setTex(null); console.warn("[shipyard] livery image could not be loaded", id); } });
    return () => { live = false; loaded?.dispose(); };
  }, [id]);
  return tex;
}

type Spot = { pos: [number, number, number]; rot: [number, number, number]; size: number };

/** Every face the art is painted on for this placement, plus the hull station that owns it. */
function spotsFor(f: Frame, h: Hull): { u: number; spots: Spot[] } {
  const deckY = (u: number) => f.D + sheer(u, f.D);
  const X = (u: number) => (u - 0.5) * f.L;
  const half = (u: number) => (f.B / 2) * f.hb(u, 1);
  const place = effectivePlacement(h.livery?.placement ?? "bow", h);
  const t = tierHeight(f);
  if (place === "sail") {
    const m = mastLayout(f, h).find((x) => x.main) ?? mastLayout(f, h)[0];
    if (m) {
      const bx = X(m.u), by = deckY(m.u);
      if (m.square) {
        const sh = m.mh * 0.22, size = Math.min(sh * 0.85, f.B * 1.1);
        const y = by + m.mh * 0.45 - sh / 2;
        return { u: m.u, spots: [1, -1].map((s) => ({ pos: [bx + m.r * 2 + s * 0.03, y, 0], rot: [0, s * Math.PI / 2, 0], size })) };
      }
      return { u: m.u, spots: [1, -1].map((s) => ({ pos: [bx - m.mh * 0.11, by + m.mh * 0.36, s * 0.03], rot: [0, s > 0 ? 0 : Math.PI, 0], size: m.mh * 0.2 })) };
    }
  }
  if (place === "flightdeck") {
    const carrier = h.type === "naval" && h.loa >= 200 && h.beam >= 30;
    if (carrier) return { u: 0.62, spots: [{ pos: [X(0.62), deckY(0.5) + t * 0.5 + t * 0.165, 0], rot: [-Math.PI / 2, 0, Math.PI / 2], size: f.B * 0.8 }] };
    const u = h.type === "naval" ? 0.12 : h.bridgeAt < 0.5 ? 0.72 : 0.25;
    return { u, spots: [{ pos: [X(u), deckY(u) + Math.max(0.03, f.D * 0.01), 0], rot: [-Math.PI / 2, 0, Math.PI / 2], size: Math.min(half(u) * 1.5, f.L * 0.12) }] };
  }
  if (place === "bridge") {
    const u0 = h.bridgeAt, { width, length: len } = deckhouseTier(f, h);
    const z = width / 2 * 1.01 + 0.03, size = Math.min(t * 0.8, len * 0.8);
    return { u: u0, spots: [1, -1].map((s) => ({ pos: [X(u0), deckY(u0) + t * 0.5, s * z], rot: [0, s > 0 ? 0 : Math.PI, 0], size })) };
  }
  const u = 0.8, a = pt(f, 0.76, 0.62, 1), b = pt(f, 0.84, 0.62, 1);
  const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  return {
    u, spots: [1, -1].map((s) => {
      const p = pt(f, u, 0.62, s);
      return { pos: [p[0], p[1], p[2] + s * 0.03], rot: [0, s > 0 ? yaw : Math.PI - yaw, 0], size: Math.min(f.D * 0.6, f.L * 0.12) };
    }),
  };
}

/** Block-art livery painted onto the section that holds it; look-only, nothing reads it for physics. */
export function ShipLivery({ f, h, bp, from, to }: { f: Frame; h: Hull; bp: boolean; from: number; to: number }) {
  const id = h.livery?.inscriptionId ?? "";
  const tex = useInscriptionTexture(id);
  if (!h.livery || bp || !tex) return null;
  const { u, spots } = spotsFor(f, h);
  if (u < from || (u >= to && to < 1)) return null;
  return (
    <group name="block-livery">
      {spots.map((s, i) => {
        const w = tex.aspect >= 1 ? s.size : s.size * tex.aspect, hh = tex.aspect >= 1 ? s.size / tex.aspect : s.size;
        return (
          <mesh key={i} position={s.pos} rotation={s.rot} renderOrder={2}>
            <planeGeometry args={[w, hh]} />
            <meshStandardMaterial map={tex.t} transparent alphaTest={0.02} roughness={0.6} metalness={0.05} polygonOffset polygonOffsetFactor={-4} />
          </mesh>
        );
      })}
    </group>
  );
}
