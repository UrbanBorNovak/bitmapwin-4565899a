/** Studio-space hull frame shared by the drydock and the type outfitting kit. */
export type Frame = { L: number; B: number; D: number; T: number; s: number; hb: (u: number, zr: number) => number };

/** Sheer: deck rises toward the bow and slightly at the stern. */
export const sheer = (u: number, D: number) => D * (0.14 * Math.pow(Math.max(0, 2 * u - 1), 2) + 0.04 * Math.pow(Math.max(0, 1 - 2 * u), 2));

export const pt = (f: Frame, u: number, zr: number, side: number) => {
  const y = zr * f.D + sheer(u, f.D) * zr;
  const rake = u > 0.85 ? Math.pow((u - 0.85) / 0.15, 2) * zr * f.D * 0.4 : 0; // raked stem
  return [(u - 0.5) * f.L + rake, y, side * (f.B / 2) * f.hb(u, zr)] as const;
};
