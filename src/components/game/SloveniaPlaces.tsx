/**
 * SLOVENIA PLACES — a small monument and a name over each real town, peak and
 * sight, standing where the place really is. Castles, churches, the Aljaž
 * Tower on Triglav and clusters of red-roofed houses are built from a handful
 * of plain shapes, and only the ones near the camera are mounted. The four
 * best-known landmarks draw their own model from landmark-models.ts instead.
 */
import { memo, useEffect, useMemo } from "react";
import * as THREE from "three";
import { WORLD_CELL } from "@/lib/player-state";
import { isLandmark, landmarkModel, type LandmarkId } from "@/lib/landmark-models";
import { PLACES, type Place } from "@/lib/slovenia-places";
import { dropSolids, registerSolids } from "@/lib/world-solids";
import { groundY } from "@/lib/world-terrain";
import { NearbyScene } from "./NearbyScene";

const noRaycast = () => {};
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROOF = new THREE.ConeGeometry(0.72, 1, 4, 1).rotateY(Math.PI / 4);
const DRUM = new THREE.CylinderGeometry(1, 1, 1, 10);
const CAP = new THREE.ConeGeometry(1, 1, 10);

const WALL = "#ebe5d6";
const STONE = "#b9b4a6";
const TILE = "#b8452f";
const SLATE = "#4f463f";
const STEEL = "#8f9aa0";
const FLAG = "#d8362b";

type V3 = [number, number, number];

function Block({ at, size, color, geometry = BOX }: { at: V3; size: V3; color: string; geometry?: THREE.BufferGeometry }) {
  return (
    <mesh geometry={geometry} position={at} scale={size} raycast={noRaycast}>
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  );
}

/** A plain house: walls with a four-sided roof on top. */
function House({ at, w, h, roof = TILE }: { at: [number, number]; w: number; h: number; roof?: string }) {
  return (
    <>
      <Block at={[at[0], h / 2, at[1]]} size={[w, h, w]} color={WALL} />
      <Block at={[at[0], h + w * 0.3, at[1]]} size={[w, w * 0.6, w]} color={roof} geometry={ROOF} />
    </>
  );
}

/** A square tower with a pointed roof, base at the ground. */
function Spire({ at, w, h, roof, top }: { at: [number, number]; w: number; h: number; roof: string; top: number }) {
  return (
    <>
      <Block at={[at[0], h / 2, at[1]]} size={[w, h, w]} color={WALL} />
      <Block at={[at[0], h + top / 2, at[1]]} size={[w, top, w]} color={roof} geometry={ROOF} />
    </>
  );
}

function Flag({ at, h }: { at: [number, number]; h: number }) {
  return (
    <>
      <Block at={[at[0], h / 2, at[1]]} size={[0.012, h, 0.012]} color={SLATE} />
      <Block at={[at[0] + 0.05, h - 0.035, at[1]]} size={[0.09, 0.06, 0.008]} color={FLAG} />
    </>
  );
}

/** One of the four modelled landmarks: a single vertex-coloured mesh. */
function Landmark({ id }: { id: LandmarkId }) {
  const { geometry } = landmarkModel(id);
  return (
    <mesh geometry={geometry} raycast={noRaycast}>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}

function Monument({ place }: { place: Place }) {
  switch (place.kind) {
    case "castle":
      return (
        <>
          <Block at={[0, 0.09, 0]} size={[0.62, 0.18, 0.44]} color={STONE} />
          <Block at={[0, 0.22, 0]} size={[0.5, 0.1, 0.32]} color={WALL} />
          <Block at={[0, 0.33, 0]} size={[0.56, 0.14, 0.4]} color={TILE} geometry={ROOF} />
          <Spire at={[0.26, 0.17]} w={0.14} h={0.5} roof={TILE} top={0.14} />
          <Flag at={[0.26, 0.17]} h={0.82} />
        </>
      );
    case "church":
      return (
        <>
          <Block at={[0.08, 0.1, 0]} size={[0.42, 0.2, 0.22]} color={WALL} />
          <Block at={[0.08, 0.27, 0]} size={[0.46, 0.16, 0.3]} color={TILE} geometry={ROOF} />
          <Spire at={[-0.2, 0]} w={0.13} h={0.56} roof={SLATE} top={0.26} />
        </>
      );
    case "tower":
      // The Aljaž Tower: a small steel drum with a pointed cap and a flag.
      return (
        <>
          <Block at={[0, 0.03, 0]} size={[0.3, 0.06, 0.3]} color={STONE} />
          <Block at={[0, 0.2, 0]} size={[0.09, 0.28, 0.09]} color={STEEL} geometry={DRUM} />
          <Block at={[0, 0.4, 0]} size={[0.11, 0.12, 0.11]} color={STEEL} geometry={CAP} />
          <Flag at={[0, 0]} h={0.62} />
        </>
      );
    case "peak":
      return (
        <>
          <Block at={[0, 0.05, 0]} size={[0.2, 0.1, 0.2]} color={STONE} />
          <Block at={[0.01, 0.14, 0]} size={[0.14, 0.08, 0.14]} color={STONE} />
          <Block at={[0, 0.21, 0.01]} size={[0.08, 0.06, 0.08]} color={STONE} />
          <Flag at={[0, 0]} h={0.42} />
        </>
      );
    case "sight":
      return (
        <>
          <Block at={[-0.14, 0.14, 0]} size={[0.08, 0.28, 0.1]} color={STONE} />
          <Block at={[0.14, 0.14, 0]} size={[0.08, 0.28, 0.1]} color={STONE} />
          <Block at={[0, 0.31, 0]} size={[0.44, 0.07, 0.12]} color={STONE} />
        </>
      );
    default: {
      const roof = place.kind === "abroad" ? "#9a7b4f" : TILE;
      return (
        <>
          <House at={[-0.22, -0.1]} w={0.15} h={0.12} roof={roof} />
          <House at={[0.02, -0.2]} w={0.17} h={0.14} roof={roof} />
          <House at={[0.24, -0.04]} w={0.14} h={0.11} roof={roof} />
          <House at={[-0.1, 0.18]} w={0.16} h={0.13} roof={roof} />
          <House at={[0.16, 0.2]} w={0.13} h={0.1} roof={roof} />
          <Spire at={[0.02, 0.02]} w={0.09} h={0.34} roof={SLATE} top={0.16} />
        </>
      );
    }
  }
}

/** The place's name on a small plate that always faces the camera. */
function NamePlate({ name, height }: { name: string; height: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 112;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "rgba(10, 14, 18, 0.78)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let px = 60;
      const label = name.toUpperCase();
      do {
        ctx.font = `700 ${px}px "Space Mono", ui-monospace, monospace`;
        px -= 4;
      } while (ctx.measureText(label).width > canvas.width - 40 && px > 20);
      ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [name]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={[0, height, 0]} scale={[1.5, 0.33, 1]} raycast={noRaycast} renderOrder={12}>
      <spriteMaterial map={texture} transparent depthWrite={false} toneMapped={false} fog={false} />
    </sprite>
  );
}

function PlaceMark({ place, boost }: { place: Place; boost: number }) {
  const size = WORLD_CELL * 1.6 * boost;
  const landmark = isLandmark(place.id) ? place.id : null;
  const plate = landmark
    ? landmarkModel(landmark).height + 0.3
    : place.kind === "town" || place.kind === "abroad"
      ? 0.78
      : 1.12;
  return (
    <NearbyScene x={place.x} z={place.z} radius={48} overview={boost > 1}>
      <group position={[place.x, groundY(place.x, place.z), place.z]} scale={size}>
        {landmark ? <Landmark id={landmark} /> : <Monument place={place} />}
        <NamePlate name={place.name} height={plate} />
      </group>
    </NearbyScene>
  );
}

/** `boost` enlarges the monuments without moving them, for the far-away overview map. */
export const SloveniaPlaces = memo(function SloveniaPlaces({ boost = 1 }: { boost?: number }) {
  useEffect(() => {
    const solids = PLACES.map((place) => ({ key: `place:${place.id}`, x: place.x, z: place.z, radius: WORLD_CELL * 0.45 }));
    registerSolids(solids);
    return () => dropSolids(solids.map((solid) => solid.key));
  }, []);
  return (
    <>
      {PLACES.map((place) => (boost > 1 && !place.major ? null : <PlaceMark key={place.id} place={place} boost={boost} />))}
    </>
  );
});
