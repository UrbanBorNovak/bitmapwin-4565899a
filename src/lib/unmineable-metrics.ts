/** Only pool balance fields are public; mined is a balance component, not lifetime production. */
export type MinedAsset = { coin: string; name: string; balance: string; mined: string; referral: string; active: boolean; threshold: string | null };
const decimal = (v: unknown): string | null => typeof v === "string" && /^\d+(\.\d+)?$/.test(v) ? v : null;
export function minedAssets(rows: Record<string, unknown>[]): MinedAsset[] {
  return rows.flatMap(row => {
    const balance = decimal(row["amount"]), mined = decimal(row["amount_mined"]), referral = decimal(row["amount_referral"]);
    if (balance === null || mined === null || referral === null || typeof row["coin"] !== "string") return [];
    if (Number(balance) === 0 && Number(mined) === 0 && Number(referral) === 0 && row["is_active"] !== true) return [];
    return [{ coin: row["coin"], name: typeof row["name"] === "string" ? row["name"] : row["coin"], balance, mined, referral, active: row["is_active"] === true, threshold: decimal(row["min_withdrawal_threshold"]) }];
  });
}
export function withdrawalProgress(asset: MinedAsset): number | null {
  const threshold = Number(asset.threshold);
  if (!asset.threshold || !Number.isFinite(threshold) || threshold <= 0) return null;
  return Math.min(100, Math.max(0, Number(asset.balance) / threshold * 100));
}
export function algorithmRates(workers: { algorithm: string; hashrate: number; online: boolean }[]) {
  const rates = new Map<string, number>();
  for (const w of workers) if (w.online && Number.isFinite(w.hashrate) && w.hashrate >= 0) rates.set(w.algorithm, (rates.get(w.algorithm) ?? 0) + w.hashrate);
  return [...rates].map(([algorithm, hashrate]) => ({ algorithm, hashrate }));
}
/** Power efficiency from a live hashrate and user-entered rig figures; null when inputs cannot give a real number. */
export function rigEfficiency(hashrate: number, watts: number, pricePerKwh: number) {
  if (!Number.isFinite(hashrate) || hashrate <= 0 || !Number.isFinite(watts) || watts <= 0) return null;
  const dailyKwh = watts * 24 / 1000;
  const price = Number.isFinite(pricePerKwh) && pricePerKwh >= 0 ? pricePerKwh : null;
  return { joulesPerKh: watts / (hashrate / 1000), hashPerWatt: hashrate / watts, dailyKwh, dailyCost: price === null ? null : dailyKwh * price };
}
