/** Device-local switch for the speed readout (also on with ?debug=1 in the address). */
export const SPEED_READOUT_KEY = "bitmapwin.speedReadout";
const listeners = new Set<() => void>();

export function speedReadoutOn(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).get("debug") === "1") return true;
    return localStorage.getItem(SPEED_READOUT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSpeedReadout(on: boolean) {
  try {
    if (on) localStorage.setItem(SPEED_READOUT_KEY, "1");
    else localStorage.removeItem(SPEED_READOUT_KEY);
  } catch {
    // Private mode: the switch simply does not persist.
  }
  for (const listener of listeners) listener();
}

export function subscribeSpeedReadout(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
