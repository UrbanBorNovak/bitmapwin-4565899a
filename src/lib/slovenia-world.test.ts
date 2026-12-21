import { describe, expect, it } from "vitest";
import { WORLD_UNITS } from "./player-state";
import { landTint, type Rgb } from "./slovenia-land";
import { PLACES, inSlovenia, nearestPlace } from "./slovenia-places";
import { elevationMetres, lonLatToWorld } from "./slovenia-relief";
import { riverAt, riverChannelAt, riverCourses, riverReaches, riverSheets } from "./slovenia-rivers";
import { wildBiomeAt } from "./wild-biome";
import { WATERFALLS } from "./world-flows";
import { OPEN_WATERS, SEAS, isDeepSea, isRiver, isSea, seaRadiusAt } from "./world-sea";
import { RELIEF_PER_METRE, groundY, waterSurfaceY } from "./world-terrain";

const at = (lon: number, lat: number) => lonLatToWorld(lon, lat);
const place = (id: string) => PLACES.find((p) => p.id === id)!;

describe("the Oasis as Slovenia", () => {
  it("has only the real lakes as inland water, each near its real height", () => {
    expect(SEAS.map((sea) => sea.name)).toEqual(["Lake Bled", "Lake Bohinj", "Lake Cerknica", "Lake Ptuj", "Wörthersee"]);
    const real = [475, 526, 550, 220, 439];
    SEAS.forEach((sea, i) => {
      expect(Math.abs(elevationMetres(sea.x, sea.z) - real[i]!)).toBeLessThan(25);
      // Open water on the lake's own long axis.
      expect(isSea(sea.x + sea.rx * 0.5, sea.z)).toBe(true);
    });
    // The old made-up seas are gone: Ljubljana and Maribor stand on dry land.
    for (const id of ["ljubljana", "maribor", "murska-sobota", "novo-mesto"]) expect(isSea(place(id).x, place(id).z)).toBe(false);
  });

  it("makes Bled Island dry ground standing above the lake", () => {
    const bled = SEAS[0]!;
    const isle = bled.isle!;
    expect(isSea(isle.x, isle.z)).toBe(false);
    expect(groundY(isle.x, isle.z)).toBeGreaterThan(waterSurfaceY(bled.x, bled.z));
    expect(place("bled-island").x).toBeCloseTo(isle.x, 6);
  });

  it("keeps ships and sea animals inside open Adriatic water", () => {
    for (const water of OPEN_WATERS) {
      for (let n = 0; n < 48; n++) {
        const angle = (n / 48) * Math.PI * 2;
        const reach = seaRadiusAt(water, angle);
        expect(isSea(water.x + Math.cos(angle) * water.rx * reach, water.z + Math.sin(angle) * water.rz * reach)).toBe(true);
      }
    }
  });

  it("puts Slovenian places inside the border and neighbours outside", () => {
    // Piran and Gorizia sit within the simplified border's own tolerance.
    for (const p of PLACES) {
      if (p.id === "piran" || p.id === "gorizia") continue;
      expect(inSlovenia(p.x, p.z), p.name).toBe(p.kind !== "abroad");
      expect(isSea(p.x, p.z), p.name).toBe(false);
      expect(Math.abs(p.x)).toBeLessThan(WORLD_UNITS / 2);
    }
    expect(nearestPlace(place("triglav").x, place("triglav").z).place.name).toBe("Triglav");
    const peaks = PLACES.filter((p) => p.kind === "peak");
    for (const peak of peaks) expect(elevationMetres(peak.x, peak.z)).toBeLessThan(elevationMetres(place("triglav").x, place("triglav").z));
  });

  it("runs every river downhill along low ground and paints it", () => {
    const names = new Set(riverCourses().map((river) => river.name));
    for (const name of ["Sava", "Drava", "Mura", "Soča", "Savinja", "Krka", "Kolpa", "Ljubljanica"]) expect(names.has(name), name).toBe(true);
    const soca = riverCourses().find((river) => river.name === "Soča")!;
    const first = soca.points[0]!;
    const last = soca.points[soca.points.length - 1]!;
    expect(elevationMetres(first[0], first[1])).toBeGreaterThan(elevationMetres(last[0], last[1]) + 300);
    const mid = soca.points[Math.floor(soca.points.length / 2)]!;
    expect(riverAt(mid[0], mid[1])).toBeGreaterThan(0.8);
    const dry = place("kocevje");
    expect(riverAt(dry.x, dry.z)).toBe(0);
  });

  it("makes every river swimmable water lying in its own channel", () => {
    let wet = 0;
    let total = 0;
    for (const reach of riverReaches()) {
      // The water level never rises on the way down.
      const levels = reach.stations.map((station) => station.metres);
      const falling = levels[0]! >= levels[levels.length - 1]!;
      for (let i = 1; i < levels.length; i++) {
        if (falling) expect(levels[i]!).toBeLessThanOrEqual(levels[i - 1]!);
        else expect(levels[i]!).toBeGreaterThanOrEqual(levels[i - 1]!);
      }
      for (const station of reach.stations) {
        total++;
        // Where a river crosses a lake or reaches the sea, that water wins.
        if (!isRiver(station.x, station.z)) continue;
        wet++;
        expect(isDeepSea(station.x, station.z)).toBe(true);
        const surface = waterSurfaceY(station.x, station.z);
        expect(groundY(station.x, station.z)).toBeLessThan(surface);
        expect(surface).toBeCloseTo(station.metres * RELIEF_PER_METRE, 2);
      }
    }
    expect(wet / total).toBeGreaterThan(0.95);
    // Well away from any river the land is dry and untouched.
    const dry = place("kocevje");
    expect(riverChannelAt(dry.x, dry.z)).toBeNull();
    expect(isSea(dry.x, dry.z)).toBe(false);
  });

  it("lays the water surface along the courses at the river's level", () => {
    const sheets = riverSheets(24, isRiver);
    expect(sheets.length).toBeGreaterThan(50);
    for (const sheet of sheets) {
      for (let i = 0; i < sheet.length; i += 9 * 40) {
        // The middle of a triangle is river water standing at that height.
        const x = (sheet[i]! + sheet[i + 3]! + sheet[i + 6]!) / 3;
        const z = (sheet[i + 2]! + sheet[i + 5]! + sheet[i + 8]!) / 3;
        const metres = (sheet[i + 1]! + sheet[i + 4]! + sheet[i + 7]!) / 3;
        const channel = riverChannelAt(x, z);
        expect(channel).not.toBeNull();
        expect(Math.abs(channel!.metres - metres)).toBeLessThan(6);
      }
    }
  });

  it("gives the land Slovenia's own nature, with no desert anywhere", () => {
    const triglav = place("triglav");
    expect(wildBiomeAt(triglav.x, triglav.z)).toBe("polar");
    const kocevje = at(14.75, 45.6); // the Kočevje forests
    expect(wildBiomeAt(kocevje.x, kocevje.z)).toBe("forest");
    const plain = place("murska-sobota");
    expect(wildBiomeAt(plain.x, plain.z)).toBe("meadow");
    for (let n = 0; n < 400; n++) {
      const x = ((n * 37) % 400) * 2 - 400;
      const z = ((n * 91) % 420) * 2 + 5;
      expect(wildBiomeAt(x, z)).not.toBe("desert");
    }
    const snow: Rgb = [0, 0, 0];
    const field: Rgb = [0, 0, 0];
    landTint(triglav.x, triglav.z, snow);
    landTint(plain.x, plain.z, field);
    expect(Math.min(...snow)).toBeGreaterThan(0.75);
    expect(field[1]).toBeGreaterThan(field[2]);
  });

  it("stands the waterfalls on real mountain ground", () => {
    expect(WATERFALLS).toHaveLength(6);
    for (const fall of WATERFALLS) {
      expect(isSea(fall.x, fall.z)).toBe(false);
      expect(elevationMetres(fall.x, fall.z)).toBeGreaterThan(300);
    }
  });
});
