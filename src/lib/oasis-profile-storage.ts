/** Device-local preferences only: an address here grants no ownership or rewards. */
const PROFILE_KEYS = ["bitmapwin:character", "bitmapwin:oasis-class", "bitmapwin:oasis-name", "bitmap-map-avatar-model", "bitmap-map-avatar-skin", "bitmap-map-handle"];
const MIGRATED = "bitmapwin:oasis-profile-migrated";

export function oasisProfileScope(): string {
  if (typeof window === "undefined") return "guest";
  try {
    const wallet = JSON.parse(window.localStorage.getItem("bitmap.wallet.session") ?? "null") as { ordinalsAddress?: unknown } | null;
    return typeof wallet?.ordinalsAddress === "string" && wallet.ordinalsAddress.trim() ? wallet.ordinalsAddress.trim() : "guest";
  } catch { return "guest"; }
}

export function oasisProfileKey(key: string): string {
  const scope = oasisProfileScope();
  if (scope === "guest") return key;
  // Preserve the existing browser character once, never adopt it for another wallet.
  if (!window.localStorage.getItem(MIGRATED)) {
    for (const oldKey of PROFILE_KEYS) {
      const value = window.localStorage.getItem(oldKey);
      const nextKey = `${oldKey}:wallet:${scope}`;
      if (value !== null && window.localStorage.getItem(nextKey) === null) window.localStorage.setItem(nextKey, value);
    }
    window.localStorage.setItem(MIGRATED, scope);
  }
  return `${key}:wallet:${scope}`;
}