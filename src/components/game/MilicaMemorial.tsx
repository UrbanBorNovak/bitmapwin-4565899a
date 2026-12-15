/**
 * IN MEMORIAM — a quiet stone stele for Milica Tešić west of the genesis plaza.
 *
 * The portrait is the inscription itself, loaded through the same-origin relay
 * and only once Bitcoin has confirmed it; until then the niche stays empty.
 * It is solid, pays nothing and has no interaction.
 */

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  MEMORIAL,
  MEMORIAL_YAW,
  fetchMemorialStatus,
  memorialPortraitUrl,
  memorialSpot,
  type MemorialStatus,
} from "@/lib/memorial";
import { WORLD_CELL } from "@/lib/player-state";
import { dropSolid, registerSolid } from "@/lib/world-solids";
import { groundY } from "@/lib/world-terrain";
import { NearbyScene } from "./NearbyScene";

const noRaycast = () => {};
const SOLID_KEY = "memorial:milica-tesic";
/** Height of the stele — every other measure is a share of it. */
const U = WORLD_CELL * 0.6;
const BASE = U * 0.12;
const PORTRAIT_H = U * 0.78;
const PORTRAIT_W = (PORTRAIT_H * MEMORIAL.width) / MEMORIAL.height;

function plaqueTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#16140f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#8d8368";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f1ead8";
  ctx.font = '600 92px "Space Grotesk", "DM Sans", sans-serif';
  ctx.fillText(MEMORIAL.name, 512, 100);
  ctx.fillStyle = "#c9bf9f";
  ctx.font = '500 54px "Space Grotesk", "DM Sans", sans-serif';
  ctx.fillText(MEMORIAL.years, 512, 188);
  ctx.font = 'italic 44px "DM Sans", sans-serif';
  ctx.fillText(MEMORIAL.tributeSr, 512, 278);
  ctx.fillStyle = "#9a917a";
  ctx.font = '38px "DM Sans", sans-serif';
  ctx.fillText(MEMORIAL.tributeEn, 512, 344);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function Candle({ x }: { x: number }) {
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!flame.current) return;
    const t = clock.elapsedTime * 7 + x * 40;
    flame.current.scale.setScalar(1 + Math.sin(t) * 0.12 + Math.sin(t * 2.3) * 0.06);
  });
  return (
    <group position={[x, BASE, U * 0.3]}>
      <mesh position={[0, U * 0.06, 0]} raycast={noRaycast}>
        <cylinderGeometry args={[U * 0.028, U * 0.032, U * 0.12, 8]} />
        <meshStandardMaterial color="#efe6cf" roughness={0.8} />
      </mesh>
      <mesh ref={flame} position={[0, U * 0.15, 0]} raycast={noRaycast}>
        <sphereGeometry args={[U * 0.026, 8, 6]} />
        <meshBasicMaterial color="#ffc46b" toneMapped={false} />
      </mesh>
    </group>
  );
}

function Stele() {
  const [status, setStatus] = useState<MemorialStatus>({ state: "unknown" });
  const [portrait, setPortrait] = useState<THREE.Texture | null>(null);
  const plaque = useMemo(plaqueTexture, []);
  useEffect(() => () => plaque?.dispose(), [plaque]);

  // Ask Bitcoin whether the inscription is mined; keep asking while it is not.
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = async () => {
      const next = await fetchMemorialStatus();
      if (!live) return;
      setStatus(next);
      if (next.state !== "confirmed") timer = setTimeout(check, 120_000);
    };
    void check();
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const url = memorialPortraitUrl(status);
  useEffect(() => {
    if (!url) return;
    let live = true;
    let loaded: THREE.Texture | null = null;
    new THREE.TextureLoader().load(
      url,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        loaded = texture;
        if (live) setPortrait(texture);
        else texture.dispose();
      },
      undefined,
      () => {},
    );
    return () => {
      live = false;
      loaded?.dispose();
      setPortrait(null);
    };
  }, [url]);

  return (
    <group rotation={[0, MEMORIAL_YAW, 0]}>
      {/* two low steps */}
      <mesh position={[0, U * 0.03, 0]} raycast={noRaycast}>
        <boxGeometry args={[U * 1.5, U * 0.06, U * 1.1]} />
        <meshStandardMaterial color="#4a4841" roughness={0.95} />
      </mesh>
      <mesh position={[0, U * 0.09, 0]} raycast={noRaycast}>
        <boxGeometry args={[U * 1.2, U * 0.06, U * 0.85]} />
        <meshStandardMaterial color="#57544b" roughness={0.95} />
      </mesh>
      {/* the stele */}
      <mesh position={[0, BASE + U * 0.5, -U * 0.14]} raycast={noRaycast}>
        <boxGeometry args={[U * 0.74, U, U * 0.14]} />
        <meshStandardMaterial color="#23221f" roughness={0.55} metalness={0.1} />
      </mesh>
      {/* the portrait niche — empty stone until the inscription is confirmed */}
      <mesh position={[0, BASE + U * 0.54, -U * 0.068]} raycast={noRaycast}>
        <planeGeometry args={[PORTRAIT_W, PORTRAIT_H]} />
        {portrait ? (
          <meshBasicMaterial map={portrait} toneMapped={false} />
        ) : (
          <meshStandardMaterial color="#6f6b60" roughness={1} />
        )}
      </mesh>
      {/* the plaque, tilted up toward the visitor */}
      <group position={[0, BASE + U * 0.07, U * 0.2]} rotation={[-0.95, 0, 0]}>
        <mesh raycast={noRaycast}>
          <boxGeometry args={[U * 0.78, U * 0.32, U * 0.03]} />
          <meshStandardMaterial color="#16140f" roughness={0.7} />
        </mesh>
        {plaque ? (
          <mesh position={[0, 0, U * 0.016]} raycast={noRaycast}>
            <planeGeometry args={[U * 0.76, (U * 0.76 * 420) / 1024]} />
            <meshBasicMaterial map={plaque} toneMapped={false} />
          </mesh>
        ) : null}
      </group>
      <Candle x={-U * 0.48} />
      <Candle x={U * 0.48} />
    </group>
  );
}

export const MilicaMemorial = memo(function MilicaMemorial() {
  const spot = useMemo(memorialSpot, []);
  useEffect(() => {
    registerSolid(SOLID_KEY, spot.x, spot.z, MEMORIAL.radius * WORLD_CELL);
    return () => dropSolid(SOLID_KEY);
  }, [spot]);
  return (
    <NearbyScene x={spot.x} z={spot.z} radius={40}>
      <group position={[spot.x, groundY(spot.x, spot.z), spot.z]}>
        <Stele />
      </group>
    </NearbyScene>
  );
});
