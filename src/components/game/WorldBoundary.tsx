import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WORLD_UNITS } from "@/lib/player-state";
import { worldWeather } from "@/lib/world-weather";
import { OuterSkyline } from "./OuterSkyline";
import { useQuality } from "@/graphics/QualityContext";

const WALL_HEIGHT = 1.8;
const WALL_THICKNESS = 0.018;
/** The wall and the skyline behind it are only drawn this close to an edge (the walking view ends at 250). */
const EDGE_VIEW = 170;

type BoundaryColors = {
  background: string;
  foreground: string;
  border: string;
};

function WeatherGlass({ color }: { color: THREE.Color }) {
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const weatherUniforms = useMemo(() => ({
    time: { value: 0 }, rain: { value: 0 }, sun: { value: 1 }, wind: { value: new THREE.Vector2() },
  }), []);

  const patch = useMemo(() => (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms["uWeatherTime"] = weatherUniforms.time;
    shader.uniforms["uWeatherRain"] = weatherUniforms.rain;
    shader.uniforms["uWeatherSun"] = weatherUniforms.sun;
    shader.uniforms["uWeatherWind"] = weatherUniforms.wind;
    shader.fragmentShader = `#define USE_UV\nuniform float uWeatherTime; uniform float uWeatherRain; uniform float uWeatherSun; uniform vec2 uWeatherWind;\n${shader.fragmentShader}`.replace(
      "#include <opaque_fragment>",
      `float weatherSweep = fract(vUv.y * 5.0 - uWeatherTime * (0.7 + uWeatherRain) + vUv.x * uWeatherWind.x * 2.0);
       float weatherStreak = smoothstep(0.94, 1.0, weatherSweep) * uWeatherRain;
       outgoingLight += vec3(0.28, 0.82, 0.96) * weatherStreak * 0.55;
       outgoingLight += vec3(1.0, 0.72, 0.35) * pow(max(0.0, 1.0 - abs(vUv.x - 0.5) * 2.0), 10.0) * uWeatherSun * 0.09;
       #include <opaque_fragment>`,
    );
  }, [weatherUniforms]);

  useFrame(({ clock }) => {
    const weather = worldWeather(clock.getElapsedTime());
    weatherUniforms.time.value = clock.getElapsedTime();
    weatherUniforms.rain.value = weather.rain;
    weatherUniforms.sun.value = weather.sun;
    weatherUniforms.wind.value.set(weather.windX, weather.windZ).multiplyScalar(weather.windStrength);
    if (material.current) {
      material.current.opacity = 0.13 + weather.rain * 0.16;
      material.current.roughness = 0.08 + weather.rain * 0.32;
    }
  });

  // Plain see-through glass: light passing "through" it made the renderer draw the whole scene twice every frame.
  return <meshStandardMaterial ref={material} color={color} transparent opacity={0.16} roughness={0.08} metalness={0.06} depthWrite={false} side={THREE.DoubleSide} onBeforeCompile={patch} />;
}

/**
 * The million-BITMAP world ends behind a continuous glass perimeter with the
 * inscribed skyline beyond it; both are mounted only within sight of an edge.
 */
export function WorldBoundary({ colors }: { colors: BoundaryColors }) {
  const { quality } = useQuality();
  const palette = useMemo(() => {
    const background = new THREE.Color(colors.background);
    const foreground = new THREE.Color(colors.foreground);
    const border = new THREE.Color(colors.border);
    const glass = border.clone().lerp(foreground, 0.58);
    return { glass };
  }, [colors.background, colors.border, colors.foreground]);

  const centreZ = WORLD_UNITS / 2;
  const half = WORLD_UNITS / 2;
  const panes = useMemo(() => ([
    { key: "west", position: [-half, WALL_HEIGHT / 2, centreZ], size: [WALL_THICKNESS, WALL_HEIGHT, WORLD_UNITS] },
    { key: "east", position: [half, WALL_HEIGHT / 2, centreZ], size: [WALL_THICKNESS, WALL_HEIGHT, WORLD_UNITS] },
    { key: "north", position: [0, WALL_HEIGHT / 2, 0], size: [WORLD_UNITS, WALL_HEIGHT, WALL_THICKNESS] },
    { key: "south", position: [0, WALL_HEIGHT / 2, WORLD_UNITS], size: [WORLD_UNITS, WALL_HEIGHT, WALL_THICKNESS] },
  ] as Array<{ key: string; position: [number, number, number]; size: [number, number, number] }>).map((pane) => ({
    ...pane, edges: new THREE.EdgesGeometry(new THREE.BoxGeometry(...pane.size)),
  })), [centreZ, half]);

  // Deep inside the country the perimeter is beyond the view: nothing is
  // drawn and the skyline towers are not even downloaded.
  const [inView, setInView] = useState(false);
  const next = useRef(0);
  useFrame(({ camera }) => {
    const now = performance.now();
    if (now < next.current) return;
    next.current = now + 500;
    const { x, z } = camera.position;
    const edge = Math.min(x + half, half - x, z, WORLD_UNITS - z);
    const far = (camera as THREE.PerspectiveCamera).far ?? 0;
    const visible = far > 300 || edge < EDGE_VIEW + (inView ? 20 : 0);
    if (visible !== inView) setInView(visible);
  });
  if (!inView) return null;

  return (
    <group raycast={() => {}}>
      <OuterSkyline foreground={colors.foreground} background={colors.background} />

      {panes.map((pane) => (
        <group key={pane.key}>
          <mesh position={pane.position} renderOrder={8}>
            <boxGeometry args={pane.size} />
            {quality.resolved === "low" ? <meshBasicMaterial color={palette.glass} transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} /> : <WeatherGlass color={palette.glass} />}
          </mesh>
          <lineSegments position={pane.position} renderOrder={9} geometry={pane.edges}>
            <lineBasicMaterial color={palette.glass} transparent opacity={0.82} depthWrite={false} toneMapped={false} />
          </lineSegments>
        </group>
      ))}
    </group>
  );
}