/** Presentation-only neighborhood admission; never changes land geometry or ownership. */
export function nearbyHeights(center: number, radius: number, grid = 1_000) {
  if (!Number.isInteger(center) || center < 0 || center >= grid * grid) return [];
  const col = center % grid, row = Math.floor(center / grid);
  const out: number[] = [];
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const c = col + dc, r = row + dr;
      if (c >= 0 && r >= 0 && c < grid && r < grid) out.push(r * grid + c);
    }
  }
  return out.sort((a, b) => {
    const distance = (h: number) => (h % grid - col) ** 2 + (Math.floor(h / grid) - row) ** 2;
    return distance(a) - distance(b) || a - b;
  });
}

/**
 * The BITMAP underfoot plus the ones on the side the visitor stands nearest to
 * (sideX / sideZ are -1 or 1): at most four tiles instead of the full ring of nine.
 * A side of 0 keeps only that row or column.
 */
export function quadHeights(center: number, sideX: number, sideZ: number, grid = 1_000) {
  if (!Number.isInteger(center) || center < 0 || center >= grid * grid) return [];
  const col = center % grid, row = Math.floor(center / grid);
  const cols = sideX === 0 ? [col] : [col, col + Math.sign(sideX)];
  const rows = sideZ === 0 ? [row] : [row, row + Math.sign(sideZ)];
  const out: number[] = [];
  for (const r of rows) for (const c of cols) if (c >= 0 && r >= 0 && c < grid && r < grid) out.push(r * grid + c);
  return out;
}

/** Admit one visible tile per beat, then prefetch one outer tile at a time. */
export function scheduleNearby(
  center: number,
  show: (height: number) => void,
  prefetch: (height: number) => Promise<unknown>,
  wanted: number[] = nearbyHeights(center, 1),
  ring = 2,
) {
  const visible = [...wanted];
  const outer = nearbyHeights(center, ring).filter(h => !visible.includes(h));
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const warm = async () => {
    const height = outer.shift();
    if (cancelled || height === undefined) return;
    try { await prefetch(height); } catch { /* Normal query retry remains available on entry. */ }
    if (!cancelled) timer = setTimeout(() => { void warm(); }, 250);
  };
  const admit = () => {
    if (cancelled) return;
    const height = visible.shift();
    if (height === undefined) { timer = setTimeout(() => { void warm(); }, 250); return; }
    show(height);
    timer = setTimeout(admit, 80);
  };
  admit();
  return () => { cancelled = true; if (timer !== undefined) clearTimeout(timer); };
}